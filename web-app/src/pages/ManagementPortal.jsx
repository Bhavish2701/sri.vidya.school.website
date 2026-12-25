import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  Bus,
  Calendar,
  CalendarCheck,
  CheckSquare,
  ClipboardCheck,
  Clock,
  CreditCard,
  Database,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  History,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import PortalLayout from '../components/PortalLayout';
import MinimalSelect from '../components/MinimalSelect';
import BottomSheetModal from '../components/BottomSheetModal';
import StudentDossierModal from '../components/management/StudentDossierModal';
import StudentManagementSuite from '../components/management/StudentManagementSuite';
import FacultyManagementSuite from '../components/management/FacultyManagementSuite';
import ClassesSectionsSuite from '../components/management/ClassesSectionsSuite';
import SubjectsSyllabusSuite from '../components/management/SubjectsSyllabusSuite';
import AttendanceManagementSuite from '../components/management/AttendanceManagementSuite';
import TimetableManagementSuite from '../components/management/TimetableManagementSuite';
import ExaminationsMarksSuite from '../components/management/ExaminationsMarksSuite';
import AcademicReportsSuite from '../components/management/AcademicReportsSuite';
import FeesReceiptsSuite from '../components/management/FeesReceiptsSuite';
import CertificatesDocumentsSuite from '../components/management/CertificatesDocumentsSuite';
import DisciplineMeritsSuite from '../components/management/DisciplineMeritsSuite';
import TransportManagementSuite from '../components/management/TransportManagementSuite';
import LeaveManagementSuite from '../components/management/LeaveManagementSuite';
import AppointmentsEnquiriesSuite from '../components/management/AppointmentsEnquiriesSuite';
import InventoryAssetsSuite from '../components/management/InventoryAssetsSuite';
import TasksResponsibilitiesSuite from '../components/management/TasksResponsibilitiesSuite';
import NoticesCircularsSuite from '../components/management/NoticesCircularsSuite';
import EventsManagementSuite from '../components/management/EventsManagementSuite';
import CommunicationSuite from '../components/management/CommunicationSuite';
import ReportsAnalyticsSuite from '../components/management/ReportsAnalyticsSuite';
import ReportsExportsSuite from '../components/management/ReportsExportsSuite';
import MyProfileSuite from '../components/management/MyProfileSuite';
import SettingsSecuritySuite from '../components/management/SettingsSecuritySuite';
import PermissionsHierarchySuite from '../components/management/PermissionsHierarchySuite';
import ApprovalCentreSuite from '../components/management/ApprovalCentreSuite';
import ApprovalHistorySuite from '../components/management/ApprovalHistorySuite';
import SubSuperAdminDashboard from '../components/management/SubSuperAdminDashboard';
import SuperAdminExecutiveDashboard from '../components/management/SuperAdminExecutiveDashboard';
import AdminActivitySuite from '../components/management/AdminActivitySuite';
import SuperAdminSystemSuite from '../components/management/SuperAdminSystemSuite';
import {
  ManagementAttendanceView,
  ManagementTimetableView,
  ManagementFeesView,
  ManagementExtraModules,
} from '../components/management/ManagementOperationsViews';
import { api } from '../lib/api';
import { formatClassLabel, formatCurrencyInr, formatIstTime, normalizeClassForApi } from '../lib/format';
import { CLASS_OPTIONS } from '../data/schoolData';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'students', label: 'Student Management', icon: Users, group: 'SCHOOL MANAGEMENT' },
  { key: 'teachers', label: 'Faculty & Staff', icon: GraduationCap, group: 'SCHOOL MANAGEMENT' },
  { key: 'academics', label: 'Classes & Sections', icon: Building2, group: 'SCHOOL MANAGEMENT' },
  { key: 'subjects', label: 'Subjects & Syllabus', icon: BookOpen, group: 'SCHOOL MANAGEMENT' },
  { key: 'attendance', label: 'Attendance Management', icon: ClipboardCheck, group: 'ACADEMIC OPERATIONS' },
  { key: 'timetable', label: 'Timetable Management', icon: Clock, group: 'ACADEMIC OPERATIONS' },
  { key: 'examinations', label: 'Examinations & Marks', icon: Award, group: 'ACADEMIC OPERATIONS' },
  { key: 'academic-reports', label: 'Academic Reports', icon: FileSpreadsheet, group: 'ACADEMIC OPERATIONS' },
  { key: 'fees', label: 'Fees & Receipts', icon: Wallet, group: 'STUDENT SERVICES' },
  { key: 'certificates', label: 'Certificates & Documents', icon: FileCheck2, group: 'STUDENT SERVICES' },
  { key: 'discipline', label: 'Discipline & Merits', icon: ShieldAlert, group: 'STUDENT SERVICES' },
  { key: 'transport', label: 'Transport Management', icon: Bus, group: 'STUDENT SERVICES' },
  { key: 'leaves', label: 'Leave Management', icon: CalendarCheck, group: 'ADMINISTRATIVE OPERATIONS' },
  { key: 'appointments', label: 'Appointments & Enquiries', icon: UserCheck, group: 'ADMINISTRATIVE OPERATIONS' },
  { key: 'inventory', label: 'Inventory & Assets', icon: Boxes, group: 'ADMINISTRATIVE OPERATIONS' },
  { key: 'tasks', label: 'Tasks & Responsibilities', icon: CheckSquare, group: 'ADMINISTRATIVE OPERATIONS' },
  { key: 'notices', label: 'Notices & Circulars', icon: Megaphone, group: 'COMMUNICATION' },
  { key: 'events', label: 'Events Management', icon: Calendar, group: 'COMMUNICATION' },
  { key: 'communication', label: 'Messages & Communication', icon: MessageSquare, group: 'COMMUNICATION' },
  { key: 'analytics', label: 'Reports & Analytics', icon: BarChart3, group: 'REPORTS' },
  { key: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet, group: 'REPORTS' },
  { key: 'profile', label: 'My Profile', icon: User, group: 'ACCOUNT' },
  { key: 'settings', label: 'Settings & Security', icon: Settings, group: 'ACCOUNT' },
  { key: 'permissions', label: 'Permissions & Hierarchy', icon: ShieldAlert, group: 'ACCOUNT' },
];

const SUB_SUPER_ADMIN_NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'students', label: 'Student Management', icon: Users, group: 'SCHOOL MANAGEMENT' },
  { key: 'teachers', label: 'Faculty & Staff', icon: GraduationCap, group: 'SCHOOL MANAGEMENT' },
  { key: 'academics', label: 'Classes & Sections', icon: Building2, group: 'SCHOOL MANAGEMENT' },
  { key: 'subjects', label: 'Subjects & Syllabus', icon: BookOpen, group: 'SCHOOL MANAGEMENT' },
  { key: 'attendance', label: 'Attendance Management', icon: ClipboardCheck, group: 'ACADEMIC MANAGEMENT' },
  { key: 'timetable', label: 'Timetable Management', icon: Clock, group: 'ACADEMIC MANAGEMENT' },
  { key: 'examinations', label: 'Examinations & Marks', icon: Award, group: 'ACADEMIC MANAGEMENT' },
  { key: 'academic-reports', label: 'Academic Reports', icon: FileSpreadsheet, group: 'ACADEMIC MANAGEMENT' },
  { key: 'approvals', label: 'Approval Centre', icon: CheckSquare, group: 'APPROVALS & REQUESTS' },
  { key: 'leaves', label: 'Leave Approvals', icon: CalendarCheck, group: 'APPROVALS & REQUESTS' },
  { key: 'fees', label: 'Fee Approval Requests', icon: Wallet, group: 'APPROVALS & REQUESTS' },
  { key: 'certificates', label: 'Certificate Approvals', icon: FileCheck2, group: 'APPROVALS & REQUESTS' },
  { key: 'appointments', label: 'Appointments & Enquiries', icon: UserCheck, group: 'APPROVALS & REQUESTS' },
  { key: 'discipline', label: 'Discipline & Merits', icon: ShieldAlert, group: 'STUDENT & SCHOOL OPERATIONS' },
  { key: 'transport', label: 'Transport Management', icon: Bus, group: 'STUDENT & SCHOOL OPERATIONS' },
  { key: 'inventory', label: 'Inventory & Assets', icon: Boxes, group: 'STUDENT & SCHOOL OPERATIONS' },
  { key: 'tasks', label: 'Tasks & Responsibilities', icon: CheckSquare, group: 'STUDENT & SCHOOL OPERATIONS' },
  { key: 'notices', label: 'Notices & Circulars', icon: Megaphone, group: 'COMMUNICATION' },
  { key: 'events', label: 'Events Management', icon: Calendar, group: 'COMMUNICATION' },
  { key: 'communication', label: 'Messages & Communication', icon: MessageSquare, group: 'COMMUNICATION' },
  { key: 'analytics', label: 'Reports & Analytics', icon: BarChart3, group: 'REPORTS & MONITORING' },
  { key: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet, group: 'REPORTS & MONITORING' },
  { key: 'activity', label: 'Administrative Activity', icon: Activity, group: 'REPORTS & MONITORING' },
  { key: 'permissions', label: 'Permissions & Hierarchy', icon: ShieldAlert, group: 'ADMINISTRATION & GOVERNANCE' },
  { key: 'audit-history', label: 'Approval History', icon: History, group: 'ADMINISTRATION & GOVERNANCE' },
  { key: 'profile', label: 'My Profile', icon: User, group: 'ACCOUNT' },
  { key: 'settings', label: 'Settings & Security', icon: Settings, group: 'ACCOUNT' },
];

const SUPER_ADMIN_NAV_ITEMS = [
  { key: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
  { key: 'students', label: 'Student Management', icon: Users, group: 'SCHOOL MANAGEMENT' },
  { key: 'teachers', label: 'Faculty & Staff', icon: GraduationCap, group: 'SCHOOL MANAGEMENT' },
  { key: 'academics', label: 'Classes & Sections', icon: Building2, group: 'SCHOOL MANAGEMENT' },
  { key: 'subjects', label: 'Subjects & Syllabus', icon: BookOpen, group: 'SCHOOL MANAGEMENT' },
  { key: 'attendance', label: 'Attendance Management', icon: ClipboardCheck, group: 'ACADEMIC GOVERNANCE' },
  { key: 'timetable', label: 'Timetable Management', icon: Clock, group: 'ACADEMIC GOVERNANCE' },
  { key: 'examinations', label: 'Examinations & Results', icon: Award, group: 'ACADEMIC GOVERNANCE' },
  { key: 'academic-reports', label: 'Academic Reports', icon: FileSpreadsheet, group: 'ACADEMIC GOVERNANCE' },
  { key: 'approvals', label: 'Executive Approval Centre', icon: CheckSquare, group: 'APPROVALS & EXECUTIVE DECISIONS' },
  { key: 'financial-approvals', label: 'Financial Approvals', icon: Wallet, group: 'APPROVALS & EXECUTIVE DECISIONS' },
  { key: 'leaves', label: 'Leave Approvals', icon: CalendarCheck, group: 'APPROVALS & EXECUTIVE DECISIONS' },
  { key: 'certificates', label: 'Certificate Approvals', icon: FileCheck2, group: 'APPROVALS & EXECUTIVE DECISIONS' },
  { key: 'appointments', label: 'Appointments & Enquiries', icon: UserCheck, group: 'APPROVALS & EXECUTIVE DECISIONS' },
  { key: 'fees', label: 'Fee Management', icon: Wallet, group: 'FINANCE & ACCOUNTS' },
  { key: 'transactions', label: 'Payments & Transactions', icon: CreditCard, group: 'FINANCE & ACCOUNTS' },
  { key: 'financial-reports', label: 'Financial Reports', icon: FileSpreadsheet, group: 'FINANCE & ACCOUNTS' },
  { key: 'discipline', label: 'Discipline & Merits', icon: ShieldAlert, group: 'SCHOOL OPERATIONS' },
  { key: 'transport', label: 'Transport Management', icon: Bus, group: 'SCHOOL OPERATIONS' },
  { key: 'inventory', label: 'Inventory & Assets', icon: Boxes, group: 'SCHOOL OPERATIONS' },
  { key: 'tasks', label: 'Tasks & Responsibilities', icon: CheckSquare, group: 'SCHOOL OPERATIONS' },
  { key: 'notices', label: 'Notices & Circulars', icon: Megaphone, group: 'COMMUNICATION & EVENTS' },
  { key: 'events', label: 'Events Management', icon: Calendar, group: 'COMMUNICATION & EVENTS' },
  { key: 'communication', label: 'Messages & Communication', icon: MessageSquare, group: 'COMMUNICATION & EVENTS' },
  { key: 'analytics', label: 'Reports & Analytics', icon: BarChart3, group: 'REPORTS & ANALYTICS' },
  { key: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet, group: 'REPORTS & ANALYTICS' },
  { key: 'activity', label: 'Administrative Activity', icon: Activity, group: 'REPORTS & ANALYTICS' },
  { key: 'users', label: 'User Management', icon: Users, group: 'USER & ACCESS GOVERNANCE' },
  { key: 'permissions', label: 'Permissions & Hierarchy', icon: ShieldAlert, group: 'USER & ACCESS GOVERNANCE' },
  { key: 'audit-history', label: 'Approval & Audit History', icon: History, group: 'USER & ACCESS GOVERNANCE' },
  { key: 'platform-admin', label: 'Platform Administration', icon: Server, group: 'PLATFORM & SYSTEM' },
  { key: 'backups', label: 'Backup & Data Management', icon: Database, group: 'PLATFORM & SYSTEM' },
  { key: 'configuration', label: 'System Configuration', icon: Sliders, group: 'PLATFORM & SYSTEM' },
  { key: 'profile', label: 'My Profile', icon: User, group: 'ACCOUNT' },
  { key: 'settings', label: 'Security & Settings', icon: Settings, group: 'ACCOUNT' },
];

const TAB_KEY_ALIASES = {
  'approval-centre': 'approvals',
  'payments-transactions': 'transactions',
  'admin-activity': 'activity',
  'user-management': 'users',
  'approval-history': 'audit-history',
  'platform-administration': 'platform-admin',
  'backup-data': 'backups',
  'system-configuration': 'configuration',
};

const ALL_KNOWN_TAB_KEYS = new Set([
  ...NAV_ITEMS.map((i) => i.key),
  ...SUB_SUPER_ADMIN_NAV_ITEMS.map((i) => i.key),
  ...SUPER_ADMIN_NAV_ITEMS.map((i) => i.key),
]);

export default function ManagementPortal({ user, basePath = '/management', onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const resolveSlug = (pathname) => {
    const raw = String(pathname || '').replace(/^\/(management|platform-admin)\/?/, '').split('/')[0];
    if (!raw || raw === 'overview') return 'dashboard';
    const canonical = TAB_KEY_ALIASES[raw] || raw;
    return ALL_KNOWN_TAB_KEYS.has(canonical) ? canonical : 'dashboard';
  };
  const [activeTab, setActiveTabState] = useState(() => resolveSlug(location.pathname));
  useEffect(() => {
    const next = resolveSlug(location.pathname);
    if (next === 'platform-admin') {
      navigate('/platform-admin', { replace: true });
      return;
    }
    setActiveTabState(next);
  }, [location.pathname, navigate]);
  function setActiveTab(nextKey) {
    const canonical = TAB_KEY_ALIASES[nextKey] || nextKey;
    if (canonical === 'platform-admin') {
      navigate('/platform-admin');
      return;
    }
    setActiveTabState(canonical);
    const cleanBase = basePath || '/management';
    const targetUrl = canonical === 'dashboard' ? cleanBase : `${cleanBase}/${canonical}`;
    if (location.pathname !== targetUrl) {
      navigate(targetUrl);
    }
  }
  const [loading, setLoading] = useState(true);
  const [clock, setClock] = useState(() => formatIstTime());
  const [overview, setOverview] = useState({});
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [grades, setGrades] = useState([]);
  const [subjectsList, setSubjectsList] = useState([]);
  const [academicYearsList, setAcademicYearsList] = useState([]);
  const [fees, setFees] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [exams, setExams] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [discipline, setDiscipline] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [events, setEvents] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [myPermissions, setMyPermissions] = useState(null);
  const [pendingCounts, setPendingCounts] = useState({
    tasks: 0,
    certificates: 0,
    messages: 0,
    feeApprovals: 0,
    approvalCentreTotal: 0,
  });

  // Student filters + Dossier modal
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [dossierAction, setDossierAction] = useState(null);

  // Modals
  const [addStudentModal, setAddStudentModal] = useState(false);
  const [addTeacherModal, setAddTeacherModal] = useState(false);
  const [addClassModal, setAddClassModal] = useState(false);
  const [deleteClassTarget, setDeleteClassTarget] = useState(null);
  const [passwordModal, setPasswordModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', msg: '' });
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const [newStudent, setNewStudent] = useState({
    admissionNo: '',
    fullName: '',
    class: 'Class 10',
    section: 'A',
    gender: 'male',
    phone: '',
    parentName: '',
  });
  const [newTeacher, setNewTeacher] = useState({
    fullName: '',
    employeeId: '',
    email: '',
    gender: 'female',
    subject: 'Mathematics',
    assignedClass: '',
    isClassTeacher: false,
    phone: '',
  });
  const [newClassForm, setNewClassForm] = useState({
    className: 'Class 10',
    section: 'A',
  });
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    const t = setInterval(() => setClock(formatIstTime()), 1000);
    return () => clearInterval(t);
  }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const [
        dashRes,
        stuRes,
        teaRes,
        clsRes,
        grdRes,
        feeRes,
        ttRes,
        exRes,
        lvRes,
        disRes,
        aptRes,
        admRes,
        evRes,
        notiRes,
        subRes,
        yrRes,
        permRes,
        tasksRes,
        certsRes,
        msgsRes,
        approvalCentreRes,
      ] = await Promise.allSettled([
        api.getManagementDashboard(),
        api.getStudents(),
        api.getTeachers(),
        api.getClasses(),
        api.getGrades(),
        api.getFees(),
        api.getTimetable(),
        api.getExams(),
        api.getMyLeaves(),
        api.getDiscipline(),
        api.getAppointments(),
        api.getAdmissions(),
        api.getEvents(),
        api.getManagementNotifications(),
        api.getSubjects(),
        api.getAcademicYears(),
        api.getMyPermissions().catch(() => null),
        api.getTasks().catch(() => null),
        api.getCertificates().catch(() => null),
        api.getManagementMessages().catch(() => null),
        api.getApprovalCentre().catch(() => null),
      ]);

      const asList = (res, ...keys) => {
        if (res?.status !== 'fulfilled') return null;
        const raw = res.value?.data ?? res.value;
        if (Array.isArray(raw)) return raw;
        if (raw && typeof raw === 'object') {
          for (const k of keys) {
            if (Array.isArray(raw[k])) return raw[k];
          }
          if (raw.data && typeof raw.data === 'object') {
            if (Array.isArray(raw.data)) return raw.data;
            for (const k of keys) {
              if (Array.isArray(raw.data[k])) return raw.data[k];
            }
          }
        }
        return [];
      };

      if (dashRes.status === 'fulfilled') {
        const ov = dashRes.value?.data ?? dashRes.value;
        setOverview(ov && typeof ov === 'object' && !Array.isArray(ov) ? ov : {});
      }
      const stuList = asList(stuRes, 'students', 'records', 'items');
      if (stuList) setStudents(stuList);
      const teaList = asList(teaRes, 'teachers', 'records', 'items');
      if (teaList) setTeachers(teaList);
      const clsList = asList(clsRes, 'classes', 'records', 'items');
      if (clsList) setClasses(clsList);
      const grdList = asList(grdRes, 'grades', 'records', 'items');
      if (grdList) setGrades(grdList);
      const feeList = asList(feeRes, 'records', 'fees', 'items');
      if (feeList) setFees(feeList);

      if (ttRes.status === 'fulfilled') {
        const ttRaw = ttRes.value?.data ?? ttRes.value;
        if (Array.isArray(ttRaw)) {
          setTimetable(ttRaw);
        } else if (Array.isArray(ttRaw?.timetable)) {
          setTimetable(ttRaw.timetable);
        } else if (Array.isArray(ttRaw?.slots)) {
          setTimetable(ttRaw.slots);
        } else if (Array.isArray(ttRaw?.classes)) {
          setTimetable(
            ttRaw.classes.flatMap((c) =>
              (Array.isArray(c?.dbSlots) ? c.dbSlots : []).map((s) => ({
                ...s,
                className: s.className || c.class || c.key,
              }))
            )
          );
        } else {
          setTimetable([]);
        }
      }

      const exList = asList(exRes, 'exams', 'records', 'items');
      if (exList) setExams(exList);
      const lvList = asList(lvRes, 'leaves', 'records', 'items');
      if (lvList) setLeaves(lvList);
      const disList = asList(disRes, 'incidents', 'records', 'items');
      if (disList) setDiscipline(disList);
      const aptList = asList(aptRes, 'appointments', 'records', 'items');
      if (aptList) setAppointments(aptList);
      const admList = asList(admRes, 'applications', 'admissions', 'records', 'items');
      if (admList) setAdmissions(admList);
      const evList = asList(evRes, 'events', 'records', 'items');
      if (evList) setEvents(evList);
      const notiList = asList(notiRes, 'notifications', 'records', 'items');
      if (notiList) setNotifications(notiList);
      const subList = asList(subRes, 'subjects', 'records', 'items');
      if (subList) setSubjectsList(subList);
      const yrList = asList(yrRes, 'years', 'records', 'items');
      if (yrList) setAcademicYearsList(yrList);
      if (permRes?.status === 'fulfilled' && permRes.value) {
        setMyPermissions(permRes.value?.data || permRes.value);
      }
      const taskItems = asList(tasksRes, 'tasks', 'records', 'items') || [];
      const certItems = asList(certsRes, 'certificates', 'requests', 'records', 'items') || [];
      const msgItems = asList(msgsRes, 'messages', 'records', 'items') || [];
      const centreData =
        approvalCentreRes?.status === 'fulfilled' && approvalCentreRes.value
          ? approvalCentreRes.value?.data || approvalCentreRes.value
          : null;
      setPendingCounts({
        tasks: taskItems.filter((t) => ['PENDING', 'IN_PROGRESS', 'OVERDUE'].includes(String(t?.status || '').toUpperCase())).length,
        certificates: certItems.filter((c) => ['PENDING', 'PENDING_APPROVAL', 'REQUESTED', 'UNDER_REVIEW', 'VERIFICATION_PENDING'].includes(String(c?.status || '').toUpperCase())).length,
        messages: msgItems.filter((m) => !m.isRead).length,
        feeApprovals: Number(centreData?.summary?.fees || 0),
        approvalCentreTotal: Number(centreData?.summary?.totalPending || 0),
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const filteredStudents = useMemo(() => {
    return (Array.isArray(students) ? students : []).filter((s) => {
      const name = (s.fullName || `${s.firstName || ''} ${s.lastName || ''}`).toLowerCase();
      const adm = String(s.admissionNo || s.admissionNumber || s.rollNo || s.rollNumber || '').toLowerCase();
      const matchesQ = !search || name.includes(search.toLowerCase()) || adm.includes(search.toLowerCase());
      const clsLabel = formatClassLabel(s.class);
      const matchesC = classFilter === 'ALL' || clsLabel === classFilter;
      const matchesS = sectionFilter === 'ALL' || String(s.section || 'A').toUpperCase() === sectionFilter;
      return matchesQ && matchesC && matchesS;
    });
  }, [students, search, classFilter, sectionFilter]);

  function openAddStudentModal() {
    setModalError('');
    setNewStudent({
      admissionNo: `SV2026${String(Math.floor(100 + Math.random() * 900))}`,
      fullName: '',
      class: 'Class 10',
      section: 'A',
      gender: 'male',
      phone: '',
      parentName: '',
    });
    setAddStudentModal(true);
  }

  async function handleAddStudent(e) {
    e.preventDefault();
    setModalError('');
    setActionMsg('');
    setSaving(true);
    try {
      const admNo = String(newStudent.admissionNo || '').trim() || `SV2026${Date.now().toString().slice(-4)}`;
      await api.createStudent({
        admissionNo: admNo,
        fullName: newStudent.fullName.trim(),
        gender: String(newStudent.gender || 'male').toLowerCase(),
        class: normalizeClassForApi(newStudent.class),
        section: String(newStudent.section || 'A').trim().toUpperCase(),
        parentName: newStudent.parentName.trim(),
        fatherName: newStudent.parentName.trim(),
        parentPhone: newStudent.phone.trim(),
        phone: newStudent.phone.trim(),
      });
      setAddStudentModal(false);
      setActionMsg(`Student ${newStudent.fullName.trim()} (${admNo}) enrolled successfully.`);
      loadAll();
    } catch (err) {
      setModalError(err.message || 'Could not enroll student. Check all required fields.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddTeacher(e) {
    e.preventDefault();
    setModalError('');
    setActionMsg('');
    setSaving(true);
    try {
      const assignedCls = newTeacher.assignedClass ? normalizeClassForApi(newTeacher.assignedClass) : '';
      await api.createTeacher({
        fullName: newTeacher.fullName.trim(),
        employeeId: newTeacher.employeeId.trim(),
        email: newTeacher.email.trim(),
        gender: String(newTeacher.gender || 'female').toLowerCase(),
        phone: newTeacher.phone.trim(),
        specialization: newTeacher.subject.trim() || 'Mathematics',
        assignedSubjects: [newTeacher.subject.trim() || 'Mathematics'],
        assignedClasses: assignedCls
          ? [
              {
                class: assignedCls,
                section: 'A',
                subject: newTeacher.subject.trim() || 'Core Subject',
                isClassTeacher: Boolean(newTeacher.isClassTeacher),
              },
            ]
          : [],
      });
      setAddTeacherModal(false);
      setNewTeacher({
        fullName: '',
        employeeId: '',
        email: '',
        gender: 'female',
        subject: 'Mathematics',
        assignedClass: '',
        isClassTeacher: false,
        phone: '',
      });
      setActionMsg(
        isExecutiveSuper
          ? 'Faculty record and account saved.'
          : 'Faculty employment profile created (Pending account provisioning by Principal / Vice Principal).'
      );
      loadAll();
    } catch (err) {
      setModalError(err.message || 'Could not save faculty member.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddClass(e) {
    e.preventDefault();
    setModalError('');
    setActionMsg('');
    setSaving(true);
    try {
      const clsVal = normalizeClassForApi(newClassForm.className);
      await api.createClass({
        name: clsVal,
        className: clsVal,
        section: String(newClassForm.section || 'A').trim().toUpperCase(),
      });
      setAddClassModal(false);
      setActionMsg(`Added ${newClassForm.className} Section ${newClassForm.section}.`);
      loadAll();
    } catch (err) {
      setModalError(err.message || 'Could not create class.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteClass() {
    if (!deleteClassTarget) return;
    setModalError('');
    setSaving(true);
    try {
      if (deleteClassTarget.gradeId) {
        const parentGrade = grades.find((g) => g._id === deleteClassTarget.gradeId);
        const remaining = (parentGrade?.sections || []).filter(
          (s) => String(s).toUpperCase() !== String(deleteClassTarget.section).toUpperCase()
        );
        if (remaining.length > 0) {
          await api.updateGrade(deleteClassTarget.gradeId, { sections: remaining });
        } else {
          await api.updateGrade(deleteClassTarget.gradeId, { isActive: false });
        }
      } else if (deleteClassTarget._id) {
        await api.updateClass(deleteClassTarget._id, { isActive: false, status: 'ARCHIVED' });
      }
      setDeleteClassTarget(null);
      setActionMsg('Class / section removed cleanly.');
      loadAll();
    } catch (err) {
      setModalError(err.message || 'Could not remove class.');
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwdForm((p) => ({ ...p, msg: '' }));
    try {
      await api.changePassword(pwdForm.currentPassword, pwdForm.newPassword);
      setPwdForm({ currentPassword: '', newPassword: '', msg: 'Password updated successfully.' });
    } catch (err) {
      setPwdForm((p) => ({ ...p, msg: err.message || 'Failed to update password.' }));
    }
  }

  const safeStudents = Array.isArray(students) ? students : [];
  const safeTeachers = Array.isArray(teachers) ? teachers : [];
  const safeClasses = Array.isArray(classes) ? classes : [];
  const safeGrades = Array.isArray(grades) ? grades : [];
  const safeFees = Array.isArray(fees) ? fees : [];
  const safeExams = Array.isArray(exams) ? exams : [];
  const safeLeaves = Array.isArray(leaves) ? leaves : [];
  const safeAppointments = Array.isArray(appointments) ? appointments : [];
  const safeAdmissions = Array.isArray(admissions) ? admissions : [];
  const safeEvents = Array.isArray(events) ? events : [];
  const safeNotifications = Array.isArray(notifications) ? notifications : [];

  const normalizedClasses = useMemo(() => {
    const activeDb = safeClasses.filter((c) => String(c.status || 'ACTIVE').toUpperCase() !== 'INACTIVE');
    if (activeDb.length > 0) return activeDb;
    if (safeClasses.length > 0) return safeClasses;
    if (safeGrades.length > 0) {
      return safeGrades.flatMap((g) =>
        (Array.isArray(g?.sections) && g.sections.length > 0 ? g.sections : ['A']).map((sec) => ({
          _id: `${g._id}-${sec}`,
          gradeId: g._id,
          name: g.label || g.name,
          className: g.name,
          section: sec,
          classTeacher: null,
          syllabusCompletion: 0,
        }))
      );
    }
    return [];
  }, [safeClasses, safeGrades]);

  const activeStudentsCount =
    overview?.studentCount?.active ??
    safeStudents.filter((s) => String(s.status || 'ACTIVE').toUpperCase() === 'ACTIVE').length;
  const totalFacultyAndStaff =
    overview?.teacherCount?.totalStaff ?? overview?.teacherCount?.total ?? safeTeachers.length;
  const totalClassesCount = overview?.academic?.totalClasses ?? safeGrades.length;
  const totalSectionsCount = overview?.academic?.totalSections ?? normalizedClasses.length;
  const pendingAdmissionsCount =
    overview?.approvals?.pendingAdmissions ??
    safeAdmissions.filter((a) => ['SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_VERIFICATION'].includes(String(a.status || '').toUpperCase())).length;
  const pendingLeavesCount =
    overview?.approvals?.pendingLeaves ??
    safeLeaves.filter((l) => ['PENDING', 'APPLIED'].includes(String(l.status || '').toUpperCase())).length;
  const pendingFeesAmount =
    overview?.finances?.totalOutstanding ??
    safeFees.reduce((sum, f) => sum + Number(f?.dueAmount ?? 0), 0);
  const upcomingExamsList = Array.isArray(overview?.upcomingExams) && overview.upcomingExams.length > 0
    ? overview.upcomingExams
    : safeExams.filter((ex) => String(ex?.status || '').toUpperCase() !== 'COMPLETED');
  const upcomingEventsList = Array.isArray(overview?.upcomingEvents) && overview.upcomingEvents.length > 0
    ? overview.upcomingEvents
    : safeEvents.filter((ev) => String(ev?.status || '').toUpperCase() !== 'COMPLETED');
  const dashboardNotifications = Array.isArray(overview?.notifications) && overview.notifications.length > 0
    ? overview.notifications
    : safeNotifications;
  const parentEnquiriesData =
    overview?.parentEnquiries && typeof overview.parentEnquiries === 'object'
      ? {
          totalNew: overview.parentEnquiries.totalNew ?? 0,
          items: Array.isArray(overview.parentEnquiries.items) ? overview.parentEnquiries.items : [],
        }
      : {
          totalNew: safeAppointments.filter((ap) => String(ap?.status || '').toUpperCase() === 'PENDING_APPROVAL').length,
          items: safeAppointments,
        };
  const approvalQueueItems = Array.isArray(overview?.approvals?.queue) ? overview.approvals.queue : [];
  const combinedQueueItems = [...approvalQueueItems, ...parentEnquiriesData.items];
  const studentAttendanceSummary = overview?.attendance?.isMarkedToday
    ? `${overview.attendance.schoolAttendancePercentage}% (${overview.attendance.todayPresent}/${overview.attendance.expectedStudents})`
    : 'Not Marked Today';
  const staffAttendanceData = overview?.staffAttendance || {
    totalStaff: totalFacultyAndStaff,
    presentToday: Math.max(0, totalFacultyAndStaff - (overview?.teacherCount?.onLeave ?? 0)),
    onLeaveToday: overview?.teacherCount?.onLeave ?? 0,
  };
  const staffAttendanceSummary =
    staffAttendanceData.totalStaff > 0
      ? `${staffAttendanceData.presentToday}/${staffAttendanceData.totalStaff} Present (${staffAttendanceData.onLeaveToday} on leave)`
      : '0 Recorded';

  const metrics = [
    { label: 'TOTAL ACTIVE STUDENTS', value: activeStudentsCount, sub: `${overview?.studentCount?.total ?? safeStudents.length} Total in Register` },
    { label: 'FACULTY & STAFF', value: totalFacultyAndStaff, sub: `${safeTeachers.length} Faculty Members` },
    { label: 'CLASSES & SECTIONS', value: `${totalClassesCount} / ${totalSectionsCount}`, sub: `${totalClassesCount} Classes • ${totalSectionsCount} Sections` },
    { label: "TODAY'S STUDENT ATTENDANCE", value: studentAttendanceSummary, sub: `${overview?.attendance?.totalRegistersSubmitted ?? 0} Registers Submitted` },
    { label: "TODAY'S STAFF ATTENDANCE", value: staffAttendanceSummary, sub: `${staffAttendanceData.onLeaveToday} Approved Leave(s) Today` },
    { label: 'PENDING ADMISSIONS', value: pendingAdmissionsCount, sub: 'Awaiting Review / Verification' },
    { label: 'PENDING FEE COLLECTIONS', value: formatCurrencyInr(pendingFeesAmount), sub: `${formatCurrencyInr(overview.finances?.totalCollected ?? 0)} Collected` },
    { label: 'UPCOMING EXAMINATIONS', value: upcomingExamsList.length, sub: 'Scheduled & Ongoing Cycles' },
    { label: 'PENDING LEAVE REQUESTS', value: pendingLeavesCount, sub: 'Requires Staff Review' },
    { label: 'NEW PARENT ENQUIRIES', value: parentEnquiriesData.totalNew ?? 0, sub: 'Support, Contact & Messages' },
    { label: 'UPCOMING SCHOOL EVENTS', value: upcomingEventsList.length, sub: 'Active Campus Calendar' },
    { label: 'ADMIN NOTIFICATIONS', value: dashboardNotifications.length, sub: 'Recent Campus Alerts' },
  ];

  const userRoleUpper = String(user?.role || '').toUpperCase();
  const isSuperAuthority = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(userRoleUpper);
  const isExecutiveSuper = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(
    userRoleUpper
  );
  const isVicePrincipalTier = ['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(userRoleUpper);
  const resolvedPortalLabel = isSuperAuthority
    ? 'SUPER ADMIN PORTAL • PRINCIPAL'
    : isVicePrincipalTier
    ? 'SUB SUPER ADMIN PORTAL • VICE PRINCIPAL'
    : 'SUB ADMIN PORTAL';

  const pendingAppointmentsCount = safeAppointments.filter((ap) =>
    ['PENDING', 'PENDING_APPROVAL', 'REQUESTED'].includes(String(ap?.status || '').toUpperCase())
  ).length;
  const unreadNotiCount = safeNotifications.filter((n) => !n.isRead).length;

  const visibleNavItems = useMemo(() => {
    const computedApprovalTotal =
      pendingCounts.approvalCentreTotal ||
      pendingAdmissionsCount +
        pendingLeavesCount +
        pendingCounts.feeApprovals +
        pendingCounts.certificates +
        pendingAppointmentsCount;

    const badgeMap = {
      students: pendingAdmissionsCount,
      approvals: computedApprovalTotal,
      'financial-approvals': pendingCounts.feeApprovals,
      fees: pendingCounts.feeApprovals,
      certificates: pendingCounts.certificates,
      leaves: pendingLeavesCount,
      appointments: Math.max(pendingAppointmentsCount, Number(parentEnquiriesData.totalNew || 0)),
      tasks: pendingCounts.tasks,
      communication: pendingCounts.messages + unreadNotiCount,
    };

    const baseList = isSuperAuthority
      ? SUPER_ADMIN_NAV_ITEMS
      : isVicePrincipalTier
      ? SUB_SUPER_ADMIN_NAV_ITEMS
      : NAV_ITEMS;
    const mods = myPermissions?.modules;
    const filtered = isSuperAuthority || !mods
      ? baseList
      : isVicePrincipalTier
      ? baseList.filter((item) => {
          if (['dashboard', 'permissions', 'profile', 'settings'].includes(item.key)) {
            return mods[item.key]?.view !== false;
          }
          if (['approvals', 'audit-history', 'activity'].includes(item.key)) {
            return true;
          }
          return mods[item.key]?.view !== false;
        })
      : baseList.filter((item) => {
          if (item.key === 'dashboard' || item.key === 'permissions' || item.key === 'profile' || item.key === 'settings') {
            return mods[item.key]?.view !== false;
          }
          return mods[item.key]?.view === true;
        });

    return filtered.map((item) => ({
      ...item,
      badge: badgeMap[item.key] > 0 ? badgeMap[item.key] : 0,
    }));
  }, [
    isSuperAuthority,
    isExecutiveSuper,
    isVicePrincipalTier,
    myPermissions,
    pendingAdmissionsCount,
    pendingLeavesCount,
    pendingAppointmentsCount,
    parentEnquiriesData.totalNew,
    pendingCounts,
    unreadNotiCount,
  ]);

  const EXECUTIVE_ONLY_TABS = ['approvals', 'audit-history', 'activity'];
  const SUPER_ADMIN_ONLY_TABS = [
    'users',
    'platform-admin',
    'backups',
    'configuration',
  ];
  const isActiveModuleRestricted = Boolean(
    (!isExecutiveSuper && EXECUTIVE_ONLY_TABS.includes(activeTab)) ||
      (!isSuperAuthority && SUPER_ADMIN_ONLY_TABS.includes(activeTab)) ||
      (!isSuperAuthority &&
        myPermissions?.modules?.[activeTab] &&
        myPermissions.modules[activeTab].view === false &&
        !['dashboard', 'permissions'].includes(activeTab))
  );

  return (
    <PortalLayout
      user={user}
      brandTitle="Sri Vidya EM High School"
      portalLabel={resolvedPortalLabel}
      logoutLabel="Logout"
      confirmLogout={true}
      navItems={visibleNavItems}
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
            onClick={loadAll}
            className="rounded-full bg-surface-card border border-black/10 px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sync</span>
          </button>
        </div>
      }
    >
      {actionMsg && (
        <div className="mb-4 rounded-2xl bg-accent-soft border border-brand-accent/35 px-4 py-3 text-xs font-semibold text-accent-gold-ink">
          {actionMsg}
        </div>
      )}

      {isActiveModuleRestricted && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-8 text-center space-y-3 mb-6">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF3DB] text-[#8A6116] border border-[#B48327] mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8A6116] font-bold">
            403 • ACCESS DENIED
          </div>
          <h3 className="text-base font-bold text-[#13294B]">Module Access Restricted</h3>
          <p className="text-xs text-[#4A5568] max-w-lg mx-auto">
            Your profile ({myPermissions?.subAdminCategory || user?.role || 'SUB_ADMIN'}) does not include <span className="font-semibold text-[#13294B]">View</span> access for this module. Higher-level access is managed by Super Admin (Principal) or Sub Super Admin (Vice Principal).
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="rounded-xl bg-[#13294B] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#0C1B33] transition"
            >
              Return to My Authorised Portal
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('permissions')}
              className="rounded-xl border border-[#13294B] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3] transition"
            >
              View My Permissions &amp; Hierarchy
            </button>
          </div>
        </div>
      )}

      {/* 01 DASHBOARD OVERVIEW */}
      {!isActiveModuleRestricted && (
        <>
          {activeTab === 'dashboard' && isSuperAuthority && (
            <SuperAdminExecutiveDashboard
              user={user}
              clock={clock}
              overview={overview}
              pendingCounts={pendingCounts}
              onNavigateTab={setActiveTab}
              onOpenAddStudent={openAddStudentModal}
              onOpenAddEmployee={() => setActiveTab('users')}
            />
          )}

          {activeTab === 'dashboard' && !isSuperAuthority && isExecutiveSuper && (
            <SubSuperAdminDashboard
              user={user}
              clock={clock}
              overview={overview}
              pendingCounts={pendingCounts}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'dashboard' && !isExecutiveSuper && (
        <div className="space-y-5">
          <div className="bg-surface-obsidian text-white border border-white/15 rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui mb-3">
                <Sparkles className="w-3 h-3" />
                <span>Welcome to the Management Portal. • {user?.role || 'MANAGEMENT'}</span>
              </div>
              <h1 className="text-xl sm:text-3xl font-bold tracking-tight">
                {user?.fullName || 'Smt. Gorle Varalakshmi'}
              </h1>
              <p className="text-xs sm:text-sm text-white/75 mt-1 max-w-2xl">
                Manage school operations, monitor academic activities, coordinate staff and oversee
                the overall functioning of Sri Vidya EM High School.
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 shrink-0">
              <div className="font-mono text-[10px] uppercase text-white/80">Campus Clock (IST)</div>
              <div className="font-mono text-lg font-bold tabular-nums mt-0.5">{clock}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {metrics.map((m) => (
              <div key={m.label} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/50">{m.label}</div>
                <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums mt-2">{m.value}</div>
                {m.sub && <div className="text-[11px] text-brand-dark/60 mt-1">{m.sub}</div>}
              </div>
            ))}
          </div>

          {/* Quick Actions */}
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Quick Actions</h3>
                <p className="text-xs text-brand-dark/60">Direct shortcuts to core Sub Admin operations</p>
              </div>
              <span className="font-mono text-[10px] text-brand-dark/55 uppercase">Live Operations Only</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openAddStudentModal}
                className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Student</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalError('');
                  setAddTeacherModal(true);
                }}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:border-black/25"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Faculty Member</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold hover:border-black/25"
              >
                Mark Attendance
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notices')}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold hover:border-black/25"
              >
                Create Announcement
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('fees')}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold hover:border-black/25"
              >
                Record Fee Payment
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('appointments')}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold hover:border-black/25"
              >
                View Pending Requests
              </button>
            </div>
          </div>

          {/* Upcoming Exams, Events, Pending Requests & Admin Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Upcoming Examinations</h3>
                <button type="button" onClick={() => setActiveTab('examinations')} className="font-bold text-brand-accent">
                  Manage ({upcomingExamsList.length})
                </button>
              </div>
              {upcomingExamsList.length === 0 ? (
                <div className="py-4 text-brand-dark/55">No upcoming examinations recorded in database.</div>
              ) : (
                <div className="space-y-2">
                  {upcomingExamsList.slice(0, 4).map((ex, idx) => (
                    <div key={ex.id || ex._id || idx} className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between gap-2">
                      <div>
                        <div className="font-bold">{ex.name}</div>
                        <div className="font-mono text-[10px] text-brand-dark/55">
                          {ex.datesFormatted || (ex.startDate ? String(ex.startDate).slice(0, 10) : 'Scheduled')} • {ex.classes || 'All Classes'}
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold self-center">
                        {ex.status || 'UPCOMING'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Upcoming School Events</h3>
                <button type="button" onClick={() => setActiveTab('events')} className="font-bold text-brand-accent">
                  Calendar ({upcomingEventsList.length})
                </button>
              </div>
              {upcomingEventsList.length === 0 ? (
                <div className="py-4 text-brand-dark/55">No upcoming events recorded in database.</div>
              ) : (
                <div className="space-y-2">
                  {upcomingEventsList.slice(0, 4).map((ev, idx) => (
                    <div key={ev.id || ev._id || idx} className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between gap-2">
                      <div>
                        <div className="font-bold">{ev.title}</div>
                        <div className="font-mono text-[10px] text-brand-dark/55">
                          {ev.date || (ev.startDate ? String(ev.startDate).slice(0, 10) : 'Scheduled')} • {ev.venue || 'Main Campus'}
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold self-center">
                        {ev.category || 'Event'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Pending Requests &amp; Parent Enquiries</h3>
                <button type="button" onClick={() => setActiveTab('appointments')} className="font-bold text-brand-accent">
                  Review All
                </button>
              </div>
              {combinedQueueItems.length === 0 ? (
                <div className="py-4 text-brand-dark/55">No pending admissions, leaves, or parent enquiries recorded.</div>
              ) : (
                <div className="space-y-2">
                  {combinedQueueItems.slice(0, 5).map((item, idx) => (
                    <div key={item.id || idx} className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between gap-2">
                      <div>
                        <div className="font-bold">{item.title || item.subject}</div>
                        <div className="text-[11px] text-brand-dark/65">{item.subtitle || item.name || item.source}</div>
                      </div>
                      <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold self-center">
                        {item.status || 'PENDING'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Important Administrative Notifications</h3>
                <button type="button" onClick={() => setActiveTab('notices')} className="font-bold text-brand-accent">
                  Notices ({dashboardNotifications.length})
                </button>
              </div>
              {dashboardNotifications.length === 0 ? (
                <div className="py-4 text-brand-dark/55">No administrative notifications recorded.</div>
              ) : (
                <div className="space-y-2">
                  {dashboardNotifications.slice(0, 5).map((n, idx) => (
                    <div key={n.id || n._id || idx} className="rounded-2xl bg-surface-tint px-4 py-3">
                      <div className="flex justify-between gap-2">
                        <span className="font-bold">{n.title || 'Administrative Alert'}</span>
                        <span className="font-mono text-[10px] text-brand-dark/55">
                          {n.createdAt ? String(n.createdAt).slice(0, 10) : ''}
                        </span>
                      </div>
                      <div className="text-[11px] text-brand-dark/70 mt-0.5">{n.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold">Recent Student Directory</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('students')}
                  className="text-xs font-bold text-brand-accent"
                >
                  Open All ({students.length})
                </button>
              </div>
              {students.length === 0 ? (
                <div className="py-6 text-center text-xs text-brand-dark/55">
                  No enrolled student rows returned from MongoDB yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {students.slice(0, 5).map((s) => (
                    <button
                      key={s._id}
                      type="button"
                      onClick={() => setSelectedStudent(s)}
                      className="w-full text-left flex items-center justify-between rounded-2xl bg-surface-tint px-4 py-3 text-xs hover:bg-black/5"
                    >
                      <div>
                        <div className="font-bold">
                          {s.fullName || `${s.firstName || ''} ${s.lastName || ''}`.trim()}
                        </div>
                        <div className="font-mono text-[10px] text-brand-dark/55">
                          {s.admissionNo || s.admissionNumber || s.rollNo || s.rollNumber || 'N/A'}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-brand-accent">
                        {formatClassLabel(s.class)} {s.section || 'A'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold">Faculty &amp; Syllabus Truth Check</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('teachers')}
                  className="text-xs font-bold text-brand-accent"
                >
                  Manage ({teachers.length})
                </button>
              </div>
              {teachers.length === 0 ? (
                <div className="py-6 text-center text-xs text-brand-dark/55">
                  0 Teachers assigned in database. Syllabus percentages remain 0% until faculty punch completion.
                </div>
              ) : (
                <div className="space-y-2">
                  {teachers.slice(0, 5).map((t) => (
                    <div key={t._id} className="flex items-center justify-between rounded-2xl bg-surface-tint px-4 py-3 text-xs">
                      <div>
                        <div className="font-bold">{t.fullName || t.name}</div>
                        <div className="font-mono text-[10px] text-brand-dark/55">
                          {t.employeeId || 'ID Pending'} • {t.assignedClass ? formatClassLabel(t.assignedClass) : 'Unassigned'}
                        </div>
                      </div>
                      <span className="font-mono text-[10.5px] font-bold">
                        {t.syllabusCompletion ? `${t.syllabusCompletion}%` : '0% Not Punched'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 02 STUDENTS MANAGEMENT SUITE */}
      {activeTab === 'students' && (
        <StudentManagementSuite
          user={user}
          myPermissions={myPermissions}
          students={safeStudents}
          admissions={safeAdmissions}
          classes={normalizedClasses}
          externalAction={dossierAction}
          onClearExternalAction={() => setDossierAction(null)}
          onOpenDossier={(s) => setSelectedStudent(s)}
          onReload={loadAll}
        />
      )}

      {/* 03 FACULTY & STAFF MANAGEMENT SUITE */}
      {activeTab === 'teachers' && (
        <FacultyManagementSuite
          user={user}
          teachers={safeTeachers}
          onReload={loadAll}
        />
      )}

      {/* 04 CLASSES & SECTIONS MANAGEMENT SUITE */}
      {activeTab === 'academics' && (
        <ClassesSectionsSuite
          user={user}
          classes={safeClasses}
          grades={safeGrades}
          students={safeStudents}
          teachers={safeTeachers}
          onReload={loadAll}
        />
      )}

      {/* 05 SUBJECTS & SYLLABUS MANAGEMENT SUITE */}
      {activeTab === 'subjects' && (
        <SubjectsSyllabusSuite
          user={user}
          subjects={subjectsList}
          classes={safeClasses}
          teachers={safeTeachers}
          academicYears={academicYearsList}
          onReload={loadAll}
        />
      )}

      {activeTab === 'attendance' && (
        <AttendanceManagementSuite
          user={user}
          myPermissions={myPermissions}
          students={safeStudents}
          teachers={safeTeachers}
          onReload={loadAll}
        />
      )}

      {activeTab === 'timetable' && (
        <TimetableManagementSuite
          user={user}
          classes={safeClasses}
          teachers={safeTeachers}
          subjects={subjectsList}
          academicYears={academicYearsList}
          onReload={loadAll}
        />
      )}

      {activeTab === 'examinations' && (
        <ExaminationsMarksSuite
          user={user}
          myPermissions={myPermissions}
          exams={safeExams}
          students={safeStudents}
          subjects={subjectsList}
          academicYears={academicYearsList}
          onReload={loadAll}
        />
      )}

      {activeTab === 'academic-reports' && (
        <AcademicReportsSuite
          exams={safeExams}
          academicYears={academicYearsList}
        />
      )}

      {(activeTab === 'fees' ||
        activeTab === 'financial-approvals' ||
        activeTab === 'transactions') && (
        <FeesReceiptsSuite
          user={user}
          students={students}
          academicYears={academicYearsList}
          initialTab={
            activeTab === 'financial-approvals'
              ? 'approvals'
              : activeTab === 'transactions'
              ? 'payments'
              : 'ledgers'
          }
          onReload={loadAll}
        />
      )}

      {activeTab === 'certificates' && (
        <CertificatesDocumentsSuite
          user={user}
          students={students}
          academicYears={academicYearsList}
          onReload={loadAll}
        />
      )}

      {activeTab === 'discipline' && (
        <DisciplineMeritsSuite
          user={user}
          students={students}
          academicYears={academicYearsList}
          onReload={loadAll}
        />
      )}

      {activeTab === 'transport' && (
        <TransportManagementSuite
          user={user}
          students={students}
          onReload={loadAll}
        />
      )}

      {activeTab === 'leaves' && (
        <LeaveManagementSuite
          user={user}
          teachers={teachers}
          onReload={loadAll}
        />
      )}

      {activeTab === 'appointments' && (
        <AppointmentsEnquiriesSuite
          admissions={admissions}
          onReload={loadAll}
        />
      )}

      {activeTab === 'inventory' && (
        <InventoryAssetsSuite
          user={user}
        />
      )}

      {activeTab === 'tasks' && (
        <TasksResponsibilitiesSuite
          user={user}
        />
      )}

      {activeTab === 'notices' && (
        <NoticesCircularsSuite
          user={user}
          myPermissions={myPermissions}
          onReload={loadAll}
        />
      )}

      {activeTab === 'events' && (
        <EventsManagementSuite
          user={user}
          students={students}
          academicYears={academicYearsList}
          onReload={loadAll}
        />
      )}

      {activeTab === 'communication' && (
        <CommunicationSuite
          user={user}
          students={students}
          onReload={loadAll}
        />
      )}

      {activeTab === 'analytics' && (
        <ReportsAnalyticsSuite
          academicYears={academicYearsList}
        />
      )}

      {(activeTab === 'reports' || activeTab === 'financial-reports') && (
        <ReportsExportsSuite
          user={user}
          academicYears={academicYearsList}
          initialReportType={activeTab === 'financial-reports' ? 'FEES' : 'STUDENTS'}
        />
      )}

      {activeTab === 'users' && isSuperAuthority && (
        <SuperAdminSystemSuite
          user={user}
          section="users"
          onNavigateTab={setActiveTab}
          onReload={loadAll}
        />
      )}

      {activeTab === 'backups' && isSuperAuthority && (
        <SuperAdminSystemSuite
          user={user}
          section="backups"
          onNavigateTab={setActiveTab}
          onReload={loadAll}
        />
      )}

      {activeTab === 'configuration' && isSuperAuthority && (
        <SuperAdminSystemSuite
          user={user}
          section="config"
          onNavigateTab={setActiveTab}
          onReload={loadAll}
        />
      )}

      {activeTab === 'profile' && (
        <MyProfileSuite
          user={user}
          onOpenChangePassword={() => setPasswordModal(true)}
          onNavigateTab={setActiveTab}
          onReload={loadAll}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsSecuritySuite
          user={user}
        />
      )}

      {activeTab === 'approvals' && (
        <ApprovalCentreSuite
          user={user}
          onNavigateTab={setActiveTab}
          onReload={loadAll}
        />
      )}

      {activeTab === 'audit-history' && (
        <ApprovalHistorySuite />
      )}

      {activeTab === 'activity' && (
        <AdminActivitySuite />
      )}

      {![
        'dashboard',
        'students',
        'teachers',
        'academics',
        'subjects',
        'attendance',
        'timetable',
        'examinations',
        'academic-reports',
        'fees',
        'certificates',
        'discipline',
        'transport',
        'leaves',
        'appointments',
        'inventory',
        'tasks',
        'notices',
        'events',
        'communication',
        'analytics',
        'reports',
        'financial-reports',
        'financial-approvals',
        'transactions',
        'profile',
        'settings',
        'permissions',
        'approvals',
        'audit-history',
        'activity',
        'users',
        'platform-admin',
        'backups',
        'configuration',
      ].includes(activeTab) && (
        <ManagementExtraModules
          tab={activeTab}
          user={user}
          students={students}
          teachers={teachers}
          classes={normalizedClasses}
          fees={fees}
          exams={exams}
          leaves={leaves}
          discipline={discipline}
          appointments={appointments}
          events={events}
          admissions={admissions}
          notifications={notifications}
          onRefresh={loadAll}
          onNavigateTab={setActiveTab}
          onOpenChangePassword={() => setPasswordModal(true)}
        />
      )}
        </>
      )}

      {activeTab === 'permissions' && (
        <PermissionsHierarchySuite
          user={user}
          myPermissions={myPermissions}
          onReload={loadAll}
        />
      )}

      {/* 14-Tab Student Dossier + 4-Step TC Modal */}
      <StudentDossierModal
        student={selectedStudent}
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        onReload={loadAll}
        onEditStudent={(s) => {
          setSelectedStudent(null);
          setActiveTab('students');
          setDossierAction({ type: 'edit', student: s, ts: Date.now() });
        }}
        onAllocateClass={(s) => {
          setSelectedStudent(null);
          setActiveTab('students');
          setDossierAction({ type: 'allocate', student: s, ts: Date.now() });
        }}
        onManageAdmNo={(s) => {
          setSelectedStudent(null);
          setActiveTab('students');
          setDossierAction({ type: 'admno', student: s, ts: Date.now() });
        }}
        onManageStatus={(s) => {
          setSelectedStudent(null);
          setActiveTab('students');
          setDossierAction({ type: 'status', student: s, ts: Date.now() });
        }}
        onUploadDoc={(s) => {
          setSelectedStudent(null);
          setActiveTab('students');
          setDossierAction({ type: 'doc', student: s, ts: Date.now() });
        }}
        onRequestTc={(s) => {
          setSelectedStudent(null);
          setActiveTab('students');
          setDossierAction({ type: 'tc', student: s, ts: Date.now() });
        }}
      />

      {/* Enroll Student Modal */}
      <BottomSheetModal open={addStudentModal} onClose={() => setAddStudentModal(false)} title="Enroll New Student">
        <form onSubmit={handleAddStudent} className="space-y-3">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required value={newStudent.admissionNo} onChange={(e) => setNewStudent({ ...newStudent, admissionNo: e.target.value })} placeholder="Admission No (e.g. SV2026101) *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none font-mono" />
            <MinimalSelect
              value={newStudent.gender}
              onChange={(v) => setNewStudent({ ...newStudent, gender: v })}
              label="Gender"
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
                { value: 'other', label: 'Other' },
              ]}
            />
          </div>
          <input required value={newStudent.fullName} onChange={(e) => setNewStudent({ ...newStudent, fullName: e.target.value })} placeholder="Student Full Name *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          <div className="grid grid-cols-2 gap-3">
            <MinimalSelect value={newStudent.class} onChange={(v) => setNewStudent({ ...newStudent, class: v })} label="Class" options={CLASS_OPTIONS} />
            <MinimalSelect value={newStudent.section} onChange={(v) => setNewStudent({ ...newStudent, section: v })} label="Section" options={[{ value: 'A', label: 'Section A' }, { value: 'B', label: 'Section B' }, { value: 'C', label: 'Section C' }]} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input value={newStudent.parentName} onChange={(e) => setNewStudent({ ...newStudent, parentName: e.target.value })} placeholder="Parent Name" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
            <input value={newStudent.phone} onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })} placeholder="Mobile Number" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          </div>
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 text-xs font-bold hover:bg-navy-hover disabled:opacity-60">
            {saving ? 'Saving Enrollment...' : 'Save Enrollment'}
          </button>
        </form>
      </BottomSheetModal>

      {/* Add Teacher Modal */}
      <BottomSheetModal open={addTeacherModal} onClose={() => setAddTeacherModal(false)} title="Add Faculty Member">
        <form onSubmit={handleAddTeacher} className="space-y-3">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <input required value={newTeacher.fullName} onChange={(e) => setNewTeacher({ ...newTeacher, fullName: e.target.value })} placeholder="Faculty Full Name *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          <div className="grid grid-cols-2 gap-3">
            <input required value={newTeacher.employeeId} onChange={(e) => setNewTeacher({ ...newTeacher, employeeId: e.target.value })} placeholder="Employee ID (e.g. SV-TEA-001) *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none font-mono" />
            <input required type="email" value={newTeacher.email} onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })} placeholder="Email Address *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input required minLength={10} value={newTeacher.phone} onChange={(e) => setNewTeacher({ ...newTeacher, phone: e.target.value })} placeholder="Mobile Number (10 digits) *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
            <MinimalSelect
              value={newTeacher.gender}
              onChange={(v) => setNewTeacher({ ...newTeacher, gender: v })}
              label="Gender"
              options={[
                { value: 'female', label: 'Female' },
                { value: 'male', label: 'Male' },
                { value: 'other', label: 'Other' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input value={newTeacher.subject} onChange={(e) => setNewTeacher({ ...newTeacher, subject: e.target.value })} placeholder="Primary Subject" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
            <MinimalSelect value={newTeacher.assignedClass} onChange={(v) => setNewTeacher({ ...newTeacher, assignedClass: v })} label="Class Teacher For" options={[{ value: '', label: 'Subject Teacher Only' }, ...CLASS_OPTIONS]} />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={newTeacher.isClassTeacher} onChange={(e) => setNewTeacher({ ...newTeacher, isClassTeacher: e.target.checked })} />
            <span>Authorize Attendance Marking as Class Teacher</span>
          </label>
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 text-xs font-bold hover:bg-navy-hover disabled:opacity-60">
            {saving ? 'Saving Faculty Account...' : 'Save Faculty Account'}
          </button>
        </form>
      </BottomSheetModal>

      {/* Add Class Modal */}
      <BottomSheetModal open={addClassModal} onClose={() => setAddClassModal(false)} title="Add Class or Section">
        <form onSubmit={handleAddClass} className="space-y-3">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <MinimalSelect value={newClassForm.className} onChange={(v) => setNewClassForm({ ...newClassForm, className: v })} label="Grade / Class" options={CLASS_OPTIONS} />
          <MinimalSelect value={newClassForm.section} onChange={(v) => setNewClassForm({ ...newClassForm, section: v })} label="Section" options={[{ value: 'A', label: 'Section A' }, { value: 'B', label: 'Section B' }, { value: 'C', label: 'Section C' }]} />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 text-xs font-bold hover:bg-navy-hover disabled:opacity-60">
            {saving ? 'Creating...' : 'Create Class Section'}
          </button>
        </form>
      </BottomSheetModal>

      {/* Delete Class Confirmation Modal */}
      <BottomSheetModal
        open={Boolean(deleteClassTarget)}
        onClose={() => setDeleteClassTarget(null)}
        title="Delete Class Section"
        subtitle={deleteClassTarget ? `${formatClassLabel(deleteClassTarget.name || deleteClassTarget.className)} ${deleteClassTarget.section || ''}` : ''}
      >
        <div className="space-y-4 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <p className="text-brand-dark/75">Are you sure you want to remove this section? You can keep only Section A active when additional sections are unnecessary.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setDeleteClassTarget(null)} className="rounded-full bg-surface-tint border border-black/10 py-2.5 font-bold">Cancel</button>
            <button type="button" disabled={saving} onClick={handleDeleteClass} className="rounded-full bg-red-600 text-white py-2.5 font-bold disabled:opacity-60">
              {saving ? 'Deleting...' : 'Delete Class'}
            </button>
          </div>
        </div>
      </BottomSheetModal>

      {/* Change Password Modal */}
      <BottomSheetModal open={passwordModal} onClose={() => setPasswordModal(false)} title="Change Password">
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
