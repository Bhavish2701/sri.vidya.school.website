import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import MinimalSelect from '../MinimalSelect';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const COMMON_ROOMS = [
  'Room 101',
  'Room 102',
  'Room 103',
  'Room 201',
  'Room 202',
  'Room 203',
  'Science Lab',
  'Computer Lab',
  'Library',
  'Pre-Primary Hall',
];

export default function TimetableManagementSuite({
  user = null,
  classes = [],
  teachers = [],
  subjects = [],
  academicYears = [],
  onReload,
}) {
  const [subTab, setSubTab] = useState('class'); // 'class' | 'teacher' | 'rooms' | 'timings' | 'publish'

  const activeAcademicYear = useMemo(() => {
    const cur = (academicYears || []).find((y) => y.isCurrent);
    return cur?.name || '2026-2027';
  }, [academicYears]);

  const [selectedYear, setSelectedYear] = useState(activeAcademicYear);
  useEffect(() => {
    if (activeAcademicYear) setSelectedYear(activeAcademicYear);
  }, [activeAcademicYear]);

  // Overview & Timings
  const [overviewData, setOverviewData] = useState({ classes: [], periodTimings: [], teachers: [] });
  const [periodTimings, setPeriodTimings] = useState([]);
  const [loading, setLoading] = useState(false);

  // Class Timetable State
  const [selectedClass, setSelectedClass] = useState('Class 10');
  const [selectedSection, setSelectedSection] = useState('A');
  const [classSchedule, setClassSchedule] = useState({
    schedule: [],
    publicationStatus: 'EMPTY',
    totalPeriods: 0,
    publishedCount: 0,
    draftCount: 0,
  });

  // Teacher Timetable State
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [teacherSchedule, setTeacherSchedule] = useState({
    schedule: [],
    totalWeeklyPeriods: 0,
    classesCovered: [],
    subjectsTaught: [],
  });

  // Classroom Allocation State
  const [roomDayFilter, setRoomDayFilter] = useState('ALL');
  const [roomsData, setRoomsData] = useState({ rooms: [] });

  // Conflicts State
  const [conflictsData, setConflictsData] = useState({
    totalSlotsScanned: 0,
    totalConflicts: 0,
    conflicts: [],
  });

  // Slot Modal (Assign / Edit Period)
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [slotForm, setSlotForm] = useState({
    className: 'Class 10',
    section: 'A',
    day: 'Monday',
    periodNumber: 1,
    periodName: 'Period 1',
    startTime: '08:45',
    endTime: '09:30',
    subject: '',
    teacherId: '',
    teacher: '',
    room: 'Room 201',
    isBreak: false,
  });
  const [conflictCheckResult, setConflictCheckResult] = useState(null);

  const [banner, setBanner] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [ttOversight, setTtOversight] = useState(null);
  const [loadingOversight, setLoadingOversight] = useState(false);

  const userRole = String(user?.role || '').toUpperCase();
  const isExecutiveSupervisor = [
    'SUPER_ADMIN',
    'PLATFORM_ADMIN',
    'PRINCIPAL',
    'VICE_PRINCIPAL',
    'SUB_SUPER_ADMIN',
  ].includes(userRole);
  const canPublishTimetable = ttOversight ? Boolean(ttOversight.canPublishTimetable) : true;

  async function loadTimetableOversight() {
    if (!isExecutiveSupervisor) return;
    setLoadingOversight(true);
    try {
      const res = await api.getSubSuperAdminTimetableOversight(selectedYear || 'ALL');
      setTtOversight(res?.data || null);
    } catch {
      setTtOversight(null);
    } finally {
      setLoadingOversight(false);
    }
  }

  useEffect(() => {
    if (subTab === 'publish' && isExecutiveSupervisor) {
      loadTimetableOversight();
    }
  }, [subTab, selectedYear, isExecutiveSupervisor]);

  const safeTeachers = useMemo(() => {
    const base = Array.isArray(teachers) && teachers.length > 0 ? teachers : overviewData.teachers || [];
    return [...base].sort((a, b) => String(a.fullName || '').localeCompare(String(b.fullName || '')));
  }, [teachers, overviewData.teachers]);

  const safeSubjects = Array.isArray(subjects) ? subjects : [];

  useEffect(() => {
    if (!selectedTeacherId && safeTeachers.length > 0) {
      setSelectedTeacherId(safeTeachers[0]._id || safeTeachers[0].fullName);
    }
  }, [safeTeachers, selectedTeacherId]);

  async function loadOverviewAndTimings() {
    setLoading(true);
    try {
      const [ovRes, timRes] = await Promise.allSettled([
        api.getTimetable(selectedYear),
        api.getPeriodTimings(selectedYear, 'ALL'),
      ]);
      if (ovRes.status === 'fulfilled') {
        const d = ovRes.value?.data || ovRes.value;
        if (d && typeof d === 'object') {
          setOverviewData({
            classes: Array.isArray(d.classes) ? d.classes : [],
            periodTimings: Array.isArray(d.periodTimings) ? d.periodTimings : [],
            teachers: Array.isArray(d.teachers) ? d.teachers : [],
          });
        }
      }
      if (timRes.status === 'fulfilled') {
        const pList = timRes.value?.data?.periods || timRes.value?.periods || [];
        if (Array.isArray(pList)) setPeriodTimings(pList);
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadClassSchedule() {
    try {
      const res = await api.getClassTimetable(normalizeClassForApi(selectedClass), selectedSection, selectedYear);
      const d = res?.data || res;
      if (d) {
        setClassSchedule({
          schedule: Array.isArray(d.schedule) ? d.schedule : [],
          publicationStatus: d.publicationStatus || 'EMPTY',
          totalPeriods: d.totalPeriods || 0,
          publishedCount: d.publishedCount || 0,
          draftCount: d.draftCount || 0,
          publishedAt: d.publishedAt || null,
        });
      }
    } catch {}
  }

  async function loadTeacherSchedule() {
    if (!selectedTeacherId) return;
    try {
      const res = await api.getTeacherTimetableByRef(selectedTeacherId, selectedYear);
      const d = res?.data || res;
      if (d) {
        setTeacherSchedule({
          schedule: Array.isArray(d.schedule) ? d.schedule : [],
          totalWeeklyPeriods: d.totalWeeklyPeriods || 0,
          classesCovered: d.classesCovered || [],
          subjectsTaught: d.subjectsTaught || [],
        });
      }
    } catch {}
  }

  async function loadRoomAllocations() {
    try {
      const res = await api.getRoomAllocations(selectedYear, roomDayFilter);
      const d = res?.data || res;
      setRoomsData({ rooms: Array.isArray(d?.rooms) ? d.rooms : [] });
    } catch {}
  }

  async function loadConflicts() {
    try {
      const res = await api.scanTimetableConflicts(selectedYear);
      const d = res?.data || res;
      setConflictsData({
        totalSlotsScanned: d?.totalSlotsScanned || 0,
        totalConflicts: d?.totalConflicts || 0,
        conflicts: Array.isArray(d?.conflicts) ? d.conflicts : [],
      });
    } catch {}
  }

  useEffect(() => {
    loadOverviewAndTimings();
  }, [selectedYear]);

  useEffect(() => {
    if (subTab === 'class') loadClassSchedule();
    if (subTab === 'teacher') loadTeacherSchedule();
    if (subTab === 'rooms') loadRoomAllocations();
    if (subTab === 'publish') {
      loadOverviewAndTimings();
      loadConflicts();
    }
  }, [subTab, selectedYear, selectedClass, selectedSection, selectedTeacherId, roomDayFilter]);

  const instructionPeriods = useMemo(() => {
    if (periodTimings.length > 0) return periodTimings;
    return [
      { periodNumber: 1, periodName: 'Period 1', startTime: '08:45', endTime: '09:30', isBreak: false },
      { periodNumber: 2, periodName: 'Period 2', startTime: '09:30', endTime: '10:15', isBreak: false },
      { periodNumber: 3, periodName: 'Morning Break', startTime: '10:15', endTime: '10:30', isBreak: true },
      { periodNumber: 4, periodName: 'Period 3', startTime: '10:30', endTime: '11:15', isBreak: false },
      { periodNumber: 5, periodName: 'Period 4', startTime: '11:15', endTime: '12:00', isBreak: false },
      { periodNumber: 6, periodName: 'Lunch Break', startTime: '12:00', endTime: '12:45', isBreak: true },
      { periodNumber: 7, periodName: 'Period 5', startTime: '12:45', endTime: '13:30', isBreak: false },
      { periodNumber: 8, periodName: 'Period 6', startTime: '13:30', endTime: '14:15', isBreak: false },
      { periodNumber: 9, periodName: 'Period 7', startTime: '14:15', endTime: '15:00', isBreak: false },
      { periodNumber: 10, periodName: 'Period 8', startTime: '15:00', endTime: '15:45', isBreak: false },
    ];
  }, [periodTimings]);

  function openAssignModalForCell(day, periodObj, existing = null) {
    setModalError('');
    setConflictCheckResult(null);
    setEditingSlot(existing);
    if (existing) {
      setSlotForm({
        className: formatClassLabel(existing.className?.replace(/-[A-Z]$/, '') || selectedClass),
        section: existing.section || selectedSection,
        day: existing.day,
        periodNumber: existing.periodNumber,
        periodName: existing.periodName,
        startTime: existing.startTime,
        endTime: existing.endTime,
        subject: existing.subject || '',
        teacherId: existing.teacherId?._id || existing.teacherId || '',
        teacher: existing.teacher || '',
        room: existing.room || 'Room 101',
        isBreak: Boolean(existing.isBreak),
      });
    } else {
      const defaultTeacher = safeTeachers[0];
      const matchingClass = (overviewData.classes || []).find(
        (c) => normalizeClassForApi(c.class) === normalizeClassForApi(selectedClass) && c.section === selectedSection
      );
      setSlotForm({
        className: selectedClass,
        section: selectedSection,
        day,
        periodNumber: periodObj.periodNumber,
        periodName: periodObj.periodName,
        startTime: periodObj.startTime,
        endTime: periodObj.endTime,
        subject: periodObj.isBreak ? periodObj.periodName : (safeSubjects[0]?.name || 'Mathematics'),
        teacherId: periodObj.isBreak ? '' : (defaultTeacher?._id || ''),
        teacher: periodObj.isBreak ? 'All Staff' : (defaultTeacher?.fullName || ''),
        room: matchingClass?.room && matchingClass.room !== 'Room TBD' ? matchingClass.room : 'Room 101',
        isBreak: Boolean(periodObj.isBreak),
      });
    }
    setSlotModalOpen(true);
  }

  function handleSlotTeacherChange(teacherId) {
    const t = safeTeachers.find((x) => x._id === teacherId);
    setSlotForm((prev) => ({
      ...prev,
      teacherId,
      teacher: t ? t.fullName : prev.teacher,
    }));
    setConflictCheckResult(null);
  }

  async function runLiveConflictCheck() {
    setConflictCheckResult(null);
    setModalError('');
    try {
      const res = await api.validateTimetableConflict({
        className: normalizeClassForApi(slotForm.className),
        section: slotForm.section,
        day: slotForm.day,
        periodNumber: slotForm.periodNumber,
        startTime: slotForm.startTime,
        endTime: slotForm.endTime,
        teacher: slotForm.teacher,
        teacherId: slotForm.teacherId || undefined,
        room: slotForm.room,
        academicYear: selectedYear,
        isBreak: slotForm.isBreak,
        excludeId: editingSlot?._id || undefined,
      });
      setConflictCheckResult({
        ok: true,
        message: res?.message || 'No teacher, classroom, or period timing conflict detected.',
      });
    } catch (err) {
      setConflictCheckResult({
        ok: false,
        message: err.message || 'Scheduling conflict detected.',
      });
    }
  }

  async function handleSaveSlot(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const payload = {
        ...slotForm,
        className: normalizeClassForApi(slotForm.className),
        academicYear: selectedYear,
      };
      if (editingSlot?._id) {
        await api.updateTimetableSlot(editingSlot._id, payload);
        setBanner({ type: 'success', text: `Updated ${slotForm.day} ${slotForm.periodName} slot.` });
      } else {
        await api.createTimetableSlot(payload);
        setBanner({ type: 'success', text: `Assigned ${slotForm.subject} to ${slotForm.day} ${slotForm.periodName}.` });
      }
      setSlotModalOpen(false);
      await Promise.all([loadClassSchedule(), loadOverviewAndTimings(), loadConflicts()]);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not save period allocation (possible conflict).');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSlot(slotId) {
    if (!slotId) return;
    if (!window.confirm('Delete this timetable period slot?')) return;
    setSaving(true);
    try {
      await api.deleteTimetableSlot(slotId);
      setSlotModalOpen(false);
      setBanner({ type: 'success', text: 'Timetable slot removed cleanly.' });
      await Promise.all([loadClassSchedule(), loadOverviewAndTimings(), loadConflicts()]);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not delete timetable slot.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishAction(options) {
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.publishTimetable({
        academicYear: selectedYear,
        ...options,
      });
      const d = res?.data || res;
      setBanner({
        type: 'success',
        text: `${d.className === 'ALL_CLASSES' ? 'All class timetables' : d.className} set to ${d.publicationStatus} (${d.modifiedCount ?? d.matchedCount} slot(s) updated).`,
      });
      await Promise.all([loadClassSchedule(), loadOverviewAndTimings(), loadConflicts()]);
      onReload?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not publish timetable.' });
    } finally {
      setSaving(false);
    }
  }

  function updateTimingRow(idx, patch) {
    setPeriodTimings((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  function addTimingRow() {
    setPeriodTimings((prev) => {
      const nextNum = prev.length + 1;
      return [
        ...prev,
        {
          periodNumber: nextNum,
          periodName: `Period ${nextNum}`,
          startTime: '15:45',
          endTime: '16:30',
          isBreak: false,
          breakType: 'NONE',
        },
      ];
    });
  }

  async function handleSaveTimings(e) {
    e.preventDefault();
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      await api.savePeriodTimings({
        academicYear: selectedYear,
        wing: 'ALL',
        periods: periodTimings,
      });
      setBanner({ type: 'success', text: `Saved bell period timings for Academic Year ${selectedYear}.` });
      await loadOverviewAndTimings();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not update period timings.' });
    } finally {
      setSaving(false);
    }
  }

  const slotLookup = useMemo(() => {
    const map = new Map();
    for (const s of classSchedule.schedule || []) {
      map.set(`${s.day}::${s.periodNumber}`, s);
    }
    return map;
  }, [classSchedule.schedule]);

  const teacherLookup = useMemo(() => {
    const map = new Map();
    for (const s of teacherSchedule.schedule || []) {
      map.set(`${s.day}::${s.periodNumber}`, s);
    }
    return map;
  }, [teacherSchedule.schedule]);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                Timetable Management
              </h2>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700">
                AY {selectedYear}
              </span>
            </div>
            <p className="text-xs text-brand-dark/65 mt-0.5">
              Build Class &amp; Teacher timetables, configure Period Timings, allocate Classrooms, detect conflicts, and publish approved schedules.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Academic Year"
              className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
            >
              {(academicYears.length > 0 ? academicYears : [{ name: '2026-2027' }, { name: '2025-2026' }]).map((y) => (
                <option key={y.name} value={y.name}>
                  AY {y.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => openAssignModalForCell('Monday', instructionPeriods[0], null)}
              className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-navy-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Allocate Period Slot</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'class', label: 'Class Timetable', icon: Calendar },
            { key: 'teacher', label: 'Teacher Timetable', icon: UserCheck },
            { key: 'rooms', label: 'Classroom Allocation', icon: Building2 },
            { key: 'timings', label: 'Period Timings', icon: Clock },
            { key: 'publish', label: 'Conflicts & Publication', icon: Globe },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSubTab(t.key)}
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

      {/* TAB 1: CLASS TIMETABLE MATRIX */}
      {subTab === 'class' && (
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
              <span
                className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase ${
                  classSchedule.publicationStatus === 'PUBLISHED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : classSchedule.publicationStatus === 'EMPTY'
                    ? 'bg-neutral-200 text-neutral-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {classSchedule.publicationStatus} ({classSchedule.totalPeriods} slots)
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {classSchedule.totalPeriods > 0 && classSchedule.publicationStatus !== 'PUBLISHED' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    handlePublishAction({
                      className: normalizeClassForApi(selectedClass),
                      section: selectedSection,
                      status: 'PUBLISHED',
                    })
                  }
                  className="rounded-full bg-emerald-600 text-white px-4 py-2 text-xs font-bold hover:bg-emerald-700 disabled:opacity-60"
                >
                  Publish {selectedClass}-{selectedSection}
                </button>
              )}
              {classSchedule.publishedCount > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    handlePublishAction({
                      className: normalizeClassForApi(selectedClass),
                      section: selectedSection,
                      status: 'DRAFT',
                    })
                  }
                  className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold"
                >
                  Revert to Draft
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                  <th className="py-2.5 pr-3 w-36">Period &amp; Timing</th>
                  {DAYS.map((d) => (
                    <th key={d} className="py-2.5 px-2">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {instructionPeriods.map((p) => (
                  <tr key={p.periodNumber} className="border-b border-black/5">
                    <td className="py-2.5 pr-3 align-top">
                      <div className="font-bold">{p.periodName}</div>
                      <div className="font-mono text-[10px] text-brand-dark/55">
                        {p.startTime} – {p.endTime}
                      </div>
                      {p.isBreak && (
                        <span className="inline-block mt-0.5 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 font-mono text-[9px] font-bold">
                          BREAK
                        </span>
                      )}
                    </td>
                    {DAYS.map((day) => {
                      if (p.isBreak) {
                        return (
                          <td key={day} className="py-2 px-1.5 align-middle">
                            <div className="rounded-xl bg-amber-50/70 border border-amber-200/60 px-2.5 py-2 text-center font-mono text-[10px] text-amber-800">
                              {p.periodName}
                            </div>
                          </td>
                        );
                      }
                      const slot = slotLookup.get(`${day}::${p.periodNumber}`);
                      return (
                        <td key={day} className="py-2 px-1.5 align-top">
                          {slot ? (
                            <button
                              type="button"
                              onClick={() => openAssignModalForCell(day, p, slot)}
                              className="w-full text-left rounded-xl bg-surface-tint border border-black/10 p-2 hover:border-brand-dark transition space-y-0.5"
                            >
                              <div className="font-bold text-[11px] truncate">{slot.subject}</div>
                              <div className="text-[10px] text-brand-dark/70 truncate">{slot.teacher}</div>
                              <div className="font-mono text-[9.5px] text-brand-dark/50 flex items-center justify-between">
                                <span>{slot.room}</span>
                                <span
                                  className={
                                    slot.publicationStatus === 'PUBLISHED'
                                      ? 'text-emerald-700 font-bold'
                                      : 'text-amber-700 font-bold'
                                  }
                                >
                                  {slot.publicationStatus === 'PUBLISHED' ? 'PUB' : 'DFT'}
                                </span>
                              </div>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAssignModalForCell(day, p, null)}
                              className="w-full rounded-xl border border-dashed border-black/15 py-3 px-2 text-center font-mono text-[10px] text-brand-dark/45 hover:border-brand-dark hover:text-brand-dark transition"
                            >
                              + Assign
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: TEACHER TIMETABLE */}
      {subTab === 'teacher' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                aria-label="Select Teacher"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-semibold outline-none min-w-[260px]"
              >
                {safeTeachers.map((t) => (
                  <option key={t._id || t.fullName} value={t._id || t.fullName}>
                    {t.fullName} ({t.employeeId || 'EMP'}) — {t.department || t.specialization || 'Faculty'}
                  </option>
                ))}
              </select>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 font-mono text-[10.5px] font-bold text-emerald-800">
                {teacherSchedule.totalWeeklyPeriods} Weekly Period(s) •{' '}
                {(teacherSchedule.classesCovered || []).length} Class(es)
              </span>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold"
            >
              Print Teacher Schedule
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                  <th className="py-2.5 pr-3 w-36">Period</th>
                  {DAYS.map((d) => (
                    <th key={d} className="py-2.5 px-2">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {instructionPeriods
                  .filter((p) => !p.isBreak)
                  .map((p) => (
                    <tr key={p.periodNumber} className="border-b border-black/5">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold">{p.periodName}</div>
                        <div className="font-mono text-[10px] text-brand-dark/55">
                          {p.startTime} – {p.endTime}
                        </div>
                      </td>
                      {DAYS.map((day) => {
                        const slot = teacherLookup.get(`${day}::${p.periodNumber}`);
                        return (
                          <td key={day} className="py-2 px-1.5">
                            {slot ? (
                              <div className="rounded-xl bg-surface-tint border border-black/10 p-2 space-y-0.5">
                                <div className="font-bold text-[11px]">{slot.className}</div>
                                <div className="text-[10px] text-brand-dark/70">{slot.subject}</div>
                                <div className="font-mono text-[9.5px] text-brand-dark/50">{slot.room}</div>
                              </div>
                            ) : (
                              <div className="rounded-xl bg-neutral-50 border border-dashed border-black/10 py-2.5 text-center font-mono text-[10px] text-brand-dark/40">
                                Free Period
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CLASSROOM ALLOCATION */}
      {subTab === 'rooms' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Classroom Allocation Matrix</h3>
              <p className="text-brand-dark/60">
                Inspect room utilization across allocated periods and detect shared classroom bookings.
              </p>
            </div>
            <select
              value={roomDayFilter}
              onChange={(e) => setRoomDayFilter(e.target.value)}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-semibold outline-none"
            >
              <option value="ALL">All Days (Mon–Sat)</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {(roomsData.rooms || []).length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              No classrooms or scheduled room allocations found for AY {selectedYear}.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {roomsData.rooms.map((rm) => (
                <div key={rm.room} className="rounded-2xl bg-surface-tint border border-black/10 p-4 space-y-2.5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-extrabold text-sm">{rm.room}</div>
                      <div className="font-mono text-[10px] text-brand-dark/55">
                        {rm.classesUsing.length > 0 ? rm.classesUsing.join(', ') : 'No classes allocated'}
                      </div>
                    </div>
                    <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                      {rm.totalPeriodsAllocated} Slot(s)
                    </span>
                  </div>

                  {rm.slots.length > 0 && (
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {rm.slots.slice(0, 8).map((s) => (
                        <div
                          key={s._id}
                          className="rounded-xl bg-surface-card border border-black/5 px-2.5 py-1.5 flex items-center justify-between text-[10.5px]"
                        >
                          <span className="font-semibold">
                            {s.day.slice(0, 3)} P{s.periodNumber} ({s.startTime})
                          </span>
                          <span className="font-mono text-brand-dark/70">
                            {s.className} • {s.subject}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PERIOD TIMINGS CONFIGURATION */}
      {subTab === 'timings' && (
        <form
          onSubmit={handleSaveTimings}
          className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">School Period Timings Configuration</h3>
              <p className="text-brand-dark/60">
                Customize bell timings, morning/lunch break intervals, and instruction period durations for AY {selectedYear}.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={addTimingRow}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Period</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold disabled:opacity-60"
              >
                {saving ? 'Saving Bell Schedule...' : 'Save Period Timings'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 px-2">Period Name</th>
                  <th className="py-2 px-2">Start Time</th>
                  <th className="py-2 px-2">End Time</th>
                  <th className="py-2 px-2">Break Interval?</th>
                  <th className="py-2 pl-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody>
                {periodTimings.map((row, idx) => (
                  <tr key={idx} className="border-b border-black/5">
                    <td className="py-2 pr-3 font-mono font-bold">{row.periodNumber}</td>
                    <td className="py-2 px-2">
                      <input
                        required
                        value={row.periodName}
                        onChange={(e) => updateTimingRow(idx, { periodName: e.target.value })}
                        className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 w-full outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        required
                        type="time"
                        value={row.startTime}
                        onChange={(e) => updateTimingRow(idx, { startTime: e.target.value })}
                        className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-mono outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        required
                        type="time"
                        value={row.endTime}
                        onChange={(e) => updateTimingRow(idx, { endTime: e.target.value })}
                        className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-mono outline-none"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(row.isBreak)}
                          onChange={(e) => updateTimingRow(idx, { isBreak: e.target.checked })}
                        />
                        <span>Break / Recess</span>
                      </label>
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setPeriodTimings((prev) =>
                            prev
                              .filter((_, i) => i !== idx)
                              .map((r, i) => ({ ...r, periodNumber: i + 1 }))
                          )
                        }
                        className="w-7 h-7 rounded-full bg-surface-tint border border-red-200 text-red-600 inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      )}

      {/* TAB 5: CONFLICT DETECTION & TIMETABLE PUBLICATION */}
      {subTab === 'publish' && (
        <div className="space-y-4 text-xs">
          {/* Conflict Scanner Card */}
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Schedule Conflict Detection ({conflictsData.totalConflicts})</h3>
                <p className="text-brand-dark/60">
                  Scanned {conflictsData.totalSlotsScanned} active period slot(s) for Teacher or Classroom double-bookings.
                </p>
              </div>
              <button
                type="button"
                onClick={loadConflicts}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold"
              >
                Re-scan Conflicts
              </button>
            </div>

            {conflictsData.totalConflicts === 0 ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Zero scheduling conflicts detected across all teachers, classrooms, and periods. Ready for publication!</span>
              </div>
            ) : (
              <div className="space-y-2">
                {conflictsData.conflicts.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-rose-900 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold">
                        {c.conflictType} CONFLICT • {c.day} ({c.timeRange})
                      </div>
                      <div>{c.message}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Publication Control Table */}
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Timetable Publication &amp; Change Approval Dashboard</h3>
                <p className="text-brand-dark/60">
                  Only PUBLISHED timetables are visible to Teachers, Students, and Parents. Draft schedules require authorised publication.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isExecutiveSupervisor && (
                  <button
                    type="button"
                    onClick={loadTimetableOversight}
                    disabled={loadingOversight}
                    className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-bold inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingOversight ? 'animate-spin' : ''}`} />
                    <span>{loadingOversight ? 'Refreshing...' : 'Review Changes'}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving || conflictsData.totalConflicts > 0 || !canPublishTimetable}
                  onClick={() => handlePublishAction({ publishAll: true, status: 'PUBLISHED' })}
                  className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold hover:bg-navy-hover disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {!canPublishTimetable && <Lock className="w-3.5 h-3.5" />}
                  <span>{canPublishTimetable ? 'Publish All Clean Timetables' : 'Publish Permission Required'}</span>
                </button>
              </div>
            </div>

            {!canPublishTimetable && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-amber-900 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  Your profile does not currently hold Timetable Publish permission. Contact Super Admin / Principal to authorise publishing changes.
                </span>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2 pr-3">Class &amp; Section</th>
                    <th className="py-2 px-3">Wing &amp; Room</th>
                    <th className="py-2 px-3">Slots Configured</th>
                    <th className="py-2 px-3">Publication Status</th>
                    <th className="py-2 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(overviewData.classes || []).map((c) => (
                    <tr key={c.key} className="border-b border-black/5">
                      <td className="py-2.5 pr-3 font-bold">{c.key}</td>
                      <td className="py-2.5 px-3 text-brand-dark/65">
                        {c.wing} • {c.room}
                      </td>
                      <td className="py-2.5 px-3 font-mono">{c.totalSlots || 0}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-bold ${
                            c.publicationStatus === 'PUBLISHED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.publicationStatus === 'EMPTY'
                              ? 'bg-neutral-200 text-neutral-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.publicationStatus || 'EMPTY'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right space-x-1.5">
                        {c.totalSlots > 0 && c.publicationStatus !== 'PUBLISHED' && (
                          <button
                            type="button"
                            disabled={saving || !canPublishTimetable}
                            onClick={() =>
                              handlePublishAction({
                                className: c.class,
                                section: c.section,
                                status: 'PUBLISHED',
                              })
                            }
                            className="rounded-full bg-emerald-600 text-white px-3 py-1 font-bold text-[10.5px] disabled:opacity-45"
                          >
                            Publish
                          </button>
                        )}
                        {c.publishedSlots > 0 && (
                          <button
                            type="button"
                            disabled={saving || !canPublishTimetable}
                            onClick={() =>
                              handlePublishAction({
                                className: c.class,
                                section: c.section,
                                status: 'DRAFT',
                              })
                            }
                            className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold text-[10.5px] disabled:opacity-45"
                          >
                            Unpublish
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {isExecutiveSupervisor && ttOversight && (
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Recent Timetable Changes &amp; Substitutions Review</h3>
                <span className="font-mono text-[10px] text-brand-dark/55">
                  {ttOversight.summary?.publishedSlots ?? 0} published • {ttOversight.summary?.draftSlots ?? 0} draft slots • {ttOversight.summary?.recentSubstitutionsCount ?? 0} substitutions
                </span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-brand-dark/55">Recent Period Changes</div>
                  {(ttOversight.recentSlotChanges || []).slice(0, 6).map((ch) => (
                    <div key={ch.id} className="rounded-xl bg-surface-tint px-3 py-2 flex items-center justify-between">
                      <div>
                        <span className="font-bold">{ch.className} • {ch.day} P{ch.periodNumber}</span>
                        <div className="text-[11px] text-brand-dark/65">{ch.subject} • {ch.teacher} • {ch.room}</div>
                      </div>
                      <span className="rounded-full bg-surface-card border border-black/10 px-2 py-0.5 font-mono text-[9.5px] font-bold">
                        {ch.publicationStatus}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-brand-dark/55">Publication Audit &amp; Substitutions</div>
                  {(ttOversight.auditLogs || []).slice(0, 6).map((log, i) => (
                    <div key={log._id || i} className="rounded-xl bg-surface-tint px-3 py-2 flex items-center justify-between">
                      <div>
                        <div className="font-bold">{log.action} • {log.recordReference}</div>
                        <div className="text-[11px] text-brand-dark/65">By {log.user} ({log.role})</div>
                      </div>
                      <span className="font-mono text-[9.5px] text-brand-dark/55">
                        {log.createdAt ? String(log.createdAt).slice(0, 10) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: ASSIGN / EDIT TIMETABLE SLOT */}
      <BottomSheetModal
        open={slotModalOpen}
        onClose={() => setSlotModalOpen(false)}
        title={editingSlot ? 'Edit Timetable Period' : 'Allocate Timetable Period'}
        subtitle={`${slotForm.className} Sec ${slotForm.section} • ${slotForm.day} • ${slotForm.periodName}`}
      >
        <form onSubmit={handleSaveSlot} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}

          {conflictCheckResult ? (
            <div
              className={`rounded-2xl px-4 py-2.5 font-semibold border ${
                conflictCheckResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {conflictCheckResult.message}
            </div>
          ) : null}

          <div className="grid grid-cols-3 gap-2">
            <MinimalSelect
              value={slotForm.className}
              onChange={(v) => setSlotForm({ ...slotForm, className: v })}
              label="Class"
              options={CLASS_OPTIONS}
            />
            <MinimalSelect
              value={slotForm.section}
              onChange={(v) => setSlotForm({ ...slotForm, section: v })}
              label="Section"
              options={['A', 'B', 'C', 'D'].map((s) => ({ value: s, label: `Sec ${s}` }))}
            />
            <MinimalSelect
              value={slotForm.day}
              onChange={(v) => setSlotForm({ ...slotForm, day: v })}
              label="Day"
              options={DAYS.map((d) => ({ value: d, label: d }))}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Period
              </label>
              <select
                value={slotForm.periodNumber}
                onChange={(e) => {
                  const p = instructionPeriods.find((x) => Number(x.periodNumber) === Number(e.target.value));
                  if (p) {
                    setSlotForm({
                      ...slotForm,
                      periodNumber: p.periodNumber,
                      periodName: p.periodName,
                      startTime: p.startTime,
                      endTime: p.endTime,
                      isBreak: Boolean(p.isBreak),
                    });
                  }
                }}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none"
              >
                {instructionPeriods.map((p) => (
                  <option key={p.periodNumber} value={p.periodNumber}>
                    {p.periodName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Start Time
              </label>
              <input
                type="time"
                required
                value={slotForm.startTime}
                onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                End Time
              </label>
              <input
                type="time"
                required
                value={slotForm.endTime}
                onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Subject *
              </label>
              <input
                required
                list="svSubjectChoices"
                value={slotForm.subject}
                onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
                placeholder="e.g. Mathematics"
                className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
              />
              <datalist id="svSubjectChoices">
                {safeSubjects.map((s) => (
                  <option key={s._id} value={s.name} />
                ))}
                <option value="Mathematics" />
                <option value="English" />
                <option value="Telugu" />
                <option value="Hindi" />
                <option value="General Science" />
                <option value="Social Studies" />
                <option value="Computer Science" />
              </datalist>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Classroom Allocation *
              </label>
              <input
                required
                list="svRoomChoices"
                value={slotForm.room}
                onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                placeholder="e.g. Room 201"
                className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
              />
              <datalist id="svRoomChoices">
                {COMMON_ROOMS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
              Assigned Teacher *
            </label>
            <select
              required={!slotForm.isBreak}
              value={slotForm.teacherId}
              onChange={(e) => handleSlotTeacherChange(e.target.value)}
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            >
              <option value="">— Select Teacher —</option>
              {safeTeachers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.fullName} ({t.employeeId || 'EMP'}) — {t.specialization || t.department || 'Faculty'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={runLiveConflictCheck}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 font-bold"
            >
              Check Conflicts
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-full bg-brand-dark text-white py-2.5 font-bold hover:bg-navy-hover disabled:opacity-60"
            >
              {saving ? 'Saving Period...' : editingSlot ? 'Update Slot' : 'Assign Slot'}
            </button>
            {editingSlot?._id && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDeleteSlot(editingSlot._id)}
                className="rounded-full bg-red-600 text-white px-4 py-2.5 font-bold disabled:opacity-60"
              >
                Delete
              </button>
            )}
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
