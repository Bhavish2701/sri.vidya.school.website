import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BookOpen,
  Building2,
  Bus,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  Lock,
  Megaphone,
  RefreshCw,
  Server,
  Settings,
  ShieldCheck,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import PortalLayout from '../components/PortalLayout';
import MinimalSelect from '../components/MinimalSelect';
import BottomSheetModal from '../components/BottomSheetModal';
import { api } from '../lib/api';
import { formatClassLabel, formatCurrencyInr } from '../lib/format';
import { LANG_OPTIONS, useLanguage } from '../context/LanguageContext';
import { TRANSPORT_ROUTES } from '../data/schoolData';

const PORTAL_NAVS = {
  student: [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'subjects', label: 'My Subjects', icon: BookOpen, group: 'ACADEMIC' },
    { key: 'timetable', label: 'My Timetable', icon: Clock, group: 'ACADEMIC' },
    { key: 'assignments', label: 'Homework & Assignments', icon: FileText, group: 'ACADEMIC' },
    { key: 'study-materials', label: 'Study Materials', icon: CheckCircle2, group: 'ACADEMIC' },
    { key: 'attendance', label: 'My Attendance', icon: CalendarCheck, group: 'PERFORMANCE' },
    { key: 'examinations', label: 'Examination & Results', icon: Award, group: 'PERFORMANCE' },
    { key: 'progress', label: 'Academic Progress', icon: Activity, group: 'PERFORMANCE' },
    { key: 'notices', label: 'School Notices', icon: Megaphone, group: 'SCHOOL CONNECT' },
    { key: 'events', label: 'Events & Activities', icon: Calendar, group: 'SCHOOL CONNECT' },
    { key: 'transport', label: 'Transport & Bus Routes', icon: Bus, group: 'SCHOOL CONNECT' },
    { key: 'fees', label: 'Fees & Payments', icon: Wallet, group: 'STUDENT SERVICES' },
    { key: 'certificates', label: 'Certificates & Achievements', icon: Award, group: 'STUDENT SERVICES' },
    { key: 'support', label: 'Help & Support', icon: HelpCircle, group: 'STUDENT SERVICES' },
    { key: 'profile', label: 'My Profile', icon: User, group: 'ACCOUNT' },
    { key: 'settings', label: 'Settings & Security', icon: Settings, group: 'ACCOUNT' },
  ],
  parent: [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'children', label: 'My Children', icon: Users, group: 'MY CHILDREN' },
    { key: 'student-profile', label: 'Student Profile', icon: User, group: 'MY CHILDREN' },
    { key: 'attendance', label: 'Attendance', icon: CalendarCheck, group: 'ACADEMIC MONITORING' },
    { key: 'performance', label: 'Academic Performance', icon: Activity, group: 'ACADEMIC MONITORING' },
    { key: 'assignments', label: 'Homework & Assignments', icon: FileText, group: 'ACADEMIC MONITORING' },
    { key: 'timetable', label: 'Timetable', icon: Clock, group: 'ACADEMIC MONITORING' },
    { key: 'examinations', label: 'Examinations & Results', icon: Award, group: 'ACADEMIC MONITORING' },
    { key: 'study-materials', label: 'Study Materials', icon: BookOpen, group: 'ACADEMIC MONITORING' },
    { key: 'fees', label: 'Fee Overview', icon: Wallet, group: 'FEES & PAYMENTS' },
    { key: 'receipts', label: 'Payment History & Receipts', icon: FileText, group: 'FEES & PAYMENTS' },
    { key: 'notices', label: 'School Notices', icon: Megaphone, group: 'SCHOOL CONNECT' },
    { key: 'events', label: 'Events & Activities', icon: Calendar, group: 'SCHOOL CONNECT' },
    { key: 'transport', label: 'Transport Information', icon: Bus, group: 'SCHOOL CONNECT' },
    { key: 'communication', label: 'Communication', icon: Megaphone, group: 'SCHOOL CONNECT' },
    { key: 'appointments', label: 'PTM & Appointments', icon: CalendarCheck, group: 'PARENT SERVICES' },
    { key: 'certificates', label: 'Certificates & Documents', icon: Award, group: 'PARENT SERVICES' },
    { key: 'support', label: 'Help & Support', icon: HelpCircle, group: 'PARENT SERVICES' },
    { key: 'profile', label: 'My Profile', icon: User, group: 'ACCOUNT' },
    { key: 'settings', label: 'Settings & Security', icon: Settings, group: 'ACCOUNT' },
  ],
  'platform-admin': [
    { key: 'overview', label: 'Platform Overview', icon: Server },
    { key: 'institutions', label: 'Institutions & Tenancy', icon: Building2 },
    { key: 'users', label: 'Users & Role Access', icon: Users },
    { key: 'security', label: 'Audit & Security Logs', icon: ShieldCheck },
    { key: 'infrastructure', label: 'Health, Backups & Gateways', icon: Activity },
  ],
};

export default function RoleDeskPortal({ user, portalType = 'student', onLogout }) {
  const baseNavItems = PORTAL_NAVS[portalType] || PORTAL_NAVS.student;
  const location = useLocation();
  const navigate = useNavigate();

  const normalizeStudentSlug = (rawSlug) => {
    if (!rawSlug) return 'overview';
    if (rawSlug === 'materials') return 'study-materials';
    if (rawSlug === 'results') return 'examinations';
    if (rawSlug === 'security') return 'settings';
    return rawSlug;
  };

  const normalizeParentSlug = (rawSlug) => {
    if (!rawSlug) return 'overview';
    if (rawSlug === 'results') return 'examinations';
    if (rawSlug === 'security') return 'settings';
    return rawSlug;
  };

  const resolveInitialTab = () => {
    if (portalType === 'student') {
      const slug = normalizeStudentSlug(location.pathname.replace(/^\/student\/?/, '').split('/')[0]);
      if (slug && baseNavItems.some((item) => item.key === slug)) return slug;
    } else if (portalType === 'parent') {
      const slug = normalizeParentSlug(location.pathname.replace(/^\/parent\/?/, '').split('/')[0]);
      if (slug && baseNavItems.some((item) => item.key === slug)) return slug;
    } else if (portalType === 'platform-admin') {
      const slug = location.pathname.replace(/^\/platform-admin\/?/, '').split('/')[0];
      if (slug && baseNavItems.some((item) => item.key === slug)) return slug;
    }
    return baseNavItems[0].key;
  };

  const [activeTab, setActiveTabState] = useState(resolveInitialTab);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  // Shared / Student / Parent / Platform state
  const [data, setData] = useState({});
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [childBundle, setChildBundle] = useState({});
  const [parentData, setParentData] = useState({});
  const [parentMsgForm, setParentMsgForm] = useState({ recipient: 'Class Teacher', subject: '', message: '' });
  const [parentCommFilter, setParentCommFilter] = useState('ALL');
  const [parentApptForm, setParentApptForm] = useState({ hostRole: 'Class Teacher', facultyName: 'Class Teacher', purpose: 'PTM Discussion', preferredDate: '', preferredTime: '10:00 AM', notes: '' });
  const [parentApptStatusFilter, setParentApptStatusFilter] = useState('ALL');
  const [parentLeaveForm, setParentLeaveForm] = useState({ startDate: '', endDate: '', reason: '' });
  const [parentCorrectionModal, setParentCorrectionModal] = useState(false);
  const [parentCorrectionForm, setParentCorrectionForm] = useState({ module: 'STUDENT_RECORD', fieldToCorrect: '', currentValue: '', requestedValue: '', reason: '' });
  const [parentProfileEdit, setParentProfileEdit] = useState({ phone: '', address: '', relation: 'Parent / Guardian' });
  const [parentRequestedCerts, setParentRequestedCerts] = useState([]);
  const [parentCertForm, setParentCertForm] = useState({ certificateType: 'Bonafide Certificate', purpose: '', deliveryMode: 'Digital PDF & Signed Office Copy' });
  const [parentCertStatusFilter, setParentCertStatusFilter] = useState('ALL');
  const [parentSupportForm, setParentSupportForm] = useState({ category: 'Academic Issues', subject: '', description: '' });
  const [parentSupportFiles, setParentSupportFiles] = useState([]);
  const [parentSubmittedTickets, setParentSubmittedTickets] = useState([]);
  const [parentSupportStatusFilter, setParentSupportStatusFilter] = useState('ALL');
  const [parentNotifPrefs, setParentNotifPrefs] = useState(() => {
    try {
      const raw = localStorage.getItem('sv_parent_notif_prefs');
      return raw
        ? JSON.parse(raw)
        : {
            noticeAlerts: true,
            attendanceAlerts: true,
            feeDueReminders: true,
            ptmUpdates: true,
            transportAlerts: true,
          };
    } catch {
      return {
        noticeAlerts: true,
        attendanceAlerts: true,
        feeDueReminders: true,
        ptmUpdates: true,
        transportAlerts: true,
      };
    }
  });
  const [parentEventScope, setParentEventScope] = useState('ALL');
  const [parentPerfExamIdx, setParentPerfExamIdx] = useState(0);
  const [parentAsgSubject, setParentAsgSubject] = useState('ALL');
  const [parentMatChapter, setParentMatChapter] = useState('ALL');
  const [parentTxnFilter, setParentTxnFilter] = useState('ALL');
  const [parentPayingOnline, setParentPayingOnline] = useState(false);
  const [parentNoticeReadFilter, setParentNoticeReadFilter] = useState('ALL');
  const [parentNoticeReadOverrides, setParentNoticeReadOverrides] = useState(() => {
    try {
      const raw = localStorage.getItem('sv_parent_notice_reads');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [institutions, setInstitutions] = useState([]);
  const [platformUsers, setPlatformUsers] = useState([]);
  const [platformRoles, setPlatformRoles] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [health, setHealth] = useState({});
  const [backups, setBackups] = useState([]);
  const [platformGateways, setPlatformGateways] = useState([]);

  const [instForm, setInstForm] = useState({ name: '', code: '', city: 'Visakhapatnam' });
  const [supportCategory, setSupportCategory] = useState('Academic & Timetable');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportQuery, setSupportQuery] = useState('');
  const [supportFiles, setSupportFiles] = useState([]);
  const [submittedTickets, setSubmittedTickets] = useState([]);
  const { lang, setLang } = useLanguage();
  const [studentPrefs, setStudentPrefs] = useState(() => {
    try {
      const raw = localStorage.getItem('sv_student_prefs');
      return raw ? JSON.parse(raw) : { defaultTimetable: 'weekly', circularAlerts: true, homeworkReminders: true };
    } catch {
      return { defaultTimetable: 'weekly', circularAlerts: true, homeworkReminders: true };
    }
  });
  const [timetableMode, setTimetableMode] = useState(studentPrefs.defaultTimetable || 'weekly');
  const [selectedDay, setSelectedDay] = useState(() => {
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const today = names[new Date().getDay()];
    return today === 'Sunday' ? 'Monday' : today;
  });
  const [attendanceView, setAttendanceView] = useState('calendar');
  const [attendanceMonth, setAttendanceMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [attendanceHistoryFilter, setAttendanceHistoryFilter] = useState('ALL');
  const [assignmentFilter, setAssignmentFilter] = useState('All');
  const [submittingId, setSubmittingId] = useState('');
  const [submissionNote, setSubmissionNote] = useState('');
  const [submissionFile, setSubmissionFile] = useState(null);
  const [submittedMap, setSubmittedMap] = useState({});
  const [materialSubject, setMaterialSubject] = useState('ALL');
  const [materialTypeFilter, setMaterialTypeFilter] = useState('ALL');
  const [selectedSubjectCode, setSelectedSubjectCode] = useState('');
  const [previewMaterial, setPreviewMaterial] = useState(null);
  const [resultsTab, setResultsTab] = useState('reports');
  const [eventCategory, setEventCategory] = useState('ALL');
  const [registeredEventIds, setRegisteredEventIds] = useState({});
  const [noticeCategory, setNoticeCategory] = useState('ALL');
  const [noticeQuery, setNoticeQuery] = useState('');
  const [passwordModal, setPasswordModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '', msg: '' });

  function updateStudentPrefs(patch) {
    setStudentPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem('sv_student_prefs', JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  async function loadPortal() {
    setLoading(true);
    try {
      if (portalType === 'student') {
        const [d, prof, cls, att, attDaily, tt, asg, mat, exm, res, noti, evt, trn, lib, sup, feesPortal, certsPortal, meRes] =
          await Promise.allSettled([
            api.getStudentPortalDashboard(),
            api.getStudentProfile(),
            api.getStudentClasses(),
            api.getStudentAttendance(),
            api.getStudentDailyAttendance(),
            api.getStudentTimetable(),
            api.getStudentAssignments(),
            api.getStudentMaterials(),
            api.getStudentExamSchedule(),
            api.getStudentResults(),
            api.getStudentNotices(),
            api.getStudentEvents(),
            api.getStudentTransport(),
            api.getStudentLibrary(),
            api.getStudentSupport(),
            api.getStudentPortalFees(),
            api.getStudentCertificates(),
            api.getMe(),
          ]);
        const profileStudent = prof.status === 'fulfilled' ? prof.value?.data?.student || {} : {};
        const dashData = d.status === 'fulfilled' ? d.value?.data || {} : {};
        setData({
          dash: dashData,
          profile: profileStudent,
          authMe: meRes.status === 'fulfilled' ? meRes.value?.data?.user || meRes.value?.data || null : null,
          lastSyncedAt: new Date().toLocaleTimeString(),
          classes: cls.status === 'fulfilled' ? cls.value?.data || {} : {},
          attendance: att.status === 'fulfilled' ? att.value?.data || {} : {},
          dailyAttendance: attDaily.status === 'fulfilled' ? attDaily.value?.data?.records || attDaily.value?.data || [] : [],
          timetable: tt.status === 'fulfilled' ? tt.value?.data?.timetable || [] : [],
          timetableAnnouncements: tt.status === 'fulfilled' ? tt.value?.data?.announcements || [] : [],
          assignments: asg.status === 'fulfilled' ? asg.value?.data?.assignments || [] : [],
          materials: mat.status === 'fulfilled' ? mat.value?.data?.materials || [] : [],
          examSchedule: exm.status === 'fulfilled' ? exm.value?.data?.schedule || [] : [],
          results: res.status === 'fulfilled' ? res.value?.data?.results || [] : [],
          pendingPublicationCount: res.status === 'fulfilled' ? res.value?.data?.pendingPublicationCount || 0 : 0,
          examHistory: res.status === 'fulfilled' ? res.value?.data?.examHistory || [] : [],
          statutoryResultNotice: res.status === 'fulfilled' ? res.value?.data?.statutoryNotice || '' : '',
          notices: noti.status === 'fulfilled' ? noti.value?.data?.notices || [] : [],
          events: evt.status === 'fulfilled' ? evt.value?.data?.events || [] : [],
          activityAnnouncements: evt.status === 'fulfilled' ? evt.value?.data?.announcements || [] : [],
          transport: trn.status === 'fulfilled' ? trn.value?.data?.transport || null : null,
          library: lib.status === 'fulfilled' ? lib.value?.data || {} : {},
          supportInfo: sup.status === 'fulfilled' ? sup.value?.data || {} : {},
          studentFees: feesPortal.status === 'fulfilled' ? feesPortal.value?.data || {} : {},
          certificatesBundle: certsPortal.status === 'fulfilled' ? certsPortal.value?.data || {} : {},
        });
      } else if (portalType === 'parent') {
        const [d, ch, prof, appts, evts, msgs, notis, sup, pSettings, meRes] = await Promise.allSettled([
          api.getParentDashboard(selectedChildId || null),
          api.getParentChildren(),
          api.getParentProfile(),
          api.getParentAppointments(),
          api.getParentEvents(),
          api.getParentMessages(),
          api.getParentNotifications(),
          api.getParentHelpSupport(),
          api.getParentSettings(),
          api.getMe(),
        ]);
        const list = ch.status === 'fulfilled' ? ch.value?.data?.children || ch.value?.data || [] : [];
        const normalizedChildren = Array.isArray(list) ? list : [];
        setChildren(normalizedChildren);
        const hasSelected = normalizedChildren.some((c) => String(c._id) === String(selectedChildId));
        const activeId = hasSelected ? selectedChildId : normalizedChildren[0]?._id || '';
        setSelectedChildId(activeId);
        setData({
          dash: d.status === 'fulfilled' ? d.value?.data || {} : {},
          authMe: meRes.status === 'fulfilled' ? meRes.value?.data?.user || meRes.value?.data || null : null,
          lastSyncedAt: new Date().toLocaleTimeString(),
        });
        setParentData({
          profile: prof.status === 'fulfilled' ? prof.value?.data?.parent || {} : {},
          appointments: appts.status === 'fulfilled' ? appts.value?.data?.appointments || appts.value?.data || [] : [],
          upcomingPtms: appts.status === 'fulfilled' && Array.isArray(appts.value?.data?.upcomingPtms) ? appts.value.data.upcomingPtms : [],
          appointmentNotifications: appts.status === 'fulfilled' && Array.isArray(appts.value?.data?.notifications) ? appts.value.data.notifications : [],
          events: evts.status === 'fulfilled' ? evts.value?.data?.events || [] : [],
          messages: msgs.status === 'fulfilled' ? msgs.value?.data?.messages || msgs.value?.data || [] : [],
          notifications: notis.status === 'fulfilled' ? notis.value?.data?.notifications || notis.value?.data || [] : [],
          supportInfo: sup.status === 'fulfilled' ? sup.value?.data || {} : {},
          settingsInfo: pSettings.status === 'fulfilled' ? pSettings.value?.data || {} : {},
        });
        if (pSettings.status === 'fulfilled' && pSettings.value?.data?.notificationPreferences) {
          setParentNotifPrefs((prev) => ({ ...prev, ...pSettings.value.data.notificationPreferences }));
        }
        const loadedProfile = prof.status === 'fulfilled' ? prof.value?.data?.parent || {} : {};
        setParentProfileEdit({
          phone: loadedProfile.phone || '',
          address: loadedProfile.address || '',
          relation: loadedProfile.relation || 'Parent / Guardian',
        });
      } else {
        const [d, inst, usrs, rls, aud, hlth, bkp, gtw] = await Promise.allSettled([
          api.getPlatformDashboard(),
          api.getInstitutions(),
          api.getPlatformUsers(),
          api.getPlatformRoles(),
          api.getPlatformAudit(),
          api.getPlatformHealth(),
          api.getPlatformBackups(),
          api.getPlatformGateways(),
        ]);
        setData({ dash: d.status === 'fulfilled' ? d.value?.data || {} : {} });
        setInstitutions(inst.status === 'fulfilled' ? inst.value?.data?.institutions || inst.value?.data || [] : []);
        setPlatformUsers(usrs.status === 'fulfilled' ? usrs.value?.data?.users || usrs.value?.data || [] : []);
        setPlatformRoles(rls.status === 'fulfilled' ? rls.value?.data?.roles || rls.value?.data || [] : []);
        setAuditLogs(aud.status === 'fulfilled' ? aud.value?.data?.logs || aud.value?.data || [] : []);
        setHealth(hlth.status === 'fulfilled' ? hlth.value?.data || {} : {});
        setBackups(bkp.status === 'fulfilled' ? bkp.value?.data?.backups || [] : []);
        const gwData = gtw.status === 'fulfilled' ? gtw.value?.data || {} : {};
        setPlatformGateways(Array.isArray(gwData.gateways) ? gwData.gateways : Array.isArray(gwData) ? gwData : []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (portalType === 'student') {
      const slug = normalizeStudentSlug(location.pathname.replace(/^\/student\/?/, '').split('/')[0]);
      if (slug && baseNavItems.some((item) => item.key === slug)) {
        setActiveTabState(slug);
      } else {
        setActiveTabState('overview');
      }
    } else if (portalType === 'parent') {
      const slug = normalizeParentSlug(location.pathname.replace(/^\/parent\/?/, '').split('/')[0]);
      if (slug && baseNavItems.some((item) => item.key === slug)) {
        setActiveTabState(slug);
      } else {
        setActiveTabState('overview');
      }
    } else if (portalType === 'platform-admin') {
      const slug = location.pathname.replace(/^\/platform-admin\/?/, '').split('/')[0];
      if (slug && baseNavItems.some((item) => item.key === slug)) {
        setActiveTabState(slug);
      } else {
        setActiveTabState('overview');
      }
    } else {
      setActiveTabState((PORTAL_NAVS[portalType] || PORTAL_NAVS.student)[0].key);
    }
    loadPortal();
  }, [portalType]);

  useEffect(() => {
    if (portalType === 'student') {
      const slug = normalizeStudentSlug(location.pathname.replace(/^\/student\/?/, '').split('/')[0]);
      if (!slug || slug === 'overview') {
        setActiveTabState('overview');
      } else if (baseNavItems.some((item) => item.key === slug)) {
        setActiveTabState(slug);
      }
    } else if (portalType === 'parent') {
      const slug = normalizeParentSlug(location.pathname.replace(/^\/parent\/?/, '').split('/')[0]);
      if (!slug || slug === 'overview') {
        setActiveTabState('overview');
      } else if (baseNavItems.some((item) => item.key === slug)) {
        setActiveTabState(slug);
      }
    } else if (portalType === 'platform-admin') {
      const slug = location.pathname.replace(/^\/platform-admin\/?/, '').split('/')[0];
      if (!slug || slug === 'overview') {
        setActiveTabState('overview');
      } else if (baseNavItems.some((item) => item.key === slug)) {
        setActiveTabState(slug);
      }
    }
  }, [location.pathname, portalType]);

  function setActiveTab(nextKey) {
    const resolvedKey =
      portalType === 'student'
        ? normalizeStudentSlug(nextKey)
        : portalType === 'parent'
        ? normalizeParentSlug(nextKey)
        : nextKey;
    setActiveTabState(resolvedKey);
    if (portalType === 'student' || portalType === 'parent' || portalType === 'platform-admin') {
      const basePath =
        portalType === 'student'
          ? '/student'
          : portalType === 'parent'
          ? '/parent'
          : '/platform-admin';
      const targetUrl = resolvedKey === 'overview' ? basePath : `${basePath}/${resolvedKey}`;
      if (location.pathname !== targetUrl) {
        navigate(targetUrl);
      }
    }
  }

  useEffect(() => {
    if (portalType !== 'parent' || !selectedChildId) return;
    setChildBundle({});
    Promise.allSettled([
      api.getParentDashboard(selectedChildId),
      api.getParentChildOverview(selectedChildId),
      api.getParentChildProfile(selectedChildId),
      api.getParentChildAttendance(selectedChildId),
      api.getParentChildProgress(selectedChildId),
      api.getParentChildAssignments(selectedChildId),
      api.getParentChildResults(selectedChildId),
      api.getParentChildFees(selectedChildId),
      api.getParentChildReceipts(selectedChildId),
      api.getParentChildNotices(selectedChildId),
      api.getParentChildDocuments(selectedChildId),
      api.getParentChildTimetable(selectedChildId),
      api.getParentChildStudyMaterials(selectedChildId),
      api.getParentChildTransport(selectedChildId),
      api.getParentChildLeaves(selectedChildId),
      api.getParentChildCorrectionRequests(selectedChildId),
    ]).then(([dashRes, ov, prof, att, prog, asg, res, fee, rec, not, docs, tt, mat, trn, lvs, corr]) => {
      if (dashRes.status === 'fulfilled' && dashRes.value?.data) {
        setData((prev) => ({ ...prev, dash: dashRes.value.data, lastSyncedAt: new Date().toLocaleTimeString() }));
      }
      const attPayload = att.status === 'fulfilled' ? att.value?.data || {} : {};
      const feePayload = fee.status === 'fulfilled' ? fee.value?.data || {} : {};
      const resPayload = res.status === 'fulfilled' ? res.value?.data || {} : {};
      const docsPayload = docs.status === 'fulfilled' ? docs.value?.data || {} : {};
      const singleFeeList = Array.isArray(feePayload.fees)
        ? feePayload.fees
        : feePayload.fee
        ? [feePayload.fee]
        : [];
      setChildBundle({
        overview: ov.status === 'fulfilled' ? ov.value?.data || {} : {},
        profile: prof.status === 'fulfilled' ? prof.value?.data || {} : {},
        attendance: attPayload,
        progress: prog.status === 'fulfilled' ? prog.value?.data || {} : {},
        assignments: asg.status === 'fulfilled' ? asg.value?.data?.assignments || [] : [],
        overdueAssignments: asg.status === 'fulfilled' ? asg.value?.data?.overdueNotifications || [] : [],
        results: Array.isArray(resPayload.records)
          ? resPayload.records
          : Array.isArray(resPayload.results)
          ? resPayload.results
          : [],
        examSchedule: Array.isArray(resPayload.schedule) ? resPayload.schedule : [],
        upcomingExams: Array.isArray(resPayload.upcomingExams) ? resPayload.upcomingExams : [],
        statutoryResultNotice: resPayload.statutoryNotice || '',
        fees: singleFeeList,
        feeSummary: feePayload.summary || {},
        upcomingDueDates: Array.isArray(feePayload.upcomingDueDates) ? feePayload.upcomingDueDates : [],
        paymentInstructions: feePayload.paymentInstructions || null,
        receipts: rec.status === 'fulfilled' ? rec.value?.data?.receipts || [] : [],
        paymentTransactions: rec.status === 'fulfilled' ? rec.value?.data?.transactions || [] : [],
        onlinePaymentConfig: rec.status === 'fulfilled' ? rec.value?.data?.onlinePayment || null : null,
        notices: not.status === 'fulfilled' ? not.value?.data?.notices || [] : [],
        documents: Array.isArray(docsPayload.documents) ? docsPayload.documents : [],
        certificateRequests: Array.isArray(docsPayload.certificateRequests) ? docsPayload.certificateRequests : [],
        issuanceControlNotice: docsPayload.issuanceControlNotice || '',
        requestableCertificates: Array.isArray(docsPayload.requestableCertificates) ? docsPayload.requestableCertificates : [],
        timetable: tt.status === 'fulfilled' ? tt.value?.data?.timetable || [] : [],
        timetableAnnouncements: tt.status === 'fulfilled' ? tt.value?.data?.announcements || [] : [],
        materials: mat.status === 'fulfilled' ? mat.value?.data?.materials || [] : [],
        transport: trn.status === 'fulfilled' ? trn.value?.data?.transport || null : null,
        transportNotices: trn.status === 'fulfilled' && Array.isArray(trn.value?.data?.notices) ? trn.value.data.notices : [],
        transportPrivacyNotice: trn.status === 'fulfilled' ? trn.value?.data?.privacyNotice || '' : '',
        leaves: lvs.status === 'fulfilled' ? lvs.value?.data?.leaves || [] : [],
        correctionRequests: corr.status === 'fulfilled' ? corr.value?.data?.requests || [] : [],
      });
    });
  }, [portalType, selectedChildId]);

  const label =
    portalType === 'parent'
      ? 'PARENT PORTAL'
      : portalType === 'platform-admin'
      ? 'Platform Administration'
      : 'STUDENT PORTAL';

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwdForm((p) => ({ ...p, msg: '' }));
    if (pwdForm.newPassword.length < 6) {
      setPwdForm((p) => ({ ...p, msg: 'New password must be at least 6 characters.' }));
      return;
    }
    if (pwdForm.confirmPassword && pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdForm((p) => ({ ...p, msg: 'New password and confirmation do not match.' }));
      return;
    }
    try {
      await api.changePassword(pwdForm.currentPassword, pwdForm.newPassword);
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '', msg: 'Password changed successfully.' });
      setFeedback('Account password updated successfully.');
    } catch (err) {
      setPwdForm((p) => ({ ...p, msg: err.message || 'Password update failed.' }));
    }
  }

  const pendingHomeworkBadge = portalType === 'student'
    ? (data.assignments || []).filter((a) => {
        const st = String(submittedMap[a._id]?.status || a.submissionStatus || 'Pending').toLowerCase();
        return ['pending', 'late', 'returned'].includes(st);
      }).length
    : 0;
  const noticesBadge = portalType === 'student' ? (data.notices || []).length : 0;
  const upcomingEventsBadge = portalType === 'student'
    ? (data.events || []).filter((e) => e.status !== 'COMPLETED').length
    : 0;
  const supportStaffBadge = portalType === 'student'
    ? (data.supportInfo?.tickets || []).filter((t) => Array.isArray(t.staffResponses) && t.staffResponses.length > 0).length
    : 0;

  const isParentNoticeRead = (n) => {
    const key = String(n._id || n.id || n.title || '');
    if (Object.prototype.hasOwnProperty.call(parentNoticeReadOverrides, key)) {
      return Boolean(parentNoticeReadOverrides[key]);
    }
    return Boolean(n.isRead);
  };
  const setParentNoticeReadStatus = (n, readBool) => {
    const key = String(n._id || n.id || n.title || '');
    setParentNoticeReadOverrides((prev) => {
      const next = { ...prev, [key]: Boolean(readBool) };
      try {
        localStorage.setItem('sv_parent_notice_reads', JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const markAllParentNoticesRead = (noticesArr) => {
    setParentNoticeReadOverrides((prev) => {
      const next = { ...prev };
      for (const n of noticesArr) {
        next[String(n._id || n.id || n.title || '')] = true;
      }
      try {
        localStorage.setItem('sv_parent_notice_reads', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const parentNoticesBadge = portalType === 'parent'
    ? (childBundle.notices || []).filter((n) => !isParentNoticeRead(n)).length
    : 0;
  const parentFeesBadge = portalType === 'parent' && (childBundle.fees || []).some((f) => Number(f.dueAmount || f.balanceAmount) > 0) ? 1 : 0;

  const navItems = portalType === 'student'
    ? baseNavItems.map((item) => {
        if (item.key === 'assignments') return { ...item, badge: pendingHomeworkBadge };
        if (item.key === 'notices') return { ...item, badge: noticesBadge };
        if (item.key === 'events') return { ...item, badge: upcomingEventsBadge };
        if (item.key === 'support') return { ...item, badge: supportStaffBadge };
        if (item.key === 'fees' && Number(data.studentFees?.summary?.pendingAmount) > 0) {
          return { ...item, badge: 1 };
        }
        return item;
      })
    : portalType === 'parent'
    ? baseNavItems.map((item) => {
        if (item.key === 'notices') return { ...item, badge: parentNoticesBadge };
        if (item.key === 'fees' && parentFeesBadge > 0) return { ...item, badge: 1 };
        return item;
      })
    : baseNavItems;

  const portalDisplayUser = portalType === 'student'
    ? {
        ...user,
        fullName: data.profile?.fullName || data.dash?.student?.fullName || user?.fullName,
        photoUrl: data.profile?.photoUrl || data.dash?.student?.photoUrl || user?.photoUrl,
      }
    : portalType === 'parent'
    ? {
        ...user,
        fullName: parentData.profile?.fullName || user?.fullName,
        photoUrl: parentData.profile?.photoUrl || user?.photoUrl,
      }
    : user;

  return (
    <PortalLayout
      user={portalDisplayUser}
      avatarUrl={portalDisplayUser?.photoUrl}
      brandTitle="Sri Vidya EM High School"
      portalLabel={label}
      logoutLabel={portalType === 'student' || portalType === 'parent' ? 'Logout' : 'Sign Out'}
      confirmLogout={portalType === 'student' || portalType === 'parent'}
      logoutConfirmOpen={logoutConfirmOpen}
      onRequestLogout={() => setLogoutConfirmOpen(true)}
      onCancelLogoutConfirm={() => setLogoutConfirmOpen(false)}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onLogout={onLogout}
      headerActions={
        <div className="flex items-center gap-2">
          {portalType === 'platform-admin' && (
            <button
              type="button"
              onClick={() => navigate('/management')}
              className="rounded-full bg-[#13294B] text-[#FFFFFF] hover:bg-[#0C1B33] px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>School Portal</span>
            </button>
          )}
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
            onClick={loadPortal}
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

      {/* STUDENT PORTAL */}
      {portalType === 'student' && (
        <div className="space-y-5">
          {activeTab === 'overview' && (() => {
            const stu = data.dash?.student || {};
            const prof = data.profile || {};
            const studentName = stu.fullName || prof.fullName || user?.fullName || 'Student';
            const admissionNo = stu.admissionNo || prof.admissionNo || user?.admissionNo || 'Pending';
            const clsLabel = formatClassLabel(stu.class || prof.class || user?.class || 'Class 10');
            const secLabel = stu.section || prof.section || user?.section || 'A';
            const rollLabel = stu.rollNo || prof.rollNo || user?.rollNo || '—';
            const photoUrl = stu.photoUrl || prof.photoUrl || user?.photoUrl || '';
            const initials = String(studentName)
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((p) => p[0].toUpperCase())
              .join('') || 'ST';

            const attPct =
              data.attendance?.metrics?.attendancePercentage !== null &&
              data.attendance?.metrics?.attendancePercentage !== undefined
                ? data.attendance.metrics.attendancePercentage
                : data.dash?.metrics?.attendancePercentage ?? null;

            const allAssignments = (data.assignments && data.assignments.length > 0)
              ? data.assignments
              : data.dash?.activeAssignments || [];
            const pendingList = allAssignments.filter((a) => {
              const st = String(submittedMap[a._id]?.status || a.submissionStatus || 'Pending').toLowerCase();
              return st !== 'submitted' && st !== 'reviewed';
            });

            const todaySlots =
              (data.dash?.upcomingClassesToday || []).length > 0
                ? data.dash.upcomingClassesToday
                : (data.timetable || []).find((d) => d.day === selectedDay)?.periods || [];

            const upcomingExamsList =
              (data.dash?.upcomingExams || []).length > 0
                ? data.dash.upcomingExams
                : data.examSchedule || [];

            const announcements =
              (data.notices || []).length > 0
                ? data.notices
                : data.dash?.recentNotices || [];

            const latestResult = (data.results || [])[0] || null;

            const importantNotifications = [];
            if (attPct !== null && attPct < 75) {
              importantNotifications.push({
                tone: 'alert',
                text: `Attendance is currently ${attPct}% (below 75% minimum requirement).`,
                tab: 'attendance',
              });
            }
            if (pendingList.length > 0) {
              importantNotifications.push({
                tone: 'accent',
                text: `You have ${pendingList.length} pending homework assignment${pendingList.length > 1 ? 's' : ''} to submit.`,
                tab: 'assignments',
              });
            }
            if (upcomingExamsList.length > 0) {
              importantNotifications.push({
                tone: 'info',
                text: `Upcoming exam: ${upcomingExamsList[0].examName || upcomingExamsList[0].name || 'Scheduled Assessment'}${upcomingExamsList[0].hallTicketNo ? ` (Hall Ticket ${upcomingExamsList[0].hallTicketNo})` : ''}.`,
                tab: 'examinations',
              });
            }
            if (announcements.length > 0) {
              importantNotifications.push({
                tone: 'info',
                text: `New announcement: ${announcements[0].title || 'School Circular'}`,
                tab: 'notices',
              });
            }

            return (
              <>
                {/* Welcome Header + Student Photo + Admission No + Class/Section/Roll No */}
                <div className="bg-surface-obsidian text-white rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/20 overflow-hidden flex items-center justify-center shrink-0">
                      {photoUrl ? (
                        <img src={photoUrl} alt={studentName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-center">
                          <div className="text-2xl font-extrabold tracking-tight text-white">{initials}</div>
                          <div className="font-mono text-[8.5px] uppercase tracking-widest text-white/60">ID PHOTO</div>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui">
                        Welcome to Your Learning Space
                      </div>
                      <h1 className="text-xl sm:text-2xl font-bold truncate">
                        Welcome, {studentName}
                      </h1>
                      <p className="text-xs sm:text-sm text-white/75">
                        Stay connected with your classes, assignments, attendance and academic progress.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10.5px]">
                        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1">
                          Admission No: <strong className="text-white">{admissionNo}</strong>
                        </span>
                        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1">
                          Class: <strong className="text-white">{clsLabel}</strong>
                        </span>
                        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1">
                          Section: <strong className="text-white">{secLabel}</strong>
                        </span>
                        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1">
                          Roll No: <strong className="text-white">{rollLabel}</strong>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Key Metrics Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('attendance')}
                    className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25 transition-colors"
                  >
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Attendance Percentage</div>
                    <div className="text-2xl font-bold font-mono mt-2">
                      {attPct !== null && attPct !== undefined ? `${attPct}%` : '—'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('assignments')}
                    className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25 transition-colors"
                  >
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Pending Assignments</div>
                    <div className="text-2xl font-bold font-mono mt-2">{pendingList.length}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('examinations')}
                    className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25 transition-colors"
                  >
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Upcoming Exams</div>
                    <div className="text-2xl font-bold font-mono mt-2">{upcomingExamsList.length}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('examinations')}
                    className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25 transition-colors"
                  >
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Recent Result / GPA</div>
                    <div className="text-2xl font-bold font-mono mt-2">
                      {latestResult?.overallPercentage || `GPA ${latestResult?.gpa || data.dash?.metrics?.gpa || '8.8'}`}
                    </div>
                  </button>
                </div>

                {/* Important Notifications */}
                {importantNotifications.length > 0 && (
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-2.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                      Important Notifications
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {importantNotifications.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveTab(item.tab)}
                          className="rounded-2xl bg-surface-tint px-4 py-3 text-xs text-left flex items-center justify-between gap-2 hover:bg-black/5 transition-colors"
                        >
                          <span className="font-semibold text-brand-dark">{item.text}</span>
                          <span className="font-mono text-[10px] font-bold text-brand-accent shrink-0">OPEN →</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Today's Timetable & Pending Assignments */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold">Today&apos;s Timetable</h3>
                      <button type="button" onClick={() => setActiveTab('timetable')} className="text-[11px] font-bold text-brand-accent">
                        Full Timetable →
                      </button>
                    </div>
                    {todaySlots.length === 0 ? (
                      <div className="text-xs text-brand-dark/55">No scheduled periods loaded for today.</div>
                    ) : (
                      todaySlots.slice(0, 5).map((slot, i) => (
                        <div key={i} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold">
                              {slot.period ? `P${slot.period}: ` : ''}
                              {slot.subject}
                            </div>
                            {slot.teacher && <div className="text-brand-dark/60">{slot.teacher}</div>}
                          </div>
                          <div className="text-right font-mono text-[10.5px] text-brand-dark/70 shrink-0">
                            <div>{slot.time}</div>
                            <div>{slot.room}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold">Pending Assignments</h3>
                      <button type="button" onClick={() => setActiveTab('assignments')} className="text-[11px] font-bold text-brand-accent">
                        View All →
                      </button>
                    </div>
                    {pendingList.length === 0 ? (
                      <div className="text-xs text-brand-dark/55">No pending homework assignments right now.</div>
                    ) : (
                      pendingList.slice(0, 4).map((a, i) => (
                        <div key={a._id || i} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold truncate">{a.title}</div>
                            <div className="text-brand-dark/60 truncate">
                              {a.subject || 'Homework'} {a.dueDate ? `• Due ${String(a.dueDate).slice(0, 10)}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTab('assignments')}
                            className="rounded-full bg-brand-dark text-white px-3 py-1 font-bold text-[10.5px] shrink-0"
                          >
                            Submit
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Upcoming Examinations & Recent Academic Results */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold">Upcoming Examinations</h3>
                      <button type="button" onClick={() => setActiveTab('examinations')} className="text-[11px] font-bold text-brand-accent">
                        Exam Schedule →
                      </button>
                    </div>
                    {upcomingExamsList.length === 0 ? (
                      <div className="text-xs text-brand-dark/55">No upcoming examinations scheduled yet.</div>
                    ) : (
                      upcomingExamsList.slice(0, 3).map((ex, i) => (
                        <div key={ex._id || i} className="rounded-2xl bg-surface-tint p-4 text-xs space-y-1.5">
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="font-bold">{ex.examName || ex.name}</span>
                            {ex.hallTicketNo && (
                              <span className="font-mono text-[10.5px] text-brand-accent font-bold">
                                {ex.hallTicketNo}
                              </span>
                            )}
                          </div>
                          {Array.isArray(ex.timetable) && ex.timetable.length > 0 ? (
                            <div className="text-brand-dark/65 font-mono text-[10.5px]">
                              Starts {ex.timetable[0].date} ({ex.timetable[0].subject}) • {ex.timetable.length} Papers
                            </div>
                          ) : ex.startDate ? (
                            <div className="text-brand-dark/65 font-mono text-[10.5px]">
                              Starts {String(ex.startDate).slice(0, 10)}
                            </div>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold">Recent Academic Results</h3>
                      <button type="button" onClick={() => setActiveTab('examinations')} className="text-[11px] font-bold text-brand-accent">
                        Full Scorecard →
                      </button>
                    </div>
                    {!latestResult ? (
                      <div className="text-xs text-brand-dark/55">No academic results published yet.</div>
                    ) : (
                      <div className="rounded-2xl bg-surface-tint p-4 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm">{latestResult.term || latestResult.examName || 'Published Result'}</span>
                          <span className="rounded-full bg-brand-dark text-white px-3 py-1 font-mono font-bold text-[10.5px]">
                            {latestResult.overallPercentage || `GPA ${latestResult.gpa || data.dash?.metrics?.gpa || '8.8'}`}
                          </span>
                        </div>
                        {Array.isArray(latestResult.subjects) && (
                          <div className="grid grid-cols-2 gap-2">
                            {latestResult.subjects.slice(0, 4).map((sub, idx) => (
                              <div key={idx} className="rounded-xl bg-surface-card border border-black/10 px-3 py-1.5 flex justify-between">
                                <span className="truncate font-semibold">{sub.subject}</span>
                                <span className="font-mono font-bold shrink-0 ml-1">{sub.grade || sub.score}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Latest School Announcements */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold">Latest School Announcements</h3>
                    <button type="button" onClick={() => setActiveTab('notices')} className="text-[11px] font-bold text-brand-accent">
                      All Announcements →
                    </button>
                  </div>
                  {announcements.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {announcements.slice(0, 4).map((n, i) => (
                        <div key={n._id || i} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs space-y-1">
                          <div className="flex justify-between gap-2">
                            <span className="font-bold">{n.title || 'School Circular'}</span>
                            <span className="font-mono text-[10px] text-brand-dark/55 shrink-0">
                              {n.createdAt ? String(n.createdAt).slice(0, 10) : ''}
                            </span>
                          </div>
                          <div className="text-brand-dark/65 line-clamp-2">{n.message || n.body || n.description}</div>
                        </div>
                      ))}
                    </div>
                  ) : (data.events || []).length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {data.events.slice(0, 2).map((ev, i) => (
                        <div key={ev.id || i} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex justify-between gap-2">
                          <div>
                            <div className="font-bold">{ev.title}</div>
                            <div className="text-brand-dark/60">{ev.venue}</div>
                          </div>
                          <span className="font-mono text-[10.5px] text-brand-accent font-bold shrink-0">{ev.date}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-brand-dark/55">No new announcements right now.</div>
                  )}
                </div>
              </>
            );
          })()}

          {activeTab === 'subjects' && (() => {
            const SUBJECT_DESCRIPTIONS = {
              Mathematics: 'Algebra, geometry, trigonometry, coordinate systems, and analytical problem solving.',
              'Physical Sciences': 'Optics, electromagnetism, chemical reactions, and laboratory practicals.',
              'Natural Science': 'Life processes, plant & human physiology, genetics, and ecology.',
              English: 'Reading comprehension, grammar precision, formal writing, and literature.',
              Telugu: 'Prose, poetry, grammar, and composition in AP State Board Telugu.',
              'Social Studies': 'History, Indian & world geography, civics, and economic concepts.',
              Hindi: 'Hindi reading comprehension, functional grammar, and expressive writing.',
            };
            const matchSubject = (candidate, targetName) => {
              const c = String(candidate || '').toLowerCase();
              const t = String(targetName || '').toLowerCase();
              if (!c || !t) return false;
              const keyword = t.split(/[\s/]+/)[0];
              if (c.includes(keyword) || t.includes(c)) return true;
              if (t.includes('science') && c.includes('science')) return true;
              return false;
            };
            const subjectsList = data.classes?.subjects || [];
            const activeSubject =
              subjectsList.find((s) => (s.code || s.name) === selectedSubjectCode) || subjectsList[0] || null;

            return (
              <div className="space-y-4">
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-base font-bold">My Subjects</h3>
                      <div className="text-xs text-brand-dark/60">
                        {formatClassLabel(data.classes?.class || data.profile?.class || 'Class 10')} • Section{' '}
                        {data.classes?.section || data.profile?.section || 'A'}
                        {data.classes?.classmatesCount ? ` • ${data.classes.classmatesCount} Classmates` : ''}
                      </div>
                    </div>
                    {data.classes?.classTeacher && (
                      <div className="rounded-2xl bg-surface-tint px-4 py-2.5 text-xs">
                        <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Class Teacher</div>
                        <div className="font-bold">{data.classes.classTeacher.fullName}</div>
                        {data.classes.classTeacher.specialization && (
                          <div className="text-[11px] text-brand-dark/60">{data.classes.classTeacher.specialization}</div>
                        )}
                      </div>
                    )}
                  </div>

                  {subjectsList.length === 0 ? (
                    <div className="text-xs text-brand-dark/55">No enrolled subject mapping available yet.</div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {subjectsList.map((sub, i) => {
                        const subKey = sub.code || sub.name;
                        const isSelected = (activeSubject?.code || activeSubject?.name) === subKey;
                        const matCount = (data.materials || []).filter((m) => matchSubject(m.subject, sub.name)).length;
                        const asgCount = (data.assignments || []).filter((a) => matchSubject(a.subject || a.title, sub.name)).length;
                        const resRow = (data.results?.[0]?.subjects || []).find((r) => matchSubject(r.subject, sub.name));
                        const desc =
                          sub.description ||
                          Object.entries(SUBJECT_DESCRIPTIONS).find(([k]) =>
                            sub.name.toLowerCase().includes(k.toLowerCase())
                          )?.[1] ||
                          'Core academic curriculum subject under AP State SSC framework.';

                        return (
                          <button
                            key={subKey || i}
                            type="button"
                            onClick={() => setSelectedSubjectCode(subKey)}
                            className={`rounded-2xl p-4 text-xs text-left space-y-2.5 border transition-colors bg-surface-tint text-brand-dark ${
                              isSelected
                                ? 'border-brand-accent ring-1 ring-brand-accent/25'
                                : 'border-black/10 hover:border-black/25'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="font-mono text-[10px] font-bold text-brand-accent">
                                  {sub.code}
                                </div>
                                <div className="font-bold text-sm mt-0.5 text-brand-dark">{sub.name}</div>
                                <div className="mt-0.5 text-brand-dark/65">
                                  Teacher: <strong className="text-brand-dark">{sub.teacher}</strong>
                                </div>
                              </div>
                              <span className="rounded-full px-3 py-1 font-mono text-[10.5px] shrink-0 border bg-surface-card border-black/10 text-brand-dark">
                                {sub.periodsPerWeek} / wk
                              </span>
                            </div>
                            <p className="text-[11.5px] leading-relaxed line-clamp-2 text-brand-dark/70">
                              {desc}
                            </p>
                            <div className="flex flex-wrap gap-1.5 pt-1 font-mono text-[10px] text-brand-dark/70">
                              <span className="rounded-full px-2.5 py-0.5 bg-surface-card border border-black/10">
                                Materials: {matCount}
                              </span>
                              <span className="rounded-full px-2.5 py-0.5 bg-surface-card border border-black/10">
                                Tasks: {asgCount}
                              </span>
                              {resRow && (
                                <span className="rounded-full px-2.5 py-0.5 bg-surface-card border border-black/10">
                                  Score: {resRow.score}% ({resRow.grade})
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {activeSubject && (() => {
                  const relatedMaterials = (data.materials || []).filter((m) => matchSubject(m.subject, activeSubject.name));
                  const relatedAssignments = (data.assignments || []).filter((a) =>
                    matchSubject(a.subject || a.title, activeSubject.name)
                  );
                  const subjectProgressRows = (data.results || [])
                    .map((termRes) => {
                      const row = (termRes.subjects || []).find((r) => matchSubject(r.subject, activeSubject.name));
                      return row ? { term: termRes.term || termRes.examName, ...row } : null;
                    })
                    .filter(Boolean);
                  const fullDescription =
                    activeSubject.description ||
                    Object.entries(SUBJECT_DESCRIPTIONS).find(([k]) =>
                      activeSubject.name.toLowerCase().includes(k.toLowerCase())
                    )?.[1] ||
                    'Core academic curriculum subject under AP State SSC framework.';

                  return (
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-5 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/10 pb-4">
                        <div className="space-y-1 max-w-2xl">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                            {activeSubject.code} • Subject Details
                          </div>
                          <h4 className="text-lg font-bold">{activeSubject.name}</h4>
                          <div className="text-brand-dark/70">
                            Assigned Teacher: <strong className="text-brand-dark">{activeSubject.teacher}</strong> •{' '}
                            {activeSubject.periodsPerWeek} periods/week
                          </div>
                          <p className="text-brand-dark/75 pt-1 leading-relaxed">{fullDescription}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setMaterialSubject(activeSubject.name.split(/[\s/]+/)[0]);
                            setActiveTab('study-materials');
                          }}
                          className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold text-[11px] shrink-0"
                        >
                          All Study Materials →
                        </button>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        {/* Subject-wise Study Material */}
                        <div className="rounded-2xl bg-surface-tint p-4 space-y-2.5">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                            Subject Study Material ({relatedMaterials.length})
                          </div>
                          {relatedMaterials.length === 0 ? (
                            <div className="text-brand-dark/55">No subject study material uploaded yet.</div>
                          ) : (
                            relatedMaterials.map((m, idx) => (
                              <div key={m.id || idx} className="rounded-xl bg-surface-card border border-black/10 p-3 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-bold truncate">{m.title}</div>
                                  <div className="font-mono text-[10px] text-brand-dark/60">
                                    {m.fileType || 'PDF'} • {m.fileSize || 'Notes'}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setPreviewMaterial(m)}
                                  className="rounded-full bg-brand-dark text-white px-3 py-1 font-bold text-[10.5px] shrink-0"
                                >
                                  Open
                                </button>
                              </div>
                            ))
                          )}
                        </div>

                        {/* Related Assignments */}
                        <div className="rounded-2xl bg-surface-tint p-4 space-y-2.5">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                            Related Assignments ({relatedAssignments.length})
                          </div>
                          {relatedAssignments.length === 0 ? (
                            <div className="text-brand-dark/55">No pending or graded tasks for this subject.</div>
                          ) : (
                            relatedAssignments.map((a, idx) => {
                              const status = submittedMap[a._id]?.status || a.submissionStatus || 'PENDING';
                              return (
                                <div key={a._id || idx} className="rounded-xl bg-surface-card border border-black/10 p-3 flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="font-bold truncate">{a.title}</div>
                                    <div className="font-mono text-[10px] text-brand-dark/60">
                                      {status} {a.dueDate ? `• Due ${String(a.dueDate).slice(0, 10)}` : ''}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('assignments')}
                                    className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold text-[10.5px] shrink-0"
                                  >
                                    View
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>

                        {/* Subject-wise Academic Progress */}
                        <div className="rounded-2xl bg-surface-tint p-4 space-y-2.5">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                            Academic Progress
                          </div>
                          {subjectProgressRows.length === 0 ? (
                            <div className="text-brand-dark/55">No examination marks published for this subject yet.</div>
                          ) : (
                            subjectProgressRows.map((row, idx) => (
                              <div key={idx} className="rounded-xl bg-surface-card border border-black/10 p-3 space-y-2">
                                <div className="flex justify-between items-center gap-2">
                                  <span className="font-bold truncate">{row.term || 'Term Assessment'}</span>
                                  <span className="font-mono font-bold text-brand-accent shrink-0">
                                    {row.score}/{row.maxScore} ({row.grade})
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-surface-tint overflow-hidden">
                                  <div
                                    className="h-full bg-brand-accent rounded-full"
                                    style={{ width: `${Math.min(100, Number(row.score) || 0)}%` }}
                                  />
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })()}

          {activeTab === 'timetable' && (() => {
            const resolveTeacher = (subjectName, explicitTeacher) => {
              if (explicitTeacher) return explicitTeacher;
              const match = (data.classes?.subjects || []).find((s) =>
                String(s.name || '').toLowerCase().includes(String(subjectName || '').toLowerCase().split(/[\s/]+/)[0])
              );
              return match?.teacher || 'Assigned Faculty';
            };

            const announcementsList = (data.timetableAnnouncements || []).length > 0
              ? data.timetableAnnouncements
              : (data.notices || [])
                  .filter((n) => /timetable|schedule|assembly|lab|period|exam/i.test(`${n.title || ''} ${n.message || ''}`))
                  .map((n, idx) => ({
                    id: n._id || idx,
                    title: n.title,
                    message: n.message || n.body,
                    date: n.createdAt ? String(n.createdAt).slice(0, 10) : '',
                  }));

            return (
              <div className="space-y-4">
                {announcementsList.length > 0 && (
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-2.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                      Special Timetable Announcements
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {announcementsList.map((ann, idx) => (
                        <div key={ann.id || idx} className="rounded-2xl bg-surface-tint p-3.5 text-xs space-y-1">
                          <div className="flex justify-between gap-2">
                            <span className="font-bold">{ann.title}</span>
                            {ann.date && <span className="font-mono text-[10px] text-brand-dark/55 shrink-0">{ann.date}</span>}
                          </div>
                          <div className="text-brand-dark/70">{ann.message}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">My Class Timetable</h3>
                      <div className="text-xs text-brand-dark/60">
                        {timetableMode === 'daily' ? 'Daily timetable schedule' : 'Weekly timetable overview'} • Period number, subject, teacher &amp; classroom
                      </div>
                    </div>
                    <div className="inline-flex rounded-full bg-surface-tint p-1 border border-black/10">
                      {[
                        ['daily', 'Daily Timetable'],
                        ['weekly', 'Weekly Timetable'],
                      ].map(([mode, modeLabel]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setTimetableMode(mode)}
                          className={`px-3.5 py-1 rounded-full text-xs font-bold transition-colors ${
                            timetableMode === mode ? 'bg-brand-dark text-white' : 'text-brand-dark/70'
                          }`}
                        >
                          {modeLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(data.timetable || []).length === 0 ? (
                    <div className="text-xs text-brand-dark/55">No timetable slots published yet.</div>
                  ) : Array.isArray(data.timetable[0]?.periods) ? (
                    timetableMode === 'daily' ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-1.5">
                          {data.timetable.map((d) => (
                            <button
                              key={d.day}
                              type="button"
                              onClick={() => setSelectedDay(d.day)}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                                selectedDay === d.day
                                  ? 'bg-brand-accent text-white'
                                  : 'bg-surface-tint text-brand-dark/75 border border-black/10'
                              }`}
                            >
                              {d.day}
                            </button>
                          ))}
                        </div>
                        {data.timetable
                          .filter((d) => d.day === selectedDay)
                          .map((dayRow, i) => (
                            <div key={dayRow.day || i} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {dayRow.periods.map((p, idx) => (
                                <div key={idx} className="rounded-2xl bg-surface-tint p-4 text-xs flex justify-between gap-3">
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="font-mono text-[10px] text-brand-accent font-bold">
                                      Period {p.period || idx + 1}
                                    </div>
                                    <div className="font-bold text-sm truncate">{p.subject}</div>
                                    <div className="text-brand-dark/70">
                                      Teacher: <strong className="text-brand-dark">{resolveTeacher(p.subject, p.teacher)}</strong>
                                    </div>
                                  </div>
                                  <div className="text-right font-mono text-[10.5px] text-brand-dark/70 shrink-0 space-y-0.5">
                                    {p.time && <div>{p.time}</div>}
                                    {p.room && (
                                      <div className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 inline-block">
                                        {p.room}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {data.timetable.map((dayRow, i) => (
                          <div key={dayRow.day || i} className="rounded-2xl bg-surface-tint p-4 space-y-2.5">
                            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-brand-accent">
                              {dayRow.day}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {dayRow.periods.map((p, idx) => (
                                <div key={idx} className="rounded-xl bg-surface-card border border-black/10 px-3.5 py-2.5 text-xs flex justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="font-bold truncate">
                                      Period {p.period || idx + 1}: {p.subject}
                                    </div>
                                    <div className="text-[11px] text-brand-dark/65 truncate">
                                      Teacher: {resolveTeacher(p.subject, p.teacher)}
                                    </div>
                                  </div>
                                  <div className="text-right font-mono text-[10.5px] text-brand-dark/60 shrink-0">
                                    {p.time && <div>{p.time}</div>}
                                    {p.room && <div>{p.room}</div>}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    data.timetable.map((t, i) => (
                      <div key={i} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex justify-between gap-2">
                        <div>
                          <div className="font-bold">Period {t.period || t.periodNumber || i + 1}: {t.subject}</div>
                          <div className="text-brand-dark/65">Teacher: {resolveTeacher(t.subject, t.teacher || t.teacherName)}</div>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <div>{t.day}</div>
                          {t.room && <div>{t.room}</div>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'assignments' && (() => {
            const ASSIGNMENT_STATUSES = ['Pending', 'Submitted', 'Late', 'Reviewed', 'Returned'];
            const statusTone = (status) => {
              switch (status) {
                case 'Submitted':
                  return 'bg-sky-500/15 text-sky-800';
                case 'Late':
                  return 'bg-rose-500/15 text-rose-700';
                case 'Reviewed':
                  return 'bg-emerald-500/15 text-emerald-700';
                case 'Returned':
                  return 'bg-violet-500/15 text-violet-800';
                default:
                  return 'bg-brand-accent/15 text-brand-accent';
              }
            };
            const normalizeStatus = (raw) => {
              const val = String(raw || 'Pending').trim().toLowerCase();
              if (val === 'submitted') return 'Submitted';
              if (val === 'late') return 'Late';
              if (val === 'reviewed') return 'Reviewed';
              if (val === 'returned') return 'Returned';
              return 'Pending';
            };
            const list = (data.assignments || []).map((a) => {
              const local = submittedMap[a._id];
              const status = normalizeStatus(local?.status || a.submissionStatus || 'Pending');
              const sub = local ? { ...a.submission, ...local } : a.submission || null;
              return { ...a, _status: status, _sub: sub };
            });
            const filteredList = list.filter(
              (a) => assignmentFilter === 'All' || a._status === assignmentFilter
            );

            return (
              <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold">Homework &amp; Assignments</h3>
                    <div className="text-xs text-brand-dark/60">
                      Track assigned tasks, deadlines, online file submissions, teacher feedback &amp; marks
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['All', ...ASSIGNMENT_STATUSES].map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setAssignmentFilter(f)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                          assignmentFilter === f
                            ? 'bg-brand-dark text-white border-brand-dark'
                            : 'bg-surface-tint text-brand-dark/70 border-black/10'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredList.length === 0 ? (
                  <div className="text-xs text-brand-dark/55">
                    No homework assignments found under {assignmentFilter}.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredList.map((a, i) => {
                      const canSubmit = ['Pending', 'Late', 'Returned'].includes(a._status);
                      const attachments = Array.isArray(a.attachments) ? a.attachments : [];
                      return (
                        <div key={a._id || i} className="rounded-2xl bg-surface-tint p-5 text-xs space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {a.subject && (
                                  <span className="font-mono text-[10px] uppercase font-bold text-brand-accent">
                                    {a.subject}
                                  </span>
                                )}
                                <span className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${statusTone(a._status)}`}>
                                  {a._status}
                                </span>
                                {a.totalMarks ? (
                                  <span className="font-mono text-[10px] text-brand-dark/60">
                                    Max Marks: {a.totalMarks}
                                  </span>
                                ) : null}
                              </div>
                              <div className="font-bold text-sm">{a.title}</div>
                              <div className="text-brand-dark/70">
                                Teacher: <strong className="text-brand-dark">{a.teacherName || 'Subject Faculty'}</strong>
                              </div>
                            </div>

                            {canSubmit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSubmittingId(submittingId === a._id ? '' : a._id);
                                  setSubmissionNote('');
                                  setSubmissionFile(null);
                                }}
                                className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold text-[11px] shrink-0"
                              >
                                {submittingId === a._id
                                  ? 'Cancel'
                                  : a._status === 'Returned'
                                  ? 'Resubmit Work'
                                  : 'Submit Online'}
                              </button>
                            )}
                          </div>

                          <p className="text-brand-dark/75 leading-relaxed">
                            {a.description || a.instructions || 'Homework assignment'}
                          </p>

                          <div className="flex flex-wrap gap-3 font-mono text-[10.5px] text-brand-dark/60">
                            {a.assignedDate && <span>Assigned: {String(a.assignedDate).slice(0, 10)}</span>}
                            {a.dueDate && <span>Deadline: {String(a.dueDate).slice(0, 10)}</span>}
                            {a._sub?.submittedAt && (
                              <span>Submitted: {String(a._sub.submittedAt).slice(0, 10)}</span>
                            )}
                          </div>

                          {attachments.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <span className="font-mono text-[10px] uppercase text-brand-dark/50">Attachments:</span>
                              {attachments.map((att, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() =>
                                    setPreviewMaterial({
                                      subject: a.subject || 'Assignment Attachment',
                                      title: att.title || 'Attachment',
                                      fileType: att.fileType || 'PDF',
                                      fileSize: att.fileSize || '',
                                      uploadedBy: a.teacherName || 'Subject Faculty',
                                      downloadUrl: att.url || '',
                                    })
                                  }
                                  className="rounded-full bg-surface-card border border-black/10 px-3 py-1 text-[11px] font-semibold hover:border-black/25"
                                >
                                  {att.title} {att.fileSize ? `(${att.fileSize})` : ''}
                                </button>
                              ))}
                            </div>
                          )}

                          {a._sub && (a._sub.fileName || a._sub.content) && (
                            <div className="rounded-xl bg-surface-card border border-black/10 p-3 space-y-1">
                              <div className="font-mono text-[10px] uppercase text-brand-dark/50">
                                Your Online Submission
                              </div>
                              {a._sub.fileName && (
                                <div className="font-bold">
                                  File: {a._sub.fileName} {a._sub.fileSize ? `(${a._sub.fileSize})` : ''}
                                </div>
                              )}
                              {a._sub.content && <div className="text-brand-dark/70">{a._sub.content}</div>}
                            </div>
                          )}

                          {(a.marksObtained !== null && a.marksObtained !== undefined) || a.teacherFeedback ? (
                            <div className="rounded-xl bg-surface-card border border-brand-accent/25 p-3.5 space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                  Teacher Feedback &amp; Marks
                                </span>
                                {a.marksObtained !== null && a.marksObtained !== undefined && (
                                  <span className="rounded-full bg-brand-dark text-white px-3 py-0.5 font-mono font-bold text-[10.5px]">
                                    Marks: {a.marksObtained} / {a.totalMarks || 25}
                                  </span>
                                )}
                              </div>
                              {a.teacherFeedback && (
                                <div className="text-brand-dark/80 pt-0.5">{a.teacherFeedback}</div>
                              )}
                            </div>
                          ) : null}

                          {submittingId === a._id && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const overdue = a.dueDate && new Date() > new Date(a.dueDate);
                                const nextStatus = overdue ? 'Late' : 'Submitted';
                                const payload = {
                                  title: a.title,
                                  content: submissionNote || (submissionFile ? `Uploaded ${submissionFile.name}` : 'Completed assignment'),
                                  fileName: submissionFile?.name || '',
                                  fileSize: submissionFile ? `${Math.max(1, Math.round(submissionFile.size / 1024))} KB` : '',
                                  status: nextStatus,
                                };
                                api
                                  .submitStudentAssignment(a._id, payload)
                                  .catch(() => null)
                                  .finally(() => {
                                    setSubmittedMap((prev) => ({
                                      ...prev,
                                      [a._id]: {
                                        ...payload,
                                        status: nextStatus,
                                        submittedAt: new Date().toISOString().slice(0, 10),
                                      },
                                    }));
                                    setSubmittingId('');
                                    setSubmissionNote('');
                                    setSubmissionFile(null);
                                    setFeedback(`Assignment marked as ${nextStatus}.`);
                                  });
                              }}
                              className="rounded-2xl bg-surface-card border border-black/10 p-4 space-y-3"
                            >
                              <div className="font-mono text-[10px] uppercase text-brand-dark/55 font-bold">
                                Online File Submission
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                                <label className="rounded-full bg-surface-tint border border-black/15 px-4 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-2 shrink-0">
                                  <span>{submissionFile ? `Selected: ${submissionFile.name}` : 'Choose File (PDF, DOC, Image)'}</span>
                                  <input
                                    type="file"
                                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                    className="hidden"
                                    onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
                                  />
                                </label>
                                <input
                                  value={submissionNote}
                                  onChange={(e) => setSubmissionNote(e.target.value)}
                                  placeholder="Written notes or remarks for teacher..."
                                  className="flex-1 min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none"
                                />
                                <button
                                  type="submit"
                                  disabled={!submissionFile && !submissionNote.trim()}
                                  className="rounded-full bg-brand-accent text-white px-5 py-2 font-bold text-[11px] disabled:opacity-50 shrink-0"
                                >
                                  Submit Assignment
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {activeTab === 'study-materials' && (() => {
            const allMaterials = data.materials || [];
            const folderMap = new Map();
            for (const m of allMaterials) {
              const subj = m.subject || 'General';
              if (!folderMap.has(subj)) {
                folderMap.set(subj, { subject: subj, items: [], teachers: new Set(), chapters: new Set() });
              }
              const entry = folderMap.get(subj);
              entry.items.push(m);
              if (m.uploadedBy) entry.teachers.add(m.uploadedBy);
              if (m.chapter) entry.chapters.add(m.chapter);
            }
            const subjectFolders = Array.from(folderMap.values());

            const resolveCategory = (m) => {
              if (m.resourceCategory) return m.resourceCategory;
              const ft = String(m.fileType || '').toUpperCase();
              if (['PNG', 'JPG', 'JPEG', 'WEBP'].includes(ft)) return 'IMAGE';
              if (['PPT', 'PPTX'].includes(ft)) return 'PRESENTATION';
              if (ft === 'PDF') return 'PDF';
              return 'NOTES';
            };

            const filteredMaterials = allMaterials.filter((m) => {
              const matchSubj =
                materialSubject === 'ALL' ||
                (m.subject || '').toLowerCase().includes(materialSubject.toLowerCase());
              const matchType = materialTypeFilter === 'ALL' || resolveCategory(m) === materialTypeFilter;
              return matchSubj && matchType;
            });

            const triggerMaterialDownload = (m) => {
              const textFallback = `${m.title}\nSubject: ${m.subject}\nChapter: ${m.chapter || 'General'}\nTeacher: ${m.uploadedBy || 'Faculty'}\n\n${m.summary || ''}`;
              const blob = new Blob([textFallback], { type: 'text/plain;charset=utf-8' });
              const objectUrl = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = objectUrl;
              link.download = `${String(m.title || 'study-material').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.txt`;
              document.body.appendChild(link);
              link.click();
              link.remove();
              setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
              setFeedback(`Downloaded study resource: ${m.title}`);
            };

            return (
              <div className="space-y-4">
                {/* Subject-wise Folders */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">Subject-Wise Folders</h3>
                      <div className="text-xs text-brand-dark/60">
                        Browse teacher-uploaded chapter notes, PDFs, images &amp; presentations by subject folder
                      </div>
                    </div>
                    {materialSubject !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setMaterialSubject('ALL')}
                        className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-1.5 text-xs font-bold"
                      >
                        Show All Folders ({allMaterials.length})
                      </button>
                    )}
                  </div>

                  {subjectFolders.length === 0 ? (
                    <div className="text-xs text-brand-dark/55">No subject folders available yet.</div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {subjectFolders.map((folder) => {
                        const isActiveFolder =
                          materialSubject !== 'ALL' &&
                          folder.subject.toLowerCase().includes(materialSubject.toLowerCase());
                        return (
                          <button
                            key={folder.subject}
                            type="button"
                            onClick={() =>
                              setMaterialSubject(isActiveFolder ? 'ALL' : folder.subject)
                            }
                            className={`rounded-2xl p-4 text-xs text-left border transition-colors space-y-1.5 bg-surface-tint text-brand-dark ${
                              isActiveFolder
                                ? 'border-brand-accent ring-1 ring-brand-accent/25'
                                : 'border-black/10 hover:border-black/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase font-bold text-brand-accent">
                                Folder
                              </span>
                              <span className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold bg-surface-card border border-black/10 text-brand-dark">
                                {folder.items.length} files
                              </span>
                            </div>
                            <div className="font-bold text-sm truncate">{folder.subject}</div>
                            <div className="text-[11px] truncate text-brand-dark/60">
                              {folder.chapters.size} Chapters • {Array.from(folder.teachers).join(', ') || 'Faculty'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Chapter-wise Notes & Type Filters + Resource List */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">
                        {materialSubject === 'ALL' ? 'All Study Materials' : `${materialSubject} Resources`}
                      </h3>
                      <div className="text-xs text-brand-dark/60">
                        Chapter-wise notes, PDF documents, images &amp; presentations
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['ALL', 'All Types'],
                        ['PDF', 'PDF Documents'],
                        ['NOTES', 'Chapter Notes'],
                        ['IMAGE', 'Images'],
                        ['PRESENTATION', 'Presentations'],
                      ].map(([typeKey, typeLbl]) => (
                        <button
                          key={typeKey}
                          type="button"
                          onClick={() => setMaterialTypeFilter(typeKey)}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                            materialTypeFilter === typeKey
                              ? 'bg-brand-dark text-white border-brand-dark'
                              : 'bg-surface-tint text-brand-dark/70 border-black/10'
                          }`}
                        >
                          {typeLbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredMaterials.length === 0 ? (
                    <div className="text-xs text-brand-dark/55">
                      No study materials match the selected folder and resource type.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredMaterials.map((m, i) => (
                        <div key={m.id || m._id || i} className="rounded-2xl bg-surface-tint p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                {m.subject}
                              </span>
                              {m.chapter && (
                                <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold">
                                  {m.chapter}
                                </span>
                              )}
                              <span className="rounded-full bg-brand-dark/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-brand-dark">
                                {m.fileType || 'PDF'}
                              </span>
                            </div>
                            <div className="font-bold text-sm">{m.title}</div>
                            {m.summary && <div className="text-brand-dark/70 line-clamp-2">{m.summary}</div>}
                            <div className="text-brand-dark/60 font-mono text-[10.5px]">
                              Teacher: {m.uploadedBy || 'Subject Faculty'}
                              {m.uploadedAt ? ` • Uploaded ${m.uploadedAt}` : ''}
                              {m.fileSize ? ` • ${m.fileSize}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewMaterial(m)}
                              className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold text-[11px]"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => triggerMaterialDownload(m)}
                              className="rounded-full bg-surface-card border border-black/15 px-4 py-1.5 font-bold text-[11px] hover:border-black/35"
                            >
                              Download
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'attendance' && (() => {
            const metrics = data.attendance?.metrics || {};
            const historyRows = (
              (data.attendance?.history || []).length > 0
                ? data.attendance.history
                : Array.isArray(data.dailyAttendance)
                ? data.dailyAttendance.map((a, idx) => ({
                    id: a._id || idx,
                    date: a.date ? String(a.date).slice(0, 10) : '',
                    session: a.session || 'DAILY',
                    status: a.status === 'EXCUSED' || a.isPermitted ? 'APPROVED_LEAVE' : a.status,
                    isPermitted: Boolean(a.isPermitted || a.status === 'EXCUSED'),
                    remarks: a.remarks || '',
                  }))
                : []
            );

            const approvedLeaveTotal =
              metrics.approvedLeaveDays !== undefined
                ? metrics.approvedLeaveDays
                : historyRows.filter((r) => r.status === 'APPROVED_LEAVE' || r.isPermitted).length;

            // Build Monthly Attendance Calendar Grid (Sun-Sat) for `attendanceMonth` (YYYY-MM)
            const [yrStr, moStr] = attendanceMonth.split('-');
            const calYear = parseInt(yrStr, 10) || new Date().getFullYear();
            const calMonthIdx = (parseInt(moStr, 10) || new Date().getMonth() + 1) - 1;
            const monthLabel = new Date(calYear, calMonthIdx, 1).toLocaleString('en-US', {
              month: 'long',
              year: 'numeric',
            });
            const firstWeekday = new Date(calYear, calMonthIdx, 1).getDay();
            const daysInMonth = new Date(calYear, calMonthIdx + 1, 0).getDate();

            const recordByDate = new Map();
            for (const r of historyRows) {
              if (!r.date) continue;
              const existing = recordByDate.get(r.date);
              if (!existing || r.status === 'ABSENT') recordByDate.set(r.date, r);
            }

            const shiftMonth = (delta) => {
              const nextDate = new Date(calYear, calMonthIdx + delta, 1);
              const y = nextDate.getFullYear();
              const m = String(nextDate.getMonth() + 1).padStart(2, '0');
              setAttendanceMonth(`${y}-${m}`);
            };

            const cellTone = (status, weekdayIdx) => {
              if (status === 'PRESENT') return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-800';
              if (status === 'ABSENT') return 'bg-rose-500/15 border-rose-500/35 text-rose-700';
              if (status === 'APPROVED_LEAVE' || status === 'EXCUSED')
                return 'bg-amber-500/15 border-amber-500/35 text-amber-800';
              if (status === 'LATE' || status === 'HALF_DAY')
                return 'bg-sky-500/15 border-sky-500/35 text-sky-800';
              if (weekdayIdx === 0) return 'bg-black/[0.03] border-black/5 text-brand-dark/35';
              return 'bg-surface-tint border-black/10 text-brand-dark/65';
            };

            const statusBadgeLabel = (st) => {
              if (st === 'APPROVED_LEAVE' || st === 'EXCUSED') return 'Approved Leave';
              if (st === 'HALF_DAY') return 'Half Day';
              if (!st) return 'Unmarked';
              return st.charAt(0) + st.slice(1).toLowerCase();
            };

            const filteredHistory = historyRows.filter((row) => {
              if (attendanceHistoryFilter === 'ALL') return true;
              if (attendanceHistoryFilter === 'APPROVED_LEAVE') {
                return row.status === 'APPROVED_LEAVE' || row.isPermitted;
              }
              if (attendanceHistoryFilter === 'PRESENT') {
                return ['PRESENT', 'LATE', 'HALF_DAY'].includes(row.status);
              }
              return row.status === attendanceHistoryFilter;
            });

            return (
              <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold">My Attendance</h3>
                    <div className="text-xs text-brand-dark/60">
                      Working days, present/absent summary, approved leave, monthly calendar &amp; history
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      ['calendar', 'Monthly Calendar'],
                      ['history', 'Attendance History'],
                      ['subject', 'Subject-Wise'],
                    ].map(([key, lbl]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAttendanceView(key)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                          attendanceView === key
                            ? 'bg-brand-dark text-white border-brand-dark'
                            : 'bg-surface-tint text-brand-dark/70 border-black/10'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5 Summary Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <div className="rounded-2xl bg-surface-tint p-4">
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Total Working Days</div>
                    <div className="text-xl font-bold font-mono mt-1">{metrics.totalWorkingDays ?? 0}</div>
                  </div>
                  <div className="rounded-2xl bg-surface-tint p-4">
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Present Days</div>
                    <div className="text-xl font-bold font-mono mt-1 text-emerald-700">{metrics.presentDays ?? 0}</div>
                  </div>
                  <div className="rounded-2xl bg-surface-tint p-4">
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Absent Days</div>
                    <div className="text-xl font-bold font-mono mt-1 text-rose-700">{metrics.absentDays ?? 0}</div>
                  </div>
                  <div className="rounded-2xl bg-surface-tint p-4">
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Approved Leave</div>
                    <div className="text-xl font-bold font-mono mt-1 text-amber-700">{approvedLeaveTotal}</div>
                  </div>
                  <div className="rounded-2xl bg-surface-tint p-4 col-span-2 sm:col-span-1">
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Attendance Percentage</div>
                    <div className="text-xl font-bold font-mono mt-1">
                      {metrics.attendancePercentage !== null && metrics.attendancePercentage !== undefined
                        ? `${metrics.attendancePercentage}%`
                        : '—'}
                    </div>
                  </div>
                </div>

                {attendanceView === 'calendar' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-surface-tint p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-sm">Monthly Attendance Calendar • {monthLabel}</div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => shiftMonth(-1)}
                            className="rounded-full bg-surface-card border border-black/10 px-3 py-1 text-xs font-bold"
                          >
                            ← Prev
                          </button>
                          <button
                            type="button"
                            onClick={() => shiftMonth(1)}
                            className="rounded-full bg-surface-card border border-black/10 px-3 py-1 text-xs font-bold"
                          >
                            Next →
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
                          <div key={w} className="py-1">{w}</div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1.5">
                        {Array.from({ length: firstWeekday }).map((_, blankIdx) => (
                          <div key={`b-${blankIdx}`} className="h-12 sm:h-14 rounded-xl" />
                        ))}
                        {Array.from({ length: daysInMonth }).map((_, dayOffset) => {
                          const dayNum = dayOffset + 1;
                          const iso = `${calYear}-${String(calMonthIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                          const rec = recordByDate.get(iso);
                          const wd = (firstWeekday + dayOffset) % 7;
                          return (
                            <div
                              key={iso}
                              title={rec ? `${iso}: ${statusBadgeLabel(rec.status)}${rec.remarks ? ` - ${rec.remarks}` : ''}` : iso}
                              className={`h-12 sm:h-14 rounded-xl border p-1.5 flex flex-col justify-between text-xs ${cellTone(
                                rec?.status,
                                wd
                              )}`}
                            >
                              <span className="font-mono font-bold text-[11px]">{dayNum}</span>
                              <span className="font-mono text-[9px] font-bold truncate">
                                {rec ? (rec.status === 'APPROVED_LEAVE' ? 'LEAVE' : rec.status.slice(0, 3)) : wd === 0 ? 'SUN' : ''}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap gap-3 text-[11px] font-mono pt-1">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Present
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Absent
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Approved Leave
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> Late / Half Day
                        </span>
                      </div>
                    </div>

                    {(data.attendance?.monthlySummary || []).length > 0 && (
                      <div className="space-y-2">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                          Academic Year Monthly Breakdown
                        </div>
                        {data.attendance.monthlySummary.map((m, idx) => (
                          <div key={idx} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex flex-wrap justify-between gap-2 items-center">
                            <span className="font-bold">{m.month}</span>
                            <span className="font-mono">
                              Present: {m.presentDays} • Absent: {m.absentDays} • Working: {m.workingDays} ({m.percentage ?? '—'}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {attendanceView === 'history' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-sm">Attendance History</div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ['ALL', 'All'],
                          ['PRESENT', 'Present'],
                          ['ABSENT', 'Absent'],
                          ['APPROVED_LEAVE', 'Approved Leave'],
                        ].map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setAttendanceHistoryFilter(k)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                              attendanceHistoryFilter === k
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint text-brand-dark/70 border-black/10'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredHistory.length === 0 ? (
                      <div className="text-xs text-brand-dark/55">No attendance history records found for this filter.</div>
                    ) : (
                      <div className="space-y-2">
                        {filteredHistory.map((row, i) => (
                          <div key={row.id || i} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex flex-wrap justify-between items-center gap-2">
                            <div>
                              <span className="font-mono font-bold">{row.date || 'Date'}</span>
                              {row.session && <span className="font-mono text-brand-dark/60 ml-2">• {row.session}</span>}
                              {row.remarks && <div className="text-brand-dark/65 mt-0.5">{row.remarks}</div>}
                            </div>
                            <span
                              className={`rounded-full px-3 py-0.5 font-mono text-[10.5px] font-bold border ${cellTone(
                                row.status,
                                1
                              )}`}
                            >
                              {statusBadgeLabel(row.status)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {attendanceView === 'subject' && (
                  <div className="space-y-2">
                    {(data.classes?.subjects || []).length === 0 ? (
                      <div className="text-xs text-brand-dark/55">No enrolled subjects available for breakdown.</div>
                    ) : (
                      data.classes.subjects.map((sub, idx) => (
                        <div key={sub.code || idx} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex justify-between items-center">
                          <div>
                            <span className="font-bold">{sub.name}</span>
                            <span className="text-brand-dark/60 ml-2">({sub.teacher})</span>
                          </div>
                          <span className="font-mono font-bold">
                            {metrics.attendancePercentage !== null && metrics.attendancePercentage !== undefined
                              ? `${metrics.attendancePercentage}%`
                              : `${sub.periodsPerWeek} classes/wk`}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {data.attendance?.statutoryAdvisory && (
                  <div className="text-[11px] text-brand-dark/60">{data.attendance.statutoryAdvisory}</div>
                )}
              </div>
            );
          })()}

          {activeTab === 'examinations' && (() => {
            const publishedResults = (data.results || []).filter((r) => r.isPublished !== false);
            const upcomingExams = data.examSchedule || [];
            const examHistoryList = data.examHistory || [];

            return (
              <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold">Examination &amp; Results</h3>
                    <div className="text-xs text-brand-dark/60">
                      Upcoming exams, timetable, subject-wise marks, published report cards &amp; teacher remarks
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 print-hidden">
                    {[
                      ['reports', 'Published Report Cards'],
                      ['upcoming', 'Upcoming & Timetable'],
                      ['history', 'Examination History'],
                    ].map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setResultsTab(k)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                          resultsTab === k
                            ? 'bg-brand-dark text-white border-brand-dark'
                            : 'bg-surface-tint text-brand-dark/70 border-black/10'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-surface-tint border border-black/10 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-brand-dark/80">
                    {data.statutoryResultNotice ||
                      'Only official marks and report cards published by authorised school personnel are displayed here.'}
                  </span>
                  {data.pendingPublicationCount > 0 && (
                    <span className="rounded-full bg-brand-accent/15 text-brand-accent px-3 py-0.5 font-mono text-[10px] font-bold">
                      {data.pendingPublicationCount} Awaiting Official Publication
                    </span>
                  )}
                </div>

                {resultsTab === 'upcoming' && (
                  <div className="space-y-4">
                    {upcomingExams.length === 0 ? (
                      <div className="text-xs text-brand-dark/55">No upcoming examinations scheduled right now.</div>
                    ) : (
                      upcomingExams.map((ex, idx) => (
                        <div key={ex.id || idx} className="rounded-2xl bg-surface-tint p-5 space-y-4 text-xs">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                {ex.examType || 'UPCOMING EXAMINATION'} • {ex.academicYear}
                              </div>
                              <div className="font-bold text-sm">{ex.examName}</div>
                              {ex.startDate && (
                                <div className="font-mono text-[10.5px] text-brand-dark/65">
                                  Dates: {ex.startDate}{ex.endDate ? ` to ${ex.endDate}` : ''} • Timings: {ex.timings || '09:30 AM - 12:45 PM'}
                                </div>
                              )}
                            </div>
                            <span className="rounded-full bg-brand-dark text-white px-3.5 py-1 font-mono font-bold text-[10.5px] shrink-0">
                              Hall Ticket: {ex.hallTicketNo}
                            </span>
                          </div>

                          <div className="space-y-2">
                            <div className="font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                              Examination Timetable
                            </div>
                            {(ex.timetable || []).length === 0 ? (
                              <div className="text-brand-dark/55">Subject datesheet will be announced shortly.</div>
                            ) : (
                              (ex.timetable || []).map((slot, sIdx) => (
                                <div
                                  key={sIdx}
                                  className="rounded-xl bg-surface-card border border-black/10 px-4 py-2.5 flex flex-wrap justify-between gap-2"
                                >
                                  <div>
                                    <span className="font-bold">{slot.subject}</span>
                                    {slot.roomNumber && (
                                      <span className="text-brand-dark/60 ml-2 font-mono text-[10.5px]">({slot.roomNumber})</span>
                                    )}
                                  </div>
                                  <span className="font-mono text-brand-dark/70">
                                    {slot.date} • {slot.time} • Max {slot.maxMarks}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>

                          {Array.isArray(ex.instructions) && ex.instructions.length > 0 && (
                            <div className="rounded-xl bg-surface-card border border-black/10 p-3.5 space-y-1">
                              <div className="font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                                Examination Hall Instructions
                              </div>
                              {ex.instructions.map((inst, iIdx) => (
                                <div key={iIdx} className="text-brand-dark/75">• {inst}</div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {resultsTab === 'reports' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-sm">Published Report Cards &amp; Subject-Wise Marks</div>
                      {publishedResults.length > 0 && (
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="rounded-full bg-surface-tint border border-black/10 px-4 py-1.5 text-xs font-bold print-hidden"
                        >
                          Print Report Card
                        </button>
                      )}
                    </div>

                    {publishedResults.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-6 text-xs text-brand-dark/70 space-y-1">
                        <div className="font-bold text-sm text-brand-dark">No Published Results Yet</div>
                        <p>
                          Examination marks and official report cards remain private until verified and published by authorised school personnel.
                        </p>
                      </div>
                    ) : (
                      publishedResults.map((r, i) => (
                        <div key={r.id || i} className="rounded-2xl bg-surface-tint p-5 space-y-4 text-xs">
                          <div className="flex flex-wrap justify-between items-start gap-3 border-b border-black/10 pb-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[10px] uppercase text-emerald-700 bg-emerald-500/15 px-2.5 py-0.5 rounded-full font-bold">
                                  Officially Published
                                </span>
                                {r.reportCardNumber && (
                                  <span className="font-mono text-[10.5px] text-brand-dark/60">
                                    RC #{r.reportCardNumber}
                                  </span>
                                )}
                                {r.publishDate && (
                                  <span className="font-mono text-[10.5px] text-brand-dark/60">
                                    Published {r.publishDate}
                                  </span>
                                )}
                              </div>
                              <div className="font-bold text-base">{r.term || r.examName || r.subject}</div>
                              {r.academicYear && (
                                <div className="font-mono text-[10.5px] text-brand-dark/60">Academic Year {r.academicYear}</div>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2 items-center">
                              {r.overallGrade && (
                                <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono font-bold">
                                  Grade {r.overallGrade}
                                </span>
                              )}
                              <span className="rounded-full bg-brand-dark text-white px-3.5 py-1 font-mono font-bold text-[11px]">
                                {r.overallPercentage || (r.gpa ? `GPA ${r.gpa}` : r.marksObtained || 'PASSED')}
                              </span>
                            </div>
                          </div>

                          {Array.isArray(r.subjects) && r.subjects.length > 0 && (
                            <div className="space-y-2">
                              <div className="font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                                Subject-Wise Marks
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {r.subjects.map((sub, sIdx) => (
                                  <div
                                    key={sIdx}
                                    className="rounded-xl bg-surface-card border border-black/10 px-3.5 py-2.5 flex justify-between items-start gap-2"
                                  >
                                    <div>
                                      <div className="font-semibold">{sub.subject}</div>
                                      {sub.remarks && (
                                        <div className="text-[11px] text-brand-dark/60 mt-0.5">{sub.remarks}</div>
                                      )}
                                    </div>
                                    <span className="font-mono font-bold shrink-0">
                                      {sub.score}/{sub.maxScore} ({sub.grade})
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {(r.teacherRemarks || r.remarks) && (
                            <div className="rounded-xl bg-surface-card border border-black/10 p-4 space-y-1.5">
                              <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                Teacher Remarks
                              </div>
                              {r.teacherRemarks && <div className="text-brand-dark/80">{r.teacherRemarks}</div>}
                              {r.remarks?.strengths && (
                                <div className="text-brand-dark/70">
                                  <strong>Strengths:</strong> {r.remarks.strengths}
                                </div>
                              )}
                              {r.remarks?.areasForImprovement && (
                                <div className="text-brand-dark/70">
                                  <strong>Focus Areas:</strong> {r.remarks.areasForImprovement}
                                </div>
                              )}
                              {r.remarks?.principalRemarks && (
                                <div className="text-brand-dark/70">
                                  <strong>Principal Remarks:</strong> {r.remarks.principalRemarks}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {resultsTab === 'history' && (
                  <div className="space-y-2.5">
                    <div className="font-bold text-sm">Examination History</div>
                    {examHistoryList.length === 0 ? (
                      <div className="text-xs text-brand-dark/55">
                        No past examination records logged for your class yet.
                      </div>
                    ) : (
                      examHistoryList.map((hist, idx) => (
                        <div key={hist.id || idx} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex flex-wrap justify-between items-center gap-2">
                          <div>
                            <div className="font-bold">{hist.examName}</div>
                            <div className="font-mono text-[10.5px] text-brand-dark/60">
                              {hist.examType} • AY {hist.academicYear}
                              {hist.startDate ? ` • ${hist.startDate}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {hist.isPublished && hist.overallPercentage && (
                              <span className="font-mono font-bold text-brand-dark">
                                {hist.overallPercentage} {hist.overallGrade ? `(${hist.overallGrade})` : ''}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-3 py-0.5 font-mono text-[10px] font-bold ${
                                hist.isPublished
                                  ? 'bg-emerald-500/15 text-emerald-700'
                                  : 'bg-brand-accent/15 text-brand-accent'
                              }`}
                            >
                              {hist.isPublished ? 'Published' : 'Awaiting Publication'}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {activeTab === 'progress' && (() => {
            const publishedResults = (data.results || []).filter((r) => r.isPublished !== false);
            const latestPublished = publishedResults[0] || null;
            const assignmentsList = (data.assignments || []).map((a) => {
              const st = String(submittedMap[a._id]?.status || a.submissionStatus || 'Pending').toLowerCase();
              return { ...a, _normStatus: st };
            });
            const completedAssignments = assignmentsList.filter((a) =>
              ['submitted', 'reviewed'].includes(a._normStatus)
            );
            const pendingOrLateAssignments = assignmentsList.filter((a) =>
              ['pending', 'late', 'returned'].includes(a._normStatus)
            );
            const completionPct =
              assignmentsList.length > 0
                ? Math.round((completedAssignments.length / assignmentsList.length) * 100)
                : 0;

            const attPct =
              data.attendance?.metrics?.attendancePercentage !== null &&
              data.attendance?.metrics?.attendancePercentage !== undefined
                ? data.attendance.metrics.attendancePercentage
                : null;

            const feedbackEntries = [];
            for (const r of publishedResults) {
              if (r.teacherRemarks || r.remarks?.classTeacherRemarks || r.remarks?.principalRemarks) {
                feedbackEntries.push({
                  source: r.term || r.examName || 'Published Report Card',
                  author: 'Class Teacher / Academic Board',
                  text: r.teacherRemarks || r.remarks?.classTeacherRemarks || '',
                  extra: r.remarks?.strengths ? `Strengths: ${r.remarks.strengths}` : '',
                  focus: r.remarks?.areasForImprovement ? `Focus Areas: ${r.remarks.areasForImprovement}` : '',
                });
              }
            }
            for (const a of assignmentsList) {
              if (a.teacherFeedback) {
                feedbackEntries.push({
                  source: `${a.subject || 'Assignment'}: ${a.title}`,
                  author: a.teacherName || 'Subject Teacher',
                  text: a.teacherFeedback,
                  marks:
                    a.marksObtained !== null && a.marksObtained !== undefined
                      ? `${a.marksObtained}/${a.totalMarks || 25}`
                      : '',
                });
              }
            }

            const downloadProgressReport = () => {
              const sName = data.profile?.fullName || user?.fullName || 'Student';
              const adm = data.profile?.admissionNo || data.dash?.student?.admissionNo || 'N/A';
              const lines = [
                'SRI VIDYA EM HIGH SCHOOL — ACADEMIC PROGRESS REPORT',
                `Student: ${sName} (${adm})`,
                `Class: ${formatClassLabel(data.profile?.class || user?.class || 'Class 10')} - ${data.profile?.section || 'A'}`,
                `Attendance Rate: ${attPct !== null ? `${attPct}%` : 'N/A'}`,
                `Assignment Completion: ${completedAssignments.length}/${assignmentsList.length} (${completionPct}%)`,
                '',
                'Published Examination Results:',
                ...(publishedResults.length > 0
                  ? publishedResults.map(
                      (r) => `- ${r.term || r.examName}: ${r.overallPercentage || `GPA ${r.gpa || '-'}`}`
                    )
                  : ['- No examinations published yet.']),
                '',
                'Teacher Feedback:',
                ...(feedbackEntries.length > 0
                  ? feedbackEntries.map((f) => `- [${f.source}] ${f.author}: ${f.text}`)
                  : ['- No feedback recorded yet.']),
              ];
              const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `academic_progress_${String(adm).replace(/[^a-z0-9]/gi, '_')}.txt`;
              document.body.appendChild(link);
              link.click();
              link.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
              setFeedback('Academic progress report downloaded.');
            };

            return (
              <div className="space-y-4">
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">Academic Progress &amp; Reports</h3>
                      <div className="text-xs text-brand-dark/60">
                        Subject-wise performance, examination comparison, assignment completion &amp; teacher feedback
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 print-hidden">
                      <button
                        type="button"
                        onClick={downloadProgressReport}
                        className="rounded-full bg-brand-dark text-white px-4 py-1.5 text-xs font-bold"
                      >
                        Download Report
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="rounded-full bg-surface-tint border border-black/10 px-4 py-1.5 text-xs font-bold"
                      >
                        Print Progress Report
                      </button>
                    </div>
                  </div>

                  {/* Overview KPI Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Published Standing</div>
                      <div className="text-xl font-bold font-mono mt-1">
                        {latestPublished?.overallPercentage ||
                          (latestPublished?.gpa ? `GPA ${latestPublished.gpa}` : 'Pending Publish')}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Attendance Rate</div>
                      <div className="text-xl font-bold font-mono mt-1">
                        {attPct !== null ? `${attPct}%` : '—'}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Assignment Completion</div>
                      <div className="text-xl font-bold font-mono mt-1">{completionPct}%</div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Published Exams</div>
                      <div className="text-xl font-bold font-mono mt-1">{publishedResults.length}</div>
                    </div>
                  </div>
                </div>

                {/* Subject-wise Performance & Assignment Completion */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Subject-Wise Performance</h4>
                    {!Array.isArray(latestPublished?.subjects) || latestPublished.subjects.length === 0 ? (
                      <div className="text-xs text-brand-dark/60 rounded-2xl bg-surface-tint p-4">
                        Subject-wise performance bars will appear once an examination result is officially published by school personnel.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {latestPublished.subjects.map((sub, i) => {
                          const maxVal = Number(sub.maxScore) || 100;
                          const pctVal = Math.min(100, Math.round(((Number(sub.score) || 0) / maxVal) * 100));
                          return (
                            <div key={i} className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="font-semibold">{sub.subject}</span>
                                <span className="font-mono font-bold">
                                  {sub.score}/{maxVal} ({pctVal}% • Grade {sub.grade})
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-surface-tint overflow-hidden">
                                <div
                                  className="h-full bg-brand-accent rounded-full"
                                  style={{ width: `${pctVal}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4 text-xs">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold">Assignment Completion</h4>
                      <button
                        type="button"
                        onClick={() => setActiveTab('assignments')}
                        className="font-bold text-brand-accent text-[11px]"
                      >
                        Open Homework →
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between font-mono text-[11px]">
                        <span>
                          Completed: <strong>{completedAssignments.length}</strong> / {assignmentsList.length}
                        </span>
                        <span className="font-bold">{completionPct}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-surface-tint overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${completionPct}%` }} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl bg-surface-tint p-3">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Submitted / Reviewed</div>
                        <div className="text-lg font-bold font-mono mt-0.5 text-emerald-700">
                          {completedAssignments.length}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-3">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Pending / Action Needed</div>
                        <div className="text-lg font-bold font-mono mt-0.5 text-brand-accent">
                          {pendingOrLateAssignments.length}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Examination Comparison */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3 text-xs">
                  <h4 className="text-sm font-bold">Examination Comparison</h4>
                  {publishedResults.length === 0 ? (
                    <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                      Published examinations will be compared here across terms once authorised personnel publish results.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {publishedResults.map((resItem, idx) => {
                        const prevItem = publishedResults[idx + 1];
                        const curPct = parseFloat(String(resItem.overallPercentage || '').replace('%', ''));
                        const prevPct = prevItem
                          ? parseFloat(String(prevItem.overallPercentage || '').replace('%', ''))
                          : NaN;
                        const delta =
                          !Number.isNaN(curPct) && !Number.isNaN(prevPct)
                            ? Math.round((curPct - prevPct) * 10) / 10
                            : null;
                        return (
                          <div
                            key={resItem.id || idx}
                            className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between items-center gap-2"
                          >
                            <div>
                              <div className="font-bold text-sm">{resItem.term || resItem.examName}</div>
                              <div className="font-mono text-[10.5px] text-brand-dark/60">
                                {resItem.academicYear || 'Academic Year'}
                                {resItem.publishDate ? ` • Published ${resItem.publishDate}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 font-mono">
                              {delta !== null && (
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                    delta >= 0
                                      ? 'bg-emerald-500/15 text-emerald-700'
                                      : 'bg-rose-500/15 text-rose-700'
                                  }`}
                                >
                                  {delta >= 0 ? `+${delta}%` : `${delta}%`} vs previous
                                </span>
                              )}
                              <span className="rounded-full bg-brand-dark text-white px-3 py-1 font-bold text-[11px]">
                                {resItem.overallPercentage ||
                                  (resItem.gpa ? `GPA ${resItem.gpa}` : resItem.overallGrade || 'Published')}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Teacher Feedback */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3 text-xs">
                  <h4 className="text-sm font-bold">Teacher Feedback</h4>
                  {feedbackEntries.length === 0 ? (
                    <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                      Faculty remarks from evaluated assignments and published report cards will appear here.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {feedbackEntries.map((fb, idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4 space-y-1.5">
                          <div className="flex flex-wrap justify-between items-center gap-2">
                            <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                              {fb.source} • {fb.author}
                            </span>
                            {fb.marks && (
                              <span className="rounded-full bg-brand-dark text-white px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                Marks: {fb.marks}
                              </span>
                            )}
                          </div>
                          <div className="text-brand-dark/85">{fb.text}</div>
                          {fb.extra && <div className="text-brand-dark/70">{fb.extra}</div>}
                          {fb.focus && <div className="text-brand-dark/70">{fb.focus}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'notices' && (() => {
            const NOTICE_CATEGORIES = [
              ['ALL', 'All Notices'],
              ['GENERAL', 'General Announcements'],
              ['EXAMINATION', 'Examination Notices'],
              ['HOLIDAY', 'Holiday Notifications'],
              ['PARENT_MEETING', 'Parent Meeting Notices'],
              ['ACADEMIC', 'Academic Instructions'],
            ];
            const categoryLabel = (cat) => {
              const found = NOTICE_CATEGORIES.find(([k]) => k === cat);
              return found ? found[1] : 'General Announcement';
            };
            const inferCategory = (n) => {
              if (n.category) return n.category;
              const txt = `${n.title || ''} ${n.message || ''} ${n.type || ''}`.toLowerCase();
              if (/exam|hall ticket|assessment|result/.test(txt)) return 'EXAMINATION';
              if (/holiday|vacation|closed|festival/.test(txt)) return 'HOLIDAY';
              if (/parent|ptm|guardian|meeting/.test(txt)) return 'PARENT_MEETING';
              if (/academic|syllabus|attendance|instruction|lab/.test(txt)) return 'ACADEMIC';
              return 'GENERAL';
            };
            const normalizedNotices = (data.notices || []).map((n) => ({
              ...n,
              _category: inferCategory(n),
            }));
            const filteredNotices = normalizedNotices.filter((n) => {
              const matchCat = noticeCategory === 'ALL' || n._category === noticeCategory;
              const matchQuery =
                !noticeQuery ||
                `${n.title || ''} ${n.message || ''} ${n.body || ''}`
                  .toLowerCase()
                  .includes(noticeQuery.toLowerCase());
              return matchCat && matchQuery;
            });

            return (
              <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold">School Notices</h3>
                    <div className="text-xs text-brand-dark/60">
                      General announcements, examination notices, holiday notifications, parent meetings &amp; academic instructions
                    </div>
                  </div>
                  <input
                    value={noticeQuery}
                    onChange={(e) => setNoticeQuery(e.target.value)}
                    placeholder="Search notices..."
                    className="w-full sm:w-56 rounded-full bg-surface-tint border border-black/10 px-4 py-1.5 text-xs outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {NOTICE_CATEGORIES.map(([catKey, catLbl]) => (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => setNoticeCategory(catKey)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                        noticeCategory === catKey
                          ? 'bg-brand-dark text-white border-brand-dark'
                          : 'bg-surface-tint text-brand-dark/70 border-black/10'
                      }`}
                    >
                      {catLbl}
                    </button>
                  ))}
                </div>

                {filteredNotices.length === 0 ? (
                  <div className="text-xs text-brand-dark/55">No matching circulars posted right now.</div>
                ) : (
                  <div className="space-y-3">
                    {filteredNotices.map((n, i) => (
                      <div key={n._id || i} className="rounded-2xl bg-surface-tint p-4 text-xs space-y-1.5">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <span className="rounded-full bg-brand-accent/15 text-brand-accent px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            {categoryLabel(n._category)}
                          </span>
                          <span className="font-mono text-[10.5px] text-brand-dark/55 shrink-0">
                            {n.issuedBy ? `${n.issuedBy} • ` : ''}
                            {n.createdAt ? String(n.createdAt).slice(0, 10) : ''}
                          </span>
                        </div>
                        <div className="font-bold text-sm">{n.title || 'School Circular'}</div>
                        <p className="text-brand-dark/75 leading-relaxed">{n.message || n.body || n.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {activeTab === 'events' && (() => {
            const filteredEvents = (data.events || []).filter(
              (e) => eventCategory === 'ALL' || String(e.category || '').toUpperCase() === eventCategory
            );
            const upcomingEvents = filteredEvents.filter((e) => e.status !== 'COMPLETED');
            const pastEvents = filteredEvents.filter((e) => e.status === 'COMPLETED');
            const activityAnnList = data.activityAnnouncements || [];

            return (
              <div className="space-y-4">
                {/* Activity Announcements */}
                {activityAnnList.length > 0 && (
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-2.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                      Activity Announcements
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activityAnnList.map((ann, idx) => (
                        <div key={ann.id || idx} className="rounded-2xl bg-surface-tint p-3.5 text-xs space-y-1">
                          <div className="flex justify-between gap-2">
                            <span className="font-bold">{ann.title}</span>
                            {ann.date && <span className="font-mono text-[10px] text-brand-dark/55 shrink-0">{ann.date}</span>}
                          </div>
                          <div className="text-brand-dark/70">{ann.message}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Upcoming School Events & Participation Info */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">Upcoming School Events</h3>
                      <div className="text-xs text-brand-dark/60">
                        Event dates, descriptions &amp; student participation information
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['ALL', 'ACADEMIC', 'CULTURAL', 'SPORTS'].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setEventCategory(cat)}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                            eventCategory === cat
                              ? 'bg-brand-dark text-white border-brand-dark'
                              : 'bg-surface-tint text-brand-dark/70 border-black/10'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {upcomingEvents.length === 0 ? (
                    <div className="text-xs text-brand-dark/55">No upcoming school events listed in this category yet.</div>
                  ) : (
                    <div className="space-y-3">
                      {upcomingEvents.map((ev, i) => {
                        const evKey = ev.id || ev._id || ev.title;
                        const isRegistered = Boolean(registeredEventIds[evKey]);
                        return (
                          <div key={evKey || i} className="rounded-2xl bg-surface-tint p-4 text-xs space-y-2.5">
                            <div className="flex flex-wrap justify-between items-start gap-2">
                              <div>
                                <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                  {ev.category} {ev.organizer ? `• ${ev.organizer}` : ''}
                                </span>
                                <div className="font-bold text-sm mt-0.5">{ev.title}</div>
                              </div>
                              <span className="font-mono text-[10.5px] text-brand-accent font-bold shrink-0">
                                {ev.date} • {ev.time}
                              </span>
                            </div>
                            <div className="font-mono text-[10.5px] text-brand-dark/65">Venue: {ev.venue}</div>
                            {ev.description && <p className="text-brand-dark/80 leading-relaxed">{ev.description}</p>}
                            {ev.participationInfo && (
                              <div className="rounded-xl bg-surface-card border border-black/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                  <div className="font-mono text-[9.5px] uppercase text-brand-dark/50 font-bold">
                                    Participation Information
                                  </div>
                                  <div className="text-brand-dark/75 mt-0.5">{ev.participationInfo}</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRegisteredEventIds((prev) => ({ ...prev, [evKey]: !prev[evKey] }));
                                    setFeedback(
                                      !isRegistered
                                        ? `Participation interest noted for ${ev.title}.`
                                        : `Participation note removed for ${ev.title}.`
                                    );
                                  }}
                                  className={`rounded-full px-4 py-1.5 font-bold text-[11px] shrink-0 ${
                                    isRegistered
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-brand-dark text-white'
                                  }`}
                                >
                                  {isRegistered ? 'Interest Noted ✓' : 'Join / Register'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Past Event Highlights */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <div>
                    <h3 className="text-base font-bold">Past Event Highlights</h3>
                    <div className="text-xs text-brand-dark/60">Recaps, participation milestones &amp; award highlights</div>
                  </div>
                  {pastEvents.length === 0 ? (
                    <div className="text-xs text-brand-dark/55">No archived event highlights in this category yet.</div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {pastEvents.map((ev, i) => (
                        <div key={ev.id || ev._id || i} className="rounded-2xl bg-surface-tint p-4 text-xs space-y-1.5">
                          <div className="flex justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                              {ev.category} • Completed
                            </span>
                            <span className="font-mono text-[10px] text-brand-dark/55">{ev.date}</span>
                          </div>
                          <div className="font-bold text-sm">{ev.title}</div>
                          <div className="text-brand-dark/60">{ev.venue}</div>
                          <p className="text-brand-dark/80 leading-relaxed">
                            {ev.highlightsSummary || ev.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'transport' && (() => {
            const tr = data.transport || {};
            const contact = tr.transportContact || {
              officeName: 'Sri Vidya Campus Transport Desk',
              helpline: '+91 93985 78584',
              email: 'transport@srividyaschools.in',
              officeHours: '07:30 AM - 05:00 PM (Mon - Sat)',
            };
            return (
              <div className="space-y-4">
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold">Transport &amp; Bus Routes</h3>
                      <div className="text-brand-dark/60">
                        Your assigned school bus route, boarding point, stop &amp; official transport contact
                      </div>
                    </div>
                    <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                      {tr.isApplicable === false ? 'Self / Parent Commute' : 'Bus Pass Active'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Assigned Route</div>
                      <div className="font-bold text-sm mt-1">{tr.assignedRoute || 'Not Assigned'}</div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Bus Number</div>
                      <div className="font-bold font-mono text-sm mt-1">{tr.busNumber || '—'}</div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Boarding Point</div>
                      <div className="font-bold text-sm mt-1">
                        {tr.boardingPoint || tr.pickupStop || '—'}
                      </div>
                      {tr.pickupTime && (
                        <div className="font-mono text-[10.5px] text-brand-dark/60 mt-0.5">
                          Morning Pickup: {tr.pickupTime}
                        </div>
                      )}
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Assigned Stop</div>
                      <div className="font-bold text-sm mt-1">
                        {tr.assignedStop || tr.pickupStop || '—'}
                      </div>
                      {tr.dropTime && (
                        <div className="font-mono text-[10.5px] text-brand-dark/60 mt-0.5">
                          Afternoon Drop: {tr.dropTime}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-surface-tint p-4 space-y-1">
                    <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                      Transport Contact Information
                    </div>
                    <div className="font-bold text-sm">{contact.officeName}</div>
                    <div className="text-brand-dark/75 font-mono">
                      Helpline: {contact.helpline} • Email: {contact.email}
                    </div>
                    <div className="text-brand-dark/60">{contact.officeHours}</div>
                  </div>

                  <div className="text-[11px] text-brand-dark/60">
                    For stop changes or delay assistance, contact the Campus Transport Desk above. Personal driver details and other students&apos; route assignments are kept private.
                  </div>
                </div>

                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <div>
                    <h3 className="text-base font-bold">Campus Bus Routes Overview</h3>
                    <div className="text-xs text-brand-dark/60">General service corridors covered by school buses</div>
                  </div>
                  {TRANSPORT_ROUTES.map((r) => (
                    <div key={r.code} className="rounded-2xl bg-surface-tint px-4 py-3 text-xs flex flex-wrap justify-between gap-2">
                      <span className="font-bold">{r.code} • {r.route}</span>
                      <span className="font-mono">{r.stops}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {activeTab === 'fees' && (() => {
            const feeBundle = data.studentFees || {};
            const summary = feeBundle.summary || {};
            const structure = feeBundle.feeStructure || {};
            const installments = feeBundle.installments || [];
            const paymentHistory = feeBundle.paymentHistory || [];
            const receipts = feeBundle.receipts || [];

            const downloadReceipt = (rcpt) => {
              const sName = feeBundle.student?.fullName || data.profile?.fullName || user?.fullName || 'Student';
              const sAdm = feeBundle.student?.admissionNo || data.profile?.admissionNo || 'N/A';
              const lines = [
                'SRI VIDYA EM HIGH SCHOOL — OFFICIAL FEE RECEIPT',
                `Receipt No: ${rcpt.receiptNumber || rcpt.id}`,
                `Date: ${rcpt.paymentDate || 'Verified'}`,
                `Student: ${sName} (Admission No: ${sAdm})`,
                `Description: ${rcpt.description || 'School Fee Payment'}`,
                `Payment Mode: ${rcpt.paymentMode || 'Accounts Desk'}`,
                `Amount Paid: ${formatCurrencyInr(rcpt.amountPaid || 0)}`,
                `Remaining Due: ${formatCurrencyInr(rcpt.remainingDue ?? 0)}`,
                `Issued By: ${rcpt.issuedBy || 'Accounts Dept, Sri Vidya EM High School'}`,
              ];
              const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `${String(rcpt.receiptNumber || 'fee_receipt').replace(/[^a-z0-9_-]/gi, '_')}.txt`;
              document.body.appendChild(link);
              link.click();
              link.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
              setFeedback(`Receipt downloaded: ${rcpt.receiptNumber}`);
            };

            return (
              <div className="space-y-4">
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">Fees &amp; Payments</h3>
                      <div className="text-brand-dark/60">
                        Applicable fee structure, paid/pending balance, due dates, payment history &amp; downloadable receipts
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="rounded-full bg-surface-tint border border-black/10 px-4 py-1.5 font-bold print-hidden"
                    >
                      Print Fee Statement
                    </button>
                  </div>

                  {/* Summary KPI Cards: Total, Paid Amount, Pending Amount, Next Due Date */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Total Applicable Fee</div>
                      <div className="text-xl font-bold font-mono mt-1">
                        {formatCurrencyInr(summary.totalBilled ?? structure.totalAmount ?? 0)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Paid Amount</div>
                      <div className="text-xl font-bold font-mono mt-1 text-emerald-700">
                        {formatCurrencyInr(summary.paidAmount ?? 0)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Pending Amount</div>
                      <div className="text-xl font-bold font-mono mt-1 text-brand-accent">
                        {formatCurrencyInr(summary.pendingAmount ?? 0)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Next Due Date</div>
                      <div className="text-base font-bold font-mono mt-1.5">
                        {summary.nextDueDate || (summary.pendingAmount === 0 ? 'All Cleared' : 'See Schedule')}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Applicable Fee Structure & Due Dates */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div>
                      <h4 className="text-sm font-bold">Fee Structure Applicable</h4>
                      <div className="text-brand-dark/60">
                        {structure.name || 'Class Curriculum Fee'} • AY {structure.academicYear || '2026-2027'}
                      </div>
                    </div>
                    {(structure.components || []).length === 0 ? (
                      <div className="text-brand-dark/55">Fee component breakdown not published yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {structure.components.map((comp, idx) => (
                          <div key={idx} className="rounded-2xl bg-surface-tint px-4 py-2.5 flex justify-between items-center">
                            <span className="font-semibold">{comp.head}</span>
                            <span className="font-mono font-bold">{formatCurrencyInr(comp.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div>
                      <h4 className="text-sm font-bold">Installments &amp; Due Dates</h4>
                      <div className="text-brand-dark/60">Term-wise billing, payment status &amp; due dates</div>
                    </div>
                    {installments.length === 0 ? (
                      <div className="text-brand-dark/55">No fee installment schedule assigned yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {installments.map((ins, idx) => (
                          <div key={ins.id || idx} className="rounded-2xl bg-surface-tint p-3.5 space-y-1">
                            <div className="flex justify-between items-center gap-2">
                              <span className="font-bold">{ins.title}</span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                  ins.pendingAmount === 0
                                    ? 'bg-emerald-500/15 text-emerald-700'
                                    : 'bg-brand-accent/15 text-brand-accent'
                                }`}
                              >
                                {ins.status}
                              </span>
                            </div>
                            <div className="flex flex-wrap justify-between gap-2 font-mono text-[10.5px] text-brand-dark/65">
                              <span>Due Date: {ins.dueDate || '—'}</span>
                              <span>
                                Paid {formatCurrencyInr(ins.paidAmount)} / {formatCurrencyInr(ins.totalAmount)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Payment History & Downloadable Receipts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Payment History</h4>
                    {paymentHistory.length === 0 ? (
                      <div className="text-brand-dark/55">No payment transactions recorded yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {paymentHistory.map((p, idx) => (
                          <div key={p.id || idx} className="rounded-2xl bg-surface-tint px-4 py-3 flex justify-between items-center gap-2">
                            <div>
                              <div className="font-bold font-mono">{p.transactionId}</div>
                              <div className="text-brand-dark/60">
                                {p.date} • {p.mode} • {p.status}
                              </div>
                            </div>
                            <span className="font-mono font-bold text-emerald-700">
                              {formatCurrencyInr(p.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Downloadable Receipts</h4>
                    {receipts.length === 0 ? (
                      <div className="text-brand-dark/55">No official payment receipts issued yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {receipts.map((rc, idx) => (
                          <div key={rc.id || idx} className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between items-center gap-2">
                            <div>
                              <div className="font-bold font-mono">{rc.receiptNumber}</div>
                              <div className="text-brand-dark/60">
                                {rc.paymentDate} • {formatCurrencyInr(rc.amountPaid)} ({rc.paymentMode})
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => downloadReceipt(rc)}
                              className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold text-[11px] shrink-0"
                            >
                              Download Receipt
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === 'certificates' && (() => {
            const cb = data.certificatesBundle || {};
            const certs = cb.certificates || [];
            const acadList = cb.academicAchievements || [];
            const sportsCultural = cb.sportsAndCultural || [];
            const merits = cb.meritRecognitions || [];

            const downloadAuthorisedCertificate = (cert) => {
              if (!cert?.isAuthorised) return;
              if (cert.fileUrl) {
                window.open(cert.fileUrl, '_blank', 'noopener,noreferrer');
                return;
              }
              const sName = cb.student?.fullName || data.profile?.fullName || user?.fullName || 'Student';
              const sAdm = cb.student?.admissionNo || data.profile?.admissionNo || 'N/A';
              const lines = [
                'SRI VIDYA EM HIGH SCHOOL — AUTHORISED SCHOOL CERTIFICATE',
                `Certificate: ${cert.title}`,
                `Certificate No: ${cert.certificateNumber || cert.id}`,
                `Student Name: ${sName}`,
                `Admission No: ${sAdm}`,
                `Class & Section: ${formatClassLabel(cb.student?.class || data.profile?.class || 'Class 10')} (${cb.student?.section || data.profile?.section || 'A'})`,
                `Issued By: ${cert.issuedBy || 'Principal Office, Sri Vidya EM High School'}`,
                `Issue Date: ${cert.issuedDate || 'Verified'}`,
                '',
                cert.summary || 'Official school-issued certificate verified in institutional register.',
              ];
              const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `${String(cert.certificateNumber || cert.title || 'certificate').replace(/[^a-z0-9_-]/gi, '_')}.txt`;
              document.body.appendChild(link);
              link.click();
              link.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
              setFeedback(`Downloaded authorised certificate: ${cert.title}`);
            };

            return (
              <div className="space-y-4 text-xs">
                {/* School-Issued Certificates */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">School-Issued Certificates</h3>
                      <div className="text-brand-dark/60">
                        Authorised certificates can be downloaded directly; pending items require school authorization
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSupportSubject('Certificate Issuance Request');
                        setActiveTab('support');
                      }}
                      className="rounded-full bg-surface-tint border border-black/10 px-4 py-1.5 font-bold"
                    >
                      Request Certificate
                    </button>
                  </div>

                  {certs.length === 0 ? (
                    <div className="text-brand-dark/55">No school certificates issued yet.</div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {certs.map((cert, idx) => (
                        <div key={cert.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-2.5 flex flex-col justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                {cert.docType || 'Certificate'}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                  cert.isAuthorised
                                    ? 'bg-emerald-500/15 text-emerald-700'
                                    : 'bg-brand-accent/15 text-brand-accent'
                                }`}
                              >
                                {cert.isAuthorised ? 'Authorised' : 'Pending Authorisation'}
                              </span>
                            </div>
                            <div className="font-bold text-sm">{cert.title}</div>
                            <div className="font-mono text-[10.5px] text-brand-dark/60">
                              Ref: {cert.certificateNumber}
                              {cert.issuedDate ? ` • Issued ${cert.issuedDate}` : ''}
                            </div>
                            <div className="text-brand-dark/65">Authority: {cert.issuedBy}</div>
                            {cert.summary && <p className="text-brand-dark/75 pt-0.5">{cert.summary}</p>}
                          </div>

                          <div className="pt-1">
                            {cert.isAuthorised ? (
                              <button
                                type="button"
                                onClick={() => downloadAuthorisedCertificate(cert)}
                                className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold text-[11px]"
                              >
                                Download Certificate
                              </button>
                            ) : (
                              <span className="inline-block rounded-full bg-surface-card border border-black/10 px-3.5 py-1 font-mono text-[10px] text-brand-dark/60">
                                Download requires school authorisation
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Academic Achievements & Sports/Cultural Achievements */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Academic Achievements</h4>
                    {acadList.length === 0 ? (
                      <div className="text-brand-dark/55">No academic achievements logged yet.</div>
                    ) : (
                      <div className="space-y-2.5">
                        {acadList.map((a, idx) => (
                          <div key={a.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-1">
                            <div className="flex justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                {a.academicYear || 'Academic'}
                              </span>
                              <span className="font-mono text-[10px] text-brand-dark/55">{a.date}</span>
                            </div>
                            <div className="font-bold text-sm">{a.title}</div>
                            <div className="text-brand-dark/75">{a.description}</div>
                            {a.verifiedBy && (
                              <div className="font-mono text-[10px] text-brand-dark/55">Verified by: {a.verifiedBy}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Sports &amp; Cultural Achievements</h4>
                    {sportsCultural.length === 0 ? (
                      <div className="text-brand-dark/55">No sports or cultural recognitions logged yet.</div>
                    ) : (
                      <div className="space-y-2.5">
                        {sportsCultural.map((sc, idx) => (
                          <div key={sc.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-1">
                            <div className="flex justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                {sc.category}
                              </span>
                              <span className="font-mono text-[10px] text-brand-dark/55">{sc.date}</span>
                            </div>
                            <div className="font-bold text-sm">{sc.title}</div>
                            <div className="text-brand-dark/75">{sc.description}</div>
                            {sc.coordinator && (
                              <div className="font-mono text-[10px] text-brand-dark/55">{sc.coordinator}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Merit Recognitions */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <h4 className="text-sm font-bold">Merit Recognitions</h4>
                  {merits.length === 0 ? (
                    <div className="text-brand-dark/55">No merit recognitions recorded yet.</div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {merits.map((mr, idx) => (
                        <div key={mr.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-1">
                          <div className="flex justify-between gap-2">
                            <span className="font-mono text-[10px] text-brand-accent font-bold">{mr.citationCode}</span>
                            <span className="font-mono text-[10px] text-brand-dark/55">{mr.date}</span>
                          </div>
                          <div className="font-bold text-sm">{mr.title}</div>
                          <div className="text-brand-dark/75">{mr.description}</div>
                          <div className="font-mono text-[10px] text-brand-dark/55">Awarded by: {mr.awardedBy}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'support' && (() => {
            const ENQUIRY_CATEGORIES = [
              'Academic & Timetable',
              'Homework & Study Materials',
              'Attendance & Leave',
              'Examinations & Results',
              'Fees & Receipts',
              'Certificates & Documents',
              'Transport & Bus Pass',
              'Portal / Login Issue',
              'General Enquiry',
            ];
            const serverTickets = data.supportInfo?.tickets || [];
            const seenTicketIds = new Set(submittedTickets.map((t) => t.ticketId));
            const allTickets = [
              ...submittedTickets,
              ...serverTickets.filter((t) => !seenTicketIds.has(t.ticketId)),
            ];

            return (
              <div className="space-y-4">
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4 text-xs">
                  <div>
                    <h3 className="text-base font-bold">Help &amp; Support</h3>
                    <div className="text-brand-dark/60 mt-0.5">
                      Submit a support request, select enquiry category, attach supporting files &amp; track responses from authorised school staff
                    </div>
                    {data.supportInfo?.supportEmail && (
                      <div className="font-mono text-[10.5px] text-brand-dark/65 mt-1">
                        Email: {data.supportInfo.supportEmail} • Helpline: {data.supportInfo.helpdeskHelpline}
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const subj = supportSubject.trim() || `${supportCategory} Enquiry`;
                      const filesPayload = supportFiles.map((f) => ({
                        filename: f.name,
                        fileSize: `${Math.max(1, Math.round(f.size / 1024))} KB`,
                      }));
                      api
                        .postStudentSupport({
                          subject: subj,
                          category: supportCategory,
                          description: supportQuery,
                          supportingFiles: filesPayload,
                        })
                        .then((resp) => {
                          const tck = resp?.data || {
                            ticketId: `TCK-${Math.floor(100000 + Math.random() * 900000)}`,
                            subject: subj,
                            category: supportCategory,
                            description: supportQuery,
                            supportingFiles: filesPayload,
                            status: 'New',
                            createdAt: new Date().toISOString().slice(0, 10),
                            staffResponses: [],
                          };
                          setSubmittedTickets((prev) => [tck, ...prev]);
                          setFeedback(`Support request submitted (${tck.ticketId || 'Registered'}).`);
                        })
                        .catch(() => {
                          const fallbackId = `TCK-${Math.floor(100000 + Math.random() * 900000)}`;
                          setSubmittedTickets((prev) => [
                            {
                              ticketId: fallbackId,
                              subject: subj,
                              category: supportCategory,
                              description: supportQuery,
                              supportingFiles: filesPayload,
                              status: 'New',
                              createdAt: new Date().toISOString().slice(0, 10),
                              staffResponses: [],
                            },
                            ...prev,
                          ]);
                          setFeedback(`Support request submitted (${fallbackId}).`);
                        });
                      setSupportSubject('');
                      setSupportQuery('');
                      setSupportFiles([]);
                    }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/55 font-bold">
                          Enquiry Category
                        </div>
                        <MinimalSelect
                          value={supportCategory}
                          onChange={setSupportCategory}
                          label="Enquiry Category"
                          options={ENQUIRY_CATEGORIES.map((c) => ({ value: c, label: c }))}
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/55 font-bold">
                          Request Subject
                        </div>
                        <input
                          required
                          value={supportSubject}
                          onChange={(e) => setSupportSubject(e.target.value)}
                          placeholder="Brief subject (e.g. Bonafide Certificate, Bus Stop Change)"
                          className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/55 font-bold">
                        Describe the Issue
                      </div>
                      <textarea
                        required
                        rows={3}
                        value={supportQuery}
                        onChange={(e) => setSupportQuery(e.target.value)}
                        placeholder="Provide clear details about your issue or request..."
                        className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none resize-y"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="rounded-full bg-surface-tint border border-black/15 px-4 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-2">
                          <span>
                            {supportFiles.length > 0
                              ? `${supportFiles.length} Supporting File(s) Attached`
                              : 'Attach Supporting Files'}
                          </span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                            className="hidden"
                            onChange={(e) => setSupportFiles(Array.from(e.target.files || []))}
                          />
                        </label>
                        {supportFiles.map((f, fIdx) => (
                          <span
                            key={fIdx}
                            className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10.5px]"
                          >
                            {f.name}
                          </span>
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold shrink-0"
                      >
                        Submit Support Request
                      </button>
                    </div>
                  </form>
                </div>

                {/* Request Status & Responses from Authorised School Staff */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3 text-xs">
                  <div>
                    <h4 className="text-sm font-bold">My Support Requests &amp; Staff Responses</h4>
                    <div className="text-brand-dark/60">Track request status and replies from authorised school staff</div>
                  </div>
                  {allTickets.length === 0 ? (
                    <div className="text-brand-dark/55">No support requests submitted yet.</div>
                  ) : (
                    <div className="space-y-3">
                      {allTickets.map((t, idx) => (
                        <div key={t.ticketId || idx} className="rounded-2xl bg-surface-tint p-4 space-y-2.5">
                          <div className="flex flex-wrap justify-between items-start gap-2">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[10px] font-bold text-brand-accent">
                                  {t.ticketId}
                                </span>
                                {t.category && (
                                  <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px]">
                                    {t.category}
                                  </span>
                                )}
                                {t.createdAt && (
                                  <span className="font-mono text-[10px] text-brand-dark/55">{t.createdAt}</span>
                                )}
                              </div>
                              <div className="font-bold text-sm">{t.subject}</div>
                            </div>
                            <span
                              className={`rounded-full px-3 py-0.5 font-mono text-[10px] font-bold ${
                                String(t.status || '').toLowerCase() === 'resolved'
                                  ? 'bg-emerald-500/15 text-emerald-700'
                                  : 'bg-brand-accent/15 text-brand-accent'
                              }`}
                            >
                              {t.status || 'New'}
                            </span>
                          </div>

                          {t.description && <p className="text-brand-dark/80">{t.description}</p>}

                          {Array.isArray(t.supportingFiles) && t.supportingFiles.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                              <span className="text-brand-dark/55">Files:</span>
                              {t.supportingFiles.map((f, fIdx) => (
                                <span
                                  key={fIdx}
                                  className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5"
                                >
                                  {f.filename || f.name} {f.fileSize ? `(${f.fileSize})` : ''}
                                </span>
                              ))}
                            </div>
                          )}

                          {Array.isArray(t.staffResponses) && t.staffResponses.length > 0 ? (
                            <div className="space-y-1.5 pt-1 border-t border-black/10">
                              <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                Responses from Authorised School Staff
                              </div>
                              {t.staffResponses.map((resp, rIdx) => (
                                <div key={rIdx} className="rounded-xl bg-surface-card border border-black/10 p-3 space-y-1">
                                  <div className="flex flex-wrap justify-between gap-2 font-mono text-[10px] text-brand-dark/60">
                                    <span className="font-bold text-brand-dark">
                                      {resp.senderName} ({resp.senderRole || 'Authorised Staff'})
                                    </span>
                                    <span>{resp.sentAt}</span>
                                  </div>
                                  <div className="text-brand-dark/85">{resp.message}</div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="font-mono text-[10.5px] text-brand-dark/55 pt-1 border-t border-black/10">
                              Awaiting response from authorised school staff.
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {(data.supportInfo?.faqs || []).length > 0 && (
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-2.5">
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Frequently Asked Questions</div>
                    {data.supportInfo.faqs.map((faq, i) => (
                      <div key={i} className="rounded-2xl bg-surface-tint p-4 text-xs space-y-1">
                        <div className="font-bold">{faq.question}</div>
                        <div className="text-brand-dark/70">{faq.answer}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {activeTab === 'profile' && (() => {
            const p = data.profile || {};
            const formatSafeValue = (v, fallback = '—') => {
              if (v === null || v === undefined || v === '') return fallback;
              if (typeof v === 'object') {
                const joined = [v.name, v.relation ? `(${v.relation})` : '', v.phone, v.street, v.city, v.state, v.pincode]
                  .filter(Boolean)
                  .join(' ')
                  .trim();
                return joined || fallback;
              }
              return String(v);
            };
            const sName = formatSafeValue(p.fullName || data.dash?.student?.fullName || user?.fullName, 'Student');
            const sAdm = formatSafeValue(p.admissionNo || data.dash?.student?.admissionNo, 'Pending Verification');
            const sCls = formatClassLabel(p.class || data.dash?.student?.class || user?.class || 'Class 10');
            const sSec = formatSafeValue(p.section || data.dash?.student?.section || user?.section, 'A');
            const sRoll = formatSafeValue(p.rollNo || data.dash?.student?.rollNo, '—');
            const sPhoto = typeof (p.photoUrl || data.dash?.student?.photoUrl || user?.photoUrl) === 'string'
              ? p.photoUrl || data.dash?.student?.photoUrl || user?.photoUrl
              : '';
            const sInitials = String(sName)
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0].toUpperCase())
              .join('') || 'ST';

            return (
              <div className="space-y-4 text-xs">
                {/* Student Name, Photograph & Protected Identity Card */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-20 h-20 rounded-2xl bg-surface-obsidian text-white border border-black/15 overflow-hidden flex items-center justify-center shrink-0">
                        {sPhoto ? (
                          <img src={sPhoto} alt={sName} className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-center">
                            <div className="text-2xl font-extrabold">{sInitials}</div>
                            <div className="font-mono text-[8.5px] uppercase tracking-widest text-white/70">PHOTO</div>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                            Student Identity Record
                          </span>
                          <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            Read-Only Verified
                          </span>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold truncate">{sName}</h3>
                        <div className="font-mono text-[11px] text-brand-dark/70">
                          Admission No: <strong className="text-brand-dark">{sAdm}</strong> • {sCls} ({sSec}) • Roll No.{' '}
                          <strong className="text-brand-dark">{sRoll}</strong>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSupportCategory('General Enquiry');
                        setSupportSubject('Student Profile Correction Request');
                        setActiveTab('support');
                      }}
                      className="rounded-full bg-surface-tint border border-black/15 px-4 py-2 font-bold text-[11px] hover:border-black/35 shrink-0"
                    >
                      Request Record Correction
                    </button>
                  </div>

                  <div className="mt-4 rounded-2xl bg-surface-tint px-4 py-3 text-[11.5px] text-brand-dark/75">
                    Protected Academic &amp; Admission Record: Students cannot directly edit sensitive academic, admission, or guardian records. Submit a verified correction request via Help &amp; Support if updates are needed.
                  </div>
                </div>

                {/* Personal, Registered Contact & Address */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <h4 className="text-sm font-bold">Personal &amp; Registered Contact Information</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      ['Student Name', sName],
                      ['Date of Birth', p.dob ? String(p.dob).slice(0, 10) : '—'],
                      ['Gender', p.gender ? String(p.gender).charAt(0).toUpperCase() + String(p.gender).slice(1) : '—'],
                      ['Blood Group', formatSafeValue(p.bloodGroup, 'O+')],
                      ['Registered Email', formatSafeValue(p.email || user?.email)],
                      ['Registered Phone', formatSafeValue(p.phone || p.guardianPhone)],
                    ].map(([labelText, val], idx) => (
                      <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">{labelText}</div>
                        <div className="font-bold mt-1 break-all">{val}</div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-2xl bg-surface-tint p-4">
                    <div className="font-mono text-[10px] uppercase text-brand-dark/50">Residential Address</div>
                    <div className="font-semibold mt-1">
                      {formatSafeValue(p.address, 'Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam (On School File)')}
                    </div>
                  </div>
                </div>

                {/* Admission & Academic Record (Locked Read-Only) */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <h4 className="text-sm font-bold">Admission &amp; Academic Details</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                      ['Admission Number', sAdm],
                      ['Class & Section', `${sCls} (${sSec})`],
                      ['Roll Number', sRoll],
                      ['Academic Year', formatSafeValue(p.academicYear, '2026-2027')],
                    ].map(([labelText, val], idx) => (
                      <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">{labelText}</div>
                        <div className="font-bold mt-1">{val}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Parent / Guardian Details */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <h4 className="text-sm font-bold">Parent / Guardian Details</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      ['Parent / Guardian Name', formatSafeValue(p.guardianName)],
                      ['Registered Guardian Phone', formatSafeValue(p.guardianPhone || p.phone)],
                      ['Emergency Contact', formatSafeValue(p.emergencyContact || p.guardianPhone)],
                    ].map(([labelText, val], idx) => (
                      <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">{labelText}</div>
                        <div className="font-bold mt-1">{val}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === 'settings' && (() => {
            const authUser = data.authMe || user || {};
            const activeLangLabel = LANG_OPTIONS.find((l) => l.value === lang)?.label || 'English';

            return (
              <div className="space-y-4 text-xs">
                {/* Account Security & Change Password */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                  <div>
                    <h3 className="text-base font-bold">Account Security</h3>
                    <div className="text-brand-dark/60">
                      Manage password credentials, role boundaries &amp; portal session protection
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Signed-In Account</div>
                      <div className="font-bold mt-1 break-all">{authUser.email || authUser.username || '—'}</div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Role &amp; Access Scope</div>
                      <div className="font-bold mt-1">{authUser.role || 'STUDENT'} • Student Portal Only</div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Account Protection</div>
                      <div className="font-bold mt-1 text-emerald-700">Lockout &amp; Rate-Limit Protected</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setPasswordModal(true)}
                      className="rounded-full bg-brand-dark text-white px-5 py-2.5 font-bold inline-flex items-center gap-2"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Change Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoutConfirmOpen(true)}
                      className="rounded-full bg-surface-card border border-black/15 px-5 py-2.5 font-bold text-brand-dark hover:border-black/35"
                    >
                      Logout
                    </button>
                  </div>
                </div>

                {/* Session Information */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <div>
                    <h3 className="text-base font-bold">Session Information</h3>
                    <div className="text-brand-dark/60">Active login session &amp; device telemetry</div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Session Status</div>
                      <div className="font-bold mt-1 text-emerald-700">Active Authenticated Session</div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Account State</div>
                      <div className="font-bold mt-1">{authUser.isActive === false ? 'Inactive' : 'Active'}</div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Last Portal Sync</div>
                      <div className="font-bold font-mono mt-1">{data.lastSyncedAt || 'Just now'}</div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Last Login</div>
                      <div className="font-bold font-mono mt-1">
                        {authUser.lastLogin ? String(authUser.lastLogin).slice(0, 10) : 'Current Session'}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-surface-tint px-4 py-3 text-[11px] text-brand-dark/70 flex flex-wrap justify-between gap-2">
                    <span>Device: {typeof navigator !== 'undefined' ? navigator.platform || 'Web Browser' : 'Web Browser'}</span>
                    <span className="font-mono">Portal Route: /student</span>
                  </div>
                </div>

                {/* Language Preference */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">Language Preference</h3>
                      <div className="text-brand-dark/60">
                        Active display language: <strong className="text-brand-dark">{activeLangLabel}</strong> (saved across portal &amp; public website)
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {LANG_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setLang(opt.value);
                            setFeedback(`Language preference updated to ${opt.label}.`);
                          }}
                          className={`px-4 py-1.5 rounded-full text-xs font-bold border ${
                            lang === opt.value
                              ? 'bg-brand-dark text-white border-brand-dark'
                              : 'bg-surface-tint text-brand-dark/75 border-black/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Permitted Preferences */}
                <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                  <div>
                    <h3 className="text-base font-bold">Permitted Preferences</h3>
                    <div className="text-brand-dark/60">
                      Customize personal workspace display settings (academic &amp; admission records remain read-only)
                    </div>
                  </div>

                  <div className="rounded-2xl bg-surface-tint px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold">Default Timetable View</div>
                      <div className="text-brand-dark/60">Choose Daily or Weekly opening mode</div>
                    </div>
                    <div className="inline-flex rounded-full bg-surface-card p-1 border border-black/10">
                      {['daily', 'weekly'].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            updateStudentPrefs({ defaultTimetable: m });
                            setTimetableMode(m);
                            setFeedback(`Default timetable view set to ${m}.`);
                          }}
                          className={`px-3 py-1 rounded-full font-bold capitalize ${
                            studentPrefs.defaultTimetable === m ? 'bg-brand-dark text-white' : 'text-brand-dark/70'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-surface-tint px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold">School Notice &amp; Exam Alerts</div>
                      <div className="text-brand-dark/60">Highlight new circulars on Dashboard</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextVal = !studentPrefs.circularAlerts;
                        updateStudentPrefs({ circularAlerts: nextVal });
                        setFeedback(`Notice alerts ${nextVal ? 'enabled' : 'paused'}.`);
                      }}
                      className={`rounded-full px-4 py-1.5 font-bold ${
                        studentPrefs.circularAlerts ? 'bg-brand-dark text-white' : 'bg-surface-card border border-black/15'
                      }`}
                    >
                      {studentPrefs.circularAlerts ? 'Enabled' : 'Paused'}
                    </button>
                  </div>

                  <div className="rounded-2xl bg-surface-tint px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold">Homework Deadline Reminders</div>
                      <div className="text-brand-dark/60">Surface pending assignment alerts on login</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextVal = !(studentPrefs.homeworkReminders ?? true);
                        updateStudentPrefs({ homeworkReminders: nextVal });
                        setFeedback(`Homework reminders ${nextVal ? 'enabled' : 'paused'}.`);
                      }}
                      className={`rounded-full px-4 py-1.5 font-bold ${
                        (studentPrefs.homeworkReminders ?? true)
                          ? 'bg-brand-dark text-white'
                          : 'bg-surface-card border border-black/15'
                      }`}
                    >
                      {(studentPrefs.homeworkReminders ?? true) ? 'Enabled' : 'Paused'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

        </div>
      )}

      {/* PARENT PORTAL */}
      {portalType === 'parent' && (() => {
        const activeWard = children.find((c) => c._id === selectedChildId) || children[0] || null;
        const wardProfile = childBundle.profile?.child || childBundle.profile?.student || activeWard || {};
        const classTeacherInfo = childBundle.profile?.classTeacher || childBundle.overview?.classTeacher || {};
        const formatParentSafe = (v, fallback = '—') => {
          if (v === null || v === undefined || v === '') return fallback;
          if (typeof v === 'object') {
            return [v.name, v.relation ? `(${v.relation})` : '', v.phone].filter(Boolean).join(' ').trim() || fallback;
          }
          return String(v);
        };
        const downloadTextArtifact = (filename, title, lines) => {
          const textBody = `${title}\n${'='.repeat(title.length)}\n${lines.filter(Boolean).join('\n')}`;
          const blob = new Blob([textBody], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        };

        const parentAttMetrics = childBundle.attendance?.metrics || {};
        const parentAttendanceRows = Array.isArray(childBundle.attendance?.history)
          ? childBundle.attendance.history
          : Array.isArray(childBundle.attendance?.records)
          ? childBundle.attendance.records
          : Array.isArray(childBundle.attendance)
          ? childBundle.attendance
          : [];
        const parentAttPct =
          parentAttMetrics.attendancePercentage !== undefined && parentAttMetrics.attendancePercentage !== null
            ? parentAttMetrics.attendancePercentage
            : wardProfile.attendancePercentage ?? data.dash?.attendance?.overallPercentage ?? null;

        const parentResultsList = Array.isArray(childBundle.results) ? childBundle.results : [];
        const parentExamSchedule = Array.isArray(childBundle.examSchedule) ? childBundle.examSchedule : [];
        const parentFeeDoc = (childBundle.fees || [])[0] || null;
        const parentFeeTotal = childBundle.feeSummary?.totalAmount ?? parentFeeDoc?.totalAmount ?? data.dash?.fees?.totalAmount ?? 0;
        const parentFeePaid = childBundle.feeSummary?.paidAmount ?? parentFeeDoc?.paidAmount ?? data.dash?.fees?.paidAmount ?? 0;
        const parentFeeDue = childBundle.feeSummary?.pendingAmount ?? parentFeeDoc?.dueAmount ?? data.dash?.fees?.dueAmount ?? 0;
        const parentReceiptsList = Array.isArray(childBundle.receipts) ? childBundle.receipts : [];
        const parentNoticesList = Array.isArray(childBundle.notices) ? childBundle.notices : [];
        const parentAssignmentsList = Array.isArray(childBundle.assignments) ? childBundle.assignments : [];
        const parentPendingAsgCount = parentAssignmentsList.filter(
          (a) => !['submitted', 'reviewed'].includes(String(a.submissionStatus || '').toLowerCase())
        ).length;

        const wardName = formatParentSafe(wardProfile.fullName || data.dash?.selectedChild?.fullName, 'Linked Student');
        const wardAdm = formatParentSafe(wardProfile.admissionNo || data.dash?.selectedChild?.admissionNo, 'Verified');
        const wardClassLabel = formatClassLabel(wardProfile.class || data.dash?.selectedChild?.class || 'Class 10');
        const wardSec = formatParentSafe(wardProfile.section || data.dash?.selectedChild?.section, 'A');
        const wardRoll = formatParentSafe(wardProfile.rollNo || data.dash?.selectedChild?.rollNo, '—');
        const wardInitials = String(wardName)
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0].toUpperCase())
          .join('') || 'ST';

        return (
          <div className="space-y-5">
            {children.length > 0 && (
              <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                    Selected Child Workspace
                  </div>
                  <div className="text-xs font-bold truncate">
                    {wardName} • {wardClassLabel} ({wardSec}) • Admission No: {wardAdm}
                  </div>
                </div>
                <div className="w-64">
                  <MinimalSelect
                    value={selectedChildId}
                    onChange={setSelectedChildId}
                    label="Select Child"
                    options={children.map((c) => ({
                      value: c._id,
                      label: `${c.fullName || c.firstName} (${formatClassLabel(c.class)})`,
                    }))}
                  />
                </div>
              </div>
            )}

            {/* 1. Dashboard — Overview of children's academic and school activities */}
            {activeTab === 'overview' && (() => {
              const parentDisplayName = parentData.profile?.fullName || user?.fullName || 'Parent / Guardian';
              const todaySummary = childBundle.attendance?.todaySummary || {};
              const todayIso = new Date().toISOString().slice(0, 10);
              const matchedTodayRow = parentAttendanceRows.find((r) => String(r.date || '').slice(0, 10) === todayIso) || null;
              const rawTodayStatus = todaySummary.status || matchedTodayRow?.status || data.dash?.attendance?.todayStatus || 'NOT_MARKED';
              const formatTodayStatusLabel = (st) => {
                const up = String(st || '').toUpperCase();
                if (up === 'PRESENT') return 'Present';
                if (up === 'ABSENT') return 'Absent';
                if (up === 'APPROVED_LEAVE' || up === 'EXCUSED') return 'Approved Leave';
                if (up === 'LATE') return 'Late';
                if (up === 'HALF_DAY') return 'Half Day';
                if (up === 'HOLIDAY') return 'Holiday';
                return 'Not Marked Yet';
              };
              const todayStatusLabel = formatTodayStatusLabel(rawTodayStatus);
              const todayRemark =
                todaySummary.remarks ||
                matchedTodayRow?.remarks ||
                (String(rawTodayStatus).toUpperCase() === 'PRESENT'
                  ? 'Attended scheduled campus sessions today'
                  : 'Daily morning & afternoon sessions');

              const pendingHomeworkList = parentAssignmentsList.filter(
                (a) => !['submitted', 'reviewed'].includes(String(a.submissionStatus || '').toLowerCase())
              );
              const nextExam = parentExamSchedule[0] || (data.dash?.exams || [])[0] || null;
              const upcomingEventsOnly = (parentData.events || []).filter(
                (ev) => String(ev.status || 'UPCOMING').toUpperCase() !== 'COMPLETED'
              );
              const recentMessages = Array.isArray(parentData.messages) ? parentData.messages : [];
              const familySummary = data.dash?.familySummary || null;
              const familyPerChild = familySummary?.children?.length > 0 ? familySummary.children : children;

              const importantAlerts = [];
              if (parentAttPct !== null && Number(parentAttPct) < 75) {
                importantAlerts.push({
                  tone: 'alert',
                  title: 'Attendance Below 75% Requirement',
                  detail: `${wardName}'s cumulative attendance is ${parentAttPct}%. Please ensure regular attendance.`,
                  tab: 'attendance',
                });
              }
              if (String(rawTodayStatus).toUpperCase() === 'ABSENT') {
                importantAlerts.push({
                  tone: 'alert',
                  title: `Marked Absent Today (${todaySummary.date || todayIso})`,
                  detail: `Submit a leave note or verify today's attendance entry for ${wardName}.`,
                  tab: 'attendance',
                });
              }
              if (Number(parentFeeDue) > 0) {
                importantAlerts.push({
                  tone: 'warning',
                  title: `Pending Fee Balance: ${formatCurrencyInr(parentFeeDue)}`,
                  detail: `${parentFeeDoc?.dueDate ? `Due by ${String(parentFeeDoc.dueDate).slice(0, 10)}. ` : ''}Review itemized fee structure & payment status.`,
                  tab: 'fees',
                });
              }
              if (pendingHomeworkList.length > 0) {
                importantAlerts.push({
                  tone: 'accent',
                  title: `${pendingHomeworkList.length} Pending Homework Task${pendingHomeworkList.length > 1 ? 's' : ''}`,
                  detail: `Next due: ${pendingHomeworkList[0].title} (${pendingHomeworkList[0].subject})`,
                  tab: 'assignments',
                });
              }
              if (nextExam) {
                importantAlerts.push({
                  tone: 'info',
                  title: `Upcoming Examination: ${nextExam.subject || nextExam.name}`,
                  detail: `${nextExam.examName || nextExam.examType || 'Scheduled Exam'} • ${String(nextExam.examDate || nextExam.startDate || '').slice(0, 10)}`,
                  tab: 'examinations',
                });
              }
              if (recentMessages.length > 0) {
                importantAlerts.push({
                  tone: 'info',
                  title: `Recent Teacher Communication from ${recentMessages[0].sender?.fullName || 'Faculty'}`,
                  detail: recentMessages[0].subject || 'Authorised school update',
                  tab: 'communication',
                });
              }

              const alertToneClasses = (tone) => {
                if (tone === 'alert') return 'bg-rose-500/10 border-rose-500/30 text-rose-900';
                if (tone === 'warning') return 'bg-amber-500/10 border-amber-500/30 text-amber-900';
                if (tone === 'accent') return 'bg-surface-tint border-brand-accent/40 text-brand-dark';
                return 'bg-surface-tint border-black/10 text-brand-dark';
              };

              return (
                <>
                  {/* Welcome Banner + Parent Name + Linked Children + Active Child Tag */}
                  <div className="bg-surface-obsidian text-white rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-2">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui">
                          Welcome to the Parent Portal • Linked Children: {children.length}
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold">Welcome, {parentDisplayName}</h1>
                        <p className="text-xs sm:text-sm text-white/75">
                          Stay informed about your child&apos;s attendance, upcoming examinations, pending homework, fee dues, school notices and teacher communications.
                        </p>
                      </div>
                      {activeWard && (
                        <div className="flex flex-wrap gap-2 text-[11px] font-mono shrink-0">
                          <span className="rounded-full bg-white/10 px-3 py-1.5">Active: {wardName}</span>
                          <span className="rounded-full bg-white/10 px-3 py-1.5">{wardClassLabel} ({wardSec})</span>
                          <span className="rounded-full bg-white/10 px-3 py-1.5">Adm No: {wardAdm}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Important Alerts Strip */}
                  {importantAlerts.length > 0 && (
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                          Important Alerts ({importantAlerts.length})
                        </span>
                        <span className="text-[11px] text-brand-dark/55">Click an alert to open its section</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {importantAlerts.map((al, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveTab(al.tab)}
                            className={`rounded-2xl border p-3.5 text-left transition-colors hover:border-black/30 ${alertToneClasses(al.tone)}`}
                          >
                            <div className="font-bold">{al.title}</div>
                            <div className="opacity-80 mt-0.5 line-clamp-1">{al.detail}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Combined Family Overview (Multi-Child Support & Child Switcher) */}
                  {children.length > 1 && (
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                            Multi-Child Family Summary
                          </div>
                          <h3 className="text-base font-bold">Combined Family Overview</h3>
                        </div>
                        <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                          <span className="rounded-full bg-surface-tint px-3 py-1 font-bold">
                            Children: {children.length}
                          </span>
                          <span className="rounded-full bg-surface-tint px-3 py-1 font-bold">
                            Avg Attendance: {familySummary?.averageAttendancePercentage ?? parentAttPct ?? '—'}%
                          </span>
                          <span className="rounded-full bg-surface-tint px-3 py-1 font-bold">
                            Combined Pending Fees: {formatCurrencyInr(familySummary?.combinedPendingFees ?? parentFeeDue)}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {familyPerChild.map((fc) => {
                          const fcId = fc._id || fc.id;
                          const isCurrent = String(fcId) === String(selectedChildId);
                          return (
                            <button
                              key={fcId}
                              type="button"
                              onClick={() => setSelectedChildId(fcId)}
                              className={`rounded-2xl bg-surface-tint p-4 text-left border transition-colors ${
                                isCurrent ? 'border-brand-accent ring-1 ring-brand-accent/25' : 'border-black/10 hover:border-black/25'
                              }`}
                            >
                              <div className="flex justify-between items-center gap-2">
                                <span className="font-bold text-sm">{fc.fullName || fc.firstName}</span>
                                <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                  {formatClassLabel(fc.class)} ({fc.section || 'A'})
                                </span>
                              </div>
                              <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-brand-dark/70">
                                <span>Attendance: <strong>{fc.attendancePercentage ?? '—'}%</strong></span>
                                <span>Pending Dues: <strong>{formatCurrencyInr(fc.pendingFee ?? (String(fc.feeStatus || '').toLowerCase() === 'paid' ? 0 : parentFeeDue))}</strong></span>
                                <span className="text-brand-accent font-bold">{isCurrent ? 'Active View' : 'Switch Child →'}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Core KPI Strip: Linked Children, Today's Attendance, Attendance %, Pending Fees, Upcoming Exam */}
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    <button type="button" onClick={() => setActiveTab('children')} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Linked Children</div>
                      <div className="text-2xl font-bold font-mono mt-2">{children.length}</div>
                      <div className="text-[11px] text-brand-dark/60 mt-1">View profiles →</div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('attendance')} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Today&apos;s Attendance</div>
                      <div className="text-lg font-bold mt-2 truncate">{todayStatusLabel}</div>
                      <div className="text-[11px] text-brand-dark/60 mt-1 truncate">{todaySummary.date || todayIso}</div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('attendance')} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Attendance %</div>
                      <div className="text-2xl font-bold font-mono mt-2">{parentAttPct !== null ? `${parentAttPct}%` : '—'}</div>
                      <div className="text-[11px] text-brand-dark/60 mt-1">
                        {parentAttMetrics.presentDays ?? 0} / {parentAttMetrics.totalWorkingDays ?? parentAttendanceRows.length} days →
                      </div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('fees')} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Pending Fee Amount</div>
                      <div className="text-2xl font-bold font-mono mt-2">{formatCurrencyInr(parentFeeDue)}</div>
                      <div className="text-[11px] text-brand-dark/60 mt-1">Fee overview →</div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('examinations')} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-left hover:border-black/25 col-span-2 lg:col-span-1">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Upcoming Exam</div>
                      <div className="text-sm font-bold mt-2 truncate">{nextExam ? (nextExam.subject || nextExam.name) : 'None Scheduled'}</div>
                      <div className="text-[11px] text-brand-dark/60 mt-1">
                        {nextExam ? String(nextExam.examDate || nextExam.startDate || '').slice(0, 10) : 'Exam schedule →'}
                      </div>
                    </button>
                  </div>

                  {/* Today's Attendance Summary + Upcoming Examination */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">Today&apos;s Attendance Summary</h3>
                        <button type="button" onClick={() => setActiveTab('attendance')} className="font-bold text-brand-accent">Full Attendance →</button>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm">{wardName} ({wardClassLabel})</span>
                          <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                            {todayStatusLabel}
                          </span>
                        </div>
                        <div className="text-brand-dark/70">{todayRemark}</div>
                        <div className="font-mono text-[11px] text-brand-dark/60 flex flex-wrap gap-3 pt-1">
                          <span>Date: {todaySummary.date || todayIso}</span>
                          <span>Cumulative: {parentAttPct !== null ? `${parentAttPct}%` : '—'}</span>
                          <span>Approved Leave: {parentAttMetrics.approvedLeaveDays ?? 0}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">Upcoming Examination</h3>
                        <button type="button" onClick={() => setActiveTab('examinations')} className="font-bold text-brand-accent">Exam Schedule →</button>
                      </div>
                      {parentExamSchedule.length === 0 ? (
                        <div className="text-brand-dark/55">No upcoming examinations currently scheduled.</div>
                      ) : (
                        parentExamSchedule.slice(0, 2).map((ex, i) => (
                          <div key={ex.id || i} className="rounded-2xl bg-surface-tint p-3.5 flex justify-between items-start gap-2">
                            <div>
                              <div className="font-bold">{ex.subject} — {ex.examName}</div>
                              <div className="text-brand-dark/65 mt-0.5">{ex.session || 'Morning Session'} • {ex.room || 'Exam Hall'}</div>
                            </div>
                            <span className="font-mono text-[11px] text-brand-accent font-bold shrink-0">
                              {String(ex.examDate || '').slice(0, 10)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Pending Homework Overview + Recent Teacher Communication */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">Pending Homework Overview ({pendingHomeworkList.length})</h3>
                        <button type="button" onClick={() => setActiveTab('assignments')} className="font-bold text-brand-accent">All Homework →</button>
                      </div>
                      {pendingHomeworkList.length === 0 ? (
                        <div className="rounded-2xl bg-surface-tint p-3.5 text-brand-dark/70">
                          All assigned homework tasks are up to date for {wardName}.
                        </div>
                      ) : (
                        pendingHomeworkList.slice(0, 3).map((a, i) => (
                          <div key={a._id || i} className="rounded-2xl bg-surface-tint p-3.5 flex justify-between items-start gap-2">
                            <div>
                              <div className="font-bold">{a.title}</div>
                              <div className="text-brand-dark/65 mt-0.5">
                                {a.subject} • {a.teacherName || 'Subject Faculty'}
                                {a.dueDate ? ` • Due ${String(a.dueDate).slice(0, 10)}` : ''}
                              </div>
                            </div>
                            <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-brand-accent shrink-0">
                              {a.submissionStatus || 'Pending'}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">Recent Teacher Communication</h3>
                        <button type="button" onClick={() => setActiveTab('communication')} className="font-bold text-brand-accent">Open Messages →</button>
                      </div>
                      {recentMessages.length === 0 ? (
                        <div className="text-brand-dark/55">No recent messages from class teachers or school office.</div>
                      ) : (
                        recentMessages.slice(0, 2).map((m, i) => (
                          <div key={m._id || i} className="rounded-2xl bg-surface-tint p-3.5 space-y-1">
                            <div className="flex justify-between gap-2">
                              <span className="font-bold">{m.subject || 'School Update'}</span>
                              {m.createdAt && <span className="font-mono text-[10px] text-brand-dark/55 shrink-0">{String(m.createdAt).slice(0, 10)}</span>}
                            </div>
                            <div className="font-mono text-[10px] text-brand-accent font-bold">
                              From: {m.sender?.fullName || 'Faculty'}
                            </div>
                            <div className="text-brand-dark/70 line-clamp-2">{m.body || m.message}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Latest School Notices + Upcoming School Events */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">Latest School Notices</h3>
                        <button type="button" onClick={() => setActiveTab('notices')} className="font-bold text-brand-accent">All Notices →</button>
                      </div>
                      {parentNoticesList.length === 0 ? (
                        <div className="text-brand-dark/55">No recent circulars posted.</div>
                      ) : (
                        parentNoticesList.slice(0, 3).map((n, i) => (
                          <div key={n._id || i} className="rounded-2xl bg-surface-tint p-3.5 space-y-1">
                            <div className="flex justify-between gap-2">
                              <span className="font-bold">{n.title}</span>
                              {n.createdAt && <span className="font-mono text-[10px] text-brand-dark/55 shrink-0">{String(n.createdAt).slice(0, 10)}</span>}
                            </div>
                            <div className="text-brand-dark/70 line-clamp-2">{n.message}</div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">Upcoming School Events</h3>
                        <button type="button" onClick={() => setActiveTab('events')} className="font-bold text-brand-accent">Events Calendar →</button>
                      </div>
                      {upcomingEventsOnly.length === 0 ? (
                        <div className="text-brand-dark/55">No upcoming school events listed right now.</div>
                      ) : (
                        upcomingEventsOnly.slice(0, 3).map((ev, i) => (
                          <div key={ev.id || ev._id || i} className="rounded-2xl bg-surface-tint p-3.5 flex justify-between items-start gap-2">
                            <div>
                              <div className="font-bold">{ev.title}</div>
                              <div className="text-brand-dark/65 mt-0.5">{ev.venue} {ev.time ? `• ${ev.time}` : ''}</div>
                            </div>
                            <span className="font-mono text-[11px] text-brand-accent font-bold shrink-0">
                              {String(ev.startDate || ev.date || '').slice(0, 10)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              );
            })()}

            {/* 2. My Children — View all children linked to the parent account */}
            {activeTab === 'children' && (
              <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">My Children</h3>
                    <div className="text-brand-dark/60">
                      Students officially linked to your parent account ({children.length}). Selecting a child automatically loads their records across all academic modules.
                    </div>
                  </div>
                </div>
                {children.length === 0 ? (
                  <div className="text-brand-dark/55">No enrolled children linked to this guardian account yet.</div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {children.map((ch) => {
                      const chName = ch.fullName || ch.firstName || 'Student';
                      const chPhoto = typeof (ch.photoUrl || ch.avatar) === 'string' ? ch.photoUrl || ch.avatar : '';
                      const chInit = String(chName).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'ST';
                      const isSelected = String(ch._id) === String(selectedChildId);
                      const selectChildAndNotify = (nextTab) => {
                        setSelectedChildId(ch._id);
                        setFeedback(`Loaded academic records for ${chName} (${formatClassLabel(ch.class)}).`);
                        if (nextTab) setActiveTab(nextTab);
                      };
                      return (
                        <div key={ch._id} className={`rounded-2xl bg-surface-tint p-5 space-y-4 border ${isSelected ? 'border-brand-accent ring-1 ring-brand-accent/25' : 'border-black/10'}`}>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-16 h-16 rounded-2xl bg-surface-obsidian text-white border border-black/15 overflow-hidden flex flex-col items-center justify-center shrink-0">
                                {chPhoto ? (
                                  <img src={chPhoto} alt={chName} className="w-full h-full object-cover" />
                                ) : (
                                  <>
                                    <div className="text-lg font-extrabold">{chInit}</div>
                                    <div className="font-mono text-[8px] uppercase tracking-widest text-white/70">ID PHOTO</div>
                                  </>
                                )}
                              </div>
                              <div className="min-w-0 space-y-0.5">
                                <div className="font-bold text-sm truncate">{chName}</div>
                                <div className="font-mono text-[11px] text-brand-dark/70">
                                  {formatClassLabel(ch.class)} • Section {ch.section || 'A'}
                                </div>
                                <div className="font-mono text-[10.5px] text-brand-dark/60">
                                  Roll No: <strong>{ch.rollNo || '—'}</strong>
                                </div>
                              </div>
                            </div>
                            <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-1 font-mono text-[10px] font-bold shrink-0">
                              {isSelected ? 'Active Child' : ch.status || 'ACTIVE'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                            <div className="rounded-xl bg-surface-card px-3 py-2">
                              <div className="text-[9.5px] uppercase text-brand-dark/50">Admission No</div>
                              <div className="font-bold mt-0.5 truncate">{ch.admissionNo || 'Verified'}</div>
                            </div>
                            <div className="rounded-xl bg-surface-card px-3 py-2">
                              <div className="text-[9.5px] uppercase text-brand-dark/50">Class &amp; Section</div>
                              <div className="font-bold mt-0.5 truncate">{formatClassLabel(ch.class)} ({ch.section || 'A'})</div>
                            </div>
                            <div className="rounded-xl bg-surface-card px-3 py-2">
                              <div className="text-[9.5px] uppercase text-brand-dark/50">Roll Number</div>
                              <div className="font-bold mt-0.5 truncate">{ch.rollNo || '—'}</div>
                            </div>
                            <div className="rounded-xl bg-surface-card px-3 py-2">
                              <div className="text-[9.5px] uppercase text-brand-dark/50">Academic Year</div>
                              <div className="font-bold mt-0.5 truncate">{ch.academicYear || '2026-2027'}</div>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => selectChildAndNotify('student-profile')}
                              className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold text-[11px]"
                            >
                              View Details
                            </button>
                            {!isSelected && (
                              <button
                                type="button"
                                onClick={() => selectChildAndNotify(null)}
                                className="rounded-full bg-surface-card border border-brand-accent/40 text-brand-accent px-4 py-1.5 font-bold text-[11px]"
                              >
                                Select Child
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => selectChildAndNotify('attendance')}
                              className="rounded-full bg-surface-card border border-black/15 px-4 py-1.5 font-bold text-[11px]"
                            >
                              Attendance
                            </button>
                            <button
                              type="button"
                              onClick={() => selectChildAndNotify('fees')}
                              className="rounded-full bg-surface-card border border-black/15 px-4 py-1.5 font-bold text-[11px]"
                            >
                              Fee Overview
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 3. Student Profile — View individual child's personal and academic details */}
            {activeTab === 'student-profile' && (() => {
              const guardianObj = wardProfile.guardianDetails && typeof wardProfile.guardianDetails === 'object'
                ? wardProfile.guardianDetails
                : {};
              const guardianNameVal = guardianObj.name || parentData.profile?.fullName || user?.fullName || 'Parent / Guardian';
              const guardianRelationVal = guardianObj.relation || parentData.profile?.relation || 'Parent / Guardian';
              const guardianPhoneVal = guardianObj.phone || parentData.profile?.phone || '+91 93985 78584';
              const guardianEmailVal = guardianObj.email || parentData.profile?.email || user?.email || '—';
              const emergencyVal = wardProfile.emergencyContact
                ? formatParentSafe(wardProfile.emergencyContact)
                : 'Restricted / Available upon authorisation by school office';
              const correctionList = Array.isArray(childBundle.correctionRequests) ? childBundle.correctionRequests : [];

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-surface-obsidian text-white overflow-hidden flex flex-col items-center justify-center shrink-0">
                          {wardProfile.photoUrl || wardProfile.avatar ? (
                            <img src={wardProfile.photoUrl || wardProfile.avatar} alt={wardName} className="w-full h-full object-cover" />
                          ) : (
                            <>
                              <div className="text-xl sm:text-2xl font-extrabold">{wardInitials}</div>
                              <div className="font-mono text-[8.5px] uppercase tracking-widest text-white/70">ID PHOTO</div>
                            </>
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">Student Identity Record</span>
                            <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                              Read-Only Verified
                            </span>
                          </div>
                          <h3 className="text-lg font-bold truncate">{wardName}</h3>
                          <div className="font-mono text-[11px] text-brand-dark/70">
                            Admission No: <strong>{wardAdm}</strong> • {wardClassLabel} ({wardSec}) • Roll No: <strong>{wardRoll}</strong>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setParentCorrectionModal(true)}
                        className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold text-[11px] shrink-0"
                      >
                        Request Record Correction
                      </button>
                    </div>
                    <div className="mt-4 rounded-2xl bg-surface-tint px-4 py-3 text-[11.5px] text-brand-dark/75">
                      Protected School Record: Parents cannot directly edit sensitive academic, personal, or admission records. Any update must be submitted via a formal Record Correction Request for administrative verification.
                    </div>
                  </div>

                  {/* Student Personal Information */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Student Personal Information</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        ['Full Name', wardName],
                        ['Date of Birth', wardProfile.dob ? String(wardProfile.dob).slice(0, 10) : '—'],
                        ['Gender', formatParentSafe(wardProfile.gender, 'Student')],
                        ['Blood Group', formatParentSafe(wardProfile.bloodGroup, 'O+')],
                        ['Enrolment Status', formatParentSafe(wardProfile.status, 'ACTIVE')],
                        ['Academic Year', formatParentSafe(wardProfile.academicYear, '2026-2027')],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="font-bold mt-1 break-words">{val}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Admission & Academic Information */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Admission &amp; Academic Information</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        ['Admission Number', wardAdm],
                        ['Class and Section', `${wardClassLabel} • Section ${wardSec}`],
                        ['Roll Number', wardRoll],
                        ['Curriculum / Board', 'AP State Board (BSEAP) • English Medium'],
                        ['Class Teacher In-charge', formatParentSafe(classTeacherInfo.fullName, 'Ms. Anjali')],
                        ['Faculty Contact', formatParentSafe(classTeacherInfo.phone, '+91 98480 02001')],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="font-bold mt-1 break-words">{val}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Parent/Guardian Information, Residential Address & Authorised Emergency Contact */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Parent / Guardian &amp; Contact Information</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        ['Parent / Guardian Name', formatParentSafe(guardianNameVal)],
                        ['Relationship', formatParentSafe(guardianRelationVal)],
                        ['Registered Contact Phone', formatParentSafe(guardianPhoneVal)],
                        ['Registered Email', formatParentSafe(guardianEmailVal)],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="font-bold mt-1 break-words">{val}</div>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Residential Address</div>
                        <div className="font-semibold mt-1">
                          {formatParentSafe(wardProfile.address, 'Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam')}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">Authorised Emergency Contact</div>
                        <div className="font-semibold mt-1">{emergencyVal}</div>
                      </div>
                    </div>
                  </div>

                  {/* Submitted Record Correction Requests */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold">Submitted Record Correction Requests ({correctionList.length})</h4>
                      <button
                        type="button"
                        onClick={() => setParentCorrectionModal(true)}
                        className="font-bold text-brand-accent"
                      >
                        + Request New Change
                      </button>
                    </div>
                    {correctionList.length === 0 ? (
                      <div className="text-brand-dark/55">
                        No record correction requests submitted for {wardName}. Use &ldquo;Request Record Correction&rdquo; if any detail needs verification.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {correctionList.map((cr, idx) => (
                          <div key={cr.requestId || cr._id || idx} className="rounded-2xl bg-surface-tint p-4 flex flex-wrap justify-between items-center gap-2">
                            <div>
                              <div className="font-bold">
                                {cr.requestId || 'CORRECTION'} • {cr.fieldToCorrect} → {cr.requestedValue}
                              </div>
                              <div className="text-brand-dark/65 mt-0.5">
                                {cr.module} • {cr.reason} • Stage: {cr.currentApprovalStage || 'Office Review'}
                              </div>
                            </div>
                            <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                              {cr.status || 'SUBMITTED'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 4. Attendance — Monitor daily and monthly attendance + apply leave */}
            {activeTab === 'attendance' && (() => {
              const totalDays = parentAttMetrics.totalWorkingDays ?? parentAttendanceRows.length;
              const presentDays = parentAttMetrics.presentDays ?? parentAttendanceRows.filter((r) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(String(r.status || '').toUpperCase())).length;
              const absentDays = parentAttMetrics.absentDays ?? parentAttendanceRows.filter((r) => String(r.status || '').toUpperCase() === 'ABSENT').length;
              const approvedLeaveDays = parentAttMetrics.approvedLeaveDays ?? parentAttendanceRows.filter((r) => r.status === 'APPROVED_LEAVE' || r.isPermitted).length;
              const todaySummary = childBundle.attendance?.todaySummary || {};
              const todayIso = new Date().toISOString().slice(0, 10);
              const todayRow = parentAttendanceRows.find((r) => String(r.date || '').slice(0, 10) === todayIso) || null;
              const dailyStatusRaw = todaySummary.status || todayRow?.status || data.dash?.attendance?.todayStatus || 'NOT_MARKED';
              const formatDailyLabel = (st) => {
                const up = String(st || '').toUpperCase();
                if (up === 'PRESENT') return 'Present';
                if (up === 'ABSENT') return 'Absent';
                if (up === 'APPROVED_LEAVE' || up === 'EXCUSED') return 'Approved Leave';
                if (up === 'LATE') return 'Late';
                if (up === 'HALF_DAY') return 'Half Day';
                if (up === 'HOLIDAY') return 'Holiday';
                return 'Not Marked Yet';
              };

              const monthlySummaryRows = Array.isArray(childBundle.attendance?.monthlySummary)
                ? childBundle.attendance.monthlySummary
                : [];
              const attendanceNotis =
                Array.isArray(childBundle.attendance?.attendanceNotifications) &&
                childBundle.attendance.attendanceNotifications.length > 0
                  ? childBundle.attendance.attendanceNotifications
                  : (parentData.notifications || []).filter((n) =>
                      ['ATTENDANCE_ALERT', 'LEAVE_STATUS'].includes(n.type) ||
                      /attendance|leave|absent/i.test(`${n.title || ''} ${n.message || ''}`)
                    );

              const [yrStr, moStr] = attendanceMonth.split('-');
              const calYear = parseInt(yrStr, 10) || new Date().getFullYear();
              const calMonthIdx = (parseInt(moStr, 10) || new Date().getMonth() + 1) - 1;
              const monthLabel = new Date(calYear, calMonthIdx, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
              const firstWeekday = new Date(calYear, calMonthIdx, 1).getDay();
              const daysInMonth = new Date(calYear, calMonthIdx + 1, 0).getDate();
              const recMap = new Map();
              for (const row of parentAttendanceRows) {
                if (row.date) recMap.set(String(row.date).slice(0, 10), row);
              }
              const shiftMonth = (delta) => {
                const next = new Date(calYear, calMonthIdx + delta, 1);
                setAttendanceMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
              };
              const cellTone = (st, wd) => {
                if (st === 'PRESENT') return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-800';
                if (st === 'ABSENT') return 'bg-rose-500/15 border-rose-500/35 text-rose-700';
                if (st === 'APPROVED_LEAVE' || st === 'EXCUSED') return 'bg-amber-500/15 border-amber-500/35 text-amber-800';
                if (wd === 0) return 'bg-black/[0.03] border-black/5 text-brand-dark/35';
                return 'bg-surface-tint border-black/10 text-brand-dark/65';
              };

              const filteredRows = parentAttendanceRows.filter((row) => {
                if (attendanceHistoryFilter === 'ALL') return true;
                if (attendanceHistoryFilter === 'APPROVED_LEAVE') return row.status === 'APPROVED_LEAVE' || row.isPermitted;
                return row.status === attendanceHistoryFilter;
              });

              return (
                <div className="space-y-4 text-xs">
                  {/* Verified Daily Attendance Card */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">Daily Attendance</span>
                          <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            Verified by Authorised School Staff
                          </span>
                        </div>
                        <h3 className="text-base font-bold mt-1">
                          {wardName} • {todaySummary.date || todayIso}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setParentCorrectionForm({
                            module: 'ATTENDANCE',
                            fieldToCorrect: `Attendance (${todaySummary.date || todayIso})`,
                            currentValue: formatDailyLabel(dailyStatusRaw),
                            requestedValue: '',
                            reason: '',
                          });
                          setParentCorrectionModal(true);
                        }}
                        className="rounded-full bg-surface-tint border border-black/15 px-4 py-1.5 font-bold text-[11px] hover:border-black/35"
                      >
                        Request Attendance Correction
                      </button>
                    </div>
                    <div className="rounded-2xl bg-surface-tint p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-bold text-sm">Today&apos;s Status: {formatDailyLabel(dailyStatusRaw)}</div>
                        <div className="text-brand-dark/70">
                          {todaySummary.remarks || todayRow?.remarks || 'Daily morning and afternoon attendance register'}
                        </div>
                        <div className="font-mono text-[10.5px] text-brand-dark/60">
                          Verified By: {todaySummary.verifiedBy || todayRow?.verifiedBy || 'Class Teacher (Authorised Staff)'}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(todaySummary.sessionsMarked || []).length > 0 ? (
                          todaySummary.sessionsMarked.map((sm, idx) => (
                            <span key={idx} className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                              {sm.session}: {formatDailyLabel(sm.status)}
                            </span>
                          ))
                        ) : (
                          <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                            {formatDailyLabel(dailyStatusRaw)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint px-4 py-2.5 text-[11px] text-brand-dark/75">
                      Authorised Staff Records Only: Attendance records shown here are entered and verified by authorised school staff. Parents cannot edit attendance directly.
                    </div>
                  </div>

                  {/* Summary Metrics + Monthly Calendar / Attendance History / Monthly Breakdown */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Monthly Attendance Calendar &amp; History</h3>
                        <div className="text-brand-dark/60">
                          Cumulative attendance metrics, calendar view &amp; verified attendance log
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ['calendar', 'Monthly Calendar'],
                          ['history', 'Attendance History'],
                          ['monthly', 'Monthly Summary'],
                        ].map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setAttendanceView(k)}
                            className={`px-3.5 py-1.5 rounded-full font-bold border ${
                              attendanceView === k ? 'bg-brand-dark text-white border-brand-dark' : 'bg-surface-tint border-black/10 text-brand-dark/70'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {[
                        ['Attendance Percentage', parentAttPct !== null ? `${parentAttPct}%` : '—'],
                        ['Working Days', totalDays],
                        ['Present Days', presentDays],
                        ['Absent Days', absentDays],
                        ['Approved Leave', approvedLeaveDays],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="text-lg font-extrabold font-mono mt-1">{val}</div>
                        </div>
                      ))}
                    </div>

                    {attendanceView === 'calendar' ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="font-bold text-sm">{monthLabel}</div>
                          <div className="flex gap-1.5">
                            <button type="button" onClick={() => shiftMonth(-1)} className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold">← Prev</button>
                            <button type="button" onClick={() => shiftMonth(1)} className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold">Next →</button>
                          </div>
                        </div>
                        <div className="grid grid-cols-7 gap-1.5 text-center">
                          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                            <div key={d} className="font-mono text-[10px] uppercase text-brand-dark/50 py-1">{d}</div>
                          ))}
                          {Array.from({ length: firstWeekday }).map((_, i) => (
                            <div key={`pad-${i}`} className="h-11 rounded-xl bg-transparent" />
                          ))}
                          {Array.from({ length: daysInMonth }, (_, i) => {
                            const dayNum = i + 1;
                            const iso = `${calYear}-${String(calMonthIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                            const wd = new Date(calYear, calMonthIdx, dayNum).getDay();
                            const rec = recMap.get(iso);
                            return (
                              <div key={iso} className={`h-11 rounded-xl border flex flex-col items-center justify-center ${cellTone(rec?.status, wd)}`}>
                                <span className="font-bold text-[11px]">{dayNum}</span>
                                {rec && <span className="font-mono text-[8.5px] uppercase">{rec.status === 'APPROVED_LEAVE' ? 'LEAVE' : rec.status?.slice(0, 3)}</span>}
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap gap-3 font-mono text-[10px] text-brand-dark/70 pt-1">
                          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/35 inline-block" /> Present</span>
                          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-rose-500/35 inline-block" /> Absent</span>
                          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500/35 inline-block" /> Approved Leave</span>
                          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-black/10 inline-block" /> Sunday / Unmarked</span>
                        </div>
                      </div>
                    ) : attendanceView === 'monthly' ? (
                      <div className="space-y-2">
                        {monthlySummaryRows.length === 0 ? (
                          <div className="text-brand-dark/55">Monthly attendance breakdown will appear once records are tallied.</div>
                        ) : (
                          monthlySummaryRows.map((m, idx) => (
                            <div key={idx} className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between items-center gap-2">
                              <span className="font-bold">{m.month}</span>
                              <div className="flex flex-wrap gap-3 font-mono text-[11px]">
                                <span>Working: {m.workingDays}</span>
                                <span>Present: {m.presentDays}</span>
                                <span>Absent: {m.absentDays}</span>
                                <span className="font-bold text-brand-accent">{m.percentage !== null ? `${m.percentage}%` : '—'}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-1.5">
                          {['ALL', 'PRESENT', 'ABSENT', 'APPROVED_LEAVE'].map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setAttendanceHistoryFilter(f)}
                              className={`px-3 py-1 rounded-full font-bold text-[11px] ${
                                attendanceHistoryFilter === f ? 'bg-brand-dark text-white' : 'bg-surface-tint text-brand-dark/70'
                              }`}
                            >
                              {f === 'APPROVED_LEAVE' ? 'Approved Leave' : f}
                            </button>
                          ))}
                        </div>
                        {filteredRows.length === 0 ? (
                          <div className="text-brand-dark/55">No attendance rows matching this filter.</div>
                        ) : (
                          filteredRows.map((a, i) => (
                            <div key={a.id || i} className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between items-center gap-2">
                              <div>
                                <div className="font-mono font-bold">{String(a.date || '').slice(0, 10)} {a.session ? `• ${a.session}` : ''}</div>
                                {a.remarks && <div className="text-brand-dark/60 text-[11px]">{a.remarks}</div>}
                                <div className="font-mono text-[10px] text-brand-dark/50">
                                  Verified by {a.verifiedBy || 'Authorised School Staff'}
                                </div>
                              </div>
                              <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                                {a.status === 'APPROVED_LEAVE' ? 'Approved Leave' : a.status}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Attendance-Related Notifications */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Attendance-Related Notifications</h4>
                    {attendanceNotis.length === 0 ? (
                      <div className="text-brand-dark/55">No attendance or leave notifications issued right now.</div>
                    ) : (
                      <div className="space-y-2">
                        {attendanceNotis.map((an, idx) => (
                          <div key={an.id || an._id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-1">
                            <div className="flex flex-wrap justify-between items-center gap-2">
                              <span className="font-bold">{an.title}</span>
                              <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                {an.date || (an.createdAt ? String(an.createdAt).slice(0, 10) : 'Update')}
                              </span>
                            </div>
                            <div className="text-brand-dark/75">{an.message}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Apply Child Leave Request</h4>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!selectedChildId) return;
                        api
                          .applyParentChildLeave(selectedChildId, parentLeaveForm)
                          .then((res) => {
                            const created = res?.data?.leaveApplication;
                            if (created) {
                              setChildBundle((prev) => ({ ...prev, leaves: [created, ...(prev.leaves || [])] }));
                            }
                            setParentLeaveForm({ startDate: '', endDate: '', reason: '' });
                            setFeedback('Child leave request submitted to class teacher.');
                          })
                          .catch((err) => setFeedback(err.message || 'Leave request could not be submitted.'));
                      }}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
                    >
                      <input
                        required
                        type="date"
                        value={parentLeaveForm.startDate}
                        onChange={(e) => setParentLeaveForm({ ...parentLeaveForm, startDate: e.target.value })}
                        className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
                      />
                      <input
                        required
                        type="date"
                        value={parentLeaveForm.endDate}
                        onChange={(e) => setParentLeaveForm({ ...parentLeaveForm, endDate: e.target.value })}
                        className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
                      />
                      <input
                        required
                        value={parentLeaveForm.reason}
                        onChange={(e) => setParentLeaveForm({ ...parentLeaveForm, reason: e.target.value })}
                        placeholder="Leave Reason (min 5 chars) *"
                        className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
                      />
                      <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold">
                        Submit Leave
                      </button>
                    </form>
                    {(childBundle.leaves || []).length > 0 && (
                      <div className="space-y-2 pt-2">
                        {(childBundle.leaves || []).map((lv, idx) => (
                          <div key={lv.id || idx} className="rounded-2xl bg-surface-tint px-4 py-2.5 flex justify-between items-center gap-2">
                            <span>{String(lv.startDate || '').slice(0, 10)} → {String(lv.endDate || '').slice(0, 10)} • {lv.reason}</span>
                            <span className="font-mono text-[10px] font-bold">{lv.status || 'SUBMITTED'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 5. Academic Performance — Monitor subject-wise progress and teacher feedback */}
            {activeTab === 'performance' && (() => {
              const summary = childBundle.progress?.progressSummary || {};
              const publishedAssessments = (
                Array.isArray(childBundle.progress?.records) && childBundle.progress.records.length > 0
                  ? childBundle.progress.records
                  : parentResultsList
              ).filter((r) => r.isPublished !== false);
              const pendingPubCount = childBundle.progress?.pendingPublicationCount || 0;
              const safeIdx = Math.min(parentPerfExamIdx, Math.max(0, publishedAssessments.length - 1));
              const activeExamRec = publishedAssessments[safeIdx] || null;
              const activeSubjects = Array.isArray(activeExamRec?.subjects)
                ? activeExamRec.subjects
                : Array.isArray(summary.subjectBreakdown)
                ? summary.subjectBreakdown
                : [];
              const comparisonRows = Array.isArray(summary.examComparison) && summary.examComparison.length > 0
                ? summary.examComparison
                : [...publishedAssessments].reverse().map((r, idx, arr) => {
                    const pct = parseFloat(String(r.overallPercentage || '').replace('%', ''));
                    const prev = idx > 0 ? parseFloat(String(arr[idx - 1].overallPercentage || '').replace('%', '')) : NaN;
                    const delta = !Number.isNaN(pct) && !Number.isNaN(prev) ? Math.round((pct - prev) * 10) / 10 : null;
                    return {
                      id: r.id || r._id || idx,
                      term: r.term || r.examName || 'Published Exam',
                      academicYear: r.academicYear || '2026-2027',
                      publishedDate: r.publishedDate || '',
                      percentage: Number.isNaN(pct) ? null : pct,
                      overallPercentage: r.overallPercentage || '',
                      grade: r.grade || '',
                      gpa: r.gpa ?? null,
                      deltaFromPrevious: delta,
                    };
                  });

              const barColorClass = (pct) => {
                if (pct >= 85) return 'bg-emerald-600';
                if (pct >= 75) return 'bg-brand-dark';
                return 'bg-amber-600';
              };

              const teacherRemarksList = [];
              for (const rec of publishedAssessments) {
                if (rec.teacherRemarks) {
                  teacherRemarksList.push({
                    exam: rec.term || rec.examName || 'Published Assessment',
                    date: rec.publishedDate || '',
                    remarks: rec.teacherRemarks,
                  });
                }
              }

              const belowTargetSubjects = activeSubjects.filter((s) => {
                const max = Number(s.maxScore) || 100;
                const pct = Math.round(((Number(s.score) || 0) / max) * 100);
                return pct < 85;
              });

              const improvementAreasText =
                activeExamRec?.areasForImprovement ||
                summary.areasForImprovement ||
                (belowTargetSubjects.length > 0
                  ? `Focus extra practice on: ${belowTargetSubjects.map((s) => `${s.subject} (${s.score}/${s.maxScore || 100})`).join(', ')}`
                  : '');

              // SVG trend chart geometry for examination comparison
              const chartPts = comparisonRows.filter((c) => typeof c.percentage === 'number');
              const svgW = 520;
              const svgH = 150;
              const padX = 36;
              const padY = 24;
              const innerW = svgW - padX * 2;
              const innerH = svgH - padY * 2;

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                            Published Academic Records Only
                          </span>
                          <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            Verified Results
                          </span>
                        </div>
                        <h3 className="text-base font-bold mt-1">Academic Performance &amp; Visual Progress</h3>
                        <div className="text-brand-dark/60">
                          Subject-wise performance, published assessment scores, examination comparison &amp; teacher remarks
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold shrink-0"
                      >
                        Print Performance Report
                      </button>
                    </div>

                    <div className="rounded-2xl bg-surface-tint px-4 py-2.5 text-[11px] text-brand-dark/75">
                      Only officially verified and published academic records are displayed here. Unpublished drafts ({pendingPubCount}) are withheld until school publication.
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Published Standing</div>
                        <div className="text-xl font-extrabold font-mono mt-1">
                          {activeExamRec?.overallPercentage || summary.overallPercentage || (publishedAssessments.length === 0 ? 'Pending Publish' : 'Verified')}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Overall GPA / Grade</div>
                        <div className="text-xl font-extrabold font-mono mt-1">
                          {activeExamRec?.gpa ? `${activeExamRec.gpa}` : activeExamRec?.grade || (summary.overallGPA ? `${summary.overallGPA}` : '—')}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Published Exams</div>
                        <div className="text-xl font-extrabold font-mono mt-1">{publishedAssessments.length}</div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Attendance Rate</div>
                        <div className="text-xl font-extrabold font-mono mt-1">
                          {parentAttPct !== null ? `${parentAttPct}%` : '—'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {publishedAssessments.length === 0 ? (
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 text-brand-dark/60">
                      No examination results or academic assessments have been officially published for {wardName} yet. Visual charts and subject scores will populate automatically once authorised school staff publish results.
                    </div>
                  ) : (
                    <>
                      {/* Assessment Selector + Subject-Wise Visual Progress Bars & Scores */}
                      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h4 className="text-sm font-bold">Subject-Wise Performance &amp; Assessment Scores</h4>
                            <div className="text-brand-dark/60">
                              Select a published assessment to inspect subject bars, marks, grades &amp; feedback
                            </div>
                          </div>
                          {publishedAssessments.length > 1 && (
                            <div className="flex flex-wrap gap-1.5">
                              {publishedAssessments.map((rec, idx) => (
                                <button
                                  key={rec.id || rec._id || idx}
                                  type="button"
                                  onClick={() => setParentPerfExamIdx(idx)}
                                  className={`px-3 py-1 rounded-full font-bold border ${
                                    safeIdx === idx
                                      ? 'bg-brand-dark text-white border-brand-dark'
                                      : 'bg-surface-tint border-black/10 text-brand-dark/70'
                                  }`}
                                >
                                  {rec.term || rec.examName}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {activeSubjects.length === 0 ? (
                          <div className="text-brand-dark/55">Subject breakdown not attached to this published record.</div>
                        ) : (
                          <div className="space-y-3">
                            {activeSubjects.map((sub, idx) => {
                              const maxVal = Number(sub.maxScore) || 100;
                              const scoreVal = Number(sub.score) || 0;
                              const pctVal = Math.min(100, Math.round((scoreVal / maxVal) * 100));
                              return (
                                <div key={idx} className="rounded-2xl bg-surface-tint p-4 space-y-2">
                                  <div className="flex flex-wrap justify-between items-center gap-2">
                                    <div>
                                      <span className="font-bold text-sm">{sub.subject}</span>
                                      {(sub.remarks || sub.feedback) && (
                                        <span className="text-brand-dark/65 ml-2">• {sub.remarks || sub.feedback}</span>
                                      )}
                                    </div>
                                    <span className="rounded-full bg-surface-card border border-black/10 px-3 py-0.5 font-mono font-bold">
                                      {scoreVal}/{maxVal} ({pctVal}% • Grade {sub.grade || 'A'})
                                    </span>
                                  </div>
                                  <div className="h-2.5 rounded-full bg-black/10 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all ${barColorClass(pctVal)}`}
                                      style={{ width: `${pctVal}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Visual Examination Comparison Chart & Trend Across Published Exams */}
                      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold">Performance Comparison Across Examinations</h4>
                            <div className="text-brand-dark/60">
                              Chronological academic progress across published examinations
                            </div>
                          </div>
                          {summary.performanceTrend && (
                            <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10.5px] font-bold">
                              {summary.performanceTrend}
                            </span>
                          )}
                        </div>

                        {chartPts.length > 0 && (
                          <div className="rounded-2xl bg-surface-tint p-4 overflow-x-auto">
                            <svg
                              viewBox={`0 0 ${svgW} ${svgH}`}
                              className="w-full max-w-[640px] h-40 mx-auto overflow-visible"
                              role="img"
                              aria-label="Academic Progress Across Published Examinations"
                            >
                              {[50, 75, 100].map((tick) => {
                                const y = padY + innerH - ((tick - 40) / 60) * innerH;
                                return (
                                  <g key={tick}>
                                    <line x1={padX} y1={y} x2={svgW - padX} y2={y} stroke="rgba(0,0,0,0.08)" strokeDasharray="3 3" />
                                    <text x={padX - 8} y={y + 3} textAnchor="end" fontSize="9" fill="rgba(0,0,0,0.45)">
                                      {tick}%
                                    </text>
                                  </g>
                                );
                              })}
                              {chartPts.length >= 2 && (
                                <polyline
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.5"
                                  className="text-brand-accent"
                                  points={chartPts
                                    .map((pt, i) => {
                                      const x = padX + (chartPts.length === 1 ? innerW / 2 : (i / (chartPts.length - 1)) * innerW);
                                      const clamped = Math.max(40, Math.min(100, pt.percentage));
                                      const y = padY + innerH - ((clamped - 40) / 60) * innerH;
                                      return `${x},${y}`;
                                    })
                                    .join(' ')}
                                />
                              )}
                              {chartPts.map((pt, i) => {
                                const x = padX + (chartPts.length === 1 ? innerW / 2 : (i / (chartPts.length - 1)) * innerW);
                                const clamped = Math.max(40, Math.min(100, pt.percentage));
                                const y = padY + innerH - ((clamped - 40) / 60) * innerH;
                                return (
                                  <g key={pt.id || i}>
                                    <rect
                                      x={x - 16}
                                      y={y}
                                      width="32"
                                      height={Math.max(4, padY + innerH - y)}
                                      rx="6"
                                      fill="rgba(16, 36, 71, 0.14)"
                                    />
                                    <circle cx={x} cy={y} r="5" className="fill-brand-dark" />
                                    <text x={x} y={y - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
                                      {pt.percentage}%
                                    </text>
                                    <text x={x} y={svgH - 4} textAnchor="middle" fontSize="9.5" fill="rgba(0,0,0,0.65)">
                                      {String(pt.term || '').slice(0, 22)}
                                    </text>
                                  </g>
                                );
                              })}
                            </svg>
                          </div>
                        )}

                        <div className="space-y-2">
                          {comparisonRows.map((c, idx) => (
                            <div key={c.id || idx} className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between items-center gap-2">
                              <div>
                                <div className="font-bold text-sm">{c.term}</div>
                                <div className="font-mono text-[10.5px] text-brand-dark/60">
                                  {c.academicYear} {c.publishedDate ? `• Published ${c.publishedDate}` : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 font-mono">
                                {c.deltaFromPrevious !== null && (
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                      c.deltaFromPrevious >= 0
                                        ? 'bg-emerald-500/15 text-emerald-700'
                                        : 'bg-rose-500/15 text-rose-700'
                                    }`}
                                  >
                                    {c.deltaFromPrevious >= 0 ? `+${c.deltaFromPrevious}%` : `${c.deltaFromPrevious}%`} vs previous
                                  </span>
                                )}
                                <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-bold">
                                  {c.overallPercentage || '—'} {c.grade ? `(${c.grade})` : ''}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Teacher Remarks & Areas Needing Improvement */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                          <h4 className="text-sm font-bold">Teacher Remarks</h4>
                          {teacherRemarksList.length === 0 ? (
                            <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                              No formal teacher remarks attached to published results yet.
                            </div>
                          ) : (
                            teacherRemarksList.map((tr, i) => (
                              <div key={i} className="rounded-2xl bg-surface-tint p-4 space-y-1">
                                <div className="flex justify-between gap-2 font-mono text-[10px] text-brand-accent font-bold">
                                  <span>{tr.exam}</span>
                                  {tr.date && <span>{tr.date}</span>}
                                </div>
                                <div className="text-brand-dark/80 leading-relaxed">{tr.remarks}</div>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                          <h4 className="text-sm font-bold">Areas Needing Improvement</h4>
                          {improvementAreasText ? (
                            <div className="rounded-2xl bg-surface-tint p-4 space-y-2">
                              <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                Focus Recommendations (Published Basis)
                              </div>
                              <div className="text-brand-dark/80 leading-relaxed">{improvementAreasText}</div>
                            </div>
                          ) : (
                            <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/70">
                              All published subjects currently meet target proficiency benchmarks. Continue steady daily revision.
                            </div>
                          )}
                          {(activeExamRec?.strengths || summary.strengths) && (
                            <div className="rounded-2xl bg-surface-tint p-4 space-y-1">
                              <div className="font-mono text-[10px] uppercase text-emerald-700 font-bold">Observed Strengths</div>
                              <div className="text-brand-dark/80">{activeExamRec?.strengths || summary.strengths}</div>
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })()}

            {/* 6. Homework & Assignments — Monitor assigned work and submission status */}
            {activeTab === 'assignments' && (() => {
              const filters = ['All', 'Pending', 'Overdue', 'Submitted', 'Late', 'Reviewed', 'Returned'];
              const subjectOptions = ['ALL', ...Array.from(new Set(parentAssignmentsList.map((a) => a.subject).filter(Boolean)))];
              const overdueAlerts =
                Array.isArray(childBundle.overdueAssignments) && childBundle.overdueAssignments.length > 0
                  ? childBundle.overdueAssignments
                  : parentAssignmentsList
                      .filter((a) => a.isOverdue)
                      .map((a) => ({
                        id: a._id,
                        title: `Overdue Homework: ${a.title}`,
                        subject: a.subject,
                        dueDate: String(a.dueDate || '').slice(0, 10),
                        message: `${wardName} has an unsubmitted task due on ${String(a.dueDate || '').slice(0, 10)}.`,
                      }));

              const visibleAssignments = parentAssignmentsList.filter((a) => {
                const matchSubject = parentAsgSubject === 'ALL' || a.subject === parentAsgSubject;
                if (!matchSubject) return false;
                if (assignmentFilter === 'All') return true;
                if (assignmentFilter === 'Overdue') return Boolean(a.isOverdue);
                return String(a.submissionStatus || 'Pending').toLowerCase() === assignmentFilter.toLowerCase();
              });

              const submittedCount = parentAssignmentsList.filter((a) =>
                ['submitted', 'reviewed'].includes(String(a.submissionStatus || '').toLowerCase())
              ).length;
              const reviewedCount = parentAssignmentsList.filter(
                (a) => String(a.submissionStatus || '').toLowerCase() === 'reviewed'
              ).length;

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                            Read-Only Parent Monitoring
                          </span>
                          <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            No Student Impersonation
                          </span>
                        </div>
                        <h3 className="text-base font-bold mt-1">Homework &amp; Assignments</h3>
                        <div className="text-brand-dark/60">
                          Monitor subject-wise tasks, deadlines, student submission details &amp; teacher feedback
                        </div>
                      </div>
                      <div className="w-56">
                        <MinimalSelect
                          value={parentAsgSubject}
                          onChange={setParentAsgSubject}
                          label="Filter by Subject"
                          options={subjectOptions.map((s) => ({
                            value: s,
                            label: s === 'ALL' ? 'All Subjects' : s,
                          }))}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-surface-tint px-4 py-2.5 text-[11px] text-brand-dark/75">
                      Monitoring Policy: Parents view homework status, student submissions, and teacher feedback here without submitting or modifying coursework on the student&apos;s behalf.
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        ['Total Assigned', parentAssignmentsList.length],
                        ['Pending', parentPendingAsgCount],
                        ['Overdue Alerts', overdueAlerts.length],
                        ['Submitted / Reviewed', `${submittedCount} (${reviewedCount} graded)`],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="text-lg font-extrabold font-mono mt-1">{val}</div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {filters.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setAssignmentFilter(f)}
                          className={`px-3 py-1 rounded-full font-bold border ${
                            assignmentFilter === f
                              ? 'bg-brand-dark text-white border-brand-dark'
                              : 'bg-surface-tint border-black/10 text-brand-dark/70'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Overdue Assignment Notifications */}
                  {overdueAlerts.length > 0 && (
                    <div className="bg-surface-card border border-rose-500/30 rounded-[1.5rem] p-6 space-y-3">
                      <div className="font-mono text-[10px] uppercase text-rose-700 font-bold">
                        Overdue Assignment Notifications ({overdueAlerts.length})
                      </div>
                      <div className="space-y-2">
                        {overdueAlerts.map((ov, idx) => (
                          <div key={ov.id || idx} className="rounded-2xl bg-rose-500/10 border border-rose-500/25 p-4 flex flex-wrap justify-between items-center gap-2">
                            <div>
                              <div className="font-bold text-rose-900">{ov.title}</div>
                              <div className="text-rose-800 mt-0.5">{ov.message}</div>
                            </div>
                            <span className="rounded-full bg-surface-card border border-rose-500/30 px-3 py-1 font-mono text-[10px] font-bold text-rose-700 shrink-0">
                              {ov.daysOverdue ? `${ov.daysOverdue}d Overdue` : 'Past Deadline'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Subject-Wise Assignments List */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">
                      {parentAsgSubject === 'ALL' ? 'Subject-Wise Assignments' : `${parentAsgSubject} Assignments`} ({visibleAssignments.length})
                    </h4>
                    {visibleAssignments.length === 0 ? (
                      <div className="text-brand-dark/55">
                        No homework assignments matching &ldquo;{assignmentFilter}&rdquo; for the selected subject.
                      </div>
                    ) : (
                      visibleAssignments.map((a, i) => {
                        const sub = a.studentSubmission;
                        return (
                          <div key={a._id || i} className="rounded-2xl bg-surface-tint p-5 space-y-3 border border-black/10">
                            <div className="flex flex-wrap justify-between items-start gap-2">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                    {a.subject}
                                  </span>
                                  {a.isOverdue && (
                                    <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                                      Overdue ({a.daysOverdue}d)
                                    </span>
                                  )}
                                </div>
                                <div className="font-bold text-sm">{a.title}</div>
                                <div className="font-mono text-[11px] text-brand-dark/65 flex flex-wrap gap-3">
                                  <span>Teacher: {a.teacherName || 'Subject Faculty'}</span>
                                  <span>Assigned: {a.assignedDate ? String(a.assignedDate).slice(0, 10) : '—'}</span>
                                  <span>Deadline: {a.dueDate ? String(a.dueDate).slice(0, 10) : '—'}</span>
                                  {a.totalMarks && <span>Max Marks: {a.totalMarks}</span>}
                                </div>
                              </div>
                              <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono font-bold text-brand-accent shrink-0">
                                {a.submissionStatus || 'Pending'}
                              </span>
                            </div>

                            {a.description && (
                              <div className="text-brand-dark/80 leading-relaxed">{a.description}</div>
                            )}

                            {/* Student Submission Details */}
                            <div className="rounded-xl bg-surface-card border border-black/10 p-3.5 space-y-1.5">
                              <div className="font-mono text-[10px] uppercase text-brand-dark/50 font-bold">
                                Student Submission Details
                              </div>
                              {sub || ['submitted', 'reviewed'].includes(String(a.submissionStatus || '').toLowerCase()) ? (
                                <div className="space-y-1 text-[11.5px]">
                                  <div className="flex flex-wrap gap-3 font-mono text-[11px]">
                                    <span>
                                      Submitted On: <strong>{sub?.submittedAt ? String(sub.submittedAt).slice(0, 10) : 'Recorded'}</strong>
                                    </span>
                                    {sub?.fileName && (
                                      <span>
                                        File: <strong>{sub.fileName}</strong> {sub.fileSize ? `(${sub.fileSize})` : ''}
                                      </span>
                                    )}
                                    {(sub?.marksObtained !== null && sub?.marksObtained !== undefined) || (a.marksObtained !== null && a.marksObtained !== undefined) ? (
                                      <span>
                                        Score: <strong>{sub?.marksObtained ?? a.marksObtained}/{a.totalMarks || 25}</strong>
                                      </span>
                                    ) : null}
                                  </div>
                                  {sub?.notes && <div className="text-brand-dark/75">Student Note: {sub.notes}</div>}
                                </div>
                              ) : (
                                <div className="text-brand-dark/60">
                                  No student submission uploaded yet.
                                </div>
                              )}
                            </div>

                            {/* Teacher Feedback */}
                            {a.teacherFeedback && (
                              <div className="rounded-xl bg-surface-card border border-black/10 p-3.5 space-y-1">
                                <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                  Teacher Feedback
                                </div>
                                <div className="text-brand-dark/80 font-medium">{a.teacherFeedback}</div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 7. Timetable — View the child's class timetable */}
            {activeTab === 'timetable' && (() => {
              const ttDays = Array.isArray(childBundle.timetable) ? childBundle.timetable : [];
              const activeDayObj = ttDays.find((d) => d.day === selectedDay) || ttDays[0] || { day: selectedDay, periods: [] };
              const ttAnnouncements = Array.isArray(childBundle.timetableAnnouncements) ? childBundle.timetableAnnouncements : [];
              const relevantExamSchedule = Array.isArray(parentExamSchedule) ? parentExamSchedule : [];

              return (
                <div className="space-y-4 text-xs">
                  {ttAnnouncements.length > 0 && (
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-2.5">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                        Special Timetable Announcements
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {ttAnnouncements.map((ann, idx) => (
                          <div key={ann.id || idx} className="rounded-2xl bg-surface-tint p-3.5 space-y-1">
                            <div className="font-bold">{ann.title}</div>
                            <div className="text-brand-dark/70">{ann.message}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Timetable ({wardClassLabel} • {wardSec})</h3>
                        <div className="text-brand-dark/60">
                          Daily class schedule, weekly timetable, period timings, subject &amp; teacher assignments
                        </div>
                      </div>
                      <div className="inline-flex rounded-full bg-surface-tint p-1 border border-black/10">
                        {[
                          ['daily', 'Daily Class Schedule'],
                          ['weekly', 'Weekly Timetable'],
                        ].map(([mode, lbl]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setTimetableMode(mode)}
                            className={`px-3.5 py-1 rounded-full font-bold ${
                              timetableMode === mode ? 'bg-brand-dark text-white' : 'text-brand-dark/70'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {ttDays.length === 0 ? (
                      <div className="text-brand-dark/55">No timetable slots published yet.</div>
                    ) : timetableMode === 'daily' ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-1.5">
                          {ttDays.map((d) => (
                            <button
                              key={d.day}
                              type="button"
                              onClick={() => setSelectedDay(d.day)}
                              className={`px-3 py-1.5 rounded-full font-semibold ${
                                selectedDay === d.day ? 'bg-brand-dark text-white' : 'bg-surface-tint text-brand-dark/70'
                              }`}
                            >
                              {d.day}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {(activeDayObj.periods || []).map((p, idx) => (
                            <div key={idx} className="rounded-2xl bg-surface-tint p-4 flex justify-between items-center gap-2">
                              <div>
                                <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                  Period {p.period} • {p.time || 'Scheduled Timing'}
                                </div>
                                <div className="font-bold text-sm mt-0.5">{p.subject}</div>
                                <div className="text-brand-dark/65">Teacher: {p.teacher}</div>
                              </div>
                              <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-1 font-mono text-[10px] font-bold shrink-0">
                                {p.room}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {ttDays.map((d) => (
                          <div key={d.day} className="rounded-2xl bg-surface-tint p-4 space-y-2.5">
                            <div className="font-bold text-sm border-b border-black/10 pb-1.5">{d.day}</div>
                            <div className="space-y-2">
                              {(d.periods || []).map((p, i) => (
                                <div key={i} className="rounded-xl bg-surface-card border border-black/10 px-3 py-2 space-y-0.5 text-[11px]">
                                  <div className="flex justify-between items-center gap-2">
                                    <span className="font-mono text-[10px] font-bold text-brand-accent">
                                      P{p.period} • {p.time || 'Period'}
                                    </span>
                                    <span className="font-mono text-[10px] text-brand-dark/60 shrink-0">{p.room}</span>
                                  </div>
                                  <div className="font-bold">{p.subject}</div>
                                  <div className="text-brand-dark/65">Teacher: {p.teacher}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Examination Timetable, where relevant */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Examination Timetable ({wardClassLabel})</h4>
                        <div className="text-brand-dark/60">
                          Upcoming assessment dates, exam timings &amp; hall allocation
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('examinations')}
                        className="font-bold text-brand-accent"
                      >
                        Examinations &amp; Results →
                      </button>
                    </div>
                    {relevantExamSchedule.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                        No upcoming examination schedule currently published for {wardClassLabel}.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {relevantExamSchedule.map((ex, idx) => (
                          <div key={ex.id || idx} className="rounded-2xl bg-surface-tint p-4 flex justify-between items-center gap-2">
                            <div>
                              <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                {ex.examName || 'Scheduled Examination'}
                              </div>
                              <div className="font-bold text-sm mt-0.5">{ex.subject}</div>
                              <div className="text-brand-dark/65">
                                {ex.session || 'Morning Session'} • {ex.room || 'Exam Hall'}
                              </div>
                            </div>
                            <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono font-bold shrink-0">
                              {String(ex.examDate || ex.startDate || '').slice(0, 10)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 8. Examinations & Results — View examination schedules, marks and report cards */}
            {activeTab === 'examinations' && (() => {
              const upcomingExamsList = Array.isArray(childBundle.upcomingExams) ? childBundle.upcomingExams : [];
              const previousResultsList = parentResultsList.length > 1 ? parentResultsList.slice(1) : [];
              const latestResult = parentResultsList[0] || null;

              const downloadExamResult = (resItem) => {
                const examTitle = resItem.term || resItem.examName || 'Examination Result';
                const subjectLines = Array.isArray(resItem.subjects)
                  ? resItem.subjects.map(
                      (s) => `- ${s.subject}: ${s.score}/${s.maxScore || 100} (Grade ${s.grade || 'A'})${s.remarks ? ` — ${s.remarks}` : ''}`
                    )
                  : [];
                downloadTextArtifact(
                  `${String(examTitle).replace(/[^a-z0-9]+/gi, '_').toLowerCase()}_result.txt`,
                  `Sri Vidya EM High School — Official Result (${examTitle})`,
                  [
                    `Student: ${wardName}`,
                    `Admission No: ${wardAdm}`,
                    `Class & Section: ${wardClassLabel} (${wardSec}) • Roll No: ${wardRoll}`,
                    `Academic Year: ${resItem.academicYear || '2026-2027'}`,
                    `Published Date: ${resItem.publishedDate || 'Verified'}`,
                    `Overall Standing: ${resItem.overallPercentage || resItem.grade || 'Published'}${resItem.gpa ? ` (GPA ${resItem.gpa})` : ''}`,
                    '',
                    'Subject-Wise Marks:',
                    ...subjectLines,
                    '',
                    `Teacher Remarks: ${resItem.teacherRemarks || 'Evaluated by authorised school faculty.'}`,
                  ]
                );
                setFeedback(`Downloaded official result: ${examTitle}`);
              };

              const renderResultCard = (r, idx, badgeLabel) => (
                <div key={r._id || r.id || idx} className="rounded-2xl bg-surface-tint p-5 space-y-3 border border-black/10">
                  <div className="flex flex-wrap justify-between items-center gap-2 border-b border-black/10 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                          {badgeLabel}
                        </span>
                        {r.grade && (
                          <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            Grade {r.grade}
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-sm mt-0.5">{r.term || r.examName || 'Published Report Card'}</div>
                      <div className="font-mono text-[11px] text-brand-dark/60">
                        {r.academicYear || '2026-2027'} {r.publishedDate ? `• Published ${r.publishedDate}` : ''}
                        {r.rankInClass ? ` • ${r.rankInClass}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-mono font-bold">
                        Overall: {r.overallPercentage || r.grade || r.marksObtained}
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadExamResult(r)}
                        className="rounded-full bg-brand-dark text-white px-3.5 py-1.5 font-bold text-[11px]"
                      >
                        Download Result
                      </button>
                    </div>
                  </div>
                  {Array.isArray(r.subjects) && r.subjects.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {r.subjects.map((sub, si) => (
                        <div key={si} className="rounded-xl bg-surface-card border border-black/10 p-3 flex justify-between items-center gap-2">
                          <div>
                            <div className="font-bold">{sub.subject}</div>
                            {sub.remarks && <div className="text-[11px] text-brand-dark/60">{sub.remarks}</div>}
                          </div>
                          <div className="font-mono font-bold shrink-0">
                            {sub.score}/{sub.maxScore || 100} ({sub.grade || 'A'})
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {r.teacherRemarks && (
                    <div className="rounded-xl bg-surface-card border border-black/10 p-3.5 space-y-1">
                      <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">Teacher Remarks</div>
                      <div className="text-brand-dark/80">{r.teacherRemarks}</div>
                    </div>
                  )}
                </div>
              );

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Examinations &amp; Results</h3>
                        <div className="text-brand-dark/60">
                          Upcoming examinations, schedules, published report cards, subject marks, previous results &amp; downloadable scorecards
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <div className="inline-flex rounded-full bg-surface-tint p-1 border border-black/10">
                          {[
                            ['reports', 'Published Report Cards'],
                            ['schedule', 'Upcoming & Schedules'],
                            ['history', 'Previous Examination Results'],
                          ].map(([k, lbl]) => (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setResultsTab(k)}
                              className={`px-3.5 py-1 rounded-full font-bold ${
                                resultsTab === k ? 'bg-brand-dark text-white' : 'text-brand-dark/70'
                              }`}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                        <button type="button" onClick={() => window.print()} className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold">
                          Print Report Card
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-surface-tint px-4 py-3 text-[11.5px] text-brand-dark/75">
                      {childBundle.statutoryResultNotice || 'Only official marks and report cards published by authorised school personnel are displayed here.'}
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        ['Upcoming Examinations', upcomingExamsList.length],
                        ['Published Report Cards', parentResultsList.length],
                        ['Previous Results', previousResultsList.length],
                        ['Latest Overall', latestResult?.overallPercentage || latestResult?.grade || 'Pending'],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="text-lg font-extrabold font-mono mt-1">{val}</div>
                        </div>
                      ))}
                    </div>

                    {resultsTab === 'schedule' ? (
                      <div className="space-y-4">
                        <div className="space-y-2.5">
                          <h4 className="text-sm font-bold">Upcoming Examinations</h4>
                          {upcomingExamsList.length === 0 ? (
                            <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                              No upcoming examinations announced right now.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {upcomingExamsList.map((ux, idx) => (
                                <div key={ux.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-1">
                                  <div className="flex justify-between items-center gap-2">
                                    <span className="font-bold text-sm">{ux.examName}</span>
                                    <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                      {ux.status || 'UPCOMING'}
                                    </span>
                                  </div>
                                  <div className="font-mono text-[11px] text-brand-dark/65">
                                    {ux.examType || 'Assessment'} • {ux.academicYear}
                                    {ux.startDate ? ` • Starts ${ux.startDate}` : ''}
                                    {ux.endDate && ux.endDate !== ux.startDate ? ` to ${ux.endDate}` : ''}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2.5">
                          <h4 className="text-sm font-bold">Examination Schedules ({wardClassLabel})</h4>
                          {parentExamSchedule.length === 0 ? (
                            <div className="text-brand-dark/55">No subject-wise examination datesheet published yet.</div>
                          ) : (
                            <div className="space-y-2.5">
                              {parentExamSchedule.map((ex, i) => (
                                <div key={ex.id || i} className="rounded-2xl bg-surface-tint p-4 flex flex-wrap justify-between items-center gap-2">
                                  <div>
                                    <div className="font-bold text-sm">{ex.subject} — {ex.examName}</div>
                                    <div className="text-brand-dark/65">{ex.session || 'Morning Session'} • {ex.room || 'Exam Hall'}</div>
                                  </div>
                                  <span className="font-mono font-bold text-brand-accent">{String(ex.examDate || ex.startDate || '').slice(0, 10)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : resultsTab === 'history' ? (
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold">Previous Examination Results</h4>
                        {parentResultsList.length === 0 ? (
                          <div className="text-brand-dark/55">No published previous examination results on file yet.</div>
                        ) : (
                          (previousResultsList.length > 0 ? previousResultsList : parentResultsList).map((r, idx) =>
                            renderResultCard(r, idx, 'Previous Examination Result')
                          )
                        )}
                      </div>
                    ) : parentResultsList.length === 0 ? (
                      <div className="text-brand-dark/55">No officially published exam results available yet.</div>
                    ) : (
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold">Published Report Cards</h4>
                        {parentResultsList.map((r, idx) =>
                          renderResultCard(r, idx, idx === 0 ? 'Latest Published Report Card' : 'Published Report Card')
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 9. Study Materials — Access learning resources shared by teachers */}
            {activeTab === 'study-materials' && (() => {
              const allMaterials = Array.isArray(childBundle.materials) ? childBundle.materials : [];
              const folderMap = new Map();
              for (const m of allMaterials) {
                const sub = m.subject || 'General';
                if (!folderMap.has(sub)) {
                  folderMap.set(sub, { subject: sub, items: [], chapters: new Set(), teachers: new Set() });
                }
                const entry = folderMap.get(sub);
                entry.items.push(m);
                if (m.chapter) entry.chapters.add(m.chapter);
                if (m.uploadedBy) entry.teachers.add(m.uploadedBy);
              }
              const subjectFolders = Array.from(folderMap.values());

              const chapterOptions = [
                'ALL',
                ...Array.from(
                  new Set(
                    allMaterials
                      .filter((m) => materialSubject === 'ALL' || m.subject === materialSubject)
                      .map((m) => m.chapter)
                      .filter(Boolean)
                  )
                ),
              ];

              const visibleMats = allMaterials.filter((m) => {
                const matchSubj = materialSubject === 'ALL' || m.subject === materialSubject;
                const matchChapter = parentMatChapter === 'ALL' || m.chapter === parentMatChapter;
                const matchType =
                  materialTypeFilter === 'ALL' ||
                  m.resourceCategory === materialTypeFilter ||
                  (materialTypeFilter === 'PDF' && String(m.fileType || '').toUpperCase() === 'PDF');
                return matchSubj && matchChapter && matchType;
              });

              const categoryLabel = (cat) => {
                if (cat === 'NOTES') return 'Subject Notes';
                if (cat === 'PDF') return 'PDF Files';
                if (cat === 'WORKSHEET') return 'Worksheets';
                if (cat === 'PRESENTATION') return 'Presentations';
                return 'All Resources';
              };

              return (
                <div className="space-y-4 text-xs">
                  {/* Subject-Wise Study Folders */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Study Materials &amp; Subject Folders</h3>
                        <div className="text-brand-dark/60">
                          Understand your child&apos;s subject-wise notes, chapter resources, PDF files, worksheets &amp; teacher presentations
                        </div>
                      </div>
                      {(materialSubject !== 'ALL' || parentMatChapter !== 'ALL' || materialTypeFilter !== 'ALL') && (
                        <button
                          type="button"
                          onClick={() => {
                            setMaterialSubject('ALL');
                            setParentMatChapter('ALL');
                            setMaterialTypeFilter('ALL');
                          }}
                          className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-1.5 font-bold"
                        >
                          Reset Filters ({allMaterials.length})
                        </button>
                      )}
                    </div>

                    {subjectFolders.length === 0 ? (
                      <div className="text-brand-dark/55">No subject folders shared yet.</div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {subjectFolders.map((folder) => {
                          const isFolderActive = materialSubject === folder.subject;
                          return (
                            <button
                              key={folder.subject}
                              type="button"
                              onClick={() => {
                                setMaterialSubject(isFolderActive ? 'ALL' : folder.subject);
                                setParentMatChapter('ALL');
                              }}
                              className={`rounded-2xl p-4 text-left border transition-colors space-y-1.5 bg-surface-tint text-brand-dark ${
                                isFolderActive
                                  ? 'border-brand-accent ring-1 ring-brand-accent/25'
                                  : 'border-black/10 hover:border-black/25'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[10px] uppercase font-bold text-brand-accent">Subject Folder</span>
                                <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                  {folder.items.length} files
                                </span>
                              </div>
                              <div className="font-bold text-sm truncate">{folder.subject}</div>
                              <div className="text-[11px] text-brand-dark/65 truncate">
                                {folder.chapters.size} Chapters • {Array.from(folder.teachers).join(', ') || 'Faculty'}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Chapter-Wise Filter + Resource Type Filter + Resource Cards */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1.5">
                        {['ALL', 'NOTES', 'PDF', 'WORKSHEET', 'PRESENTATION'].map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setMaterialTypeFilter(t)}
                            className={`px-3 py-1.5 rounded-full font-bold border ${
                              materialTypeFilter === t
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint border-black/10 text-brand-dark/70'
                            }`}
                          >
                            {categoryLabel(t)}
                          </button>
                        ))}
                      </div>
                      <div className="w-64">
                        <MinimalSelect
                          value={parentMatChapter}
                          onChange={setParentMatChapter}
                          label="Chapter-Wise Filter"
                          options={chapterOptions.map((c) => ({
                            value: c,
                            label: c === 'ALL' ? 'All Chapters' : c,
                          }))}
                        />
                      </div>
                    </div>

                    {visibleMats.length === 0 ? (
                      <div className="text-brand-dark/55">No teacher-shared study resources match the selected filters.</div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {visibleMats.map((m, idx) => (
                          <div key={m.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-2 border border-black/10">
                            <div className="flex justify-between items-start gap-2">
                              <div>
                                <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                  {m.subject} • {categoryLabel(m.resourceCategory || 'NOTES')} • {m.fileType || 'PDF'}
                                </div>
                                <div className="font-bold text-sm mt-0.5">{m.title}</div>
                                {m.chapter && (
                                  <div className="font-mono text-[10.5px] text-brand-dark/65 mt-0.5">
                                    Chapter: {m.chapter}
                                  </div>
                                )}
                              </div>
                              <span className="font-mono text-[10px] text-brand-dark/60 shrink-0">{m.fileSize}</span>
                            </div>
                            <div className="text-brand-dark/75">{m.summary}</div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <span className="font-mono text-[10.5px] text-brand-dark/60">
                                Shared by: {m.uploadedBy} {m.uploadedAt ? `• ${m.uploadedAt}` : ''}
                              </span>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPreviewMaterial(m)}
                                  className="rounded-full bg-surface-card border border-black/15 px-3 py-1 font-bold"
                                >
                                  View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    downloadTextArtifact(
                                      `${String(m.title || 'study-material').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.txt`,
                                      m.title,
                                      [
                                        `Subject: ${m.subject}`,
                                        `Chapter: ${m.chapter || 'General'}`,
                                        `Type: ${categoryLabel(m.resourceCategory || 'NOTES')} (${m.fileType || 'PDF'})`,
                                        `Shared By: ${m.uploadedBy || 'Faculty'}`,
                                        '',
                                        m.summary || '',
                                      ]
                                    );
                                    setFeedback(`Downloaded resource: ${m.title}`);
                                  }}
                                  className="rounded-full bg-brand-dark text-white px-3.5 py-1 font-bold"
                                >
                                  Download
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 10. Fee Overview — View fee structure, dues and payment status */}
            {activeTab === 'fees' && (() => {
              const feeStatusLabel =
                parentFeeDoc?.status ||
                childBundle.feeSummary?.status ||
                (Number(parentFeeDue) > 0 ? 'PENDING' : 'PAID');
              const breakdownRows = Array.isArray(parentFeeDoc?.breakdown) && parentFeeDoc.breakdown.length > 0
                ? parentFeeDoc.breakdown
                : parentFeeDoc?.heads && typeof parentFeeDoc.heads === 'object'
                ? Object.entries(parentFeeDoc.heads)
                    .filter(([, amt]) => Number(amt) > 0)
                    .map(([k, amt]) => ({ item: k.replace(/([A-Z])/g, ' $1').trim(), amount: amt }))
                : [];
              const dueRows = Array.isArray(childBundle.upcomingDueDates) ? childBundle.upcomingDueDates : [];
              const payInstructions = childBundle.paymentInstructions || {
                acceptedModes: ['UPI / NetBanking', 'NEFT / Bank Transfer', 'School Accounts Counter (Mon – Sat)'],
                referenceNote: `Always quote Admission Number (${wardAdm}) and Student Name in transaction remarks.`,
                officeHours: '09:00 AM – 04:00 PM (Monday – Saturday)',
                accountsContact: '+91 93985 78584 • accounts@srividyaschools.in',
                receiptPolicy: 'Verified digital receipts appear under Payment History & Receipts once reconciled.',
              };

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold">Fee Overview</h3>
                          <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            Payment Status: {feeStatusLabel}
                          </span>
                        </div>
                        <div className="text-brand-dark/60 mt-0.5">
                          Total applicable fees, paid amount, pending balance, upcoming due dates &amp; fee category breakdown
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setActiveTab('receipts')} className="rounded-full bg-surface-tint border border-black/15 px-4 py-1.5 font-bold">
                          Payment History &amp; Receipts →
                        </button>
                        <button type="button" onClick={() => window.print()} className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold">
                          Print Fee Statement
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        ['Total Applicable Fees', formatCurrencyInr(parentFeeTotal)],
                        ['Paid Amount', formatCurrencyInr(parentFeePaid)],
                        ['Pending Amount', formatCurrencyInr(parentFeeDue)],
                        ['Payment Status', feeStatusLabel],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="text-base font-extrabold font-mono mt-1">{val}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Fee Category Breakdown + Upcoming Due Dates */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                      <h4 className="text-sm font-bold">
                        Fee Category Breakdown ({parentFeeDoc?.academicYear || '2026-2027'})
                      </h4>
                      {breakdownRows.length === 0 ? (
                        <div className="text-brand-dark/55">No itemized fee categories recorded.</div>
                      ) : (
                        <div className="space-y-2.5">
                          {breakdownRows.map((b, i) => {
                            const pct = parentFeeTotal > 0 ? Math.round((Number(b.amount || 0) / Number(parentFeeTotal)) * 100) : 0;
                            return (
                              <div key={i} className="rounded-2xl bg-surface-tint p-4 space-y-2">
                                <div className="flex justify-between items-center gap-2">
                                  <span className="font-bold">{b.item || b.head || 'Fee Category'}</span>
                                  <span className="font-mono font-bold">
                                    {formatCurrencyInr(b.amount || 0)} {pct > 0 ? `(${pct}%)` : ''}
                                  </span>
                                </div>
                                {pct > 0 && (
                                  <div className="h-1.5 rounded-full bg-black/10 overflow-hidden">
                                    <div className="h-full rounded-full bg-brand-dark" style={{ width: `${Math.min(100, pct)}%` }} />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                      <h4 className="text-sm font-bold">Upcoming Due Dates &amp; Installments</h4>
                      {dueRows.length === 0 ? (
                        <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/65">
                          Next Due Date: {parentFeeDoc?.dueDate ? String(parentFeeDoc.dueDate).slice(0, 10) : 'No upcoming due dates'}
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {dueRows.map((dr, idx) => (
                            <div key={dr.id || idx} className="rounded-2xl bg-surface-tint p-4 flex flex-wrap justify-between items-center gap-2">
                              <div>
                                <div className="font-bold">{dr.label || `Installment ${idx + 1}`}</div>
                                <div className="font-mono text-[10.5px] text-brand-dark/60 mt-0.5">
                                  Due Date: {dr.dueDate ? String(dr.dueDate).slice(0, 10) : 'Scheduled'}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 font-mono">
                                <span className="font-bold">{formatCurrencyInr(dr.amount || 0)}</span>
                                <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 text-[10px] font-bold">
                                  {dr.status === 'UPCOMING_DUE' ? 'Upcoming Due' : dr.status || 'Scheduled'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payment Instructions */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                      Payment Instructions
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-surface-tint p-4 space-y-1.5">
                        <div className="font-bold">Authorised Payment Channels</div>
                        <ul className="space-y-1 text-brand-dark/75">
                          {(payInstructions.acceptedModes || []).map((mode, idx) => (
                            <li key={idx}>• {mode}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4 space-y-1.5">
                        <div className="font-bold">Reference &amp; Office Support</div>
                        <div className="text-brand-dark/75">{payInstructions.referenceNote}</div>
                        <div className="font-mono text-[11px] text-brand-dark/65">
                          Hours: {payInstructions.officeHours}
                        </div>
                        <div className="font-mono text-[11px] text-brand-dark/65">
                          Accounts Desk: {payInstructions.accountsContact}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint px-4 py-2.5 text-[11px] text-brand-dark/70">
                      {payInstructions.receiptPolicy}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 11. Payment History & Receipts — View payments and download receipts */}
            {activeTab === 'receipts' && (() => {
              const allTransactions =
                Array.isArray(childBundle.paymentTransactions) && childBundle.paymentTransactions.length > 0
                  ? childBundle.paymentTransactions
                  : parentReceiptsList.map((r) => ({ ...r, status: r.status || 'SUCCESS', receiptAvailable: true }));
              const onlineCfg = childBundle.onlinePaymentConfig || {
                enabled: false,
                provider: 'Razorpay Enterprise Payment Gateway',
                verificationPolicy:
                  'Payment status updates and receipts are generated strictly after server-side confirmation via /api/v1/payments/verify.',
              };

              const successTxns = allTransactions.filter((t) => String(t.status || '').toUpperCase() === 'SUCCESS');
              const pendingTxns = allTransactions.filter((t) => ['PENDING', 'CREATED'].includes(String(t.status || '').toUpperCase()));
              const failedTxns = allTransactions.filter((t) => String(t.status || '').toUpperCase() === 'FAILED');
              const totalVerifiedPaid = successTxns.reduce((sum, t) => sum + Number(t.amountPaid || t.amount || 0), 0);

              const visibleTxns = allTransactions.filter((t) => {
                const st = String(t.status || 'SUCCESS').toUpperCase();
                if (parentTxnFilter === 'ALL') return true;
                if (parentTxnFilter === 'PENDING') return st === 'PENDING' || st === 'CREATED';
                return st === parentTxnFilter;
              });

              const statusBadgeStyle = (st) => {
                const up = String(st || '').toUpperCase();
                if (up === 'SUCCESS') return 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800';
                if (up === 'FAILED') return 'bg-rose-500/15 border-rose-500/30 text-rose-700';
                return 'bg-amber-500/15 border-amber-500/30 text-amber-800';
              };

              const statusLabel = (st) => {
                const up = String(st || '').toUpperCase();
                if (up === 'SUCCESS') return 'Completed';
                if (up === 'FAILED') return 'Failed';
                if (up === 'REFUNDED') return 'Refunded';
                return 'Pending Verification';
              };

              const handleInitiateOnlinePayment = async () => {
                if (!parentFeeDoc?._id || Number(parentFeeDue) <= 0 || !onlineCfg.enabled) return;
                if (typeof window.Razorpay !== 'function') {
                  setFeedback('Verified payment gateway script not loaded in this browser session. Please pay via School Accounts Desk.');
                  return;
                }
                setParentPayingOnline(true);
                try {
                  const orderRes = await api.createFeePaymentOrder({
                    feeId: parentFeeDoc._id,
                    amount: Number(parentFeeDue),
                    paymentMethod: 'UPI',
                    notes: `Parent Portal payment for ${wardName} (${wardAdm})`,
                  });
                  const ord = orderRes?.data || {};
                  const rzp = new window.Razorpay({
                    key: ord.gatewayKeyId,
                    amount: Math.round(Number(ord.amount || parentFeeDue) * 100),
                    currency: ord.currency || 'INR',
                    name: 'Sri Vidya EM High School',
                    description: `Fee Payment (${wardAdm})`,
                    order_id: ord.orderId,
                    handler: async (response) => {
                      try {
                        await api.verifyFeePaymentOrder({
                          orderId: response.razorpay_order_id,
                          paymentId: response.razorpay_payment_id,
                          signature: response.razorpay_signature,
                        });
                        setFeedback('Payment confirmed on server and official receipt generated.');
                        setSelectedChildId((id) => id);
                        const [feeFresh, recFresh] = await Promise.all([
                          api.getParentChildFees(selectedChildId),
                          api.getParentChildReceipts(selectedChildId),
                        ]);
                        setChildBundle((prev) => ({
                          ...prev,
                          fees: feeFresh?.data?.fees || (feeFresh?.data?.fee ? [feeFresh.data.fee] : prev.fees),
                          feeSummary: feeFresh?.data?.summary || prev.feeSummary,
                          receipts: recFresh?.data?.receipts || prev.receipts,
                          paymentTransactions: recFresh?.data?.transactions || prev.paymentTransactions,
                        }));
                      } catch (verErr) {
                        setFeedback(verErr.message || 'Server-side payment verification failed. Status remains unconfirmed.');
                      }
                    },
                    modal: {
                      ondismiss: () => setFeedback('Online payment window closed before completion.'),
                    },
                  });
                  rzp.open();
                } catch (err) {
                  setFeedback(err.message || 'Unable to initiate verified payment order.');
                } finally {
                  setParentPayingOnline(false);
                }
              };

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Payment History &amp; Receipts</h3>
                        <div className="text-brand-dark/60">
                          Previous payment records, transaction references, pending/failed statuses &amp; official receipt downloads
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {onlineCfg.enabled && Number(parentFeeDue) > 0 && (
                          <button
                            type="button"
                            disabled={parentPayingOnline}
                            onClick={handleInitiateOnlinePayment}
                            className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold disabled:opacity-50"
                          >
                            {parentPayingOnline ? 'Connecting Gateway...' : `Pay Online (${formatCurrencyInr(parentFeeDue)})`}
                          </button>
                        )}
                        <button type="button" onClick={() => window.print()} className="rounded-full bg-surface-tint border border-black/15 px-4 py-1.5 font-bold">
                          Print Statement
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-surface-tint px-4 py-3 text-[11px] text-brand-dark/75 flex flex-wrap justify-between items-center gap-2">
                      <span>
                        <strong>{onlineCfg.provider}</strong>: {onlineCfg.verificationPolicy}
                      </span>
                      <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                        {onlineCfg.enabled ? 'Online Gateway Active' : 'Server-Verified Ledger Mode'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        ['Completed Receipts', successTxns.length],
                        ['Total Verified Paid', formatCurrencyInr(totalVerifiedPaid)],
                        ['Pending Transactions', pendingTxns.length],
                        ['Failed Transactions', failedTxns.length],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="text-lg font-extrabold font-mono mt-1">{val}</div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ['ALL', 'All Transactions'],
                        ['SUCCESS', 'Completed'],
                        ['PENDING', 'Pending'],
                        ['FAILED', 'Failed'],
                      ].map(([key, lbl]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setParentTxnFilter(key)}
                          className={`px-3 py-1 rounded-full font-bold border ${
                            parentTxnFilter === key
                              ? 'bg-brand-dark text-white border-brand-dark'
                              : 'bg-surface-tint border-black/10 text-brand-dark/70'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <h4 className="text-sm font-bold">Previous Payment Records ({visibleTxns.length})</h4>
                    {visibleTxns.length === 0 ? (
                      <div className="text-brand-dark/55">No payment transactions matching the selected status filter.</div>
                    ) : (
                      <div className="space-y-2.5">
                        {visibleTxns.map((rc, i) => {
                          const stUpper = String(rc.status || 'SUCCESS').toUpperCase();
                          const isConfirmedSuccess = stUpper === 'SUCCESS';
                          const displayAmount = isConfirmedSuccess ? rc.amountPaid || rc.amount || 0 : rc.attemptedAmount || rc.amount || 0;
                          return (
                            <div key={rc.id || rc.receiptNumber || i} className="rounded-2xl bg-surface-tint p-4 flex flex-wrap items-center justify-between gap-3 border border-black/10">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm font-mono">
                                    {rc.receiptNumber || rc.transactionReference || rc.transactionId || 'Transaction'}
                                  </span>
                                  <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${statusBadgeStyle(stUpper)}`}>
                                    {statusLabel(stUpper)}
                                  </span>
                                </div>
                                <div className="text-brand-dark/70 font-mono text-[11px] flex flex-wrap gap-3">
                                  <span>Date: {rc.paymentDate || (rc.date ? String(rc.date).slice(0, 10) : '—')}</span>
                                  <span>Ref: {rc.transactionReference || rc.transactionId || '—'}</span>
                                  <span>Method: {rc.paymentMethod || 'UPI'}</span>
                                  <span>{rc.verifiedBy || 'Finance Office'}</span>
                                </div>
                                {rc.failureReason && !isConfirmedSuccess && (
                                  <div className="text-rose-700 font-medium text-[11px]">{rc.failureReason}</div>
                                )}
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <div className="text-right">
                                  <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">
                                    {isConfirmedSuccess ? 'Amount Paid' : 'Attempted Amount'}
                                  </div>
                                  <div className="font-mono font-extrabold text-sm">{formatCurrencyInr(displayAmount)}</div>
                                </div>
                                {isConfirmedSuccess ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      downloadTextArtifact(
                                        `${rc.receiptNumber || 'fee-receipt'}.txt`,
                                        `Sri Vidya EM High School — Fee Receipt (${rc.receiptNumber || rc.transactionId})`,
                                        [
                                          `Student: ${rc.studentName || wardName}`,
                                          `Admission No: ${rc.admissionNo || wardAdm}`,
                                          `Class: ${rc.classSection || wardClassLabel}`,
                                          `Transaction Reference: ${rc.transactionReference || rc.transactionId || '—'}`,
                                          `Payment Date: ${rc.paymentDate || (rc.date ? String(rc.date).slice(0, 10) : '—')}`,
                                          `Payment Method: ${rc.paymentMethod || 'UPI'}`,
                                          `Amount Paid: ${formatCurrencyInr(rc.amountPaid || rc.amount || 0)}`,
                                          `Status: ${statusLabel(stUpper)}`,
                                          `Verified By: ${rc.verifiedBy || 'Finance Office'}`,
                                        ]
                                      );
                                      setFeedback(`Downloaded fee receipt: ${rc.receiptNumber || rc.transactionId}`);
                                    }}
                                    className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold"
                                  >
                                    Download Receipt
                                  </button>
                                ) : (
                                  <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1.5 font-mono text-[10px] font-bold text-brand-dark/60">
                                    No Receipt ({stUpper})
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 12. School Notices — Receive official announcements and circulars */}
            {activeTab === 'notices' && (() => {
              const noticeCats = [
                'ALL',
                'General',
                'Holidays',
                'Examinations',
                'Fees',
                'PTM',
                'Academic Instructions',
                'Emergency',
              ];
              const unreadTotal = parentNoticesList.filter((n) => !isParentNoticeRead(n)).length;
              const readTotal = parentNoticesList.length - unreadTotal;

              const filteredNotices = parentNoticesList.filter((n) => {
                const cat = String(n.category || n.type || 'General').toLowerCase();
                const matchCat = noticeCategory === 'ALL' || cat === noticeCategory.toLowerCase() || cat.includes(noticeCategory.toLowerCase());
                const isReadFlag = isParentNoticeRead(n);
                const matchRead =
                  parentNoticeReadFilter === 'ALL' ||
                  (parentNoticeReadFilter === 'UNREAD' && !isReadFlag) ||
                  (parentNoticeReadFilter === 'READ' && isReadFlag);
                const q = noticeQuery.trim().toLowerCase();
                const matchQ = !q || `${n.title || ''} ${n.message || ''}`.toLowerCase().includes(q);
                return matchCat && matchRead && matchQ;
              });

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold">School Notices</h3>
                          <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            {unreadTotal} Unread • {readTotal} Read
                          </span>
                        </div>
                        <div className="text-brand-dark/60 mt-0.5">
                          General circulars, holiday announcements, examinations, fee reminders, PTM notices, academic instructions &amp; emergency alerts
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={noticeQuery}
                          onChange={(e) => setNoticeQuery(e.target.value)}
                          placeholder="Search circulars..."
                          className="rounded-full bg-surface-tint border border-black/10 px-4 py-1.5 outline-none w-52"
                        />
                        {unreadTotal > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              markAllParentNoticesRead(parentNoticesList);
                              setFeedback('All school notices marked as read.');
                            }}
                            className="rounded-full bg-brand-dark text-white px-3.5 py-1.5 font-bold"
                          >
                            Mark All Read
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1.5">
                        {noticeCats.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setNoticeCategory(cat)}
                            className={`px-3 py-1 rounded-full font-bold border ${
                              noticeCategory === cat
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint border-black/10 text-brand-dark/70'
                            }`}
                          >
                            {cat === 'ALL' ? 'All Categories' : cat}
                          </button>
                        ))}
                      </div>
                      <div className="inline-flex rounded-full bg-surface-tint p-1 border border-black/10">
                        {[
                          ['ALL', 'All'],
                          ['UNREAD', `Unread (${unreadTotal})`],
                          ['READ', `Read (${readTotal})`],
                        ].map(([rk, lbl]) => (
                          <button
                            key={rk}
                            type="button"
                            onClick={() => setParentNoticeReadFilter(rk)}
                            className={`px-3 py-1 rounded-full font-bold ${
                              parentNoticeReadFilter === rk ? 'bg-brand-dark text-white' : 'text-brand-dark/70'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    {filteredNotices.length === 0 ? (
                      <div className="text-brand-dark/55">No school notices matching the selected category or status filter.</div>
                    ) : (
                      filteredNotices.map((n, i) => {
                        const isReadFlag = isParentNoticeRead(n);
                        const isEmergency = String(n.category || '').toLowerCase() === 'emergency';
                        const pubDate = n.publishedDate || (n.createdAt ? String(n.createdAt).slice(0, 10) : 'Verified');
                        return (
                          <div
                            key={n._id || i}
                            className={`rounded-2xl p-4 space-y-2 border ${
                              isEmergency
                                ? 'bg-rose-500/10 border-rose-500/30'
                                : !isReadFlag
                                ? 'bg-surface-tint border-brand-accent/40'
                                : 'bg-surface-tint border-black/10'
                            }`}
                          >
                            <div className="flex flex-wrap justify-between items-start gap-2">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold border ${
                                      isEmergency
                                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-700'
                                        : 'bg-surface-card border-black/10 text-brand-dark'
                                    }`}
                                  >
                                    {n.category || n.type || 'General'}
                                  </span>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                      isReadFlag
                                        ? 'bg-surface-card border border-black/10 text-brand-dark/60'
                                        : 'bg-brand-dark text-white'
                                    }`}
                                  >
                                    {isReadFlag ? 'Read' : 'Unread'}
                                  </span>
                                  <span className="font-mono text-[10.5px] text-brand-dark/60">
                                    Published: {pubDate}
                                  </span>
                                </div>
                                <div className="font-bold text-sm">{n.title}</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setParentNoticeReadStatus(n, !isReadFlag)}
                                className="rounded-full bg-surface-card border border-black/15 px-3 py-1 font-bold text-[11px] shrink-0"
                              >
                                {isReadFlag ? 'Mark Unread' : 'Mark as Read'}
                              </button>
                            </div>
                            <div className="text-brand-dark/80 leading-relaxed">{n.message}</div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 13. Events & Activities — View upcoming and past school events */}
            {activeTab === 'events' && (() => {
              const allEvents = Array.isArray(parentData.events) ? parentData.events : [];
              const upcomingEvents = allEvents.filter((ev) => String(ev.status || 'UPCOMING').toUpperCase() !== 'COMPLETED');
              const pastEvents = allEvents.filter((ev) => String(ev.status || '').toUpperCase() === 'COMPLETED');
              const parentPartEvents = allEvents.filter((ev) => Boolean(ev.parentParticipation));

              const eventCategories = [
                'ALL',
                'Cultural Celebrations',
                'Sports Activities',
                'School Functions',
                'Parent Participation',
              ];

              const filteredEvents = allEvents.filter((ev) => {
                const isCompleted = String(ev.status || 'UPCOMING').toUpperCase() === 'COMPLETED';
                const matchScope =
                  parentEventScope === 'ALL' ||
                  (parentEventScope === 'UPCOMING' && !isCompleted) ||
                  (parentEventScope === 'COMPLETED' && isCompleted) ||
                  (parentEventScope === 'PARENT' && Boolean(ev.parentParticipation));
                const matchCat =
                  eventCategory === 'ALL' ||
                  String(ev.category || '').toLowerCase() === eventCategory.toLowerCase() ||
                  (eventCategory === 'Parent Participation' && Boolean(ev.parentParticipation));
                return matchScope && matchCat;
              });

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Events &amp; Activities</h3>
                        <div className="text-brand-dark/60">
                          Upcoming events, cultural celebrations, sports activities, school functions, parent participation &amp; past event summaries
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ['ALL', 'All Events'],
                          ['UPCOMING', 'Upcoming Events'],
                          ['PARENT', 'Parent Participation'],
                          ['COMPLETED', 'Past Event Summaries'],
                        ].map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setParentEventScope(k)}
                            className={`px-3 py-1 rounded-full font-bold border ${
                              parentEventScope === k
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint border-black/10 text-brand-dark/70'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        ['Upcoming Events', upcomingEvents.length],
                        ['Parent Participation Events', parentPartEvents.length],
                        ['Total Listed', allEvents.length],
                        ['Past Event Summaries', pastEvents.length],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="text-lg font-extrabold font-mono mt-1">{val}</div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {eventCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setEventCategory(cat)}
                          className={`px-3 py-1 rounded-full font-bold border ${
                            eventCategory === cat
                              ? 'bg-brand-dark text-white border-brand-dark'
                              : 'bg-surface-tint border-black/10 text-brand-dark/70'
                          }`}
                        >
                          {cat === 'ALL' ? 'All Categories' : cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    {filteredEvents.length === 0 ? (
                      <div className="text-brand-dark/55">No school events or activities matching the selected filters.</div>
                    ) : (
                      filteredEvents.map((ev, i) => {
                        const isPast = String(ev.status || 'UPCOMING').toUpperCase() === 'COMPLETED';
                        return (
                          <div key={ev.id || ev._id || i} className="rounded-2xl bg-surface-tint p-5 space-y-2 border border-black/10">
                            <div className="flex flex-wrap justify-between items-start gap-2">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  {ev.category && (
                                    <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                      {ev.category}
                                    </span>
                                  )}
                                  {ev.parentParticipation && (
                                    <span className="rounded-full bg-brand-dark text-white px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                      Parent Participation Invited
                                    </span>
                                  )}
                                  <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                    {isPast ? 'Completed' : 'Upcoming'}
                                  </span>
                                </div>
                                <div className="font-bold text-sm">{ev.title}</div>
                              </div>
                              <span className="font-mono text-brand-accent font-bold shrink-0">
                                {String(ev.startDate || ev.date || '').slice(0, 10)}
                              </span>
                            </div>
                            <div className="text-brand-dark/70 font-mono text-[11px]">
                              {ev.venue} {ev.time ? `• ${ev.time}` : ''}
                            </div>
                            {ev.description && <div className="text-brand-dark/80 leading-relaxed">{ev.description}</div>}
                            {isPast && ev.pastSummary && (
                              <div className="rounded-xl bg-surface-card border border-black/10 p-3.5 space-y-1">
                                <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                                  Past Event Summary &amp; Highlights
                                </div>
                                <div className="text-brand-dark/80">{ev.pastSummary}</div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 14. Transport Information — View assigned bus route, stop, contact info & route notices for linked child */}
            {activeTab === 'transport' && (() => {
              const tr = childBundle.transport || {};
              const contact = tr.transportContact || {
                officeName: 'Sri Vidya Campus Transport Desk',
                coordinator: 'Campus Transport Coordinator',
                helpline: '+91 93985 78584',
                emergencyHelpline: '+91 81066 36230',
                email: 'transport@srividyaschools.in',
                officeHours: '07:30 AM - 05:00 PM (Mon - Sat)',
              };
              const transportNotices = Array.isArray(childBundle.transportNotices) ? childBundle.transportNotices : [];
              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold">Transport Information</h3>
                        <div className="text-brand-dark/60">
                          Assigned bus details for {wardName} ({wardAdm} • {wardClassLabel}-{wardSec})
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                        {tr.isApplicable === false ? 'Self / Parent Commute' : 'Bus Pass Active'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Assigned Bus Route</div>
                        <div className="font-bold text-sm mt-1">
                          {tr.assignedRoute || 'Route 4 (Pendurthi - Chinnamushidiwada - School)'}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Bus Number</div>
                        <div className="font-bold font-mono text-sm mt-1">{tr.busNumber || 'AP 31 TZ 4042'}</div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Boarding Point</div>
                        <div className="font-bold text-sm mt-1">{tr.boardingPoint || 'Sai Nagar Main Gate'}</div>
                        {tr.pickupTime && tr.pickupTime !== '—' && (
                          <div className="font-mono text-[10.5px] text-brand-dark/60 mt-0.5">
                            Morning Pickup: {tr.pickupTime}
                          </div>
                        )}
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Assigned Stop</div>
                        <div className="font-bold text-sm mt-1">{tr.assignedStop || 'Chinnamushidiwada Junction'}</div>
                        {tr.dropTime && tr.dropTime !== '—' && (
                          <div className="font-mono text-[10.5px] text-brand-dark/60 mt-0.5">
                            Afternoon Drop: {tr.dropTime}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-surface-tint p-4 space-y-1.5">
                      <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                        Transport Contact Information
                      </div>
                      <div className="font-bold text-sm">{contact.officeName}</div>
                      {contact.coordinator && (
                        <div className="text-brand-dark/70">{contact.coordinator}</div>
                      )}
                      <div className="text-brand-dark/80 font-mono">
                        Helpline: {contact.helpline}
                        {contact.emergencyHelpline ? ` • Emergency Desk: ${contact.emergencyHelpline}` : ''}
                      </div>
                      <div className="text-brand-dark/75 font-mono">
                        Email: {contact.email} • {contact.officeHours}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-surface-tint px-4 py-3 text-[11.5px] text-brand-dark/75">
                      {childBundle.transportPrivacyNotice ||
                        'Only your linked child’s assigned bus route, stop, transport-related notices, and official transport desk contact details are displayed.'}
                    </div>
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Transport-Related Notices</h4>
                        <div className="text-brand-dark/60">
                          Circulars and operational advisories relevant to {wardName}&apos;s assigned route
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px]">
                        {transportNotices.length} {transportNotices.length === 1 ? 'Notice' : 'Notices'}
                      </span>
                    </div>

                    {transportNotices.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/65">
                        No active transport-related notices for this route at the moment.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {transportNotices.map((n, idx) => (
                          <div key={n.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm">{n.title}</span>
                                {n.category && (
                                  <span className="rounded-full bg-white border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                    {n.category}
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[10.5px] text-brand-dark/55">
                                {n.publishedDate}
                                {n.busNumber && n.busNumber !== 'N/A' ? ` • Bus ${n.busNumber}` : ''}
                              </span>
                            </div>
                            <p className="text-brand-dark/80 leading-relaxed">{n.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 15. Communication — Central communication between parents and authorised school personnel */}
            {activeTab === 'communication' && (() => {
              const allMessages = Array.isArray(parentData.messages) ? parentData.messages : [];
              const inferCategory = (m) => {
                if (m.category) return m.category;
                if (m.sender?.role === 'PARENT') return 'PARENT_ENQUIRY';
                if (/announcement|office|principal/i.test(`${m.sender?.role || ''} ${m.channelLabel || ''}`)) {
                  return 'SCHOOL_ANNOUNCEMENT';
                }
                return 'TEACHER_MESSAGE';
              };
              const getCategoryLabel = (cat) => {
                if (cat === 'TEACHER_MESSAGE') return 'Message from Teacher';
                if (cat === 'SCHOOL_ANNOUNCEMENT') return 'School Announcement';
                return 'Parent Enquiry';
              };
              const unreadMessagesCount = allMessages.filter((m) => !m.isRead).length;
              const teacherMsgCount = allMessages.filter((m) => inferCategory(m) === 'TEACHER_MESSAGE').length;
              const announcementCount = allMessages.filter((m) => inferCategory(m) === 'SCHOOL_ANNOUNCEMENT').length;
              const enquiryCount = allMessages.filter((m) => inferCategory(m) === 'PARENT_ENQUIRY').length;

              const filteredMessages = allMessages.filter((m) => {
                const cat = inferCategory(m);
                if (parentCommFilter === 'UNREAD') return !m.isRead;
                if (parentCommFilter === 'REPLIED') return Array.isArray(m.replies) && m.replies.length > 0;
                if (parentCommFilter !== 'ALL' && cat !== parentCommFilter) return false;
                return true;
              });

              function toggleMessageRead(msg) {
                const nextRead = !msg.isRead;
                setParentData((prev) => ({
                  ...prev,
                  messages: (prev.messages || []).map((item) =>
                    String(item._id) === String(msg._id) ? { ...item, isRead: nextRead } : item
                  ),
                }));
                api.markParentMessageRead(msg._id, nextRead).catch(() => {});
              }

              function handleMarkAllCommRead() {
                setParentData((prev) => ({
                  ...prev,
                  messages: (prev.messages || []).map((item) => ({ ...item, isRead: true })),
                }));
                api.markAllParentMessagesRead().catch(() => {});
              }

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Communication</h3>
                        <div className="text-brand-dark/60">
                          A central communication area between parents and authorised school personnel
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                          {unreadMessagesCount} Unread
                        </span>
                        {unreadMessagesCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllCommRead}
                            className="rounded-full bg-brand-dark text-white px-3.5 py-1 font-bold text-[10.5px]"
                          >
                            Mark All Read
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-surface-tint px-4 py-3 text-[11.5px] text-brand-dark/75">
                      <strong>Approved Channels Only:</strong> Messaging is restricted to authorised school recipients
                      (Class Teacher, Subject Faculty, Principal / Management, Admissions &amp; Office Desk, and Campus Transport Helpdesk) for{' '}
                      {wardName}. Direct student-to-parent or unverified peer messaging is disabled.
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        ['Messages from Teachers', teacherMsgCount],
                        ['School Announcements', announcementCount],
                        ['Parent Enquiries', enquiryCount],
                        ['Total Message History', allMessages.length],
                      ].map(([lbl, cnt], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-3.5">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/55">{lbl}</div>
                          <div className="text-lg font-bold mt-0.5">{cnt}</div>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        api
                          .sendParentMessage({
                            recipient: parentMsgForm.recipient,
                            recipientName: parentMsgForm.recipient,
                            subject: parentMsgForm.subject,
                            body: parentMsgForm.message,
                            studentId: selectedChildId,
                          })
                          .then((res) => {
                            const created = res?.data?.message || {
                              _id: `msg-${Date.now()}`,
                              category: 'PARENT_ENQUIRY',
                              channelLabel: parentMsgForm.recipient,
                              sender: { fullName: parentData.profile?.fullName || user?.fullName || 'Parent', role: 'PARENT' },
                              recipient: { fullName: parentMsgForm.recipient, role: 'TEACHER' },
                              student: wardProfile?.fullName
                                ? { fullName: wardProfile.fullName, class: wardProfile.class, section: wardProfile.section }
                                : null,
                              subject: parentMsgForm.subject,
                              body: parentMsgForm.message,
                              createdAt: new Date().toISOString(),
                              isRead: true,
                              replies: [],
                              status: 'SENT_TO_DESK',
                            };
                            setParentData((prev) => ({ ...prev, messages: [created, ...(prev.messages || [])] }));
                            setFeedback('Enquiry delivered to approved school communication channel.');
                            setParentMsgForm({ recipient: 'Class Teacher', subject: '', message: '' });
                          })
                          .catch((err) => setFeedback(err.message || 'Could not send enquiry.'));
                      }}
                      className="rounded-2xl bg-surface-tint p-4 space-y-3"
                    >
                      <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                        New Parent Enquiry (Authorised Recipients Only)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <MinimalSelect
                          value={parentMsgForm.recipient}
                          onChange={(val) => setParentMsgForm({ ...parentMsgForm, recipient: val })}
                          label="Approved Channel"
                          options={[
                            { value: 'Class Teacher', label: `${formatParentSafe(classTeacherInfo.fullName, 'Ms. Anjali')} (Class Teacher)` },
                            { value: 'Subject Faculty', label: 'Subject Faculty (Linked Child Teachers)' },
                            { value: 'Principal / Management', label: 'Principal / School Management' },
                            { value: 'Admissions & Office Desk', label: 'School Office & Fee Desk' },
                            { value: 'Transport Helpdesk', label: 'Campus Transport Helpdesk' },
                          ]}
                        />
                        <input
                          required
                          value={parentMsgForm.subject}
                          onChange={(e) => setParentMsgForm({ ...parentMsgForm, subject: e.target.value })}
                          placeholder="Enquiry Subject *"
                          className="rounded-full bg-white border border-black/10 px-4 py-2 outline-none"
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          required
                          value={parentMsgForm.message}
                          onChange={(e) => setParentMsgForm({ ...parentMsgForm, message: e.target.value })}
                          placeholder={`Write your enquiry regarding ${wardName}...`}
                          className="flex-1 min-w-0 rounded-full bg-white border border-black/10 px-4 py-2 outline-none"
                        />
                        <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold shrink-0">
                          Send Enquiry
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Message History &amp; Official Threads</h4>
                        <div className="text-brand-dark/60">
                          Messages from teachers, school announcements, parent enquiries &amp; authorised staff replies
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ['ALL', 'All History'],
                          ['TEACHER_MESSAGE', 'Teachers'],
                          ['SCHOOL_ANNOUNCEMENT', 'Announcements'],
                          ['PARENT_ENQUIRY', 'My Enquiries'],
                          ['REPLIED', 'Staff Replies'],
                          ['UNREAD', 'Unread'],
                        ].map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setParentCommFilter(k)}
                            className={`rounded-full px-3 py-1 font-mono text-[10.5px] font-bold border transition-colors ${
                              parentCommFilter === k
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint text-brand-dark/75 border-black/10'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredMessages.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                        No messages match the selected communication filter.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredMessages.map((m, i) => {
                          const cat = inferCategory(m);
                          const replies = Array.isArray(m.replies) ? m.replies : [];
                          return (
                            <div
                              key={m._id || i}
                              className={`rounded-2xl p-4 space-y-2 border ${
                                m.isRead
                                  ? 'bg-surface-tint border-black/5'
                                  : 'bg-white border-brand-accent/40'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm">{m.subject || 'School Message'}</span>
                                  <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                    {getCategoryLabel(cat)}
                                  </span>
                                  {m.channelLabel && (
                                    <span className="rounded-full bg-white border border-black/10 px-2.5 py-0.5 font-mono text-[10px] text-brand-dark/70">
                                      {m.channelLabel}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                      m.isRead
                                        ? 'bg-black/5 text-brand-dark/60'
                                        : 'bg-brand-accent/15 text-brand-accent'
                                    }`}
                                  >
                                    {m.isRead ? 'Read' : 'Unread'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleMessageRead(m)}
                                    className="rounded-full border border-black/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold hover:bg-black/5"
                                  >
                                    {m.isRead ? 'Mark Unread' : 'Mark Read'}
                                  </button>
                                  <span className="font-mono text-[10px] text-brand-dark/55">
                                    {m.createdAt ? String(m.createdAt).slice(0, 10) : ''}
                                  </span>
                                </div>
                              </div>

                              <div className="font-mono text-[10.5px] text-brand-accent font-bold">
                                From: {m.sender?.fullName || 'Authorised Staff'} → To: {m.recipient?.fullName || 'Parent'}
                                {m.student?.fullName ? ` • Student: ${m.student.fullName}` : ''}
                              </div>

                              <p className="text-brand-dark/80 leading-relaxed">{m.body || m.message}</p>

                              {replies.length > 0 && (
                                <div className="mt-2 space-y-2 border-l-2 border-brand-accent/40 pl-3 pt-1">
                                  <div className="font-mono text-[10px] uppercase text-brand-dark/55 font-bold">
                                    Replies from Authorised Staff ({replies.length})
                                  </div>
                                  {replies.map((rep, rIdx) => (
                                    <div key={rep.id || rIdx} className="rounded-xl bg-surface-tint px-3.5 py-2.5 space-y-1">
                                      <div className="flex flex-wrap justify-between gap-2 text-[11px]">
                                        <span className="font-bold">
                                          {rep.senderName}{' '}
                                          {rep.senderRole ? (
                                            <span className="font-mono text-[10px] text-brand-accent font-normal">
                                              • {rep.senderRole}
                                            </span>
                                          ) : null}
                                        </span>
                                        <span className="font-mono text-[10px] text-brand-dark/55">
                                          {rep.repliedAt ? String(rep.repliedAt).slice(0, 10) : ''}
                                        </span>
                                      </div>
                                      <div className="text-brand-dark/80">{rep.body}</div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 16. PTM & Appointments — Parent-Teacher Meeting and Campus Appointment Desk */}
            {activeTab === 'appointments' && (() => {
              const appointmentsList = Array.isArray(parentData.appointments) ? parentData.appointments : [];
              const upcomingPtms = Array.isArray(parentData.upcomingPtms) ? parentData.upcomingPtms : [];
              const decisionNotifications = Array.isArray(parentData.appointmentNotifications) ? parentData.appointmentNotifications : [];
              const filteredAppointments = appointmentsList.filter((ap) => {
                const st = String(ap.status || 'PENDING_APPROVAL').toUpperCase();
                if (parentApptStatusFilter === 'ALL') return true;
                if (parentApptStatusFilter === 'APPROVED') return st === 'APPROVED' || st === 'CONFIRMED';
                return st === parentApptStatusFilter;
              });
              const getStatusBadge = (rawSt) => {
                const st = String(rawSt || 'PENDING_APPROVAL').toUpperCase();
                if (st === 'APPROVED' || st === 'CONFIRMED') return { text: st === 'CONFIRMED' ? 'Approved / Confirmed' : 'Approved', cls: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30' };
                if (st === 'REJECTED') return { text: 'Rejected', cls: 'bg-rose-500/15 text-rose-700 border-rose-500/30' };
                if (st === 'COMPLETED') return { text: 'Completed', cls: 'bg-black/5 text-brand-dark/70 border-black/15' };
                return { text: 'Pending Approval', cls: 'bg-amber-500/15 text-amber-800 border-amber-500/30' };
              };
              const classTeacherLabel = `${formatParentSafe(classTeacherInfo.fullName, 'Ms. Anjali')} (Class Teacher)`;

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">PTM &amp; Appointments</h3>
                        <div className="text-brand-dark/60">
                          Parent-Teacher Meeting and Campus Appointment Desk for {wardName} ({wardClassLabel}-{wardSec})
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                        {appointmentsList.length} {appointmentsList.length === 1 ? 'Request' : 'Requests'}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-surface-tint p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                            Upcoming PTM Dates
                          </div>
                          <div className="text-brand-dark/65">
                            Scheduled campus Parent-Teacher Meeting windows
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-brand-dark/55">
                          {upcomingPtms.length} Upcoming PTM Dates
                        </span>
                      </div>
                      {upcomingPtms.length === 0 ? (
                        <div className="text-brand-dark/60">Upcoming PTM dates will appear here once published by management.</div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {upcomingPtms.map((ptm, idx) => (
                            <div key={ptm.id || idx} className="rounded-2xl bg-white border border-black/10 p-4 flex flex-col justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[10px] font-bold text-brand-accent">{ptm.date}</span>
                                  <span className="rounded-full bg-surface-tint px-2 py-0.5 font-mono text-[9.5px] font-bold">
                                    {ptm.status || 'SCHEDULED'}
                                  </span>
                                </div>
                                <div className="font-bold text-sm">{ptm.title}</div>
                                <div className="text-brand-dark/65">{ptm.timeWindow} • {ptm.venue}</div>
                                <div className="text-brand-dark/75 leading-relaxed">{ptm.description}</div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setParentApptForm((prev) => ({
                                    ...prev,
                                    hostRole: 'Class Teacher',
                                    facultyName: classTeacherLabel,
                                    preferredDate: ptm.date || prev.preferredDate,
                                    purpose: ptm.title || 'PTM Discussion',
                                  }))
                                }
                                className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-bold hover:bg-brand-dark hover:text-white transition-colors"
                              >
                                Select This PTM Date
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const resolvedHost = parentApptForm.hostRole || 'Class Teacher';
                        const resolvedFaculty =
                          resolvedHost === 'Principal'
                            ? 'Smt. Gorle Varalakshmi (Principal)'
                            : resolvedHost === 'Vice Principal'
                            ? 'Sri Navva Anand (Vice Principal)'
                            : classTeacherLabel;
                        api
                          .bookParentAppointment({
                            hostRole: resolvedHost,
                            facultyName: resolvedFaculty,
                            date: parentApptForm.preferredDate,
                            time: parentApptForm.preferredTime,
                            agenda: parentApptForm.purpose,
                            notes: parentApptForm.notes,
                            studentId: selectedChildId,
                          })
                          .then((res) => {
                            const created = res?.data?.appointment;
                            if (created) {
                              setParentData((prev) => ({
                                ...prev,
                                appointments: [created, ...(prev.appointments || [])],
                              }));
                            }
                            setFeedback(`Meeting request sent to ${resolvedHost} desk for approval.`);
                            setParentApptForm({
                              hostRole: 'Class Teacher',
                              facultyName: classTeacherLabel,
                              purpose: '',
                              preferredDate: '',
                              preferredTime: '10:00 AM',
                              notes: '',
                            });
                          })
                          .catch((err) => setFeedback(err.message || 'Could not submit appointment request.'));
                      }}
                      className="rounded-2xl bg-surface-tint p-4 space-y-3"
                    >
                      <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                        Request a Meeting (Class Teacher, Principal, or Vice Principal)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {[
                          ['Class Teacher', `Class Teacher (${formatParentSafe(classTeacherInfo.fullName, 'Ms. Anjali')})`],
                          ['Principal', 'Principal (Smt. Gorle Varalakshmi)'],
                          ['Vice Principal', 'Vice Principal (Sri Navva Anand)'],
                        ].map(([roleKey, roleLbl]) => (
                          <button
                            key={roleKey}
                            type="button"
                            onClick={() =>
                              setParentApptForm((prev) => ({
                                ...prev,
                                hostRole: roleKey,
                                facultyName: roleLbl,
                              }))
                            }
                            className={`rounded-full px-3.5 py-1.5 font-bold border transition-colors ${
                              (parentApptForm.hostRole || 'Class Teacher') === roleKey
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-white text-brand-dark/80 border-black/10'
                            }`}
                          >
                            {roleLbl}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <input
                          required
                          type="date"
                          aria-label="Preferred Date"
                          value={parentApptForm.preferredDate}
                          onChange={(e) => setParentApptForm({ ...parentApptForm, preferredDate: e.target.value })}
                          className="rounded-full bg-white border border-black/10 px-4 py-2 outline-none"
                        />
                        <MinimalSelect
                          value={parentApptForm.preferredTime}
                          onChange={(val) => setParentApptForm({ ...parentApptForm, preferredTime: val })}
                          label="Preferred Time"
                          options={[
                            { value: '09:30 AM', label: '09:30 AM' },
                            { value: '10:00 AM', label: '10:00 AM' },
                            { value: '11:30 AM', label: '11:30 AM' },
                            { value: '02:00 PM', label: '02:00 PM' },
                            { value: '03:30 PM', label: '03:30 PM' },
                            { value: '04:00 PM', label: '04:00 PM' },
                          ]}
                        />
                        <input
                          required
                          value={parentApptForm.purpose}
                          onChange={(e) => setParentApptForm({ ...parentApptForm, purpose: e.target.value })}
                          placeholder="Add Meeting Purpose *"
                          className="lg:col-span-2 rounded-full bg-white border border-black/10 px-4 py-2 outline-none"
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={parentApptForm.notes}
                          onChange={(e) => setParentApptForm({ ...parentApptForm, notes: e.target.value })}
                          placeholder="Optional context or preferred agenda points..."
                          className="flex-1 min-w-0 rounded-full bg-white border border-black/10 px-4 py-2 outline-none"
                        />
                        <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold shrink-0">
                          Submit Meeting Request
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Approval &amp; Rejection Notifications</h4>
                        <div className="text-brand-dark/60">
                          Official status updates from school administration and faculty
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px]">
                        {decisionNotifications.length} {decisionNotifications.length === 1 ? 'Notification' : 'Notifications'}
                      </span>
                    </div>
                    {decisionNotifications.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                        Approval and rejection notifications will appear here once school staff review your request.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {decisionNotifications.map((dn, idx) => (
                          <div key={dn.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-sm">{dn.title}</span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold border ${
                                  dn.decision === 'REJECTED'
                                    ? 'bg-rose-500/15 text-rose-700 border-rose-500/30'
                                    : 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30'
                                }`}
                              >
                                {dn.decision === 'REJECTED' ? 'Rejected' : 'Approved'}
                              </span>
                            </div>
                            <p className="text-brand-dark/80">{dn.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Appointment Status Tracker</h4>
                        <div className="text-brand-dark/60">
                          Track submitted requests with Class Teacher, Principal &amp; Vice Principal
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ['ALL', 'All'],
                          ['PENDING_APPROVAL', 'Pending Approval'],
                          ['APPROVED', 'Approved'],
                          ['REJECTED', 'Rejected'],
                        ].map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setParentApptStatusFilter(k)}
                            className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold border ${
                              parentApptStatusFilter === k
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint text-brand-dark/75 border-black/10'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredAppointments.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                        No appointments under this status filter.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredAppointments.map((ap, i) => {
                          const badge = getStatusBadge(ap.status);
                          return (
                            <div key={ap.id || i} className="rounded-2xl bg-surface-tint p-4 space-y-1.5">
                              <div className="flex flex-wrap justify-between items-center gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm">{ap.purpose || ap.agenda || 'Campus Meeting'}</span>
                                  {ap.hostRole && (
                                    <span className="rounded-full bg-white border border-black/10 px-2.5 py-0.5 font-mono text-[10px]">
                                      {ap.hostRole}
                                    </span>
                                  )}
                                </div>
                                <span className={`rounded-full border px-3 py-0.5 font-mono text-[10px] font-bold ${badge.cls}`}>
                                  {badge.text}
                                </span>
                              </div>
                              <div className="text-brand-dark/70">
                                With: {ap.facultyName || 'Class Teacher'} • {ap.date || 'TBD'}{' '}
                                {ap.time ? `at ${ap.time}` : ''} {ap.meetingMode ? `• ${ap.meetingMode}` : ''}
                              </div>
                              {ap.decisionNote && (
                                <div className="text-brand-dark/75 pt-0.5">{ap.decisionNote}</div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 17. Certificates & Documents — Bonafide, Study, TC requests & school-issued documents under admin control */}
            {activeTab === 'certificates' && (() => {
              const issuedDocs = Array.isArray(childBundle.documents) ? childBundle.documents : [];
              const serverReqs = Array.isArray(childBundle.certificateRequests) ? childBundle.certificateRequests : [];
              const childScopedRequests = parentRequestedCerts.filter(
                (r) => !r.studentId || String(r.studentId) === String(selectedChildId)
              );
              const mergedRequests = [...childScopedRequests, ...serverReqs].filter(
                (item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx
              );
              const filteredReqs = mergedRequests.filter((r) => {
                const st = String(r.status || 'PENDING_ADMIN_APPROVAL').toUpperCase();
                if (parentCertStatusFilter === 'ALL') return true;
                if (parentCertStatusFilter === 'APPROVED') return st === 'APPROVED' || r.isApproved;
                if (parentCertStatusFilter === 'PENDING') return st !== 'APPROVED' && st !== 'REJECTED';
                return st === parentCertStatusFilter;
              });
              const getCertStatusBadge = (req) => {
                const st = String(req.status || 'PENDING_ADMIN_APPROVAL').toUpperCase();
                if (st === 'APPROVED' || req.isApproved) return { label: 'Approved & Issued', cls: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30' };
                if (st === 'REJECTED') return { label: 'Rejected', cls: 'bg-rose-500/15 text-rose-700 border-rose-500/30' };
                return { label: 'Pending Admin Approval', cls: 'bg-amber-500/15 text-amber-800 border-amber-500/30' };
              };

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Certificates &amp; Documents</h3>
                        <div className="text-brand-dark/60">
                          Official certificates, Bonafide / Study / Transfer Certificate requests &amp; school-issued documents for {wardName} ({wardAdm})
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                        Admin-Controlled Issuance
                      </span>
                    </div>

                    <div className="rounded-2xl bg-surface-tint px-4 py-3 text-[11.5px] text-brand-dark/75">
                      <strong>Authorised School Administration Control:</strong>{' '}
                      {childBundle.issuanceControlNotice ||
                        'Certificate issuance must remain under authorised school administration control (Principal & School Office). Parents can submit requests and download only approved certificates.'}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!selectedChildId) return;
                        api
                          .requestParentChildCertificate(selectedChildId, parentCertForm)
                          .then((res) => {
                            const created = res?.data?.certificateRequest || {
                              id: `CERT-REQ-${Date.now().toString().slice(-4)}`,
                              certificateType: parentCertForm.certificateType,
                              purpose: parentCertForm.purpose,
                              deliveryMode: parentCertForm.deliveryMode,
                              requestedDate: new Date().toISOString().slice(0, 10),
                              status: 'PENDING_ADMIN_APPROVAL',
                              isApproved: false,
                              canDownload: false,
                              approvalAuthority: 'Principal & School Administration Office',
                              adminRemarks: 'Submitted to School Administration Office for verification and approval.',
                            };
                            setParentRequestedCerts((prev) => [created, ...prev]);
                            setFeedback(res?.message || `${parentCertForm.certificateType} request submitted for administration approval.`);
                            setParentCertForm((prev) => ({ ...prev, purpose: '' }));
                          })
                          .catch((err) => setFeedback(err.message || 'Could not submit certificate request.'));
                      }}
                      className="rounded-2xl bg-surface-tint p-4 space-y-3"
                    >
                      <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                        Submit Certificate Request (Bonafide, Study, or Transfer Certificate)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {['Bonafide Certificate', 'Study Certificate', 'Transfer Certificate'].map((ct) => (
                          <button
                            key={ct}
                            type="button"
                            onClick={() => setParentCertForm((prev) => ({ ...prev, certificateType: ct }))}
                            className={`rounded-full px-3.5 py-1.5 font-bold border transition-colors ${
                              parentCertForm.certificateType === ct
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-white text-brand-dark/80 border-black/10'
                            }`}
                          >
                            {ct}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          required
                          value={parentCertForm.purpose}
                          onChange={(e) => setParentCertForm({ ...parentCertForm, purpose: e.target.value })}
                          placeholder={`Purpose for ${parentCertForm.certificateType} (e.g. Passport, Bank Account, Relocation) *`}
                          className="rounded-full bg-white border border-black/10 px-4 py-2 outline-none"
                        />
                        <MinimalSelect
                          value={parentCertForm.deliveryMode}
                          onChange={(val) => setParentCertForm({ ...parentCertForm, deliveryMode: val })}
                          label="Delivery Mode"
                          options={[
                            { value: 'Digital PDF & Signed Office Copy', label: 'Digital PDF & Signed Office Copy' },
                            { value: 'Digital Approved Copy Only', label: 'Digital Approved Copy Only' },
                            { value: 'Signed Hard Copy (School Office Collection)', label: 'Signed Hard Copy (Office Collection)' },
                          ]}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-brand-dark/65">
                          Requires Principal / Administration verification before certificate issuance.
                        </span>
                        <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold">
                          Submit Certificate Request
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* School-Issued Documents & Approved Certificates */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">School-Issued Documents &amp; Approved Certificates</h4>
                        <div className="text-brand-dark/60">
                          Download approved certificates and official school documents verified by administration
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px]">
                        {issuedDocs.length} {issuedDocs.length === 1 ? 'Document' : 'Documents'}
                      </span>
                    </div>

                    {issuedDocs.length === 0 ? (
                      <div className="text-brand-dark/55">No school-issued documents published yet.</div>
                    ) : (
                      <div className="space-y-2.5">
                        {issuedDocs.map((doc, i) => {
                          const canDownloadDoc = doc.isApproved !== false && doc.canDownload !== false;
                          return (
                            <div key={doc.id || i} className="rounded-2xl bg-surface-tint p-4 flex flex-wrap justify-between items-center gap-3">
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm">{doc.name || doc.title || doc.docType}</span>
                                  <span className="rounded-full bg-white border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                    {doc.status || 'Approved'}
                                  </span>
                                </div>
                                <div className="font-mono text-[11px] text-brand-dark/60">
                                  {doc.certificateNumber ? `Ref: ${doc.certificateNumber} • ` : ''}
                                  {doc.type} {doc.issuedDate ? `• Issued ${doc.issuedDate}` : ''} {doc.fileSize ? `• ${doc.fileSize}` : ''}
                                </div>
                                {doc.issuedBy && (
                                  <div className="text-[11px] text-brand-dark/65">Authorised By: {doc.issuedBy}</div>
                                )}
                              </div>
                              {canDownloadDoc ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    downloadTextArtifact(
                                      `${String(doc.name || 'certificate').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.txt`,
                                      `SRI VIDYA EM HIGH SCHOOL — ${doc.name || 'Official Document'}`,
                                      [
                                        `Reference No: ${doc.certificateNumber || doc.id}`,
                                        `Student Name: ${wardName}`,
                                        `Admission No: ${wardAdm}`,
                                        `Class & Section: ${wardClassLabel} (${wardSec})`,
                                        `Issued Date: ${doc.issuedDate || 'Verified'}`,
                                        `Authorised By: ${doc.issuedBy || 'Principal & School Office'}`,
                                        `Status: ${doc.status || 'Approved'}`,
                                      ]
                                    );
                                    setFeedback(`Downloaded approved document: ${doc.name}`);
                                  }}
                                  className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold"
                                >
                                  Download Approved Document
                                </button>
                              ) : (
                                <span className="rounded-full bg-white border border-black/10 px-3 py-1 font-mono text-[10px] text-brand-dark/60">
                                  Awaiting Admin Approval
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Certificate Request Status Tracker */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Certificate Request Status</h4>
                        <div className="text-brand-dark/60">
                          Track Bonafide, Study, and Transfer Certificate requests and download approved certificates
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ['ALL', 'All Requests'],
                          ['PENDING', 'Pending Approval'],
                          ['APPROVED', 'Approved'],
                        ].map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setParentCertStatusFilter(k)}
                            className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold border ${
                              parentCertStatusFilter === k
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint text-brand-dark/75 border-black/10'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredReqs.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                        No certificate requests match the selected filter.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredReqs.map((rc, idx) => {
                          const badge = getCertStatusBadge(rc);
                          const isApproved = String(rc.status || '').toUpperCase() === 'APPROVED' || rc.isApproved === true;
                          return (
                            <div key={rc.id || idx} className="rounded-2xl bg-surface-tint p-4 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm">{rc.certificateType}</span>
                                  <span className="font-mono text-[10.5px] text-brand-dark/60">{rc.id}</span>
                                </div>
                                <span className={`rounded-full border px-3 py-0.5 font-mono text-[10px] font-bold ${badge.cls}`}>
                                  {badge.label}
                                </span>
                              </div>
                              <div className="text-brand-dark/75">
                                Purpose: {rc.purpose} • Requested: {rc.requestedDate} • {rc.deliveryMode}
                              </div>
                              <div className="text-brand-dark/70">{rc.adminRemarks}</div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <span className="font-mono text-[10.5px] text-brand-dark/55">
                                  Authority: {rc.approvalAuthority || 'Principal & School Administration'}
                                </span>
                                {isApproved ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      downloadTextArtifact(
                                        `${String(rc.certificateType).replace(/[^a-z0-9]+/gi, '_').toLowerCase()}_${rc.id}.txt`,
                                        `SRI VIDYA EM HIGH SCHOOL — APPROVED ${rc.certificateType.toUpperCase()}`,
                                        [
                                          `Certificate Ref: ${rc.certificateNumber || rc.id}`,
                                          `Request ID: ${rc.id}`,
                                          `Student Name: ${wardName}`,
                                          `Admission No: ${wardAdm}`,
                                          `Class & Section: ${wardClassLabel} (${wardSec})`,
                                          `Purpose: ${rc.purpose}`,
                                          `Approved By: ${rc.approvalAuthority || 'Principal Office'}`,
                                          `Status: APPROVED & VERIFIED`,
                                        ]
                                      );
                                      setFeedback(`Downloaded approved ${rc.certificateType}.`);
                                    }}
                                    className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold"
                                  >
                                    Download Approved Certificate
                                  </button>
                                ) : (
                                  <span className="rounded-full bg-white border border-black/10 px-3 py-1 font-mono text-[10px] text-brand-dark/60">
                                    Issuance controlled by School Administration
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 18. Help & Support — Raise and track support requests */}
            {activeTab === 'support' && (() => {
              const PARENT_SUPPORT_CATEGORIES = [
                'Academic Issues',
                'Attendance Issues',
                'Fee Issues',
                'Transport Issues',
                'Login Issues',
                'General Enquiries',
              ];
              const serverParentTickets = Array.isArray(parentData.supportInfo?.tickets)
                ? parentData.supportInfo.tickets
                : [];
              const seenIds = new Set(parentSubmittedTickets.map((t) => t.ticketId));
              const allParentTickets = [
                ...parentSubmittedTickets,
                ...serverParentTickets.filter((t) => !seenIds.has(t.ticketId)),
              ];
              const filteredParentTickets = allParentTickets.filter((t) => {
                if (parentSupportStatusFilter === 'ALL') return true;
                return String(t.status || 'Open').toUpperCase() === parentSupportStatusFilter;
              });
              const getTicketStatusCls = (stRaw) => {
                const st = String(stRaw || 'Open').toUpperCase();
                if (st === 'RESOLVED' || st === 'CLOSED') return 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30';
                if (st === 'IN PROGRESS' || st === 'IN_PROGRESS') return 'bg-amber-500/15 text-amber-800 border-amber-500/30';
                return 'bg-brand-accent/15 text-brand-accent border-brand-accent/30';
              };

              return (
                <div className="space-y-4 text-xs">
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold">Help &amp; Support</h3>
                        <div className="text-brand-dark/60">
                          Raise a support request for {wardName} ({wardAdm}), upload attachments, track status &amp; view school response
                        </div>
                      </div>
                      <span className="font-mono text-[10.5px] text-brand-dark/65">
                        {parentData.supportInfo?.supportEmail || 'parents@srividyaschools.in'} •{' '}
                        {parentData.supportInfo?.administrativeOffice || '+91 93985 78584'}
                      </span>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const subj = parentSupportForm.subject.trim() || `${parentSupportForm.category} Support Request`;
                        const filesPayload = parentSupportFiles.map((f) => ({
                          filename: f.name,
                          fileSize: `${Math.max(1, Math.round(f.size / 1024))} KB`,
                        }));
                        api
                          .postParentHelpSupport({
                            category: parentSupportForm.category,
                            subject: subj,
                            description: parentSupportForm.description,
                            attachments: filesPayload,
                          })
                          .then((res) => {
                            const created = res?.data || {
                              ticketId: `PAR-TCK-${Date.now().toString().slice(-6)}`,
                              category: parentSupportForm.category,
                              subject: subj,
                              description: parentSupportForm.description,
                              attachments: filesPayload,
                              supportingFiles: filesPayload,
                              status: 'Open',
                              submittedAt: new Date().toISOString().slice(0, 10),
                              staffResponse: 'Received by Parent Helpdesk. Assigned to authorised school staff for review.',
                              staffResponses: [],
                            };
                            setParentSubmittedTickets((prev) => [created, ...prev]);
                            setFeedback(`Support request submitted — Ticket Reference Number: ${created.ticketId}`);
                            setParentSupportForm((prev) => ({ ...prev, subject: '', description: '' }));
                            setParentSupportFiles([]);
                          })
                          .catch((err) => setFeedback(err.message || 'Support request could not be submitted.'));
                      }}
                      className="rounded-2xl bg-surface-tint p-4 space-y-3"
                    >
                      <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                        Raise a Support Request
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <MinimalSelect
                          value={parentSupportForm.category}
                          onChange={(val) => setParentSupportForm((prev) => ({ ...prev, category: val }))}
                          label="Select Category"
                          options={PARENT_SUPPORT_CATEGORIES.map((c) => ({ value: c, label: c }))}
                        />
                        <input
                          required
                          value={parentSupportForm.subject}
                          onChange={(e) => setParentSupportForm((prev) => ({ ...prev, subject: e.target.value }))}
                          placeholder="Request Subject *"
                          className="rounded-full bg-white border border-black/10 px-4 py-2 outline-none"
                        />
                      </div>
                      <div>
                        <textarea
                          required
                          rows={3}
                          value={parentSupportForm.description}
                          onChange={(e) => setParentSupportForm((prev) => ({ ...prev, description: e.target.value }))}
                          placeholder="Enter detailed issue description *"
                          className="w-full min-w-0 rounded-2xl bg-white border border-black/10 px-4 py-2.5 outline-none resize-y"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="rounded-full bg-white border border-black/15 px-4 py-1.5 font-semibold cursor-pointer inline-flex items-center gap-2">
                            <span>
                              {parentSupportFiles.length > 0
                                ? `${parentSupportFiles.length} Attachment(s) Selected`
                                : 'Upload Attachments'}
                            </span>
                            <input
                              type="file"
                              multiple
                              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                              className="hidden"
                              onChange={(e) => setParentSupportFiles(Array.from(e.target.files || []))}
                            />
                          </label>
                          {parentSupportFiles.map((f, fIdx) => (
                            <span
                              key={fIdx}
                              className="rounded-full bg-white border border-black/10 px-3 py-1 font-mono text-[10px]"
                            >
                              {f.name}
                            </span>
                          ))}
                        </div>
                        <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold shrink-0">
                          Submit Support Request
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Ticket Reference, Request Status & School Responses */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Support Tickets, Status &amp; School Responses</h4>
                        <div className="text-brand-dark/60">
                          View ticket reference numbers, track request status, and read official responses
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ['ALL', 'All'],
                          ['OPEN', 'Open'],
                          ['IN PROGRESS', 'In Progress'],
                          ['RESOLVED', 'Resolved'],
                        ].map(([k, lbl]) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setParentSupportStatusFilter(k)}
                            className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold border ${
                              parentSupportStatusFilter === k
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint text-brand-dark/75 border-black/10'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredParentTickets.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                        No support tickets match the selected status filter.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredParentTickets.map((tk, idx) => {
                          const filesList = Array.isArray(tk.attachments)
                            ? tk.attachments
                            : Array.isArray(tk.supportingFiles)
                            ? tk.supportingFiles
                            : [];
                          const responses = Array.isArray(tk.staffResponses) ? tk.staffResponses : [];
                          return (
                            <div key={tk.ticketId || idx} className="rounded-2xl bg-surface-tint p-4 space-y-2">
                              <div className="flex flex-wrap justify-between items-start gap-2">
                                <div className="space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-[10.5px] font-bold text-brand-accent">
                                      Ref: {tk.ticketId}
                                    </span>
                                    {tk.category && (
                                      <span className="rounded-full bg-white border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                                        {tk.category}
                                      </span>
                                    )}
                                    {tk.submittedAt && (
                                      <span className="font-mono text-[10px] text-brand-dark/55">
                                        {String(tk.submittedAt).slice(0, 10)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-bold text-sm">{tk.subject}</div>
                                </div>
                                <span
                                  className={`rounded-full border px-3 py-0.5 font-mono text-[10px] font-bold ${getTicketStatusCls(
                                    tk.status
                                  )}`}
                                >
                                  {tk.status || 'Open'}
                                </span>
                              </div>

                              <p className="text-brand-dark/80 leading-relaxed">{tk.description}</p>

                              {filesList.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                                  <span className="text-brand-dark/55">Attachments:</span>
                                  {filesList.map((f, fIdx) => (
                                    <span key={fIdx} className="rounded-full bg-white border border-black/10 px-2.5 py-0.5">
                                      {f.filename || f.name}
                                      {f.fileSize ? ` (${f.fileSize})` : ''}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {responses.length > 0 ? (
                                <div className="border-l-2 border-brand-accent/40 pl-3 pt-1 space-y-1.5">
                                  <div className="font-mono text-[10px] uppercase text-brand-dark/55 font-bold">
                                    School Response ({responses.length})
                                  </div>
                                  {responses.map((resp, rIdx) => (
                                    <div key={rIdx} className="rounded-xl bg-white px-3.5 py-2 space-y-0.5">
                                      <div className="flex flex-wrap justify-between gap-2 text-[11px]">
                                        <span className="font-bold">
                                          {resp.senderName}{' '}
                                          {resp.senderRole ? (
                                            <span className="font-mono text-[10px] font-normal text-brand-accent">
                                              • {resp.senderRole}
                                            </span>
                                          ) : null}
                                        </span>
                                        <span className="font-mono text-[10px] text-brand-dark/55">{resp.sentAt}</span>
                                      </div>
                                      <div className="text-brand-dark/80">{resp.message}</div>
                                    </div>
                                  ))}
                                </div>
                              ) : tk.staffResponse ? (
                                <div className="rounded-xl bg-white px-3.5 py-2 text-[11px] text-brand-dark/80">
                                  <span className="font-mono text-[10px] uppercase text-brand-accent font-bold mr-2">
                                    School Response:
                                  </span>
                                  {tk.staffResponse}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {(parentData.supportInfo?.faqs || []).length > 0 && (
                    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-2.5">
                      <h4 className="text-sm font-bold">Parent Helpdesk FAQs</h4>
                      {parentData.supportInfo.faqs.map((faq, idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-3.5 space-y-1">
                          <div className="font-bold">{faq.question}</div>
                          <div className="text-brand-dark/70">{faq.answer}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 19. My Profile — Parent name, mobile, email, relation, address, linked children & photograph */}
            {activeTab === 'profile' && (() => {
              const prof = parentData.profile || {};
              const parentName = prof.fullName || user?.fullName || 'Parent / Guardian';
              const parentEmail = prof.email || user?.email || 'parents@srividyaschools.in';
              const parentPhone = prof.phone || '+91 93985 78584';
              const parentRelation = prof.relation || 'Parent / Guardian';
              const parentAddress = prof.address || 'Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam';
              const parentPhoto = typeof prof.photoUrl === 'string' ? prof.photoUrl : '';
              const parentInitials =
                String(parentName)
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0].toUpperCase())
                  .join('') || 'PA';

              function handleParentPhotoSelect(e) {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 400000) {
                  setFeedback('Please choose an image smaller than 400 KB.');
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                  if (!dataUrl) return;
                  api
                    .updateParentProfile({ photoUrl: dataUrl })
                    .then((res) => {
                      const updated = res?.data?.profile || { photoUrl: dataUrl };
                      setParentData((prev) => ({
                        ...prev,
                        profile: { ...(prev.profile || {}), ...updated, photoUrl: updated.photoUrl ?? dataUrl },
                      }));
                      setFeedback('Profile photograph updated successfully.');
                    })
                    .catch((err) => setFeedback(err.message || 'Could not update profile photograph.'));
                };
                reader.readAsDataURL(file);
              }

              return (
                <div className="space-y-4 text-xs">
                  {/* Profile Photograph & Parent Identity Card */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-20 h-20 rounded-2xl bg-surface-obsidian text-white border border-black/15 overflow-hidden flex items-center justify-center shrink-0">
                          {parentPhoto ? (
                            <img src={parentPhoto} alt={parentName} className="w-full h-full object-cover" />
                          ) : (
                            <div className="text-center">
                              <div className="text-2xl font-extrabold">{parentInitials}</div>
                              <div className="font-mono text-[8.5px] uppercase tracking-widest text-white/70">PHOTO</div>
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                              Parent / Guardian Profile
                            </span>
                            <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                              {children.length} Linked {children.length === 1 ? 'Child' : 'Children'}
                            </span>
                          </div>
                          <h3 className="text-lg sm:text-xl font-bold truncate">{parentName}</h3>
                          <div className="font-mono text-[11px] text-brand-dark/70">
                            {parentRelation} • {parentPhone} • {parentEmail}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <label className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold cursor-pointer">
                          <span>{parentPhoto ? 'Change Photograph' : 'Upload Photograph'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={handleParentPhotoSelect}
                          />
                        </label>
                        {parentPhoto && (
                          <button
                            type="button"
                            onClick={() => {
                              api
                                .updateParentProfile({ photoUrl: '' })
                                .then(() => {
                                  setParentData((prev) => ({ ...prev, profile: { ...(prev.profile || {}), photoUrl: '' } }));
                                  setFeedback('Profile photograph removed.');
                                })
                                .catch(() => {});
                            }}
                            className="rounded-full bg-surface-tint border border-black/15 px-3.5 py-2 font-bold"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        ['Parent Name', parentName],
                        ['Registered Mobile Number', parentPhone],
                        ['Email Address', parentEmail],
                        ['Relationship with Student', parentRelation],
                      ].map(([lbl, val], idx) => (
                        <div key={idx} className="rounded-2xl bg-surface-tint p-4">
                          <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
                          <div className="font-bold mt-1 break-all">{val}</div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl bg-surface-tint p-4">
                      <div className="font-mono text-[10px] uppercase text-brand-dark/50">Residential Address</div>
                      <div className="font-semibold mt-1">{parentAddress}</div>
                    </div>
                  </div>

                  {/* Linked Children */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">Linked Children</h4>
                        <div className="text-brand-dark/60">
                          Students officially associated with your parent account
                        </div>
                      </div>
                      <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10px] font-bold">
                        {children.length} Linked
                      </span>
                    </div>
                    {children.length === 0 ? (
                      <div className="rounded-2xl bg-surface-tint p-4 text-brand-dark/60">
                        No linked student records found under this account.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {children.map((ch) => {
                          const cInitials =
                            String(ch.fullName || 'ST')
                              .split(/\s+/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((w) => w[0].toUpperCase())
                              .join('') || 'ST';
                          return (
                            <div key={ch._id} className="rounded-2xl bg-surface-tint p-4 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-xl bg-brand-dark text-white font-bold flex items-center justify-center overflow-hidden shrink-0">
                                  {ch.photoUrl ? (
                                    <img src={ch.photoUrl} alt={ch.fullName} className="w-full h-full object-cover" />
                                  ) : (
                                    cInitials
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-sm truncate">{ch.fullName}</div>
                                  <div className="font-mono text-[10.5px] text-brand-dark/65">
                                    Adm: {ch.admissionNo} • {formatClassLabel(ch.class)} ({ch.section}) • Roll #{ch.rollNo || '—'}
                                  </div>
                                  <div className="text-[11px] text-brand-dark/60">
                                    Relation: {parentRelation} • AY {ch.academicYear || '2026-2027'}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedChildId(ch._id);
                                  setActiveTab('student-profile');
                                }}
                                className="rounded-full bg-white border border-black/15 px-3.5 py-1.5 font-bold shrink-0"
                              >
                                View Child
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Update Contact & Guardian Details */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      api
                        .updateParentProfile(parentProfileEdit)
                        .then((res) => {
                          const updated = res?.data?.profile || parentProfileEdit;
                          setParentData((prev) => ({ ...prev, profile: { ...(prev.profile || {}), ...updated } }));
                          setFeedback('Parent contact information updated successfully.');
                        })
                        .catch((err) => setFeedback(err.message || 'Could not update parent contact details.'));
                    }}
                    className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3"
                  >
                    <h4 className="text-sm font-bold">Update Contact &amp; Guardian Details</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        value={parentProfileEdit.phone}
                        onChange={(e) => setParentProfileEdit({ ...parentProfileEdit, phone: e.target.value })}
                        placeholder="Registered Mobile Number (10+ digits)"
                        className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
                      />
                      <MinimalSelect
                        value={parentProfileEdit.relation}
                        onChange={(val) => setParentProfileEdit({ ...parentProfileEdit, relation: val })}
                        label="Relationship with Student"
                        options={[
                          { value: 'Parent / Guardian', label: 'Parent / Guardian' },
                          { value: 'Father', label: 'Father' },
                          { value: 'Mother', label: 'Mother' },
                          { value: 'Legal Guardian', label: 'Legal Guardian' },
                        ]}
                      />
                      <input
                        value={parentProfileEdit.address}
                        onChange={(e) => setParentProfileEdit({ ...parentProfileEdit, address: e.target.value })}
                        placeholder="Residential Address"
                        className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
                      />
                    </div>
                    <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold">
                      Save Contact Info
                    </button>
                  </form>
                </div>
              );
            })()}

            {/* 20. Settings & Security — Change password, contact updates, language & notification preferences, session info & account security */}
            {activeTab === 'settings' && (() => {
              const authUser = data.authMe || user || {};
              const secInfo = parentData.settingsInfo?.accountSecurity || {};
              const sessInfo = parentData.settingsInfo?.activeSession || {};
              const activeLangLabel = LANG_OPTIONS.find((l) => l.value === lang)?.label || 'English';

              function toggleParentNotifPref(prefKey, prefLabel) {
                const nextPrefs = { ...parentNotifPrefs, [prefKey]: !parentNotifPrefs[prefKey] };
                setParentNotifPrefs(nextPrefs);
                try {
                  localStorage.setItem('sv_parent_notif_prefs', JSON.stringify(nextPrefs));
                } catch {}
                api.updateParentSettings({ notificationPreferences: nextPrefs }).catch(() => {});
                setFeedback(`${prefLabel} ${nextPrefs[prefKey] ? 'enabled' : 'paused'}.`);
              }

              return (
                <div className="space-y-4 text-xs">
                  {/* Account Security & Change Password */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Account Security</h3>
                        <div className="text-brand-dark/60">
                          Manage password credentials, role boundaries &amp; parent account protection
                        </div>
                      </div>
                      <span className="rounded-full bg-emerald-500/15 text-emerald-700 px-3 py-1 font-mono text-[10px] font-bold">
                        {secInfo.isActive === false ? 'Account Inactive' : 'Account Protected'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Signed-In Account</div>
                        <div className="font-bold mt-1 break-all">
                          {secInfo.email || parentData.profile?.email || authUser.email || '—'}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Role &amp; Access Scope</div>
                        <div className="font-bold mt-1">
                          {secInfo.accessScope || `${authUser.role || 'PARENT'} • Parent Portal Only`}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Account Protection</div>
                        <div className="font-bold mt-1 text-emerald-700">Lockout &amp; Rate-Limit Protected</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setPasswordModal(true)}
                        className="rounded-full bg-brand-dark text-white px-5 py-2.5 font-bold inline-flex items-center gap-2"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Change Password</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLogoutConfirmOpen(true)}
                        className="rounded-full bg-surface-card border border-black/15 px-5 py-2.5 font-bold text-brand-dark hover:border-black/35"
                      >
                        Logout
                      </button>
                    </div>
                  </div>

                  {/* Active Session Information */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div>
                      <h3 className="text-base font-bold">Active Session Information</h3>
                      <div className="text-brand-dark/60">Active login session &amp; device telemetry</div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Session Status</div>
                        <div className="font-bold mt-1 text-emerald-700">
                          {sessInfo.status || 'Active Authenticated Session'}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Account State</div>
                        <div className="font-bold mt-1">{authUser.isActive === false ? 'Inactive' : 'Active'}</div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Last Portal Sync</div>
                        <div className="font-bold font-mono mt-1">{data.lastSyncedAt || 'Live Session'}</div>
                      </div>
                      <div className="rounded-2xl bg-surface-tint p-4">
                        <div className="font-mono text-[10px] uppercase text-brand-dark/50">Last Login</div>
                        <div className="font-bold font-mono mt-1">
                          {authUser.lastLogin ? String(authUser.lastLogin).slice(0, 10) : 'Current Session'}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-tint px-4 py-3 text-[11px] text-brand-dark/70 flex flex-wrap justify-between gap-2">
                      <span>Device: {typeof navigator !== 'undefined' ? navigator.platform || 'Web Browser' : 'Web Browser'}</span>
                      <span className="font-mono">Portal Route: {sessInfo.portalRoute || '/parent'}</span>
                    </div>
                  </div>

                  {/* Update Permitted Contact Information */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      api
                        .updateParentProfile(parentProfileEdit)
                        .then((res) => {
                          const updated = res?.data?.profile || parentProfileEdit;
                          setParentData((prev) => ({ ...prev, profile: { ...(prev.profile || {}), ...updated } }));
                          setFeedback('Permitted parent contact information updated successfully.');
                        })
                        .catch((err) => setFeedback(err.message || 'Could not update permitted contact details.'));
                    }}
                    className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3"
                  >
                    <div>
                      <h3 className="text-base font-bold">Update Permitted Contact Information</h3>
                      <div className="text-brand-dark/60">
                        Update mobile number, relationship &amp; residential address (linked child academic/admission records remain read-only)
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        value={parentProfileEdit.phone}
                        onChange={(e) => setParentProfileEdit({ ...parentProfileEdit, phone: e.target.value })}
                        placeholder="Registered Mobile Number (10+ digits)"
                        className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
                      />
                      <MinimalSelect
                        value={parentProfileEdit.relation}
                        onChange={(val) => setParentProfileEdit({ ...parentProfileEdit, relation: val })}
                        label="Relationship"
                        options={[
                          { value: 'Parent / Guardian', label: 'Parent / Guardian' },
                          { value: 'Father', label: 'Father' },
                          { value: 'Mother', label: 'Mother' },
                          { value: 'Legal Guardian', label: 'Legal Guardian' },
                        ]}
                      />
                      <input
                        value={parentProfileEdit.address}
                        onChange={(e) => setParentProfileEdit({ ...parentProfileEdit, address: e.target.value })}
                        placeholder="Residential Address"
                        className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
                      />
                    </div>
                    <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold">
                      Update Contact Details
                    </button>
                  </form>

                  {/* Language Preferences */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold">Language Preferences</h3>
                        <div className="text-brand-dark/60">
                          Active display language: <strong className="text-brand-dark">{activeLangLabel}</strong> (saved across portal &amp; public website)
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {LANG_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setLang(opt.value);
                              api.updateParentSettings({ language: opt.value }).catch(() => {});
                              setFeedback(`Language preference updated to ${opt.label}.`);
                            }}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold border ${
                              lang === opt.value
                                ? 'bg-brand-dark text-white border-brand-dark'
                                : 'bg-surface-tint text-brand-dark/75 border-black/10'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Notification Preferences */}
                  <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3">
                    <div>
                      <h3 className="text-base font-bold">Notification Preferences</h3>
                      <div className="text-brand-dark/60">
                        Control alerts for school circulars, attendance updates, fee dues, PTM approvals &amp; transport
                      </div>
                    </div>
                    {[
                      ['noticeAlerts', 'School Notices & Circulars', 'Highlight urgent circulars and holiday announcements'],
                      ['attendanceAlerts', 'Daily Attendance & Absence Alerts', 'Notify when morning/afternoon attendance is marked'],
                      ['feeDueReminders', 'Fee Due Dates & Payment Receipts', 'Remind before installment due dates and receipt updates'],
                      ['ptmUpdates', 'PTM & Appointment Decisions', 'Receive immediate approval or rejection updates'],
                      ['transportAlerts', 'Bus Route & Transport Advisories', 'Receive dispersal and bus-stop updates for your child'],
                    ].map(([pKey, pTitle, pDesc]) => (
                      <div key={pKey} className="rounded-2xl bg-surface-tint px-4 py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold">{pTitle}</div>
                          <div className="text-brand-dark/60">{pDesc}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleParentNotifPref(pKey, pTitle)}
                          className={`rounded-full px-4 py-1.5 font-bold shrink-0 ${
                            parentNotifPrefs[pKey] !== false
                              ? 'bg-brand-dark text-white'
                              : 'bg-surface-card border border-black/15'
                          }`}
                        >
                          {parentNotifPrefs[pKey] !== false ? 'Enabled' : 'Paused'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* PLATFORM ADMIN PORTAL */}
      {portalType === 'platform-admin' && (
        <div className="space-y-5">
          {activeTab === 'overview' && (
            <>
              <div className="bg-[#0C1B33] text-[#FFFFFF] border border-[#13294B] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#FBF3DB] font-bold mb-2">
                    PLATFORM TECHNICAL ADMINISTRATION • ISOLATED INFRASTRUCTURE
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#FFFFFF]">
                    {user?.fullName || 'Platform Administration'}
                  </h1>
                  <p className="text-xs text-[#F4EFE6] mt-1 max-w-2xl">
                    Technical governance layer for institutions &amp; tenancy, privileged user templates, immutable security logs, system health, database backups, and integration gateways—strictly separated from daily school operations in `/management`.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/management')}
                  className="rounded-full bg-[#FFFFFF] text-[#13294B] hover:bg-[#EAE2D3] px-5 py-2.5 text-xs font-bold shrink-0 self-start sm:self-center transition"
                >
                  Open School Operations (/management)
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-5">
                  <div className="font-mono text-[10px] uppercase text-[#4A5568] font-semibold">Institutions</div>
                  <div className="text-2xl font-bold font-mono text-[#13294B] mt-2">{institutions.length}</div>
                  <div className="text-[11px] text-[#4A5568] mt-1">Single-school deployment active</div>
                </div>
                <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-5">
                  <div className="font-mono text-[10px] uppercase text-[#4A5568] font-semibold">Privileged &amp; Platform Users</div>
                  <div className="text-2xl font-bold font-mono text-[#13294B] mt-2">{platformUsers.length}</div>
                  <div className="text-[11px] text-[#4A5568] mt-1">{platformRoles.length} global role template(s)</div>
                </div>
                <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-5">
                  <div className="font-mono text-[10px] uppercase text-[#4A5568] font-semibold">Audit &amp; Security Events</div>
                  <div className="text-2xl font-bold font-mono text-[#13294B] mt-2">{auditLogs.length}</div>
                  <div className="text-[11px] text-[#4A5568] mt-1">Immutable security trail</div>
                </div>
                <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-5">
                  <div className="font-mono text-[10px] uppercase text-[#4A5568] font-semibold">Database Backups</div>
                  <div className="text-2xl font-bold font-mono text-[#13294B] mt-2">{backups.length}</div>
                  <div className="text-[11px] text-[#4A5568] mt-1">Status: {health.status || 'Operational'}</div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'institutions' && (
            <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-6 space-y-4">
              <div className="rounded-xl bg-[#FBF3DB] border border-[#B48327] p-3.5 text-xs text-[#1A202C]">
                <strong className="text-[#13294B]">Single-School Architecture Notice:</strong> Currently operating as a dedicated single-school deployment (<strong>Sri Vidya E.M High School</strong>). Multi-tenant onboarding and domain controls remain isolated here in `/platform-admin` and are excluded from everyday Principal workflows in `/management`.
              </div>
              <h3 className="text-base font-bold text-[#13294B]">Provisioned School Entities &amp; Domains</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await api.createInstitution(instForm);
                    setFeedback('Institution provisioned.');
                    loadPortal();
                  } catch (err) {
                    setFeedback(err.message);
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                <input required value={instForm.name} onChange={(e) => setInstForm({ ...instForm, name: e.target.value })} placeholder="Institution Name *" className="min-w-0 rounded-full bg-[#F4EFE6] border border-[#C5BBAE] px-4 py-2 text-xs text-[#1A202C] outline-none focus:border-[#13294B]" />
                <input required value={instForm.code} onChange={(e) => setInstForm({ ...instForm, code: e.target.value })} placeholder="School Code *" className="min-w-0 rounded-full bg-[#F4EFE6] border border-[#C5BBAE] px-4 py-2 text-xs text-[#1A202C] outline-none focus:border-[#13294B]" />
                <button type="submit" className="rounded-full bg-[#13294B] hover:bg-[#0C1B33] text-[#FFFFFF] px-4 py-2 text-xs font-bold transition">Provision Tenant</button>
              </form>
              {institutions.map((inst, i) => (
                <div key={inst._id || i} className="rounded-2xl bg-[#F4EFE6] border border-[#C5BBAE] p-4 text-xs flex justify-between items-center gap-3">
                  <div>
                    <div className="font-bold text-[#13294B]">{inst.name || 'Sri Vidya E.M High School'}</div>
                    <div className="font-mono text-[10.5px] text-[#4A5568]">
                      {inst.code || 'SCH-SRIVIDYA-001'} {inst.domain ? `• ${inst.domain}` : ''} {inst.city ? `• ${inst.city}` : ''}
                    </div>
                  </div>
                  <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#8A6116]">
                    {inst.status || 'ACTIVE'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-5">
              <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-6 space-y-3">
                <h3 className="text-base font-bold text-[#13294B]">Privileged Users &amp; Account Status</h3>
                {platformUsers.length === 0 ? (
                  <div className="text-xs text-[#4A5568]">No platform user rows loaded.</div>
                ) : (
                  platformUsers.slice(0, 25).map((u, i) => (
                    <div key={u._id || i} className="rounded-2xl bg-[#F4EFE6] border border-[#C5BBAE] px-4 py-3 text-xs flex flex-wrap justify-between items-center gap-2">
                      <div>
                        <span className="font-bold text-[#13294B]">{u.fullName || u.username}</span>{' '}
                        <span className="font-mono text-[10.5px] text-[#4A5568]">({u.employeeId || u.username})</span>
                        {u.email && <span className="ml-2 text-[#4A5568]">• {u.email}</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#EAE2D3] border border-[#C5BBAE] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#13294B]">
                          {u.accountStatus || u.status || 'Active'}
                        </span>
                        <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#8A6116]">
                          {u.role}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-6 space-y-3">
                <h3 className="text-base font-bold text-[#13294B]">Global Role Templates</h3>
                {platformRoles.length === 0 ? (
                  <div className="text-xs text-[#4A5568]">Default platform RBAC templates active across SUPER_ADMIN, PLATFORM_ADMIN, PRINCIPAL, SUB_SUPER_ADMIN, and SUB_ADMIN.</div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {platformRoles.map((r, i) => (
                      <div key={r._id || r.roleId || i} className="rounded-2xl bg-[#F4EFE6] border border-[#C5BBAE] p-4 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#13294B]">{r.name || r.roleName || r.roleId}</span>
                          <span className="font-mono text-[10px] font-bold text-[#8A6116]">{r.status || 'ACTIVE'}</span>
                        </div>
                        <p className="text-[#4A5568]">{r.description || 'Platform global role template'}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-6 space-y-3">
              <h3 className="text-base font-bold text-[#13294B]">Audit &amp; Security Logs</h3>
              {auditLogs.length === 0 ? (
                <div className="text-xs text-[#4A5568]">No recent security audit events.</div>
              ) : (
                auditLogs.slice(0, 30).map((log, i) => (
                  <div key={log._id || i} className="rounded-2xl bg-[#F4EFE6] border border-[#C5BBAE] px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#13294B]">{log.action || log.event || 'Audit Event'}</span>
                        {log.module && (
                          <span className="rounded-full bg-[#EAE2D3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#13294B]">
                            {log.module}
                          </span>
                        )}
                        {log.result && (
                          <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2 py-0.5 font-mono text-[10px] font-bold text-[#8A6116]">
                            {log.result}
                          </span>
                        )}
                      </div>
                      {(log.reason || log.user || log.actor) && (
                        <div className="text-[11px] text-[#4A5568]">
                          {log.user || log.actor ? `${log.user || log.actor} • ` : ''}{log.reason || ''}
                        </div>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-[#4A5568] shrink-0">
                      {String(log.timestamp || log.createdAt || '').slice(0, 19)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'infrastructure' && (
            <div className="space-y-5 text-xs">
              <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#13294B]">System Health &amp; Database Backups</h3>
                    <div className="text-[#4A5568] mt-0.5">
                      Status: <strong className="text-[#13294B]">{health.status || 'Operational'}</strong>
                      {health.uptimeSeconds ? ` • Uptime: ${Math.round(health.uptimeSeconds / 60)}m` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => api.startPlatformBackup().then(() => { setFeedback('Backup initiated.'); loadPortal(); }).catch(() => null)}
                    className="rounded-full bg-[#13294B] hover:bg-[#0C1B33] text-[#FFFFFF] px-4 py-2 font-bold transition"
                  >
                    Trigger Backup
                  </button>
                </div>
                {backups.length === 0 ? (
                  <div className="rounded-2xl bg-[#F4EFE6] border border-[#C5BBAE] px-4 py-3 text-[#4A5568]">
                    No database backup snapshots recorded yet.
                  </div>
                ) : (
                  backups.map((b, i) => (
                    <div key={b._id || i} className="rounded-2xl bg-[#F4EFE6] border border-[#C5BBAE] px-4 py-3 flex justify-between items-center">
                      <div>
                        <span className="font-mono font-bold text-[#13294B]">{b.backupId || b._id}</span>
                        {b.createdAt && <span className="ml-2 text-[#4A5568]">{String(b.createdAt).slice(0, 19)}</span>}
                      </div>
                      <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#8A6116]">
                        {b.status || 'VERIFIED'}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-6 space-y-3">
                <h3 className="text-base font-bold text-[#13294B]">Integration &amp; Service Gateways</h3>
                {platformGateways.length === 0 ? (
                  <div className="rounded-2xl bg-[#F4EFE6] border border-[#C5BBAE] px-4 py-3 text-[#4A5568]">
                    Core authentication, database, notification, and website integration gateways operational.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {platformGateways.map((gw, i) => (
                      <div key={gw.key || gw.name || i} className="rounded-2xl bg-[#F4EFE6] border border-[#C5BBAE] p-4 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#13294B]">{gw.name || gw.service || `Gateway ${i + 1}`}</div>
                          <div className="text-[11px] text-[#4A5568]">{gw.details || gw.endpoint || 'Platform service connector'}</div>
                        </div>
                        <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#8A6116]">
                          {gw.status || 'ACTIVE'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <BottomSheetModal
        open={Boolean(previewMaterial)}
        onClose={() => setPreviewMaterial(null)}
        title={previewMaterial?.title || 'Study Material'}
      >
        {previewMaterial && (
          <div className="space-y-3 text-xs">
            <div className="rounded-2xl bg-surface-tint p-4 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase text-brand-accent font-bold">
                  {previewMaterial.subject}
                </span>
                {previewMaterial.chapter && (
                  <span className="font-mono text-[10px] text-brand-dark/60">• {previewMaterial.chapter}</span>
                )}
              </div>
              <div className="font-bold text-sm">{previewMaterial.title}</div>
              <div className="text-brand-dark/65">
                Teacher: {previewMaterial.uploadedBy || 'Subject Faculty'} • {previewMaterial.fileType || 'PDF'}{' '}
                {previewMaterial.fileSize ? `(${previewMaterial.fileSize})` : ''}
                {previewMaterial.uploadedAt ? ` • ${previewMaterial.uploadedAt}` : ''}
              </div>
              {previewMaterial.summary && (
                <p className="text-brand-dark/80 pt-1.5 border-t border-black/10 leading-relaxed">
                  {previewMaterial.summary}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const textFallback = `${previewMaterial.title}\nSubject: ${previewMaterial.subject}\nChapter: ${previewMaterial.chapter || 'General'}\nTeacher: ${previewMaterial.uploadedBy || 'Faculty'}\n\n${previewMaterial.summary || ''}`;
                  const blob = new Blob([textFallback], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${String(previewMaterial.title || 'study-material').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.txt`;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                  setFeedback(`Downloaded: ${previewMaterial.title}`);
                }}
                className="rounded-full bg-brand-dark text-white px-5 py-2.5 font-bold"
              >
                Download {previewMaterial.fileType || 'Resource'}
              </button>
              <button
                type="button"
                onClick={() => setPreviewMaterial(null)}
                className="rounded-full bg-surface-tint border border-black/10 px-5 py-2.5 font-bold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>

      <BottomSheetModal open={parentCorrectionModal} onClose={() => setParentCorrectionModal(false)} title="Request Student Record Correction">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!selectedChildId) return;
            api
              .submitParentCorrectionRequest(selectedChildId, parentCorrectionForm)
              .then((res) => {
                const created = res?.data?.correction;
                if (created) {
                  setChildBundle((prev) => ({
                    ...prev,
                    correctionRequests: [created, ...(prev.correctionRequests || [])],
                  }));
                }
                setFeedback(res?.data?.message || 'Correction request submitted for administrative review.');
                setParentCorrectionForm({ module: 'STUDENT_RECORD', fieldToCorrect: '', currentValue: '', requestedValue: '', reason: '' });
                setParentCorrectionModal(false);
              })
              .catch((err) => setFeedback(err.message || 'Could not submit correction request.'));
          }}
          className="space-y-3 text-xs"
        >
          <MinimalSelect
            value={parentCorrectionForm.module}
            onChange={(val) => setParentCorrectionForm({ ...parentCorrectionForm, module: val })}
            label="Record Category"
            options={[
              { value: 'STUDENT_RECORD', label: 'Student Profile / Personal Detail' },
              { value: 'ATTENDANCE', label: 'Attendance Record' },
              { value: 'RESULTS', label: 'Examination Marks / Results' },
              { value: 'FEES', label: 'Fee / Receipt Entry' },
            ]}
          />
          <input
            required
            value={parentCorrectionForm.fieldToCorrect}
            onChange={(e) => setParentCorrectionForm({ ...parentCorrectionForm, fieldToCorrect: e.target.value })}
            placeholder="Field to Correct (e.g. Date of Birth, Guardian Phone) *"
            className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
          />
          <input
            value={parentCorrectionForm.currentValue}
            onChange={(e) => setParentCorrectionForm({ ...parentCorrectionForm, currentValue: e.target.value })}
            placeholder="Current Recorded Value"
            className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
          />
          <input
            required
            value={parentCorrectionForm.requestedValue}
            onChange={(e) => setParentCorrectionForm({ ...parentCorrectionForm, requestedValue: e.target.value })}
            placeholder="Requested Verified Value *"
            className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
          />
          <input
            required
            value={parentCorrectionForm.reason}
            onChange={(e) => setParentCorrectionForm({ ...parentCorrectionForm, reason: e.target.value })}
            placeholder="Reason / Supporting Document Note *"
            className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
          />
          <button type="submit" className="w-full rounded-full bg-brand-dark text-white py-3 font-bold">
            Submit Correction Request
          </button>
        </form>
      </BottomSheetModal>

      <BottomSheetModal open={passwordModal} onClose={() => setPasswordModal(false)} title="Change Password">
        <form onSubmit={handleChangePassword} className="space-y-3">
          <input required type="password" value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} placeholder="Current Password" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          <input required type="password" value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} placeholder="New Password (min 6 chars)" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          <input required type="password" value={pwdForm.confirmPassword} onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })} placeholder="Confirm New Password" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none" />
          {pwdForm.msg && <div className="text-xs font-medium text-brand-accent">{pwdForm.msg}</div>}
          <button type="submit" className="w-full rounded-full bg-brand-dark text-white py-3 text-xs font-bold">Update Password</button>
        </form>
      </BottomSheetModal>
    </PortalLayout>
  );
}
