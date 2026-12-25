import React, { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  BarChart3,
  Briefcase,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  FileEdit,
  History,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import MinimalSelect from '../MinimalSelect';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const AUTHORIZED_ATTENDANCE_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
]);

const STUDENT_STATUS_OPTIONS = [
  { key: 'PRESENT', label: 'Present', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'ABSENT', label: 'Absent', activeClass: 'bg-rose-600 text-white border-rose-600' },
  { key: 'LEAVE', label: 'Leave', activeClass: 'bg-amber-600 text-white border-amber-600' },
];

const STAFF_STATUS_OPTIONS = [
  { key: 'PRESENT', label: 'Present', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { key: 'LATE', label: 'Late', activeClass: 'bg-orange-600 text-white border-orange-600' },
  { key: 'LEAVE', label: 'Leave', activeClass: 'bg-amber-600 text-white border-amber-600' },
  { key: 'HALF_DAY', label: 'Half Day', activeClass: 'bg-sky-600 text-white border-sky-600' },
  { key: 'ABSENT', label: 'Absent', activeClass: 'bg-rose-600 text-white border-rose-600' },
];

function computeClientLateMinutes(checkInTime, cutoff = '08:45') {
  const m = String(checkInTime || '').trim().match(/^(\d{1,2}):(\d{2})/);
  const c = String(cutoff).match(/^(\d{1,2}):(\d{2})/);
  if (!m || !c) return 0;
  const diff = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) - (parseInt(c[1], 10) * 60 + parseInt(c[2], 10));
  return diff > 0 ? diff : 0;
}

export default function AttendanceManagementSuite({ user, myPermissions = null, students = [], teachers = [], onReload }) {
  const userRole = String(user?.role || '').toUpperCase();
  const attPerm = myPermissions?.modules?.attendance;
  const canEditAttendance =
    (!userRole || AUTHORIZED_ATTENDANCE_ROLES.has(userRole)) &&
    (!attPerm || Boolean(attPerm.create || attPerm.edit || attPerm.manage));

  // Top-level switch: 'student' | 'staff'
  const [domainMode, setDomainMode] = useState('student');
  // Student sub-tabs: 'daily' | 'corrections' | 'monthly'
  const [studentTab, setStudentTab] = useState('daily');
  // Staff sub-tabs: 'daily' | 'history' | 'late' | 'monthly'
  const [staffTab, setStaffTab] = useState('daily');

  // --- STUDENT DAILY SHEET STATE ---
  const [selectedClass, setSelectedClass] = useState('Class 10');
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState([]);
  const [registerStatus, setRegisterStatus] = useState('PENDING');
  const [marks, setMarks] = useState({});
  const [remarksMap, setRemarksMap] = useState({});
  const [loadingRoster, setLoadingRoster] = useState(false);

  // --- STUDENT CORRECTIONS STATE ---
  const [corrections, setCorrections] = useState([]);
  const [correctionFilter, setCorrectionFilter] = useState('ALL');
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [corrForm, setCorrForm] = useState({
    studentId: '',
    date: new Date().toISOString().slice(0, 10),
    requestedValue: 'PRESENT',
    reason: '',
  });
  const [corrSearch, setCorrSearch] = useState('');

  // --- STUDENT MONTHLY REPORT STATE ---
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [reportClassFilter, setReportClassFilter] = useState('ALL');
  const [reportSectionFilter, setReportSectionFilter] = useState('ALL');
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [loadingMonthly, setLoadingMonthly] = useState(false);

  // --- STAFF DAILY SHEET STATE ---
  const [staffDate, setStaffDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [staffDeptFilter, setStaffDeptFilter] = useState('ALL');
  const [staffSearch, setStaffSearch] = useState('');
  const [staffRoster, setStaffRoster] = useState([]);
  const [staffMarks, setStaffMarks] = useState({});
  const [staffCheckIns, setStaffCheckIns] = useState({});
  const [staffRemarks, setStaffRemarks] = useState({});
  const [loadingStaffRoster, setLoadingStaffRoster] = useState(false);

  // --- STAFF HISTORY & LATE ARRIVALS STATE ---
  const [staffHistory, setStaffHistory] = useState([]);
  const [staffFromDate, setStaffFromDate] = useState('');
  const [staffToDate, setStaffToDate] = useState('');
  const [staffStatusFilter, setStaffStatusFilter] = useState('ALL');
  const [loadingStaffHistory, setLoadingStaffHistory] = useState(false);

  // --- STAFF EDIT/CORRECT MODAL STATE ---
  const [editStaffTarget, setEditStaffTarget] = useState(null);
  const [editStaffForm, setEditStaffForm] = useState({
    status: 'PRESENT',
    checkInTime: '08:30',
    lateMinutes: 0,
    reason: '',
    remarks: '',
  });

  // --- STAFF MONTHLY REPORT STATE ---
  const [staffMonth, setStaffMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [staffMonthlyReport, setStaffMonthlyReport] = useState(null);
  const [loadingStaffMonthly, setLoadingStaffMonthly] = useState(false);

  const [banner, setBanner] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [oversight, setOversight] = useState(null);
  const [loadingOversight, setLoadingOversight] = useState(false);

  const isExecutiveSupervisor = [
    'SUPER_ADMIN',
    'PLATFORM_ADMIN',
    'PRINCIPAL',
    'VICE_PRINCIPAL',
    'SUB_SUPER_ADMIN',
  ].includes(userRole);

  async function loadAttendanceOversight() {
    if (!isExecutiveSupervisor) return;
    setLoadingOversight(true);
    try {
      const res = await api.getSubSuperAdminAttendanceOversight();
      setOversight(res?.data || null);
    } catch {
      setOversight(null);
    } finally {
      setLoadingOversight(false);
    }
  }

  useEffect(() => {
    if (domainMode === 'oversight' && isExecutiveSupervisor) {
      loadAttendanceOversight();
    }
  }, [domainMode, isExecutiveSupervisor]);

  const safeStudents = Array.isArray(students) ? students : [];
  const safeTeachers = Array.isArray(teachers) ? teachers : [];

  const departmentOptions = useMemo(() => {
    const set = new Set(['Mathematics', 'Sciences', 'English', 'Languages', 'Social Sciences', 'Pre-Primary', 'Administration']);
    for (const t of safeTeachers) {
      if (t.department) set.add(t.department);
    }
    return Array.from(set).sort();
  }, [safeTeachers]);

  // --- LOADERS: STUDENT ---
  async function loadDailyRoster() {
    setLoadingRoster(true);
    try {
      const apiClass = normalizeClassForApi(selectedClass);
      const res = await api.getAttendanceDailyRoster(apiClass, selectedSection, selectedDate);
      const data = res?.data || res;
      const list = Array.isArray(data?.students) ? data.students : [];
      setRoster(list);
      setRegisterStatus(data?.status || 'PENDING');

      const nextMarks = {};
      const nextRemarks = {};
      for (const s of list) {
        const sid = String(s.studentId || s._id);
        nextMarks[sid] = s.currentStatus || 'PRESENT';
        nextRemarks[sid] = s.remarks || '';
      }
      setMarks(nextMarks);
      setRemarksMap(nextRemarks);
    } catch {
      const fallback = safeStudents.filter(
        (s) =>
          String(s.status || 'ACTIVE').toUpperCase() === 'ACTIVE' &&
          formatClassLabel(s.class) === selectedClass &&
          String(s.section || 'A').toUpperCase() === selectedSection
      );
      setRoster(fallback);
      setRegisterStatus('PENDING');
      const nextMarks = {};
      const nextRemarks = {};
      for (const s of fallback) {
        const sid = String(s._id || s.studentId);
        nextMarks[sid] = 'PRESENT';
        nextRemarks[sid] = '';
      }
      setMarks(nextMarks);
      setRemarksMap(nextRemarks);
    } finally {
      setLoadingRoster(false);
    }
  }

  async function loadCorrections() {
    try {
      const res = await api.getAttendanceCorrections();
      const list = res?.data?.corrections || res?.corrections || [];
      setCorrections(Array.isArray(list) ? list : []);
    } catch {}
  }

  async function loadMonthlyReport() {
    setLoadingMonthly(true);
    try {
      const clsParam = reportClassFilter === 'ALL' ? '' : normalizeClassForApi(reportClassFilter);
      const secParam = reportSectionFilter === 'ALL' ? '' : reportSectionFilter;
      const res = await api.getAttendanceMonthlySummary(selectedMonth, clsParam, secParam);
      setMonthlyReport(res?.data || res);
    } catch {} finally {
      setLoadingMonthly(false);
    }
  }

  // --- LOADERS: STAFF ---
  async function loadStaffDaily() {
    setLoadingStaffRoster(true);
    try {
      const res = await api.getStaffDailyAttendance(staffDate, staffDeptFilter);
      const data = res?.data || res;
      const list = Array.isArray(data?.staff) ? data.staff : [];
      setStaffRoster(list);

      const nextMarks = {};
      const nextTimes = {};
      const nextRemarks = {};
      for (const emp of list) {
        const tid = String(emp.teacherId || emp._id);
        nextMarks[tid] = emp.currentStatus || 'PRESENT';
        nextTimes[tid] = emp.checkInTime || '08:30';
        nextRemarks[tid] = emp.remarks || '';
      }
      setStaffMarks(nextMarks);
      setStaffCheckIns(nextTimes);
      setStaffRemarks(nextRemarks);
    } catch {
      const fallback = safeTeachers.filter((t) =>
        staffDeptFilter === 'ALL' || String(t.department || 'General') === staffDeptFilter
      );
      setStaffRoster(fallback);
      const nextMarks = {};
      const nextTimes = {};
      const nextRemarks = {};
      for (const emp of fallback) {
        const tid = String(emp._id || emp.teacherId);
        nextMarks[tid] = 'PRESENT';
        nextTimes[tid] = '08:30';
        nextRemarks[tid] = '';
      }
      setStaffMarks(nextMarks);
      setStaffCheckIns(nextTimes);
      setStaffRemarks(nextRemarks);
    } finally {
      setLoadingStaffRoster(false);
    }
  }

  async function loadStaffHistory(lateOnlyMode = false) {
    setLoadingStaffHistory(true);
    try {
      const res = await api.getStaffAttendanceHistory({
        fromDate: staffFromDate,
        toDate: staffToDate,
        department: staffDeptFilter,
        status: lateOnlyMode ? 'ALL' : staffStatusFilter,
        lateOnly: lateOnlyMode ? 'true' : 'false',
        search: staffSearch,
      });
      const list = res?.data?.records || res?.records || [];
      setStaffHistory(Array.isArray(list) ? list : []);
    } catch {} finally {
      setLoadingStaffHistory(false);
    }
  }

  async function loadStaffMonthlyReport() {
    setLoadingStaffMonthly(true);
    try {
      const res = await api.getStaffMonthlyReport(staffMonth, staffDeptFilter);
      setStaffMonthlyReport(res?.data || res);
    } catch {} finally {
      setLoadingStaffMonthly(false);
    }
  }

  useEffect(() => {
    if (domainMode === 'student') {
      loadDailyRoster();
    }
  }, [domainMode, selectedClass, selectedSection, selectedDate]);

  useEffect(() => {
    if (domainMode !== 'student') return;
    if (studentTab === 'corrections') loadCorrections();
    if (studentTab === 'monthly') loadMonthlyReport();
  }, [domainMode, studentTab, selectedMonth, reportClassFilter, reportSectionFilter]);

  useEffect(() => {
    if (domainMode !== 'staff') return;
    if (staffTab === 'daily') loadStaffDaily();
    if (staffTab === 'history') loadStaffHistory(false);
    if (staffTab === 'late') loadStaffHistory(true);
    if (staffTab === 'monthly') loadStaffMonthlyReport();
  }, [domainMode, staffTab, staffDate, staffDeptFilter, staffFromDate, staffToDate, staffStatusFilter, staffMonth]);

  // --- COMPUTED METRICS ---
  const dailyCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const s of roster) {
      const sid = String(s.studentId || s._id);
      const st = (marks[sid] || 'PRESENT').toUpperCase();
      if (st === 'ABSENT') absent += 1;
      else if (st === 'LEAVE' || st === 'EXCUSED') leave += 1;
      else present += 1;
    }
    const total = roster.length;
    const rate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;
    return { total, present, absent, leave, rate };
  }, [roster, marks]);

  const filteredStaffRoster = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return staffRoster.filter((emp) => {
      if (!q) return true;
      const hay = `${emp.fullName || ''} ${emp.employeeId || ''} ${emp.department || ''} ${emp.designation || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [staffRoster, staffSearch]);

  const staffDailyCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    let late = 0;
    for (const emp of staffRoster) {
      const tid = String(emp.teacherId || emp._id);
      const st = (staffMarks[tid] || 'PRESENT').toUpperCase();
      if (st === 'ABSENT') absent += 1;
      else if (st === 'LEAVE') leave += 1;
      else if (st === 'LATE') {
        late += 1;
        present += 1;
      } else {
        present += 1;
      }
    }
    const total = staffRoster.length;
    const rate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;
    return { total, present, absent, leave, late, rate };
  }, [staffRoster, staffMarks]);

  const filteredCorrections = useMemo(() => {
    const q = corrSearch.trim().toLowerCase();
    return corrections.filter((c) => {
      const raw = String(c.rawStatus || c.status || '').toUpperCase();
      if (correctionFilter === 'PENDING' && !['SUBMITTED', 'UNDER_REVIEW', 'PENDING SIGN-OFF'].includes(raw)) {
        return false;
      }
      if (correctionFilter === 'APPROVED' && raw !== 'APPROVED') return false;
      if (correctionFilter === 'REJECTED' && raw !== 'REJECTED') return false;
      if (q) {
        const hay = `${c.id || ''} ${c.individual || ''} ${c.class || ''} ${c.reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [corrections, correctionFilter, corrSearch]);

  // --- ACTIONS: STUDENT ---
  function markAllAs(statusKey) {
    const next = {};
    for (const s of roster) {
      const sid = String(s.studentId || s._id);
      next[sid] = statusKey;
    }
    setMarks(next);
  }

  async function handleSaveDailyAttendance() {
    if (!canEditAttendance) {
      setBanner({ type: 'error', text: 'Only authorised personnel can edit or submit attendance records.' });
      return;
    }
    if (roster.length === 0) return;
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const records = roster.map((s) => {
        const sid = String(s.studentId || s._id);
        return {
          studentId: sid,
          status: marks[sid] || 'PRESENT',
          remarks: remarksMap[sid] || '',
        };
      });
      await api.markAttendance({
        class: normalizeClassForApi(selectedClass),
        section: selectedSection,
        date: selectedDate,
        records,
      });
      setBanner({
        type: 'success',
        text: `Daily attendance saved for ${selectedClass} Section ${selectedSection} (${selectedDate}) — ${dailyCounts.present} Present, ${dailyCounts.absent} Absent, ${dailyCounts.leave} Leave.`,
      });
      await loadDailyRoster();
      onReload?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save daily attendance.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCorrectionRequest(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.createAttendanceCorrectionRequest(corrForm);
      setBanner({ type: 'success', text: 'Attendance correction request logged for review.' });
      setCorrectionModalOpen(false);
      await loadCorrections();
    } catch (err) {
      setModalError(err.message || 'Could not submit correction request.');
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewCorrection(item, decision) {
    if (!canEditAttendance) {
      setBanner({ type: 'error', text: 'Only authorised personnel can approve or reject attendance corrections.' });
      return;
    }
    const targetId = item.requestObjectId || item.id;
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      await api.reviewAttendanceCorrectionRequest(targetId, { decision });
      setBanner({
        type: 'success',
        text: `Correction request ${item.id} marked ${decision}${decision === 'APPROVED' ? ' and daily attendance updated.' : '.'}`,
      });
      await loadCorrections();
      await loadDailyRoster();
      onReload?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not review correction request.' });
    } finally {
      setSaving(false);
    }
  }

  // --- ACTIONS: STAFF ---
  function markAllStaffAs(statusKey) {
    const next = {};
    for (const emp of staffRoster) {
      const tid = String(emp.teacherId || emp._id);
      next[tid] = statusKey;
    }
    setStaffMarks(next);
  }

  function handleStaffCheckInChange(tid, timeVal) {
    setStaffCheckIns((prev) => ({ ...prev, [tid]: timeVal }));
    const lateMins = computeClientLateMinutes(timeVal, '08:45');
    if (lateMins > 0 && (staffMarks[tid] || 'PRESENT') === 'PRESENT') {
      setStaffMarks((prev) => ({ ...prev, [tid]: 'LATE' }));
    }
  }

  async function handleSaveStaffAttendance() {
    if (!canEditAttendance) {
      setBanner({ type: 'error', text: 'Only authorised personnel can save or edit staff attendance records.' });
      return;
    }
    if (staffRoster.length === 0) return;
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const records = staffRoster.map((emp) => {
        const tid = String(emp.teacherId || emp._id);
        const st = staffMarks[tid] || 'PRESENT';
        const timeVal = staffCheckIns[tid] || '08:30';
        const lateMins = st === 'LATE' ? Math.max(1, computeClientLateMinutes(timeVal, '08:45')) : 0;
        return {
          teacherId: tid,
          status: st,
          checkInTime: timeVal,
          lateMinutes: lateMins,
          remarks: staffRemarks[tid] || '',
        };
      });
      await api.markStaffAttendance({
        date: staffDate,
        records,
      });
      setBanner({
        type: 'success',
        text: `Staff attendance saved for ${staffDate} (${staffDailyCounts.present} Present / ${staffDailyCounts.late} Late / ${staffDailyCounts.leave} Leave / ${staffDailyCounts.absent} Absent).`,
      });
      await loadStaffDaily();
      onReload?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save staff attendance.' });
    } finally {
      setSaving(false);
    }
  }

  function openEditStaffModal(record) {
    if (!canEditAttendance) {
      setBanner({ type: 'error', text: 'Only authorised personnel can edit staff attendance records.' });
      return;
    }
    setModalError('');
    setEditStaffTarget(record);
    setEditStaffForm({
      status: record.status || record.currentStatus || 'PRESENT',
      checkInTime: record.checkInTime || '08:30',
      lateMinutes: Number(record.lateMinutes) || 0,
      reason: '',
      remarks: record.remarks || '',
    });
  }

  async function handleSaveStaffCorrection(e) {
    e.preventDefault();
    if (!editStaffTarget?._id) return;
    setModalError('');
    setSaving(true);
    try {
      await api.correctStaffAttendanceRecord(editStaffTarget._id, editStaffForm);
      setBanner({
        type: 'success',
        text: `Updated attendance record for ${editStaffTarget.fullName} (${editStaffTarget.employeeId}).`,
      });
      setEditStaffTarget(null);
      await loadStaffHistory(staffTab === 'late');
      if (staffTab === 'daily') await loadStaffDaily();
    } catch (err) {
      setModalError(err.message || 'Could not update staff attendance record.');
    } finally {
      setSaving(false);
    }
  }

  // --- CSV EXPORTS ---
  function exportMonthlyCsv() {
    const rows = monthlyReport?.studentRows || [];
    const header = [
      'Month',
      'Admission No',
      'Roll No',
      'Student Name',
      'Class',
      'Section',
      'Present Days',
      'Absent Days',
      'Leave Days',
      'Total Marked Days',
      'Attendance %',
    ];
    const body = rows.map((r) => [
      monthlyReport?.selectedMonth || selectedMonth,
      r.admissionNo || '',
      r.rollNo || '-',
      r.fullName || '',
      formatClassLabel(r.class),
      r.section || 'A',
      r.presentDays ?? 0,
      r.absentDays ?? 0,
      r.leaveDays ?? 0,
      r.markedDays ?? 0,
      r.attendancePercentage !== null && r.attendancePercentage !== undefined ? `${r.attendancePercentage}%` : 'N/A',
    ]);
    const csv = [header, ...body]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-monthly-attendance-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportStaffMonthlyCsv() {
    const rows = staffMonthlyReport?.rows || [];
    const header = [
      'Month',
      'Employee ID',
      'Employee Name',
      'Department',
      'Designation',
      'Present Days',
      'Late Arrivals',
      'Leave Days',
      'Absent Days',
      'Total Late Mins',
      'Marked Days',
      'Attendance %',
    ];
    const body = rows.map((r) => [
      staffMonthlyReport?.selectedMonth || staffMonth,
      r.employeeId || '',
      r.fullName || '',
      r.department || '',
      r.designation || '',
      r.presentDays ?? 0,
      r.lateDays ?? 0,
      r.leaveDays ?? 0,
      r.absentDays ?? 0,
      r.totalLateMinutes ?? 0,
      r.markedDays ?? 0,
      r.attendancePercentage !== null && r.attendancePercentage !== undefined ? `${r.attendancePercentage}%` : 'N/A',
    ]);
    const csv = [header, ...body]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staff-monthly-attendance-${staffMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Header + Student/Staff Mode Switch */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                Attendance Management
              </h2>
              {canEditAttendance ? (
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Authorised Officer</span>
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-800 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Read-Only Access</span>
                </span>
              )}
            </div>
            <p className="text-xs text-brand-dark/65 mt-0.5">
              Manage daily student &amp; staff attendance, late arrival tracking, correction requests, and monthly reports. Only authorised personnel can edit or correct records.
            </p>
          </div>

          {/* Domain Switch: Student Attendance vs Staff Attendance */}
          <div className="inline-flex rounded-full bg-surface-tint border border-black/10 p-1">
            <button
              type="button"
              onClick={() => setDomainMode('student')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                domainMode === 'student' ? 'bg-brand-dark text-white' : 'text-brand-dark/70 hover:text-brand-dark'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Student Attendance</span>
            </button>
            <button
              type="button"
              onClick={() => setDomainMode('staff')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                domainMode === 'staff' ? 'bg-brand-dark text-white' : 'text-brand-dark/70 hover:text-brand-dark'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Staff Attendance</span>
            </button>
            {isExecutiveSupervisor && (
              <button
                type="button"
                onClick={() => setDomainMode('oversight')}
                className={`rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                  domainMode === 'oversight' ? 'bg-brand-dark text-white' : 'text-brand-dark/70 hover:text-brand-dark'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Irregularities &amp; Audit</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tabs Row */}
        {domainMode === 'oversight' ? (
          <div className="flex items-center justify-between gap-2 text-xs text-brand-dark/65">
            <span>
              Sub Super Admin Attendance Governance: chronic absenteeism (&lt;75%), unmarked daily registers, staff late patterns &amp; audit trail.
            </span>
            <button
              type="button"
              onClick={loadAttendanceOversight}
              disabled={loadingOversight}
              className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-1.5 font-bold inline-flex items-center gap-1.5 text-brand-dark"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOversight ? 'animate-spin' : ''}`} />
              <span>{loadingOversight ? 'Scanning...' : 'Rescan Irregularities'}</span>
            </button>
          </div>
        ) : domainMode === 'student' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'daily', label: 'Daily Attendance Sheet', icon: ClipboardCheck },
              { key: 'corrections', label: 'Correction Requests', icon: FileEdit },
              { key: 'monthly', label: 'Monthly Student Reports', icon: BarChart3 },
            ].map((t) => {
              const Icon = t.icon;
              const active = studentTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setStudentTab(t.key)}
                  className={`rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-brand-dark text-white'
                      : 'bg-surface-tint text-brand-dark/75 border border-black/10 hover:bg-black/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'daily', label: 'Employee Attendance', icon: ClipboardCheck },
              { key: 'history', label: 'Attendance History', icon: History },
              { key: 'late', label: 'Late Arrival Records', icon: AlarmClock },
              { key: 'monthly', label: 'Monthly Staff Reports', icon: BarChart3 },
            ].map((t) => {
              const Icon = t.icon;
              const active = staffTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setStaffTab(t.key)}
                  className={`rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-brand-dark text-white'
                      : 'bg-surface-tint text-brand-dark/75 border border-black/10 hover:bg-black/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {banner.text ? (
          <div
            className={`rounded-2xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 border ${
              banner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner({ type: '', text: '' })}
              className="font-bold opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        ) : null}
      </div>

      {/* =================================================
          DOMAIN 1: STUDENT ATTENDANCE
      ================================================= */}
      {domainMode === 'student' && studentTab === 'daily' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-40">
                <MinimalSelect
                  value={selectedClass}
                  onChange={setSelectedClass}
                  label="Class"
                  options={CLASS_OPTIONS}
                />
              </div>
              <div className="w-32">
                <MinimalSelect
                  value={selectedSection}
                  onChange={setSelectedSection}
                  label="Section"
                  options={['A', 'B', 'C', 'D'].map((s) => ({ value: s, label: `Section ${s}` }))}
                />
              </div>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Attendance Date"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs font-semibold outline-none"
              />
              <span
                className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase ${
                  registerStatus === 'SUBMITTED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {registerStatus}
              </span>
            </div>

            {canEditAttendance && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => markAllAs('PRESENT')}
                  disabled={roster.length === 0}
                  className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-bold hover:bg-black/5 disabled:opacity-50"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={() => markAllAs('ABSENT')}
                  disabled={roster.length === 0}
                  className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-bold hover:bg-black/5 disabled:opacity-50"
                >
                  Mark All Absent
                </button>
                <button
                  type="button"
                  onClick={handleSaveDailyAttendance}
                  disabled={saving || roster.length === 0}
                  className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold hover:bg-navy-hover disabled:opacity-50"
                >
                  {saving ? 'Saving Register...' : 'Save Daily Attendance'}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Roster Strength</div>
              <div className="text-lg font-extrabold">{dailyCounts.total}</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200/70 p-3">
              <div className="font-mono text-[10px] uppercase text-emerald-700">Present</div>
              <div className="text-lg font-extrabold text-emerald-800">{dailyCounts.present}</div>
            </div>
            <div className="rounded-2xl bg-rose-50 border border-rose-200/70 p-3">
              <div className="font-mono text-[10px] uppercase text-rose-700">Absent</div>
              <div className="text-lg font-extrabold text-rose-800">{dailyCounts.absent}</div>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200/70 p-3">
              <div className="font-mono text-[10px] uppercase text-amber-700">Leave</div>
              <div className="text-lg font-extrabold text-amber-800">{dailyCounts.leave}</div>
            </div>
            <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Turnout Rate</div>
              <div className="text-lg font-extrabold">{dailyCounts.rate}%</div>
            </div>
          </div>

          {loadingRoster ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">Loading class attendance sheet...</div>
          ) : roster.length === 0 ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">
              No active students enrolled in {selectedClass} Section {selectedSection}.
            </div>
          ) : (
            <div className="space-y-2">
              {roster.map((s, idx) => {
                const sid = String(s.studentId || s._id || idx);
                const cur = (marks[sid] || 'PRESENT').toUpperCase();
                return (
                  <div
                    key={sid}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-tint border border-black/5 px-4 py-3 text-xs"
                  >
                    <div className="min-w-[180px]">
                      <div className="font-bold text-sm">
                        {s.rollNo && s.rollNo !== '-' ? `#${s.rollNo} • ` : ''}
                        {s.fullName || 'Student'}
                      </div>
                      <div className="font-mono text-[10.5px] text-brand-dark/55">
                        {s.admissionNo || 'N/A'}
                      </div>
                    </div>

                    <div className="flex-1 min-w-[160px] max-w-xs">
                      <input
                        disabled={!canEditAttendance}
                        value={remarksMap[sid] || ''}
                        onChange={(e) =>
                          setRemarksMap((prev) => ({ ...prev, [sid]: e.target.value }))
                        }
                        placeholder="Optional remark / leave note..."
                        className="w-full rounded-full bg-surface-card border border-black/10 px-3.5 py-1.5 text-[11px] outline-none disabled:opacity-60"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      {STUDENT_STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          disabled={!canEditAttendance}
                          onClick={() => setMarks((prev) => ({ ...prev, [sid]: opt.key }))}
                          className={`px-3.5 py-1.5 rounded-full font-bold text-[11px] border transition disabled:opacity-60 ${
                            cur === opt.key
                              ? opt.activeClass
                              : 'bg-surface-card border-black/10 text-brand-dark/75 hover:bg-black/5'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {domainMode === 'student' && studentTab === 'corrections' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Student Attendance Correction Requests</h3>
              <p className="text-brand-dark/60">
                Only authorised personnel can approve, reject, or apply attendance status corrections.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={correctionFilter}
                onChange={(e) => setCorrectionFilter(e.target.value)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-semibold outline-none"
              >
                <option value="ALL">All Requests</option>
                <option value="PENDING">Pending Review</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setModalError('');
                  setCorrForm({
                    studentId: safeStudents[0]?._id || '',
                    date: selectedDate,
                    requestedValue: 'PRESENT',
                    reason: '',
                  });
                  setCorrectionModalOpen(true);
                }}
                className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Correction Request</span>
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-brand-dark/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={corrSearch}
              onChange={(e) => setCorrSearch(e.target.value)}
              placeholder="Search student, request ID, class, or reason..."
              className="w-full rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 outline-none"
            />
          </div>

          {filteredCorrections.length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              No attendance correction requests match the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2.5 pr-3">ID &amp; Date</th>
                    <th className="py-2.5 px-3">Student &amp; Class</th>
                    <th className="py-2.5 px-3">Change</th>
                    <th className="py-2.5 px-3">Reason</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCorrections.map((c) => {
                    const isPending =
                      c.source === 'REQUEST' &&
                      ['SUBMITTED', 'UNDER_REVIEW'].includes(String(c.rawStatus || '').toUpperCase());
                    return (
                      <tr key={c.id} className="border-b border-black/5 hover:bg-surface-tint/60">
                        <td className="py-2.5 pr-3 font-mono">
                          <div className="font-bold">{c.id}</div>
                          <div className="text-[10px] text-brand-dark/55">{c.date}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold">{c.individual}</div>
                          <div className="text-[10.5px] text-brand-dark/55">{c.class}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          <span className="text-brand-dark/55">{c.originalValue}</span> →{' '}
                          <span className="font-bold text-brand-dark">{c.requestedChange}</span>
                        </td>
                        <td className="py-2.5 px-3 max-w-xs">{c.reason}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-bold ${
                              c.rawStatus === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.rawStatus === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right space-x-1.5 whitespace-nowrap">
                          {isPending && canEditAttendance ? (
                            <>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleReviewCorrection(c, 'APPROVED')}
                                className="rounded-full bg-emerald-600 text-white px-3 py-1 font-bold text-[10.5px] disabled:opacity-50"
                              >
                                Approve &amp; Apply
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleReviewCorrection(c, 'REJECTED')}
                                className="rounded-full bg-rose-600 text-white px-3 py-1 font-bold text-[10.5px] disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </>
                          ) : (
                            <span className="font-mono text-[10px] text-brand-dark/50">
                              {c.authorizedBy}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {domainMode === 'student' && studentTab === 'monthly' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Report Month"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-semibold outline-none"
              />
              <select
                value={reportClassFilter}
                onChange={(e) => setReportClassFilter(e.target.value)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-semibold outline-none"
              >
                <option value="ALL">All Classes</option>
                {CLASS_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={reportSectionFilter}
                onChange={(e) => setReportSectionFilter(e.target.value)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-semibold outline-none"
              >
                <option value="ALL">All Sections</option>
                {['A', 'B', 'C', 'D'].map((s) => (
                  <option key={s} value={s}>
                    Section {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={exportMonthlyCsv}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold"
              >
                Print Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-surface-tint p-3.5 border border-black/5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Working Days Recorded</div>
              <div className="text-xl font-extrabold mt-0.5">{monthlyReport?.workingDays ?? 0}</div>
            </div>
            <div className="rounded-2xl bg-surface-tint p-3.5 border border-black/5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Monthly Turnout</div>
              <div className="text-xl font-extrabold mt-0.5 text-emerald-700">
                {monthlyReport?.studentMonthlyTurnout !== null && monthlyReport?.studentMonthlyTurnout !== undefined
                  ? `${monthlyReport.studentMonthlyTurnout}%`
                  : 'N/A'}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-tint p-3.5 border border-black/5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">100% Attendance</div>
              <div className="text-xl font-extrabold mt-0.5">{monthlyReport?.fullAttendanceStudents ?? 0}</div>
            </div>
            <div className="rounded-2xl bg-surface-tint p-3.5 border border-black/5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Low Attendance (&lt;75%)</div>
              <div className="text-xl font-extrabold mt-0.5 text-rose-700">
                {monthlyReport?.condonationRiskCount ?? 0}
              </div>
            </div>
          </div>

          {loadingMonthly ? (
            <div className="py-10 text-center text-brand-dark/55">Generating monthly attendance report...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2.5 pr-3">Student</th>
                    <th className="py-2.5 px-3">Adm No</th>
                    <th className="py-2.5 px-3">Class &amp; Sec</th>
                    <th className="py-2.5 px-3">Present</th>
                    <th className="py-2.5 px-3">Absent</th>
                    <th className="py-2.5 px-3">Leave</th>
                    <th className="py-2.5 px-3">Marked Days</th>
                    <th className="py-2.5 pl-3 text-right">Monthly %</th>
                  </tr>
                </thead>
                <tbody>
                  {(monthlyReport?.studentRows || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-brand-dark/55">
                        No students or attendance records found for {selectedMonth}.
                      </td>
                    </tr>
                  ) : (
                    (monthlyReport?.studentRows || []).map((r) => (
                      <tr key={r.studentId} className="border-b border-black/5 hover:bg-surface-tint/60">
                        <td className="py-2.5 pr-3 font-bold">
                          {r.rollNo && r.rollNo !== '-' ? `#${r.rollNo} • ` : ''}
                          {r.fullName}
                        </td>
                        <td className="py-2.5 px-3 font-mono">{r.admissionNo}</td>
                        <td className="py-2.5 px-3 font-semibold">
                          {formatClassLabel(r.class)} - {r.section}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-emerald-700">{r.presentDays}</td>
                        <td className="py-2.5 px-3 font-bold text-rose-700">{r.absentDays}</td>
                        <td className="py-2.5 px-3 font-bold text-amber-700">{r.leaveDays}</td>
                        <td className="py-2.5 px-3 font-mono">{r.markedDays}</td>
                        <td className="py-2.5 pl-3 text-right font-extrabold">
                          {r.attendancePercentage !== null && r.attendancePercentage !== undefined
                            ? `${r.attendancePercentage}%`
                            : 'Not Marked'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================
          DOMAIN 2: STAFF ATTENDANCE
      ================================================= */}
      {domainMode === 'staff' && staffTab === 'daily' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={staffDate}
                onChange={(e) => setStaffDate(e.target.value)}
                aria-label="Staff Attendance Date"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-semibold outline-none"
              />
              <select
                value={staffDeptFilter}
                onChange={(e) => setStaffDeptFilter(e.target.value)}
                aria-label="Department Filter"
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
              >
                <option value="ALL">All Departments</option>
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {canEditAttendance && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => markAllStaffAs('PRESENT')}
                  disabled={staffRoster.length === 0}
                  className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-bold hover:bg-black/5 disabled:opacity-50"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={handleSaveStaffAttendance}
                  disabled={saving || staffRoster.length === 0}
                  className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold hover:bg-navy-hover disabled:opacity-50"
                >
                  {saving ? 'Saving Staff Sheet...' : 'Save Staff Attendance'}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
            <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Total Staff</div>
              <div className="text-lg font-extrabold">{staffDailyCounts.total}</div>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200/70 p-3">
              <div className="font-mono text-[10px] uppercase text-emerald-700">Present</div>
              <div className="text-lg font-extrabold text-emerald-800">{staffDailyCounts.present}</div>
            </div>
            <div className="rounded-2xl bg-orange-50 border border-orange-200/70 p-3">
              <div className="font-mono text-[10px] uppercase text-orange-700">Late Arrivals</div>
              <div className="text-lg font-extrabold text-orange-800">{staffDailyCounts.late}</div>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200/70 p-3">
              <div className="font-mono text-[10px] uppercase text-amber-700">On Leave</div>
              <div className="text-lg font-extrabold text-amber-800">{staffDailyCounts.leave}</div>
            </div>
            <div className="rounded-2xl bg-rose-50 border border-rose-200/70 p-3">
              <div className="font-mono text-[10px] uppercase text-rose-700">Absent</div>
              <div className="text-lg font-extrabold text-rose-800">{staffDailyCounts.absent}</div>
            </div>
            <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Turnout %</div>
              <div className="text-lg font-extrabold">{staffDailyCounts.rate}%</div>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-brand-dark/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={staffSearch}
              onChange={(e) => setStaffSearch(e.target.value)}
              placeholder="Search employee name, Employee ID (EMP...), department, or designation..."
              className="w-full rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 text-xs outline-none"
            />
          </div>

          {loadingStaffRoster ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">Loading staff daily register...</div>
          ) : filteredStaffRoster.length === 0 ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">
              No active employees match the current filter.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredStaffRoster.map((emp, idx) => {
                const tid = String(emp.teacherId || emp._id || idx);
                const cur = (staffMarks[tid] || 'PRESENT').toUpperCase();
                const checkIn = staffCheckIns[tid] || '08:30';
                const lateMins = computeClientLateMinutes(checkIn, '08:45');

                return (
                  <div
                    key={tid}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-tint border border-black/5 px-4 py-3 text-xs"
                  >
                    <div className="min-w-[200px]">
                      <div className="font-bold text-sm">
                        {emp.fullName}{' '}
                        <span className="font-mono text-[10.5px] font-semibold text-brand-accent">
                          ({emp.employeeId || 'EMP'})
                        </span>
                      </div>
                      <div className="font-mono text-[10.5px] text-brand-dark/55">
                        {emp.designation || 'Teacher'} • {emp.department || 'General'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="font-mono text-[10px] text-brand-dark/55">In:</label>
                      <input
                        type="time"
                        disabled={!canEditAttendance}
                        value={checkIn}
                        onChange={(e) => handleStaffCheckInChange(tid, e.target.value)}
                        className="rounded-full bg-surface-card border border-black/10 px-2.5 py-1 text-[11px] font-mono outline-none disabled:opacity-60"
                      />
                      {lateMins > 0 && (
                        <span className="rounded-full bg-orange-100 text-orange-800 px-2 py-0.5 font-mono text-[9.5px] font-bold">
                          +{lateMins}m late
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-[140px] max-w-xs">
                      <input
                        disabled={!canEditAttendance}
                        value={staffRemarks[tid] || ''}
                        onChange={(e) =>
                          setStaffRemarks((prev) => ({ ...prev, [tid]: e.target.value }))
                        }
                        placeholder="Remark / leave reason..."
                        className="w-full rounded-full bg-surface-card border border-black/10 px-3 py-1 text-[11px] outline-none disabled:opacity-60"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {STAFF_STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          disabled={!canEditAttendance}
                          onClick={() => setStaffMarks((prev) => ({ ...prev, [tid]: opt.key }))}
                          className={`px-2.5 py-1 rounded-full font-bold text-[10.5px] border transition disabled:opacity-60 ${
                            cur === opt.key
                              ? opt.activeClass
                              : 'bg-surface-card border-black/10 text-brand-dark/75 hover:bg-black/5'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STAFF TAB 2 & 3: ATTENDANCE HISTORY & LATE ARRIVAL RECORDS */}
      {domainMode === 'staff' && (staffTab === 'history' || staffTab === 'late') && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">
                {staffTab === 'late' ? 'Staff Late Arrival Records' : 'Employee Attendance History & Audit Log'}
              </h3>
              <p className="text-brand-dark/60">
                {staffTab === 'late'
                  ? 'Track employees checking in after campus cutoff (08:45) with late duration and authorised waivers.'
                  : 'Inspect historical daily attendance logs across faculty and non-teaching staff. Only authorised officers can edit past records.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={staffFromDate}
                onChange={(e) => setStaffFromDate(e.target.value)}
                aria-label="From Date"
                className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-semibold outline-none"
              />
              <input
                type="date"
                value={staffToDate}
                onChange={(e) => setStaffToDate(e.target.value)}
                aria-label="To Date"
                className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-semibold outline-none"
              />
              <select
                value={staffDeptFilter}
                onChange={(e) => setStaffDeptFilter(e.target.value)}
                className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-semibold outline-none"
              >
                <option value="ALL">All Departments</option>
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              {staffTab === 'history' && (
                <select
                  value={staffStatusFilter}
                  onChange={(e) => setStaffStatusFilter(e.target.value)}
                  className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-semibold outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PRESENT">Present</option>
                  <option value="LATE">Late</option>
                  <option value="LEAVE">Leave</option>
                  <option value="HALF_DAY">Half Day</option>
                  <option value="ABSENT">Absent</option>
                </select>
              )}
            </div>
          </div>

          {loadingStaffHistory ? (
            <div className="py-10 text-center text-brand-dark/55">Loading staff attendance logs...</div>
          ) : staffHistory.length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              {staffTab === 'late'
                ? 'No late arrival records found for the selected filter.'
                : 'No historical staff attendance records found.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Check-In</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Late Mins</th>
                    <th className="py-2.5 px-3">Remarks / Audit</th>
                    <th className="py-2.5 pl-3 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody>
                  {staffHistory.map((r) => (
                    <tr key={r._id} className="border-b border-black/5 hover:bg-surface-tint/60">
                      <td className="py-2.5 pr-3 font-mono">{r.dateStr}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold">{r.fullName}</div>
                        <div className="font-mono text-[10px] text-brand-dark/55">{r.employeeId}</div>
                      </td>
                      <td className="py-2.5 px-3">{r.department}</td>
                      <td className="py-2.5 px-3 font-mono">{r.checkInTime || '—'}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-bold ${
                            r.status === 'PRESENT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.status === 'LATE'
                              ? 'bg-orange-100 text-orange-800'
                              : r.status === 'LEAVE'
                              ? 'bg-amber-100 text-amber-800'
                              : r.status === 'HALF_DAY'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-orange-700">
                        {r.lateMinutes > 0 ? `${r.lateMinutes} mins` : '—'}
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        <div>{r.remarks || '—'}</div>
                        {r.correctionCount > 0 && (
                          <div className="font-mono text-[9.5px] text-brand-accent">
                            {r.correctionCount} correction(s) logged
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        {canEditAttendance && (
                          <button
                            type="button"
                            onClick={() => openEditStaffModal(r)}
                            className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold text-[10.5px] inline-flex items-center gap-1 hover:bg-black/5"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Correct</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STAFF TAB 4: MONTHLY STAFF ATTENDANCE REPORTS */}
      {domainMode === 'staff' && staffTab === 'monthly' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={staffMonth}
                onChange={(e) => setStaffMonth(e.target.value)}
                aria-label="Staff Report Month"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-semibold outline-none"
              />
              <select
                value={staffDeptFilter}
                onChange={(e) => setStaffDeptFilter(e.target.value)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-semibold outline-none"
              >
                <option value="ALL">All Departments</option>
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={exportStaffMonthlyCsv}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold"
              >
                Print Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-surface-tint p-3.5 border border-black/5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Staff Working Days</div>
              <div className="text-xl font-extrabold mt-0.5">{staffMonthlyReport?.workingDays ?? 0}</div>
            </div>
            <div className="rounded-2xl bg-surface-tint p-3.5 border border-black/5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Staff Monthly Turnout</div>
              <div className="text-xl font-extrabold mt-0.5 text-emerald-700">
                {staffMonthlyReport?.staffMonthlyTurnout !== null &&
                staffMonthlyReport?.staffMonthlyTurnout !== undefined
                  ? `${staffMonthlyReport.staffMonthlyTurnout}%`
                  : 'N/A'}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-tint p-3.5 border border-black/5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Total Late Arrivals</div>
              <div className="text-xl font-extrabold mt-0.5 text-orange-700">
                {staffMonthlyReport?.totalLateArrivals ?? 0}
              </div>
            </div>
            <div className="rounded-2xl bg-surface-tint p-3.5 border border-black/5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55">Total Leaves Taken</div>
              <div className="text-xl font-extrabold mt-0.5 text-amber-700">
                {staffMonthlyReport?.totalLeaves ?? 0}
              </div>
            </div>
          </div>

          {loadingStaffMonthly ? (
            <div className="py-10 text-center text-brand-dark/55">Generating monthly staff report...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2.5 pr-3">Employee</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Present</th>
                    <th className="py-2.5 px-3">Late</th>
                    <th className="py-2.5 px-3">Leave</th>
                    <th className="py-2.5 px-3">Absent</th>
                    <th className="py-2.5 px-3">Late Mins</th>
                    <th className="py-2.5 px-3">Marked Days</th>
                    <th className="py-2.5 pl-3 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody>
                  {(staffMonthlyReport?.rows || []).length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-brand-dark/55">
                        No staff attendance records found for {staffMonth}.
                      </td>
                    </tr>
                  ) : (
                    (staffMonthlyReport?.rows || []).map((r) => (
                      <tr key={r.teacherId} className="border-b border-black/5 hover:bg-surface-tint/60">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold">{r.fullName}</div>
                          <div className="font-mono text-[10px] text-brand-dark/55">{r.employeeId}</div>
                        </td>
                        <td className="py-2.5 px-3">{r.department}</td>
                        <td className="py-2.5 px-3 font-bold text-emerald-700">{r.presentDays}</td>
                        <td className="py-2.5 px-3 font-bold text-orange-700">{r.lateDays}</td>
                        <td className="py-2.5 px-3 font-bold text-amber-700">{r.leaveDays}</td>
                        <td className="py-2.5 px-3 font-bold text-rose-700">{r.absentDays}</td>
                        <td className="py-2.5 px-3 font-mono">{r.totalLateMinutes}m</td>
                        <td className="py-2.5 px-3 font-mono">{r.markedDays}</td>
                        <td className="py-2.5 pl-3 text-right font-extrabold">
                          {r.attendancePercentage !== null && r.attendancePercentage !== undefined
                            ? `${r.attendancePercentage}%`
                            : 'Not Marked'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================
          DOMAIN 3: SUB SUPER ADMIN IRREGULARITIES & AUDIT
      ================================================= */}
      {domainMode === 'oversight' && isExecutiveSupervisor && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'LOW ATTENDANCE (<75%)', val: oversight?.summary?.studentIrregularitiesCount ?? 0, sub: 'Students flagged in 30d window' },
              { label: 'UNMARKED REGISTERS TODAY', val: oversight?.summary?.unmarkedRegistersCount ?? 0, sub: 'Active sections missing register' },
              { label: 'STAFF IRREGULARITIES', val: oversight?.summary?.staffIrregularitiesCount ?? 0, sub: 'Repeated late/absent patterns' },
              { label: 'AUDIT LOG EVENTS', val: oversight?.summary?.auditEventsCount ?? 0, sub: `${oversight?.summary?.pendingCorrectionsCount ?? 0} pending corrections` },
            ].map((k) => (
              <div key={k.label} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-4">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">{k.label}</div>
                <div className="text-2xl font-bold font-mono mt-1">{k.val}</div>
                <div className="text-[11px] text-brand-dark/60 mt-0.5">{k.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3">
              <h3 className="text-sm font-bold">Student Attendance Irregularities (&lt; 75% or &ge; 3 Absences)</h3>
              {(!oversight?.studentIrregularities || oversight.studentIrregularities.length === 0) ? (
                <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
                  No chronic student attendance irregularities detected in the 30-day window.
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {oversight.studentIrregularities.map((stu) => (
                    <div key={stu.studentId} className="rounded-2xl bg-rose-50/70 border border-rose-200 px-4 py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold">{stu.fullName} ({stu.admissionNo})</div>
                        <div className="text-[11px] text-brand-dark/65">
                          {formatClassLabel(stu.className)}-{stu.section} • {stu.absentDays} absent / {stu.totalDays} days
                        </div>
                      </div>
                      <span className="rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                        {stu.attendanceRate}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3">
              <h3 className="text-sm font-bold">Unmarked Daily Class Registers &amp; Staff Irregularities</h3>
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                <div>
                  <div className="font-mono text-[10px] uppercase text-brand-dark/55 mb-1.5">Unmarked Sections Today</div>
                  {(!oversight?.unmarkedRegistersToday || oversight.unmarkedRegistersToday.length === 0) ? (
                    <div className="rounded-xl bg-surface-tint px-3 py-2 text-brand-dark/60">
                      All active sections have registers submitted today.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {oversight.unmarkedRegistersToday.map((u, idx) => (
                        <span key={`${u.className}-${u.section}-${idx}`} className="rounded-full bg-amber-100 text-amber-900 px-3 py-1 font-mono text-[10px] font-bold">
                          {formatClassLabel(u.className)}-{u.section}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase text-brand-dark/55 mb-1.5">Frequent Staff Late / Absence Patterns (30d)</div>
                  {(!oversight?.staffIrregularities || oversight.staffIrregularities.length === 0) ? (
                    <div className="rounded-xl bg-surface-tint px-3 py-2 text-brand-dark/60">
                      No staff irregularity patterns flagged.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {oversight.staffIrregularities.map((st, idx) => (
                        <div key={st.teacherId || idx} className="rounded-xl bg-surface-tint px-3 py-2 flex items-center justify-between">
                          <div>
                            <div className="font-bold">{st.fullName} ({st.employeeId})</div>
                            <div className="text-[10.5px] text-brand-dark/60">{st.department}</div>
                          </div>
                          <span className="font-mono text-[10px] font-bold text-orange-800">
                            {st.lateCount} late ({st.totalLateMinutes}m) • {st.absentCount} absent
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Attendance Audit History &amp; Edit Permission Policy</h3>
              <span className="font-mono text-[10px] text-brand-dark/55">
                Authorised Sub Admins with edit/approve rights: {oversight?.permissionPolicy?.authorizedSubAdmins?.length ?? 0}
              </span>
            </div>
            {(!oversight?.auditHistory || oversight.auditHistory.length === 0) ? (
              <div className="rounded-2xl bg-surface-tint px-4 py-5 text-center text-brand-dark/55">
                No attendance modification audit events logged yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {oversight.auditHistory.slice(0, 15).map((log, idx) => (
                  <div key={log._id || idx} className="rounded-2xl bg-surface-tint px-4 py-2.5 flex flex-wrap justify-between gap-2">
                    <div>
                      <div className="font-bold">{log.action} • {log.recordReference}</div>
                      <div className="text-[11px] text-brand-dark/65">
                        By {log.user} ({log.role}) — {log.reason}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-brand-dark/55 self-center">
                      {log.createdAt ? String(log.createdAt).slice(0, 10) : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: LOG STUDENT ATTENDANCE CORRECTION REQUEST */}
      <BottomSheetModal
        open={correctionModalOpen}
        onClose={() => setCorrectionModalOpen(false)}
        title="Submit Attendance Correction Request"
      >
        <form onSubmit={handleCreateCorrectionRequest} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <div>
            <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
              Student *
            </label>
            <select
              required
              value={corrForm.studentId}
              onChange={(e) => setCorrForm({ ...corrForm, studentId: e.target.value })}
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            >
              <option value="">— Select Student —</option>
              {safeStudents.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.fullName} ({s.admissionNo}) — {formatClassLabel(s.class)} {s.section || 'A'}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Attendance Date *
              </label>
              <input
                required
                type="date"
                value={corrForm.date}
                onChange={(e) => setCorrForm({ ...corrForm, date: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Requested Status *
              </label>
              <select
                value={corrForm.requestedValue}
                onChange={(e) => setCorrForm({ ...corrForm, requestedValue: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              >
                <option value="PRESENT">PRESENT</option>
                <option value="ABSENT">ABSENT</option>
                <option value="LEAVE">LEAVE</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
              Reason / Justification *
            </label>
            <input
              required
              value={corrForm.reason}
              onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })}
              placeholder="e.g. Medical leave letter submitted by parent"
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold hover:bg-navy-hover disabled:opacity-60"
          >
            {saving ? 'Submitting Request...' : 'Submit Correction Request'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: EDIT / CORRECT STAFF ATTENDANCE RECORD (AUTHORISED ONLY) */}
      <BottomSheetModal
        open={Boolean(editStaffTarget)}
        onClose={() => setEditStaffTarget(null)}
        title="Correct Staff Attendance Record"
        subtitle={
          editStaffTarget
            ? `${editStaffTarget.fullName} (${editStaffTarget.employeeId}) • ${editStaffTarget.dateStr}`
            : ''
        }
      >
        <form onSubmit={handleSaveStaffCorrection} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Status *
              </label>
              <select
                value={editStaffForm.status}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, status: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none"
              >
                <option value="PRESENT">PRESENT</option>
                <option value="LATE">LATE</option>
                <option value="LEAVE">LEAVE</option>
                <option value="HALF_DAY">HALF_DAY</option>
                <option value="ABSENT">ABSENT</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Check-In Time
              </label>
              <input
                type="time"
                value={editStaffForm.checkInTime}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, checkInTime: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Late Minutes
              </label>
              <input
                type="number"
                min={0}
                value={editStaffForm.lateMinutes}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, lateMinutes: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
              Authorised Correction Reason *
            </label>
            <input
              required
              value={editStaffForm.reason}
              onChange={(e) => setEditStaffForm({ ...editStaffForm, reason: e.target.value })}
              placeholder="e.g. Official morning duty / approved late waiver"
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
              Remarks
            </label>
            <input
              value={editStaffForm.remarks}
              onChange={(e) => setEditStaffForm({ ...editStaffForm, remarks: e.target.value })}
              placeholder="Optional note"
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold hover:bg-navy-hover disabled:opacity-60"
          >
            {saving ? 'Applying Correction...' : 'Save Authorised Correction'}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
}
