import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckSquare,
  ClipboardCheck,
  Clock,
  FileText,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import PortalLayout from '../components/PortalLayout';
import MinimalSelect from '../components/MinimalSelect';
import BottomSheetModal from '../components/BottomSheetModal';
import { api } from '../lib/api';
import { formatClassLabel, getCurrentAttendanceSession, normalizeClassForApi } from '../lib/format';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard },
  { key: 'my-classes', label: 'My Allocated Classes', icon: Users },
  { key: 'attendance', label: 'Class Attendance', icon: ClipboardCheck },
  { key: 'academics', label: 'Syllabus Progress', icon: BookOpen },
  { key: 'assignments', label: 'Homework & Tasks', icon: FileText },
  { key: 'examinations', label: 'Marks Entry Desk', icon: Award },
  { key: 'timetable', label: 'My Timetable', icon: Clock },
  { key: 'appointments', label: 'PTM & Appointments', icon: UserCheck },
  { key: 'communication', label: 'Class Circulars', icon: Megaphone },
  { key: 'leave', label: 'My Leave Requests', icon: CalendarCheck },
  { key: 'tasks', label: 'Tasks & Deadlines', icon: CheckSquare },
  { key: 'profile', label: 'Faculty Profile', icon: ShieldCheck },
];

const KNOWN_TEACHER_TABS = new Set(NAV_ITEMS.map((item) => item.key));

export default function TeacherPortal({ user, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const resolveTeacherTab = (pathname) => {
    const slug = String(pathname || '').replace(/^\/teacher\/?/, '').split('/')[0];
    if (!slug || slug === 'overview') return 'dashboard';
    return KNOWN_TEACHER_TABS.has(slug) ? slug : 'dashboard';
  };
  const [activeTab, setActiveTabState] = useState(() => resolveTeacherTab(location.pathname));
  useEffect(() => {
    setActiveTabState(resolveTeacherTab(location.pathname));
  }, [location.pathname]);
  function setActiveTab(nextKey) {
    const key = KNOWN_TEACHER_TABS.has(nextKey) ? nextKey : 'dashboard';
    setActiveTabState(key);
    const targetUrl = key === 'dashboard' ? '/teacher' : `/teacher/${key}`;
    if (location.pathname !== targetUrl) {
      navigate(targetUrl);
    }
  }
  const [classSubView, setClassSubView] = useState('table'); // 'table' | 'roster' | 'profiles'
  const [loading, setLoading] = useState(true);

  const [allocations, setAllocations] = useState([]);
  const [selectedClassKey, setSelectedClassKey] = useState('');
  const [roster, setRoster] = useState([]);
  const [attendanceState, setAttendanceState] = useState({});
  const [sessionClock, setSessionClock] = useState(() => getCurrentAttendanceSession());
  const [attendanceSession, setAttendanceSession] = useState(
    () => getCurrentAttendanceSession().session
  );
  const [registerMeta, setRegisterMeta] = useState({
    isMarked: false,
    status: 'PENDING',
    summary: null,
  });
  const [syllabusPlans, setSyllabusPlans] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [exams, setExams] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notices, setNotices] = useState([]);
  const [delegatedTasks, setDelegatedTasks] = useState([]);

  // Student 6-tab modal
  const [profileStudent, setProfileStudent] = useState(null);
  const [profileModalTab, setProfileModalTab] = useState('overview');

  // Forms & feedback
  const [syllabusPunch, setSyllabusPunch] = useState({ planId: '', topic: '', percent: '100', remarks: '' });
  const [assignmentForm, setAssignmentForm] = useState({
    title: '',
    subject: 'Mathematics',
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    description: '',
  });
  const [marksForm, setMarksForm] = useState({ examId: '', studentId: '', subject: 'Mathematics', score: '', maxScore: '100' });
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'CASUAL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [msgForm, setMsgForm] = useState({ title: '', message: '' });
  const [tasks, setTasks] = useState([]);
  const [taskInput, setTaskInput] = useState('');
  const [feedback, setFeedback] = useState('');

  const [passwordModal, setPasswordModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', msg: '' });

  async function loadTeacherData() {
    setLoading(true);
    try {
      const [dashRes, clsRes, asgRes, ttRes, exRes, lvRes, aptRes, notiRes, sylRes, taskRes, noticeRes] =
        await Promise.allSettled([
          api.getTeacherDashboard(),
          api.getTeacherClasses(),
          api.getAssignments(),
          api.getTeacherTimetable(),
          api.getExams(),
          api.getMyLeaves(),
          api.getAppointments(),
          api.getTeacherNotifications(),
          api.getSyllabusPlans(),
          api.getTasks(),
          api.getNotices(),
        ]);

      const dash = dashRes.status === 'fulfilled' ? dashRes.value?.data || dashRes.value || {} : {};
      const clsList =
        (clsRes.status === 'fulfilled' && (clsRes.value?.data?.classes || clsRes.value?.data)) ||
        dash.allocatedClasses ||
        [];

      const normalized = (Array.isArray(clsList) ? clsList : []).map((c, idx) => {
        const clsName = formatClassLabel(c.class || c.className || c.grade || 'Class 10');
        const section = String(c.section || 'A').toUpperCase();
        return {
          ...c,
          key: `${clsName}::${section}::${idx}`,
          clsName,
          section,
          subject: c.subject || dash.primarySubject || 'Core Subject',
          isClassTeacher: Boolean(c.isClassTeacher ?? c.role === 'CLASS_TEACHER'),
          studentCount: c.studentCount ?? 0,
        };
      });

      setAllocations(normalized);
      if (normalized.length > 0 && !selectedClassKey) {
        const firstLead = normalized.find((x) => x.isClassTeacher) || normalized[0];
        setSelectedClassKey(firstLead.key);
      }
      if (asgRes.status === 'fulfilled') setAssignments(asgRes.value?.data?.assignments || asgRes.value?.data || []);
      if (ttRes.status === 'fulfilled') setTimetable(ttRes.value?.data?.timetable || ttRes.value?.data?.slots || []);
      if (exRes.status === 'fulfilled') setExams(exRes.value?.data?.exams || exRes.value?.data || []);
      if (lvRes.status === 'fulfilled') setLeaves(lvRes.value?.data?.leaves || lvRes.value?.data || []);
      if (aptRes.status === 'fulfilled') setAppointments(aptRes.value?.data?.appointments || aptRes.value?.data || []);
      if (notiRes.status === 'fulfilled') setNotifications(notiRes.value?.data?.notifications || []);
      if (sylRes.status === 'fulfilled') {
        const plans = sylRes.value?.data?.plans || sylRes.value?.data?.records || sylRes.value?.data || [];
        setSyllabusPlans(Array.isArray(plans) ? plans : []);
      }
      if (taskRes.status === 'fulfilled') {
        const tRows = taskRes.value?.data?.tasks || taskRes.value?.data || [];
        setDelegatedTasks(Array.isArray(tRows) ? tRows : []);
      }
      if (noticeRes.status === 'fulfilled') {
        const nRows = noticeRes.value?.data?.notices || noticeRes.value?.data || [];
        setNotices(Array.isArray(nRows) ? nRows : []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTeacherData();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = getCurrentAttendanceSession();
      setSessionClock((prev) => {
        if (prev.session !== next.session) {
          setAttendanceSession(next.session);
        }
        return next;
      });
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const currentAllocation = allocations.find((a) => a.key === selectedClassKey) || allocations[0] || null;
  const leadClasses = allocations.filter((a) => a.isClassTeacher);

  useEffect(() => {
    if (!currentAllocation) {
      setRoster([]);
      setAttendanceState({});
      setRegisterMeta({ isMarked: false, status: 'PENDING', summary: null });
      return;
    }
    const clsApi = normalizeClassForApi(currentAllocation.class || currentAllocation.clsName);
    api
      .getClassStudents(clsApi, currentAllocation.section, attendanceSession)
      .then((res) => {
        const d = res?.data || {};
        const list = d.students || d || [];
        setRoster(list);
        setRegisterMeta({
          isMarked: Boolean(d.isMarked),
          status: d.status || 'PENDING',
          summary: d.summary || null,
        });
        const initial = {};
        list.forEach((s, idx) => {
          const sid = String(s.studentId || s._id || s.id || s.admissionNo || idx);
          initial[sid] = s.currentStatus || 'PRESENT';
        });
        setAttendanceState(initial);
      })
      .catch(() => {
        setRoster([]);
        setAttendanceState({});
        setRegisterMeta({ isMarked: false, status: 'PENDING', summary: null });
      });
  }, [currentAllocation?.key, attendanceSession]);

  function openClassView(alloc, nextSubView, nextMainTab = 'my-classes') {
    setSelectedClassKey(alloc.key);
    setClassSubView(nextSubView);
    setActiveTab(nextMainTab);
  }

  async function submitAttendance(e) {
    e.preventDefault();
    if (!currentAllocation?.isClassTeacher) {
      setFeedback('Access denied: Attendance is restricted to the designated Class Teacher only.');
      return;
    }
    if (attendanceSession === 'AFTERNOON' && !sessionClock.isAfternoonOpen) {
      setFeedback('Afternoon session attendance opens at 1:00 PM IST.');
      return;
    }
    setFeedback('');
    try {
      const records = roster.map((s, idx) => {
        const sid = String(s.studentId || s._id || s.id || s.admissionNo || idx);
        return {
          studentId: s.studentId || s._id || s.id,
          status: attendanceState[sid] || 'PRESENT',
        };
      });
      const res = await api.markAttendance({
        class: normalizeClassForApi(currentAllocation.class || currentAllocation.clsName),
        section: currentAllocation.section || 'A',
        date: new Date().toISOString().slice(0, 10),
        session: attendanceSession,
        records,
      });
      const reg = res?.data?.register || res?.data || {};
      const presentCount = records.filter((r) => r.status === 'PRESENT').length;
      const absentCount = records.filter((r) => r.status === 'ABSENT').length;
      const leaveCount = records.filter((r) => r.status === 'LEAVE').length;
      const lateCount = records.filter((r) => r.status === 'LATE').length;
      const excusedCount = records.filter((r) => r.status === 'EXCUSED').length;
      const total = records.length;
      setRegisterMeta({
        isMarked: true,
        status: 'SUBMITTED',
        summary: reg.summary || {
          presentCount,
          absentCount,
          leaveCount,
          lateCount,
          excusedCount,
          attendanceRate:
            total > 0 ? Math.round(((presentCount + lateCount + excusedCount) / total) * 1000) / 10 : 100,
        },
      });
      setFeedback(
        `${attendanceSession === 'MORNING' ? 'Morning' : 'Afternoon'} attendance submitted for ${
          currentAllocation.clsName
        } Section ${currentAllocation.section}.`
      );
    } catch (err) {
      setFeedback(err.message || 'Could not save attendance.');
    }
  }

  async function handleSaveAssignment(e) {
    e.preventDefault();
    setFeedback('');
    try {
      const targetCls = normalizeClassForApi(currentAllocation?.clsName || 'Class 10');
      const targetSec = currentAllocation?.section || 'A';
      await api.createAssignment({
        title: assignmentForm.title.trim(),
        description: assignmentForm.description.trim() || `${assignmentForm.title.trim()} — Homework task`,
        subject: assignmentForm.subject.trim() || currentAllocation?.subject || 'Mathematics',
        class: targetCls,
        section: targetSec,
        dueDate: assignmentForm.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      });
      setFeedback('Assignment published to class students.');
      setAssignmentForm({
        title: '',
        subject: currentAllocation?.subject || 'Mathematics',
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        description: '',
      });
      loadTeacherData();
    } catch (err) {
      setFeedback(err.message || 'Could not publish assignment.');
    }
  }

  async function handleSaveMarks(e) {
    e.preventDefault();
    setFeedback('');
    const targetExamId = marksForm.examId || exams[0]?._id;
    const firstRosterId = roster[0]?.studentId || roster[0]?._id || '';
    const targetStudentId = marksForm.studentId || firstRosterId;
    if (!targetExamId) {
      setFeedback('No exam cycle exists yet. Ask Principal/Office to create an Exam cycle first.');
      return;
    }
    if (!targetStudentId) {
      setFeedback('Select a student from your allocated class roster first.');
      return;
    }
    try {
      await api.saveMarks({
        examId: targetExamId,
        class: normalizeClassForApi(currentAllocation?.clsName || 'Class 10'),
        section: currentAllocation?.section || 'A',
        subject: marksForm.subject.trim() || currentAllocation?.subject || 'Mathematics',
        marks: [
          {
            studentId: targetStudentId,
            marksObtained: Number(marksForm.score),
          },
        ],
      });
      setFeedback('Student marks saved and queued for Examination Verification.');
      setMarksForm((prev) => ({ ...prev, score: '' }));
    } catch (err) {
      setFeedback(err.message || 'Could not save marks.');
    }
  }

  async function handleApplyLeave(e) {
    e.preventDefault();
    setFeedback('');
    try {
      await api.applyLeave({
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate || leaveForm.startDate,
        reason: leaveForm.reason.trim(),
      });
      setFeedback('Leave request submitted to Principal Desk.');
      setLeaveForm({
        leaveType: 'CASUAL',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: new Date().toISOString().slice(0, 10),
        reason: '',
      });
      loadTeacherData();
    } catch (err) {
      setFeedback(err.message || 'Could not submit leave.');
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwdForm((p) => ({ ...p, msg: '' }));
    try {
      await api.changePassword(pwdForm.currentPassword, pwdForm.newPassword);
      setPwdForm({ currentPassword: '', newPassword: '', msg: 'Password changed successfully.' });
    } catch (err) {
      setPwdForm((p) => ({ ...p, msg: err.message || 'Could not change password.' }));
    }
  }

  return (
    <PortalLayout
      user={user}
      brandTitle="Sri Vidya EM High School"
      portalLabel="Faculty Portal"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onLogout={onLogout}
      headerActions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPasswordModal(true)}
            className="rounded-full bg-surface-card border border-black/10 px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Password</span>
          </button>
          <button
            type="button"
            onClick={loadTeacherData}
            className="rounded-full bg-surface-card border border-black/10 px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sync</span>
          </button>
        </div>
      }
    >
      {feedback && (
        <div className="mb-4 rounded-2xl bg-accent-soft border border-brand-accent/20 px-4 py-3 text-xs font-semibold text-brand-accent">
          {feedback}
        </div>
      )}

      {/* DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          <div className="bg-surface-obsidian text-white border border-white/15 rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui mb-1.5">
                Welcome to Your Teaching Workspace. • ID: {user?.employeeId || user?.username || 'STAFF'}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                {user?.fullName || 'Faculty Workspace'}
              </h1>
              <p className="text-xs sm:text-sm text-white/75 mt-1 max-w-2xl">
                Plan your classes, manage academic responsibilities, track student progress and stay
                connected with the school community.
              </p>
              <p className="text-[11px] font-mono text-accent-dark-ui mt-2">
                Authorized Classes:{' '}
                {allocations.length > 0
                  ? allocations.map((a) => `${a.clsName} ${a.section}${a.isClassTeacher ? ' (Class Teacher)' : ''}`).join(', ')
                  : 'No classes allocated yet'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className="rounded-full bg-white text-brand-dark px-4 py-2 text-xs font-bold"
              >
                Mark Attendance
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('assignments')}
                className="rounded-full bg-white/10 border border-white/15 text-white px-4 py-2 text-xs font-bold"
              >
                Create Assignment
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/50">Assigned Classes</div>
              <div className="text-2xl font-bold font-mono mt-2">{allocations.length}</div>
            </div>
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/50">Class Teacher Lead</div>
              <div className="text-2xl font-bold font-mono mt-2">{leadClasses.length}</div>
            </div>
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/50">Active Assignments</div>
              <div className="text-2xl font-bold font-mono mt-2">{assignments.length}</div>
            </div>
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
              <div className="font-mono text-[10px] uppercase text-brand-dark/50">My Leaves</div>
              <div className="text-2xl font-bold font-mono mt-2">{leaves.length}</div>
            </div>
          </div>
        </div>
      )}

      {/* MY ALLOCATED CLASSES (Working Table / View Roster / Student Profiles Tabs) */}
      {activeTab === 'my-classes' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">My Allocated Classes</h3>
              <p className="text-xs text-brand-dark/60">
                Authorized instructional classes mapped cleanly to numeric grades.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'table', label: 'Allocated Classes Table' },
                { key: 'roster', label: 'View Roster' },
                { key: 'profiles', label: 'Student Profiles' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setClassSubView(t.key)}
                  className={`px-4 py-2 rounded-full text-xs font-bold ${
                    classSubView === t.key
                      ? 'bg-brand-dark text-white'
                      : 'bg-surface-tint text-brand-dark/70 hover:text-brand-dark'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {classSubView === 'table' && (
            <>
              {allocations.length === 0 ? (
                <div className="py-10 text-center text-xs text-brand-dark/55">
                  No allocated classes found for your faculty account yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {allocations.map((alloc) => (
                    <div
                      key={alloc.key}
                      className="rounded-2xl bg-surface-tint border border-black/5 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold">
                            {alloc.clsName} • Section {alloc.section}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase ${
                              alloc.isClassTeacher
                                ? 'bg-accent-soft text-brand-accent font-bold'
                                : 'bg-surface-card border border-black/10 text-brand-dark/65'
                            }`}
                          >
                            {alloc.isClassTeacher ? 'Class Teacher (Lead)' : 'Subject Teacher'}
                          </span>
                        </div>
                        <div className="text-xs text-brand-dark/65 mt-1">
                          Subject: <strong>{alloc.subject}</strong> • Students: {alloc.studentCount}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => openClassView(alloc, 'roster')}
                          className="rounded-full bg-surface-card border border-black/10 px-3.5 py-1.5 text-[11px] font-bold hover:border-brand-accent"
                        >
                          View Roster
                        </button>
                        <button
                          type="button"
                          onClick={() => openClassView(alloc, 'profiles')}
                          className="rounded-full bg-surface-card border border-black/10 px-3.5 py-1.5 text-[11px] font-bold hover:border-brand-accent"
                        >
                          Student Profiles
                        </button>
                        <button
                          type="button"
                          disabled={!alloc.isClassTeacher}
                          onClick={() => openClassView(alloc, 'table', 'attendance')}
                          className="rounded-full bg-brand-dark text-white px-3.5 py-1.5 text-[11px] font-bold disabled:opacity-40"
                        >
                          {alloc.isClassTeacher ? 'Open Attendance' : 'Attendance Locked'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openClassView(alloc, 'table', 'assignments')}
                          className="rounded-full bg-surface-card border border-black/10 px-3.5 py-1.5 text-[11px] font-bold"
                        >
                          Assignments
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {(classSubView === 'roster' || classSubView === 'profiles') && (
            <div className="space-y-4">
              {allocations.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="w-56">
                    <MinimalSelect
                      value={currentAllocation?.key || ''}
                      onChange={setSelectedClassKey}
                      label="Select Allocated Class"
                      options={allocations.map((a) => ({
                        value: a.key,
                        label: `${a.clsName} Section ${a.section}`,
                        meta: a.subject,
                      }))}
                    />
                  </div>
                  <div className="text-xs font-mono text-brand-dark/55">
                    Showing {roster.length} Students
                  </div>
                </div>
              )}

              {roster.length === 0 ? (
                <div className="py-10 text-center text-xs text-brand-dark/55">
                  No students returned for this class roster.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {roster.map((st, idx) => {
                    const sid = String(st.studentId || st._id || st.id || st.admissionNo || idx);
                    const name = st.fullName || `${st.firstName || ''} ${st.lastName || ''}`.trim() || 'Student';
                    return (
                      <div
                        key={sid}
                        className="rounded-2xl bg-surface-tint border border-black/5 p-4 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-sm">{name}</div>
                          <div className="font-mono text-[10.5px] text-brand-dark/55">
                            {st.admissionNo || st.admissionNumber || st.rollNo || st.rollNumber || 'N/A'} •{' '}
                            {formatClassLabel(st.class || currentAllocation?.clsName)} {st.section || 'A'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileModalTab('overview');
                            setProfileStudent(st);
                          }}
                          className="rounded-full bg-brand-dark text-white px-4 py-2 text-[11px] font-bold shrink-0"
                        >
                          Open Profile
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ATTENDANCE (Strictly Class Teacher Only • Morning & Afternoon Sessions) */}
      {activeTab === 'attendance' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Class Teacher Attendance Register</h3>
              <p className="text-xs text-brand-dark/60">
                Marked twice daily: Morning (before 1:00 PM IST) and Afternoon (1:00 PM IST onwards). Student details hide automatically once submitted.
              </p>
            </div>
            {leadClasses.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-full bg-surface-tint p-1 border border-black/10">
                  {[
                    { key: 'MORNING', label: 'Morning' },
                    { key: 'AFTERNOON', label: 'Afternoon (1 PM+)' },
                  ].map((sess) => (
                    <button
                      key={sess.key}
                      type="button"
                      onClick={() => setAttendanceSession(sess.key)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-colors ${
                        attendanceSession === sess.key
                          ? 'bg-brand-dark text-white'
                          : 'text-brand-dark/70 hover:text-brand-dark'
                      }`}
                    >
                      {sess.label}
                    </button>
                  ))}
                </div>
                <div className="w-48">
                  <MinimalSelect
                    value={currentAllocation?.key || leadClasses[0].key}
                    onChange={setSelectedClassKey}
                    label="Lead Class"
                    options={leadClasses.map((a) => ({
                      value: a.key,
                      label: `${a.clsName} Section ${a.section}`,
                    }))}
                  />
                </div>
              </div>
            )}
          </div>

          {leadClasses.length === 0 ? (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-xs text-amber-900">
              You are assigned strictly as a <strong>Subject Teacher</strong>. No Class Teacher roll-call authority is active on your account.
            </div>
          ) : attendanceSession === 'AFTERNOON' && !sessionClock.isAfternoonOpen ? (
            <div className="rounded-2xl bg-accent-soft border border-brand-accent/30 p-6 text-center space-y-2">
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-accent-gold-ink font-bold">
                SCHEDULED LOCK • AFTERNOON SESSION
              </div>
              <div className="text-sm font-bold text-brand-dark">
                Afternoon attendance opens automatically at 1:00 PM IST
              </div>
              <p className="text-xs text-brand-dark/70 max-w-md mx-auto">
                Student details remain hidden until the afternoon window begins. Switch to the Morning tab to mark or view morning status.
              </p>
            </div>
          ) : registerMeta.isMarked && registerMeta.status !== 'REOPENED' ? (
            <div className="rounded-2xl bg-surface-obsidian text-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui">
                    {attendanceSession === 'MORNING' ? 'MORNING SESSION' : 'AFTERNOON SESSION'} • COMPLETED
                  </div>
                  <h4 className="text-lg font-bold text-white mt-0.5">
                    {currentAllocation?.clsName} Section {currentAllocation?.section} Attendance Submitted
                  </h4>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[10.5px] uppercase font-bold">
                  Locked • Student Details Hidden
                </span>
              </div>

              {registerMeta.summary ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/10">
                  <div className="rounded-xl bg-white/5 p-3">
                    <div className="font-mono text-[10px] uppercase text-white/55">Present</div>
                    <div className="text-xl font-bold font-mono mt-1">{registerMeta.summary.presentCount ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-white/5 p-3">
                    <div className="font-mono text-[10px] uppercase text-white/55">Absent</div>
                    <div className="text-xl font-bold font-mono mt-1">{registerMeta.summary.absentCount ?? 0}</div>
                  </div>
                  <div className="rounded-xl bg-white/5 p-3">
                    <div className="font-mono text-[10px] uppercase text-white/55">Leave / Late</div>
                    <div className="text-xl font-bold font-mono mt-1">
                      {(registerMeta.summary.leaveCount ?? registerMeta.summary.excusedCount ?? 0)} / {registerMeta.summary.lateCount ?? 0}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/5 p-3">
                    <div className="font-mono text-[10px] uppercase text-white/55">Rate</div>
                    <div className="text-xl font-bold font-mono mt-1">{registerMeta.summary.attendanceRate ?? 100}%</div>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-white/70">
                <span>
                  {attendanceSession === 'MORNING'
                    ? sessionClock.isAfternoonOpen
                      ? 'Afternoon Session is now open for marking.'
                      : 'Afternoon Session will open automatically at 1:00 PM IST.'
                    : 'Both Morning and Afternoon attendance sessions for today are recorded. Next Morning Session opens tomorrow.'}
                </span>
                {attendanceSession === 'MORNING' && sessionClock.isAfternoonOpen ? (
                  <button
                    type="button"
                    onClick={() => setAttendanceSession('AFTERNOON')}
                    className="rounded-full bg-white text-brand-dark px-5 py-2 text-xs font-bold"
                  >
                    Open Afternoon Session
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <form onSubmit={submitAttendance} className="space-y-3">
              {roster.map((st, idx) => {
                const sid = String(st.studentId || st._id || st.id || st.admissionNo || idx);
                const name = st.fullName || `${st.firstName || ''} ${st.lastName || ''}`.trim() || 'Student';
                const val = attendanceState[sid] || 'PRESENT';
                return (
                  <div key={sid} className="flex items-center justify-between rounded-2xl bg-surface-tint px-4 py-3 text-xs">
                    <div>
                      <div className="font-bold">{name}</div>
                      <div className="font-mono text-[10px] text-brand-dark/55">{st.admissionNo || st.admissionNumber || 'Student'}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['PRESENT', 'ABSENT', 'LEAVE', 'LATE'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAttendanceState((prev) => ({ ...prev, [sid]: opt }))}
                          className={`px-3 py-1.5 rounded-full font-bold text-[11px] ${
                            val === opt ? 'bg-brand-dark text-white' : 'bg-surface-card border border-black/10'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {roster.length > 0 && (
                <button type="submit" className="rounded-full bg-brand-dark text-white px-6 py-3 text-xs font-bold hover:bg-navy-hover">
                  Submit {attendanceSession === 'MORNING' ? 'Morning' : 'Afternoon'} Attendance
                </button>
              )}
            </form>
          )}
        </div>
      )}

      {/* SYLLABUS PROGRESS PUNCH */}
      {activeTab === 'academics' && (
        <div className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-5">
          <div>
            <h3 className="text-base font-bold text-brand-dark">Syllabus Progress &amp; Chapters</h3>
            <p className="text-xs text-ink-muted">
              Record covered chapters and topics for your allocated subjects directly to the academic ledger.
            </p>
          </div>

          {syllabusPlans.length > 0 && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const targetPlanId = syllabusPunch.planId || syllabusPlans[0]?._id;
                if (!targetPlanId || !syllabusPunch.topic.trim()) return;
                setFeedback('');
                try {
                  const pct = Math.min(100, Math.max(0, Number(syllabusPunch.percent) || 100));
                  await api.addSyllabusChapter(targetPlanId, {
                    title: syllabusPunch.topic.trim(),
                    completionPercentage: pct,
                    status: pct === 100 ? 'COMPLETED' : pct > 0 ? 'IN_PROGRESS' : 'NOT_STARTED',
                    remarks: syllabusPunch.remarks.trim(),
                  });
                  setFeedback(`Recorded "${syllabusPunch.topic.trim()}" (${pct}%) in syllabus database.`);
                  setSyllabusPunch((p) => ({ ...p, topic: '', remarks: '' }));
                  loadTeacherData();
                } catch (err) {
                  setFeedback(err.message || 'Unable to update syllabus progress.');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
            >
              <MinimalSelect
                value={syllabusPunch.planId || syllabusPlans[0]?._id || ''}
                onChange={(v) => setSyllabusPunch((p) => ({ ...p, planId: v }))}
                label="Subject Syllabus"
                options={syllabusPlans.map((p) => ({
                  value: p._id,
                  label: `${formatClassLabel(p.className)} ${p.section} • ${p.subjectName || 'Subject'}`,
                }))}
              />
              <input
                required
                value={syllabusPunch.topic}
                onChange={(e) => setSyllabusPunch({ ...syllabusPunch, topic: e.target.value })}
                placeholder="Chapter / Topic Covered *"
                className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
              />
              <input
                type="number"
                min="0"
                max="100"
                value={syllabusPunch.percent}
                onChange={(e) => setSyllabusPunch({ ...syllabusPunch, percent: e.target.value })}
                placeholder="Completion %"
                className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
              />
              <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-navy-hover">
                Record Chapter Progress
              </button>
            </form>
          )}

          {syllabusPlans.length === 0 ? (
            <div className="rounded-2xl bg-surface-tint p-6 text-center text-xs text-ink-muted">
              No syllabus plans mapped to your classes yet. Management can configure subject syllabus plans in Subjects &amp; Syllabus.
            </div>
          ) : (
            <div className="space-y-3">
              {syllabusPlans.map((plan) => (
                <div key={plan._id} className="rounded-2xl bg-surface-tint border border-black/10 p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-sm text-brand-dark">
                        {formatClassLabel(plan.className)} {plan.section} • {plan.subjectName}
                      </span>
                      <span className="ml-2 font-mono text-[10.5px] text-ink-muted">
                        ({plan.completedChapters || 0}/{plan.totalChapters || (plan.chapters || []).length} chapters)
                      </span>
                    </div>
                    <span className="rounded-full bg-accent-soft border border-brand-accent/40 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-accent-gold-ink">
                      {Math.round(Number(plan.completionPercentage || 0))}% Complete
                    </span>
                  </div>
                  {Array.isArray(plan.chapters) && plan.chapters.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {plan.chapters.map((ch) => (
                        <div key={ch._id} className="rounded-xl bg-surface-card border border-black/10 px-3 py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-brand-dark truncate">
                              Ch {ch.chapterNumber}: {ch.title}
                            </div>
                            <div className="text-[10.5px] text-ink-muted">
                              {ch.status} • {ch.completionPercentage || 0}%
                            </div>
                          </div>
                          {ch.status !== 'COMPLETED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.updateSyllabusChapter(plan._id, ch._id, {
                                    status: 'COMPLETED',
                                    completionPercentage: 100,
                                  });
                                  setFeedback(`Marked Chapter "${ch.title}" completed.`);
                                  loadTeacherData();
                                } catch (err) {
                                  setFeedback(err.message || 'Could not update chapter.');
                                }
                              }}
                              className="rounded-full bg-brand-dark text-white px-3 py-1 text-[10.5px] font-bold shrink-0"
                            >
                              Mark Done
                            </button>
                          )}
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

      {/* ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
          <h3 className="text-base font-bold">Create &amp; Track Homework Assignments</h3>
          <form onSubmit={handleSaveAssignment} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input
              required
              minLength={3}
              value={assignmentForm.title}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, title: e.target.value })}
              placeholder="Assignment Title *"
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
            />
            <input
              required
              value={assignmentForm.subject}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, subject: e.target.value })}
              placeholder="Subject *"
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
            />
            <input
              required
              minLength={5}
              value={assignmentForm.description}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, description: e.target.value })}
              placeholder="Instructions (min 5 chars) *"
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
            />
            <input
              required
              type="date"
              value={assignmentForm.dueDate}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, dueDate: e.target.value })}
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
            />
            <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-navy-hover inline-flex items-center justify-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Publish Assignment
            </button>
          </form>
          <div className="space-y-2">
            {assignments.length === 0 ? (
              <div className="py-6 text-center text-xs text-brand-dark/55">No assignments published yet.</div>
            ) : (
              assignments.map((a, i) => (
                <div key={a._id || i} className="rounded-2xl bg-surface-tint p-4 text-xs flex justify-between">
                  <div>
                    <div className="font-bold">{a.title}</div>
                    <div className="text-brand-dark/60">{formatClassLabel(a.className || a.class)}</div>
                  </div>
                  <span className="font-mono text-[10.5px]">{a.dueDate ? String(a.dueDate).slice(0, 10) : 'Active'}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* EXAMINATIONS & MARKS ENTRY */}
      {activeTab === 'examinations' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
          <h3 className="text-base font-bold">Marks Entry &amp; Grading</h3>
          <form onSubmit={handleSaveMarks} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <MinimalSelect
              value={marksForm.examId || exams[0]?._id || ''}
              onChange={(v) => setMarksForm({ ...marksForm, examId: v })}
              label="Select Exam"
              options={
                exams.length > 0
                  ? exams.map((ex) => ({ value: ex._id, label: ex.name || ex.title }))
                  : [{ value: '', label: 'No Exams Found' }]
              }
            />
            <MinimalSelect
              value={marksForm.studentId || roster[0]?.studentId || roster[0]?._id || ''}
              onChange={(v) => setMarksForm({ ...marksForm, studentId: v })}
              label="Select Student"
              options={
                roster.length > 0
                  ? roster.map((s, idx) => ({
                      value: String(s.studentId || s._id || idx),
                      label: s.fullName || s.admissionNo,
                    }))
                  : [{ value: '', label: 'Select Class Roster' }]
              }
            />
            <input required value={marksForm.subject} onChange={(e) => setMarksForm({ ...marksForm, subject: e.target.value })} placeholder="Subject *" className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none" />
            <input required type="number" min={0} max={100} value={marksForm.score} onChange={(e) => setMarksForm({ ...marksForm, score: e.target.value })} placeholder="Marks Obtained *" className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none" />
            <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-navy-hover">Save Marks</button>
          </form>
        </div>
      )}

      {/* MY TIMETABLE (Only assigned classes) */}
      {activeTab === 'timetable' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-3">
          <h3 className="text-base font-bold">My Personal Teaching Timetable</h3>
          {timetable.length === 0 ? (
            <div className="py-8 text-center text-xs text-brand-dark/55">
              No periods scheduled yet in Master Timetable for your faculty ID.
            </div>
          ) : (
            timetable.map((slot, i) => (
              <div key={slot._id || i} className="flex items-center justify-between rounded-2xl bg-surface-tint px-4 py-3 text-xs">
                <div>
                  <div className="font-bold">{formatClassLabel(slot.className || slot.class)} • {slot.subject}</div>
                  <div className="font-mono text-[10.5px] text-brand-dark/55">{slot.day} • {slot.period || slot.timeSlot}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* APPOINTMENTS */}
      {activeTab === 'appointments' && (
        <div className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-3">
          <h3 className="text-base font-bold text-brand-dark">Parent Meetings &amp; Appointments</h3>
          {appointments.length === 0 ? (
            <div className="py-8 text-center text-xs text-ink-muted">No parent appointments assigned to you.</div>
          ) : (
            appointments.map((apt, i) => (
              <div key={apt._id || i} className="rounded-2xl bg-surface-tint border border-black/5 p-4 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-brand-dark">{apt.visitorName || apt.parentName || 'Parent Meeting'}</div>
                  <div className="text-ink-muted">
                    {apt.agenda || apt.purpose || 'PTM Discussion'} •{' '}
                    {apt.date ? String(apt.date).slice(0, 10) : apt.preferredDate || 'Scheduled'}{' '}
                    {apt.time ? `(${apt.time})` : ''}
                  </div>
                </div>
                <span className="rounded-full bg-accent-soft border border-brand-accent/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-accent-gold-ink">
                  {apt.status || 'SCHEDULED'}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* COMMUNICATION */}
      {activeTab === 'communication' && (
        <div className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
          <h3 className="text-base font-bold text-brand-dark">Class Circulars &amp; Announcements</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setFeedback('');
              try {
                await api.createTeacherNotification({
                  title: msgForm.title.trim(),
                  message: msgForm.message.trim(),
                });
                setFeedback(`Class circular "${msgForm.title.trim()}" published.`);
                setMsgForm({ title: '', message: '' });
                loadTeacherData();
              } catch (err) {
                setFeedback(err.message || 'Unable to publish class circular.');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            <input required minLength={3} value={msgForm.title} onChange={(e) => setMsgForm({ ...msgForm, title: e.target.value })} placeholder="Circular Title *" className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
            <input required minLength={5} value={msgForm.message} onChange={(e) => setMsgForm({ ...msgForm, message: e.target.value })} placeholder="Circular message *" className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
            <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold hover:bg-navy-hover">Send Circular</button>
          </form>
          {notices.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-bold">
                Official School Circulars
              </div>
              {notices.map((n, i) => (
                <div key={n._id || i} className="rounded-2xl bg-surface-tint border border-black/5 p-4 text-xs">
                  <div className="font-bold text-brand-dark">{n.title || 'School Circular'}</div>
                  <div className="text-ink-muted mt-0.5">{n.content || n.summary || n.message}</div>
                </div>
              ))}
            </div>
          )}
          {notifications.map((n, i) => (
            <div key={n._id || i} className="rounded-2xl bg-surface-tint border border-black/5 p-4 text-xs">
              <div className="font-bold text-brand-dark">{n.title || 'Faculty Notification'}</div>
              <div className="text-ink-muted mt-0.5">{n.message}</div>
            </div>
          ))}
        </div>
      )}

      {/* MY LEAVES */}
      {activeTab === 'leave' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
          <h3 className="text-base font-bold">Apply for Faculty Leave</h3>
          <form onSubmit={handleApplyLeave} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <MinimalSelect
              value={leaveForm.leaveType}
              onChange={(v) => setLeaveForm({ ...leaveForm, leaveType: v })}
              label="Leave Type"
              options={[
                { value: 'CASUAL', label: 'Casual Leave' },
                { value: 'SICK', label: 'Sick Leave' },
                { value: 'EARNED', label: 'Earned Leave' },
                { value: 'UNPAID', label: 'Unpaid Leave' },
              ]}
            />
            <input required type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
            <input required type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
            <input required minLength={5} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Reason (min 5 chars) *" className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
            <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold hover:bg-navy-hover">Submit Leave</button>
          </form>
          {leaves.map((lv, i) => (
            <div key={lv._id || i} className="flex justify-between rounded-2xl bg-surface-tint p-4 text-xs">
              <span>{lv.leaveType || 'Leave'} • {lv.reason}</span>
              <span className="font-mono font-bold uppercase">{lv.status || 'PENDING'}</span>
            </div>
          ))}
        </div>
      )}

      {/* TASKS */}
      {activeTab === 'tasks' && (
        <div className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
          <h3 className="text-base font-bold text-brand-dark">Delegated Tasks &amp; Deadlines</h3>

          {delegatedTasks.length > 0 && (
            <div className="space-y-2.5">
              {delegatedTasks.map((t) => (
                <div key={t._id} className="rounded-2xl bg-surface-tint border border-black/10 p-4 text-xs flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-ink-muted">{t.taskCode}</span>
                      <span className="font-bold text-brand-dark">{t.title}</span>
                    </div>
                    <div className="text-ink-muted">
                      Due: {t.deadline ? String(t.deadline).slice(0, 10) : 'Not set'} • Priority: {t.priority || 'MEDIUM'} • Progress: {t.progressPercent || 0}%
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-accent-soft border border-brand-accent/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-accent-gold-ink">
                      {t.status}
                    </span>
                    {t.status !== 'COMPLETED' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.updateTaskProgress(t._id, {
                              progressPercent: 100,
                              status: 'COMPLETED',
                            });
                            setFeedback(`Task "${t.title}" marked completed.`);
                            loadTeacherData();
                          } catch (err) {
                            setFeedback(err.message || 'Unable to update task status.');
                          }
                        }}
                        className="rounded-full bg-brand-dark text-white px-3 py-1 text-[10.5px] font-bold"
                      >
                        Mark Complete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-black/10 space-y-2.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted font-bold">
              Personal Teaching Reminders
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!taskInput.trim()) return;
                setTasks((prev) => [{ id: String(Date.now()), title: taskInput.trim(), done: false }, ...prev]);
                setTaskInput('');
              }}
              className="flex gap-2"
            >
              <input value={taskInput} onChange={(e) => setTaskInput(e.target.value)} placeholder="Add faculty reminder..." className="flex-1 min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
              <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold">Add</button>
            </form>
            {tasks.length === 0 && delegatedTasks.length === 0 && (
              <div className="text-xs text-ink-muted py-2">No pending delegated tasks or personal reminders.</div>
            )}
            {tasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                className="w-full text-left flex justify-between rounded-2xl bg-surface-tint px-4 py-3 text-xs"
              >
                <span className={t.done ? 'line-through text-ink-muted' : 'font-semibold text-brand-dark'}>{t.title}</span>
                <span className="font-mono text-[10px] uppercase text-accent-gold-ink">{t.done ? 'Done' : 'Open'}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* PROFILE */}
      {activeTab === 'profile' && (
        <div className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4 text-xs">
          <h3 className="text-base font-bold text-brand-dark">Faculty Identity &amp; Password Security</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-surface-tint border border-black/5 p-4 space-y-1">
              <div className="font-mono text-[10px] uppercase text-ink-muted">Faculty Name &amp; Contact</div>
              <div className="text-sm font-bold text-brand-dark">{user?.fullName || 'Faculty Member'}</div>
              <div className="font-mono text-accent-gold-ink font-semibold">Employee ID: {user?.employeeId || user?.username || 'N/A'}</div>
              <div className="text-ink-muted">{user?.designation || 'Teacher'} • {user?.department || 'Academics'}</div>
              <div className="text-ink-muted">{user?.email || '—'} {user?.phone ? `• ${user.phone}` : ''}</div>
            </div>
            <div className="rounded-2xl bg-surface-tint border border-black/5 p-4 flex items-center justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase text-ink-muted">Credentials</div>
                <div className="text-sm font-bold text-brand-dark mt-1">Change Portal Password</div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModal(true)}
                className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold hover:bg-navy-hover"
              >
                Update Password
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6-Tab Student Profile Modal */}
      <BottomSheetModal
        open={Boolean(profileStudent)}
        onClose={() => setProfileStudent(null)}
        title={
          profileStudent?.fullName ||
          `${profileStudent?.firstName || ''} ${profileStudent?.lastName || ''}`.trim() ||
          'Student Profile'
        }
        subtitle={`${profileStudent?.admissionNo || profileStudent?.admissionNumber || profileStudent?.rollNo || 'N/A'} • ${formatClassLabel(
          profileStudent?.class || currentAllocation?.clsName
        )}`}
      >
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              { key: 'overview', label: 'Overview' },
              { key: 'attendance', label: 'Attendance' },
              { key: 'progress', label: 'Progress' },
              { key: 'assignments', label: 'Assignments' },
              { key: 'results', label: 'Results' },
              { key: 'remarks', label: 'Remarks' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setProfileModalTab(t.key)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                  profileModalTab === t.key ? 'bg-brand-dark text-white' : 'bg-surface-tint text-brand-dark/70'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="rounded-2xl bg-surface-tint p-4 text-xs space-y-1.5">
            {profileModalTab === 'overview' && (
              <>
                <div>Class: <strong>{formatClassLabel(profileStudent?.class || currentAllocation?.clsName)} {profileStudent?.section || 'A'}</strong></div>
                <div>Guardian: <strong>{profileStudent?.fatherName || profileStudent?.parentName || 'Registered Parent'}</strong></div>
                <div>Phone: <strong className="font-mono">{profileStudent?.phone || 'N/A'}</strong></div>
              </>
            )}
            {profileModalTab === 'attendance' && <div>Attendance synced with Class Teacher daily roll call register.</div>}
            {profileModalTab === 'progress' && <div>Academic unit progress follows class syllabus schedule.</div>}
            {profileModalTab === 'assignments' && <div>{assignments.length} class assignments active for submission tracking.</div>}
            {profileModalTab === 'results' && <div>Marks entered in Examination Desk are synced here automatically.</div>}
            {profileModalTab === 'remarks' && <div>Conduct Standing: Satisfactory • Mentor Feedback Clear.</div>}
          </div>
        </div>
      </BottomSheetModal>

      <BottomSheetModal open={passwordModal} onClose={() => setPasswordModal(false)} title="Change Faculty Password">
        <form onSubmit={handleChangePassword} className="space-y-3">
          <input required type="password" value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} placeholder="Current Password" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          <input required type="password" value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} placeholder="New Password" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          {pwdForm.msg && <div className="text-xs font-medium text-brand-accent">{pwdForm.msg}</div>}
          <button type="submit" className="w-full rounded-full bg-brand-dark text-white py-3 text-xs font-bold">Update Password</button>
        </form>
      </BottomSheetModal>
    </PortalLayout>
  );
}
