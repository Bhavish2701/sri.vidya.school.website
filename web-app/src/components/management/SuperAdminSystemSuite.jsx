import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  HardDrive,
  History,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';

const USER_ROLES_OPTIONS = [
  'SUPER_ADMIN',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
  'PRINCIPAL',
  'SUB_ADMIN',
  'OFFICE',
  'ADMIN',
  'TEACHER',
  'FINANCE',
  'TRANSPORT',
  'STUDENT',
  'PARENT',
];

const WORKING_DAYS_OPTIONS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function fmtDateTime(d) {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SuperAdminSystemSuite({ user, section = 'users', onNavigateTab, onReload }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // 28. User Management state
  const [usersData, setUsersData] = useState({
    total: 0,
    activeCount: 0,
    suspendedCount: 0,
    lockedCount: 0,
    byRole: {},
    users: [],
  });
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [studentParentPanelOpen, setStudentParentPanelOpen] = useState(false);
  const [bulkPanelOpen, setBulkPanelOpen] = useState(false);
  const [studentsPicker, setStudentsPicker] = useState([]);
  const [userForm, setUserForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    role: 'SUB_ADMIN',
    employeeId: '',
    designation: '',
    department: 'Administration',
    phone: '',
    linkedStudentId: '',
  });
  const [spForm, setSpForm] = useState({
    studentId: '',
    createStudentLogin: true,
    createParentLogin: true,
    studentPassword: '',
    parentPassword: '',
    parentName: '',
    parentEmail: '',
    parentPhone: '',
  });
  const [bulkForm, setBulkForm] = useState({
    targetGroup: 'STUDENTS',
    defaultPassword: '',
  });
  const [recoveryTarget, setRecoveryTarget] = useState(null);
  const [recoveryForm, setRecoveryForm] = useState({ newPassword: '', unlockAccount: true, reason: '' });
  const [activityTarget, setActivityTarget] = useState(null);
  const [activityLogs, setActivityLogs] = useState([]);

  // 30. Platform Administration state
  const [platformOverview, setPlatformOverview] = useState(null);
  const [institutions, setInstitutions] = useState([]);
  const [showTenancyDrawer, setShowTenancyDrawer] = useState(false);
  const [instForm, setInstForm] = useState({ name: '', code: '' });

  // 31. Backup & Data Management state
  const [backups, setBackups] = useState([]);
  const [backupOverview, setBackupOverview] = useState({});
  const [recoveryRequests, setRecoveryRequests] = useState([]);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreForm, setRestoreForm] = useState({
    backupId: '',
    reason: '',
    confirmPhrase: '',
  });
  const [approveRestoreTarget, setApproveRestoreTarget] = useState(null);
  const [approvePhrase, setApprovePhrase] = useState('');

  // 32. System Configuration state
  const [configSubTab, setConfigSubTab] = useState('profile'); // 'profile' | 'academic' | 'operational'
  const [schoolConfig, setSchoolConfig] = useState(null);
  const [profileForm, setProfileForm] = useState({
    name: '',
    displayName: '',
    phone: '',
    email: '',
    board: '',
    recognitionNumber: '',
    udise: '',
  });
  const [academicCfgForm, setAcademicCfgForm] = useState({
    currentAcademicYear: '2026-2027',
    academicYearStructure: 'June – April (10 Months Calendar)',
    classNamingConvention: 'Nursery, LKG, UKG to Class 10',
    sectionNamingRule: 'Alphabetical Sections (A, B, C, D)',
    admissionPrefix: 'SV-',
    admissionFormat: 'SV-YYYY-NNNN',
    minSubjectPct: 35,
    minAggregatePct: 35,
    minExamEligibilityPct: 75,
    condonationAllowancePct: 10,
  });
  const [operationalCfgForm, setOperationalCfgForm] = useState({
    workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    periodsPerDay: 8,
    periodDurationMins: 45,
    morningRecessMins: 15,
    lunchBreakMins: 45,
    feeConvention: 'Quarterly (4 Instalments)',
    feeCount: 4,
    defaultLanguage: 'en-IN',
    sessionTimeoutMinutes: 240,
    notifySms: true,
    notifyEmail: true,
  });

  const userRoleUpper = String(user?.role || '').toUpperCase();
  const canOpenPlatformRoute = ['SUPER_ADMIN', 'PLATFORM_ADMIN'].includes(userRoleUpper);
  const isPrincipalRole = userRoleUpper === 'PRINCIPAL';

  async function loadSection() {
    setLoading(true);
    setFeedback({ type: '', text: '' });
    try {
      if (section === 'users') {
        const [res, stuRes] = await Promise.all([
          api.getSuperAdminUsers({
            role: userRoleFilter,
            search: userSearch.trim(),
          }),
          api.getStudents('limit=250').catch(() => null),
        ]);
        if (res) setUsersData(res);
        const stList = stuRes?.data?.students || stuRes?.students || [];
        setStudentsPicker(Array.isArray(stList) ? stList : []);
      } else if (section === 'platform') {
        const [ovRes, instRes] = await Promise.all([
          api.getSuperAdminPlatformOverview(),
          canOpenPlatformRoute ? api.getInstitutions().catch(() => null) : Promise.resolve(null),
        ]);
        setPlatformOverview(ovRes || null);
        setInstitutions(instRes?.data?.institutions || instRes?.institutions || []);
      } else if (section === 'backups') {
        const [ovRes, listRes, recRes] = await Promise.all([
          api.getSchoolBackupsOverview().catch(() => null),
          api.listSchoolBackups().catch(() => null),
          api.listBackupRecoveryRequests().catch(() => null),
        ]);
        setBackupOverview(ovRes?.data || ovRes || {});
        setBackups(listRes?.data?.backups || listRes?.backups || []);
        setRecoveryRequests(recRes?.data?.requests || recRes?.requests || recRes?.data || []);
      } else if (section === 'config') {
        const res = await api.getSchoolConfiguration('INST-001');
        const cfg = res?.data || res;
        setSchoolConfig(cfg || null);
        const sp = cfg?.schoolProfile || {};
        setProfileForm({
          name: sp.name || 'Sri Vidya EM High School',
          displayName: sp.displayName || 'Sri Vidya EM High School',
          phone: sp.contact?.phone || '',
          email: sp.contact?.email || '',
          board: sp.affiliation?.board || '',
          recognitionNumber: sp.affiliation?.recognitionNumber || '',
          udise: sp.affiliation?.udise || '',
        });
        const ac = cfg?.academicConfiguration || {};
        setAcademicCfgForm({
          currentAcademicYear: ac.currentAcademicYear || '2026-2027',
          academicYearStructure: ac.academicYearStructure || 'June – April (10 Months Calendar)',
          classNamingConvention: ac.classNamingConvention || 'Nursery, LKG, UKG to Class 10',
          sectionNamingRule: ac.sectionNamingRule || 'Alphabetical Sections (A, B, C, D)',
          admissionPrefix: ac.admissionNumberPolicy?.prefix || 'SV-',
          admissionFormat: ac.admissionNumberPolicy?.format || 'SV-YYYY-NNNN',
          minSubjectPct: Number(ac.passingCriteria?.minSubjectPct ?? 35),
          minAggregatePct: Number(ac.passingCriteria?.minAggregatePct ?? 35),
          minExamEligibilityPct: Number(ac.attendanceRules?.minExamEligibilityPct ?? 75),
          condonationAllowancePct: Number(ac.attendanceRules?.condonationAllowancePct ?? 10),
        });
        const op = cfg?.operationalDefaults || {};
        setOperationalCfgForm({
          workingDays:
            Array.isArray(op.workingDays) && op.workingDays.length > 0
              ? op.workingDays
              : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          periodsPerDay: Number(op.timetablePeriods?.periodsPerDay ?? 8),
          periodDurationMins: Number(op.timetablePeriods?.periodDurationMins ?? 45),
          morningRecessMins: Number(op.timetablePeriods?.morningRecessMins ?? 15),
          lunchBreakMins: Number(op.timetablePeriods?.lunchBreakMins ?? 45),
          feeConvention: op.feeInstalments?.convention || 'Quarterly (4 Instalments)',
          feeCount: Number(op.feeInstalments?.count ?? 4),
          defaultLanguage: op.defaultLanguage || 'en-IN',
          sessionTimeoutMinutes: Number(op.sessionTimeoutMinutes ?? 240),
          notifySms: op.notifySms !== false,
          notifyEmail: op.notifyEmail !== false,
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load governance data.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, userRoleFilter]);

  function generateLoginSuggestion() {
    const prefix = userForm.role === 'STUDENT' ? 'svstu' : userForm.role === 'PARENT' ? 'p_sv' : 'svemp';
    const cleanName = String(userForm.fullName || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 8);
    const suffix = String(Date.now()).slice(-3);
    setUserForm((f) => ({
      ...f,
      username: `${prefix}_${cleanName || 'staff'}${suffix}`,
      employeeId:
        f.employeeId ||
        (['STUDENT', 'PARENT'].includes(f.role) ? '' : `SV-EMP-${String(Date.now()).slice(-4)}`),
    }));
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.createSuperAdminUser(userForm);
      setCreateOpen(false);
      setUserForm({
        fullName: '',
        username: '',
        email: '',
        password: '',
        role: 'SUB_ADMIN',
        employeeId: '',
        designation: '',
        department: 'Administration',
        phone: '',
        linkedStudentId: '',
      });
      setFeedback({ type: 'success', text: 'User account provisioned cleanly without duplicates.' });
      await loadSection();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to create user account.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleProvisionStudentParent(e) {
    e.preventDefault();
    if (!spForm.studentId) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.provisionStudentParentAccounts(spForm);
      setFeedback({
        type: 'success',
        text: res?.message || 'Student and Parent accounts provisioned / linked cleanly.',
      });
      setStudentParentPanelOpen(false);
      setSpForm({
        studentId: '',
        createStudentLogin: true,
        createParentLogin: true,
        studentPassword: '',
        parentPassword: '',
        parentName: '',
        parentEmail: '',
        parentPhone: '',
      });
      await loadSection();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to provision student/parent logins.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkProvision(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.bulkProvisionSuperAdminUsers(bulkForm);
      setFeedback({
        type: 'success',
        text: res?.message || 'Bulk provisioning completed cleanly.',
      });
      setBulkPanelOpen(false);
      await loadSection();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Bulk provisioning failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleUserStatus(targetUser) {
    const nextStatus =
      targetUser.accountStatus === 'Suspended' || targetUser.isActive === false ? 'Active' : 'Suspended';
    if (
      !window.confirm(
        `Confirm sensitive security action: set account "${targetUser.username}" (${targetUser.role}) status to ${nextStatus}?`
      )
    ) {
      return;
    }
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.updateSuperAdminUserStatus(targetUser._id, nextStatus);
      setFeedback({ type: 'success', text: `Account ${targetUser.username} set to ${nextStatus}.` });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to update user status.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(targetUser, nextRole) {
    if (String(targetUser.role || '').toUpperCase() === String(nextRole || '').toUpperCase()) return;
    if (
      !window.confirm(
        `Confirm sensitive role change: change "${targetUser.username}" from ${targetUser.role} to ${nextRole}? This will be recorded in the audit log.`
      )
    ) {
      return;
    }
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.updateSuperAdminUserRole(targetUser._id, nextRole);
      setFeedback({ type: 'success', text: `Role for ${targetUser.username} updated to ${nextRole}.` });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to update role.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitRecovery(e) {
    e.preventDefault();
    if (!recoveryTarget) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.resetRecoverSuperAdminUser(recoveryTarget._id, recoveryForm);
      setFeedback({ type: 'success', text: res?.message || 'Account recovery completed.' });
      setRecoveryTarget(null);
      setRecoveryForm({ newPassword: '', unlockAccount: true, reason: '' });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to reset or recover account.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenActivity(targetUser) {
    setActivityTarget(targetUser);
    setActivityLogs([]);
    try {
      const res = await api.getSuperAdminUserActivity(targetUser._id);
      setActivityLogs(Array.isArray(res?.logs) ? res.logs : Array.isArray(res?.data?.logs) ? res.data.logs : []);
    } catch {
      setActivityLogs([]);
    }
  }

  async function handleTriggerBackup() {
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.startSchoolBackup({ scope: 'DATABASE', name: 'Manual Executive Snapshot' });
      setFeedback({ type: 'success', text: 'Database backup snapshot initiated.' });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to initiate backup.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifyBackup(backupId) {
    setSaving(true);
    try {
      await api.verifySchoolBackup(backupId);
      setFeedback({ type: 'success', text: `Verified SHA-256 integrity of backup ${backupId}.` });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Backup verification failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadBackup(backupId) {
    setSaving(true);
    try {
      const res = await api.downloadSchoolBackup(backupId);
      setFeedback({
        type: 'success',
        text: res?.message || `Archive export authorized and logged for ${backupId}.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Backup export restricted or unavailable.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateRestoreRequest(e) {
    e.preventDefault();
    if (restoreForm.confirmPhrase.trim().toUpperCase() !== 'CONFIRM RESTORE') {
      setFeedback({ type: 'error', text: 'Type exact security phrase CONFIRM RESTORE to submit.' });
      return;
    }
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.createBackupRecoveryRequest({
        backupId: restoreForm.backupId,
        reason: restoreForm.reason.trim(),
        scope: 'DATABASE',
        confirmationPhrase: restoreForm.confirmPhrase.trim().toUpperCase(),
      });
      setRestoreModalOpen(false);
      setRestoreForm({ backupId: '', reason: '', confirmPhrase: '' });
      setFeedback({ type: 'success', text: 'Data restoration request logged and awaiting second-step authorization.' });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not create restoration request.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleApproveRestore(e) {
    e.preventDefault();
    if (!approveRestoreTarget) return;
    if (approvePhrase.trim().toUpperCase() !== 'CONFIRM APPROVAL') {
      setFeedback({ type: 'error', text: 'Type CONFIRM APPROVAL to authorize data restoration.' });
      return;
    }
    setSaving(true);
    try {
      const recId = approveRestoreTarget.recoveryId || approveRestoreTarget._id;
      await api.approveBackupRecoveryRequest(recId, {
        decision: 'APPROVED',
        remarks: `Authorized by ${user?.fullName || user?.role}`,
        confirmationPhrase: approvePhrase.trim().toUpperCase(),
      });
      setApproveRestoreTarget(null);
      setApprovePhrase('');
      setFeedback({ type: 'success', text: `Recovery request ${recId} approved and logged.` });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Recovery approval failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateInstitution(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.createInstitution(instForm);
      setInstForm({ name: '', code: '' });
      setFeedback({ type: 'success', text: 'Institution tenant provisioned cleanly.' });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to provision institution.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveConfig(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      if (configSubTab === 'profile') {
        await api.updateSchoolConfigProfile({
          name: profileForm.name,
          displayName: profileForm.displayName,
          contact: {
            ...(schoolConfig?.schoolProfile?.contact || {}),
            phone: profileForm.phone,
            email: profileForm.email,
          },
          affiliation: {
            ...(schoolConfig?.schoolProfile?.affiliation || {}),
            board: profileForm.board,
            recognitionNumber: profileForm.recognitionNumber,
            udise: profileForm.udise,
          },
        });
      } else if (configSubTab === 'academic') {
        await api.updateSchoolConfigAcademic({
          currentAcademicYear: academicCfgForm.currentAcademicYear,
          academicYearStructure: academicCfgForm.academicYearStructure,
          classNamingConvention: academicCfgForm.classNamingConvention,
          sectionNamingRule: academicCfgForm.sectionNamingRule,
          admissionNumberPolicy: {
            ...(schoolConfig?.academicConfiguration?.admissionNumberPolicy || {}),
            prefix: academicCfgForm.admissionPrefix,
            format: academicCfgForm.admissionFormat,
          },
          passingCriteria: {
            ...(schoolConfig?.academicConfiguration?.passingCriteria || {}),
            minSubjectPct: Number(academicCfgForm.minSubjectPct) || 35,
            minAggregatePct: Number(academicCfgForm.minAggregatePct) || 35,
          },
          attendanceRules: {
            ...(schoolConfig?.academicConfiguration?.attendanceRules || {}),
            minExamEligibilityPct: Number(academicCfgForm.minExamEligibilityPct) || 75,
            condonationAllowancePct: Number(academicCfgForm.condonationAllowancePct) || 10,
          },
        });
      } else {
        await api.updateSchoolConfigOperational({
          workingDays: operationalCfgForm.workingDays,
          timetablePeriods: {
            periodsPerDay: Number(operationalCfgForm.periodsPerDay) || 8,
            periodDurationMins: Number(operationalCfgForm.periodDurationMins) || 45,
            morningRecessMins: Number(operationalCfgForm.morningRecessMins) || 15,
            lunchBreakMins: Number(operationalCfgForm.lunchBreakMins) || 45,
          },
          feeInstalments: {
            ...(schoolConfig?.operationalDefaults?.feeInstalments || {}),
            convention: operationalCfgForm.feeConvention,
            count: Number(operationalCfgForm.feeCount) || 4,
          },
          defaultLanguage: operationalCfgForm.defaultLanguage,
          sessionTimeoutMinutes: Number(operationalCfgForm.sessionTimeoutMinutes) || 240,
          notifySms: Boolean(operationalCfgForm.notifySms),
          notifyEmail: Boolean(operationalCfgForm.notifyEmail),
        });
      }
      setFeedback({ type: 'success', text: 'System school configuration published cleanly.' });
      await loadSection();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to update configuration.' });
    } finally {
      setSaving(false);
    }
  }

  const SECTION_HEADERS = {
    users: {
      title: 'User Management',
      subtitle:
        'Provision Super Admin, Sub Super Admin, Sub Admin, Office Staff, Faculty, Student & Parent accounts without duplicates, manage recovery, and review account activity.',
      icon: Users,
    },
    platform: {
      title: 'Platform Administration',
      subtitle:
        'Authorised Principal entry point separating Sri Vidya school operations from platform infrastructure, tenancy, security telemetry & gateways.',
      icon: Server,
    },
    backups: {
      title: 'Backup & Data Management',
      subtitle:
        'Monitor last & scheduled backups, verify SHA-256 snapshot integrity, export archives, and enforce two-step security verification on data restoration.',
      icon: Database,
    },
    config: {
      title: 'System Configuration',
      subtitle:
        'Configure Sri Vidya school working days, academic year & examination policies, class/section conventions, fee instalments, notifications, languages & sessions.',
      icon: Sliders,
    },
  };

  const hdr = SECTION_HEADERS[section] || SECTION_HEADERS.users;
  const HdrIcon = hdr.icon;

  const latestBackup = backups[0] || backupOverview?.latestBackup || null;
  const verifiedBackupsCount = backups.filter((b) =>
    ['VERIFIED', 'SUCCESS'].includes(String(b.verificationStatus || b.status || '').toUpperCase())
  ).length;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE]/80 border-t-[3px] border-t-[#B48327] shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBF3DB] text-[#8A6116] border border-[#B48327]">
              <HdrIcon className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#13294B]">{hdr.title}</h2>
              <p className="text-xs sm:text-sm text-[#4A5568]">{hdr.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {section === 'users' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen((v) => !v);
                    setStudentParentPanelOpen(false);
                    setBulkPanelOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#13294B] text-[#FFFFFF] px-3.5 py-2 text-xs font-semibold hover:bg-[#0C1B33]"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Provision Staff / Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudentParentPanelOpen((v) => !v);
                    setCreateOpen(false);
                    setBulkPanelOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF] border border-[#13294B] text-[#13294B] px-3.5 py-2 text-xs font-semibold hover:bg-[#EAE2D3]"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Student &amp; Parent Logins
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBulkPanelOpen((v) => !v);
                    setCreateOpen(false);
                    setStudentParentPanelOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBF3DB] border border-[#B48327] text-[#8A6116] px-3.5 py-2 text-xs font-semibold hover:bg-[#EAE2D3]"
                >
                  <Users className="w-3.5 h-3.5" />
                  Bulk Provision
                </button>
              </>
            )}
            {section === 'backups' && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleTriggerBackup}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#13294B] text-[#FFFFFF] px-3.5 py-2 text-xs font-semibold hover:bg-[#0C1B33] disabled:opacity-50"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  {saving ? 'Initiating...' : 'Trigger Backup'}
                </button>
                <button
                  type="button"
                  onClick={() => setRestoreModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBF3DB] border border-[#B48327] text-[#8A6116] px-3.5 py-2 text-xs font-semibold hover:bg-[#EAE2D3]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Request Restoration
                </button>
              </>
            )}
            {section === 'platform' && canOpenPlatformRoute && (
              <button
                type="button"
                onClick={() => navigate('/platform-admin')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#13294B] text-[#FFFFFF] px-3.5 py-2 text-xs font-semibold hover:bg-[#0C1B33]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Platform Admin Route
              </button>
            )}
            <button
              type="button"
              onClick={loadSection}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] text-[#13294B] px-3.5 py-2 text-xs font-semibold hover:bg-[#EAE2D3] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {feedback.text && (
          <div
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'bg-[#EAE2D3] border-[#C5BBAE] text-[#13294B]'
                : 'bg-[#FBF3DB] border-[#B48327] text-[#8A6116]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* SECTION 1: 28. USER MANAGEMENT */}
      {section === 'users' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#4A5568]">Total Accounts</p>
              <p className="text-2xl font-bold text-[#13294B] mt-1">{usersData.total || 0}</p>
            </div>
            <div className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#4A5568]">Active Logins</p>
              <p className="text-2xl font-bold text-[#13294B] mt-1">{usersData.activeCount || 0}</p>
            </div>
            <div className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#4A5568]">Suspended Accounts</p>
              <p className="text-2xl font-bold text-[#8A6116] mt-1">{usersData.suspendedCount || 0}</p>
            </div>
            <div className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#4A5568]">Locked / Recovery</p>
              <p className="text-2xl font-bold text-[#8A6116] mt-1">{usersData.lockedCount || 0}</p>
            </div>
          </div>

          {createOpen && (
            <form onSubmit={handleCreateUser} className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#13294B]">
                  Create Authorised School Account (Duplicate-Checked)
                </h3>
                <button
                  type="button"
                  onClick={generateLoginSuggestion}
                  className="rounded-xl bg-[#FBF3DB] border border-[#B48327] px-3 py-1.5 text-[11px] font-bold text-[#8A6116]"
                >
                  Generate Login &amp; Emp ID
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <input
                  required
                  placeholder="Full Name *"
                  value={userForm.fullName}
                  onChange={(e) => setUserForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
                <input
                  required
                  placeholder="Login Username *"
                  value={userForm.username}
                  onChange={(e) => setUserForm((f) => ({ ...f, username: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
                <input
                  required
                  type="email"
                  placeholder="Email Address *"
                  value={userForm.email}
                  onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Initial Password *"
                  value={userForm.password}
                  onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm((f) => ({ ...f, role: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-[#1A202C]"
                >
                  {USER_ROLES_OPTIONS.filter((r) =>
                    !isPrincipalRole || !['SUPER_ADMIN', 'PLATFORM_ADMIN'].includes(r)
                  ).map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <input
                  placeholder="Employee ID (e.g. SV-EMP-105)"
                  value={userForm.employeeId}
                  onChange={(e) => setUserForm((f) => ({ ...f, employeeId: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
                <input
                  placeholder="Designation"
                  value={userForm.designation}
                  onChange={(e) => setUserForm((f) => ({ ...f, designation: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
                <input
                  placeholder="Department"
                  value={userForm.department}
                  onChange={(e) => setUserForm((f) => ({ ...f, department: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
                <input
                  placeholder="Phone"
                  value={userForm.phone}
                  onChange={(e) => setUserForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
              </div>
              {['PARENT', 'STUDENT'].includes(userForm.role) && (
                <div className="text-xs">
                  <label className="block font-semibold text-[#13294B] mb-1">
                    Link with Student Record
                  </label>
                  <select
                    value={userForm.linkedStudentId}
                    onChange={(e) => setUserForm((f) => ({ ...f, linkedStudentId: e.target.value }))}
                    className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-[#1A202C]"
                  >
                    <option value="">-- Optional: Select Student to Link --</option>
                    {studentsPicker.map((st) => (
                      <option key={st._id} value={st._id}>
                        {st.admissionNo} — {st.fullName} (Class {st.class} {st.section || 'A'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-[#C5BBAE] px-4 py-2 text-xs font-semibold text-[#1A202C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#13294B] text-[#FFFFFF] px-4 py-2 text-xs font-semibold hover:bg-[#0C1B33]"
                >
                  {saving ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          )}

          {studentParentPanelOpen && (
            <form onSubmit={handleProvisionStudentParent} className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] p-5 space-y-4 text-xs">
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">
                  Student &amp; Parent Login Provisioning + Family Linking
                </h3>
                <p className="text-[#4A5568]">
                  Generates Student Login IDs and Parent/Guardian accounts linked to the student record. Skips automatically if an account already exists.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  required
                  value={spForm.studentId}
                  onChange={(e) => {
                    const sid = e.target.value;
                    const stu = studentsPicker.find((s) => s._id === sid);
                    setSpForm((f) => ({
                      ...f,
                      studentId: sid,
                      parentName: stu?.parentName || stu?.fatherName || '',
                      parentEmail: stu?.parentEmail || '',
                      parentPhone: stu?.parentPhone || '',
                    }));
                  }}
                  className="sm:col-span-2 rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-[#1A202C]"
                >
                  <option value="">Select Enrolled Student *</option>
                  {studentsPicker.map((st) => (
                    <option key={st._id} value={st._id}>
                      {st.admissionNo} — {st.fullName} (Class {st.class} {st.section || 'A'})
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 rounded-xl bg-[#F4EFE6] px-3 py-2 font-semibold text-[#13294B]">
                  <input
                    type="checkbox"
                    checked={spForm.createStudentLogin}
                    onChange={(e) => setSpForm((f) => ({ ...f, createStudentLogin: e.target.checked }))}
                  />
                  <span>Create / Verify Student Login ID</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl bg-[#F4EFE6] px-3 py-2 font-semibold text-[#13294B]">
                  <input
                    type="checkbox"
                    checked={spForm.createParentLogin}
                    onChange={(e) => setSpForm((f) => ({ ...f, createParentLogin: e.target.checked }))}
                  />
                  <span>Create / Link Parent Account</span>
                </label>
                <input
                  placeholder="Parent Full Name (if new)"
                  value={spForm.parentName}
                  onChange={(e) => setSpForm((f) => ({ ...f, parentName: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2"
                />
                <input
                  placeholder="Parent Email (if new)"
                  value={spForm.parentEmail}
                  onChange={(e) => setSpForm((f) => ({ ...f, parentEmail: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStudentParentPanelOpen(false)}
                  className="rounded-xl border border-[#C5BBAE] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !spForm.studentId}
                  className="rounded-xl bg-[#13294B] text-[#FFFFFF] px-4 py-2 font-semibold hover:bg-[#0C1B33] disabled:opacity-50"
                >
                  {saving ? 'Provisioning...' : 'Provision & Link Accounts'}
                </button>
              </div>
            </form>
          )}

          {bulkPanelOpen && (
            <form onSubmit={handleBulkProvision} className="bg-[#FFFFFF] rounded-2xl border border-[#B48327] p-5 space-y-3 text-xs">
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">
                  Bulk Account Provisioning (Duplicate-Protected)
                </h3>
                <p className="text-[#4A5568]">
                  Generates missing portal accounts for existing database records. Existing accounts are automatically skipped so duplicates are never created.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={bulkForm.targetGroup}
                  onChange={(e) => setBulkForm((f) => ({ ...f, targetGroup: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2"
                >
                  <option value="STUDENTS">Active Students without Logins</option>
                  <option value="PARENTS">Parents / Guardians without Logins</option>
                  <option value="FACULTY">Active Faculty without Logins</option>
                </select>
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Initial Default Password (min 6 chars) *"
                  value={bulkForm.defaultPassword}
                  onChange={(e) => setBulkForm((f) => ({ ...f, defaultPassword: e.target.value }))}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#13294B] text-[#FFFFFF] px-4 py-2 font-semibold hover:bg-[#0C1B33] disabled:opacity-50"
                >
                  {saving ? 'Running...' : 'Execute Bulk Provision'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] overflow-hidden">
            <div className="p-4 border-b border-[#EAE2D3] space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'ALL', label: 'All Users' },
                  { id: 'SUPER_ADMIN', label: 'Super Admin' },
                  { id: 'SUB_SUPER_ADMIN', label: 'Sub Super Admin' },
                  { id: 'SUB_ADMIN', label: 'Sub Admin' },
                  { id: 'OFFICE', label: 'Office Staff' },
                  { id: 'TEACHER', label: 'Faculty' },
                  { id: 'STUDENT', label: 'Students' },
                  { id: 'PARENT', label: 'Parents' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setUserRoleFilter(cat.id)}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold border transition ${
                      userRoleFilter === cat.id
                        ? 'bg-[#13294B] text-[#FFFFFF] border-[#13294B]'
                        : 'bg-[#F4EFE6] text-[#13294B] border-[#C5BBAE] hover:bg-[#EAE2D3]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadSection()}
                  placeholder="Search name, username, employee/admission ID, role..."
                  className="flex-1 min-w-[200px] rounded-xl border border-[#C5BBAE] px-3 py-2 text-xs"
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs"
                >
                  <option value="ALL">All Categories</option>
                  {USER_ROLES_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={loadSection}
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3]"
                >
                  Filter
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#C5BBAE] bg-[#F4EFE6] text-[11px] uppercase tracking-wider text-[#4A5568]">
                    <th className="py-3 px-4">User &amp; Login ID</th>
                    <th className="py-3 px-4">Role Assignment</th>
                    <th className="py-3 px-4">Details / Linked Records</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Last Login</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3]">
                  {(usersData.users || []).map((u) => {
                    const suspended = u.accountStatus === 'Suspended' || u.isActive === false;
                    const isSelf = String(u._id) === String(user?._id);
                    const isLocked = u.lockUntil && new Date(u.lockUntil) > new Date();
                    return (
                      <tr key={u._id} className="hover:bg-[#F4EFE6]/60">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#13294B]">{u.fullName}</p>
                          <p className="text-[11px] font-mono text-[#4A5568]">
                            @{u.username} {u.employeeId ? `· ${u.employeeId}` : ''} · {u.email}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            disabled={saving || isSelf}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u, e.target.value)}
                            className="rounded-lg border border-[#C5BBAE] bg-[#FFFFFF] px-2 py-1 font-mono text-[11px] font-bold text-[#13294B] disabled:opacity-60"
                          >
                            {USER_ROLES_OPTIONS.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 text-[#4A5568]">
                          {u.role === 'PARENT' && Array.isArray(u.children) && u.children.length > 0 ? (
                            <span>
                              Linked: {u.children.map((c) => `${c.fullName} (${c.admissionNo})`).join(', ')}
                            </span>
                          ) : u.role === 'STUDENT' && u.studentProfile?.admissionNo ? (
                            <span>
                              Adm {u.studentProfile.admissionNo} · Class {u.studentProfile.class}
                            </span>
                          ) : (
                            <span>
                              {u.designation || '—'} · {u.department || 'Administration'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                              suspended || isLocked
                                ? 'bg-[#EAE2D3] text-[#13294B] border-[#C5BBAE]'
                                : 'bg-[#FBF3DB] text-[#8A6116] border-[#B48327]'
                            }`}
                          >
                            {isLocked ? 'Locked' : suspended ? 'Suspended' : 'Active'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[11px] text-[#4A5568]">{fmtDateTime(u.lastLogin)}</td>
                        <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenActivity(u)}
                            className="rounded-lg border border-[#C5BBAE] px-2 py-1 text-[11px] font-semibold text-[#13294B] hover:bg-[#EAE2D3]"
                            title="View account login & audit activity"
                          >
                            Activity
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRecoveryTarget(u);
                              setRecoveryForm({ newPassword: '', unlockAccount: true, reason: '' });
                            }}
                            className="rounded-lg border border-[#B48327] bg-[#FBF3DB] px-2 py-1 text-[11px] font-semibold text-[#8A6116] hover:bg-[#EAE2D3]"
                            title="Reset password or recover locked account"
                          >
                            Recovery
                          </button>
                          <button
                            type="button"
                            disabled={saving || isSelf}
                            onClick={() => handleToggleUserStatus(u)}
                            className="rounded-lg border border-[#C5BBAE] px-2 py-1 text-[11px] font-semibold text-[#13294B] hover:bg-[#EAE2D3] disabled:opacity-45"
                          >
                            {suspended ? 'Activate' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: 30. PLATFORM ADMINISTRATION */}
      {section === 'platform' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#FBF3DB] border border-[#B48327] p-4 text-xs text-[#1A202C] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <div className="font-bold text-[#13294B] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#8A6116]" />
                <span>School Portal vs. Platform Administration Boundary</span>
              </div>
              <p className="text-[#4A5568]">
                Daily academic, student, finance, and staff operations belong in the <strong>Sri Vidya School Portal</strong>. Platform Administration governs infrastructure telemetry, institutions &amp; tenancy, cross-platform role access, audit &amp; security logs, and gateways as a distinct governance layer.
              </p>
            </div>
            {canOpenPlatformRoute && (
              <button
                type="button"
                onClick={() => setShowTenancyDrawer((v) => !v)}
                className="rounded-xl border border-[#13294B] bg-[#FFFFFF] px-3.5 py-2 font-semibold text-[#13294B] hover:bg-[#EAE2D3] shrink-0"
              >
                {showTenancyDrawer ? 'Hide Tenancy Controls' : 'Institutions & Tenancy'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            {[
              { label: 'Total Users', value: platformOverview?.totalUsers ?? 0 },
              { label: 'Active Students', value: platformOverview?.activeStudents ?? 0 },
              { label: 'Faculty & Staff', value: platformOverview?.activeTeachers ?? 0 },
              { label: 'Audit Logs (30d)', value: platformOverview?.auditCount30d ?? 0 },
              { label: 'Denied Events (30d)', value: platformOverview?.deniedCount30d ?? 0 },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] p-4">
                <p className="text-[11px] font-bold uppercase text-[#4A5568]">{kpi.label}</p>
                <p className="text-2xl font-bold text-[#13294B] mt-1">{kpi.value}</p>
              </div>
            ))}
          </div>

          {/* 5 Platform Administration Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => onNavigateTab?.('users')}
              className="text-left bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] p-5 hover:bg-[#F4EFE6]/50 transition"
            >
              <Users className="w-5 h-5 text-[#13294B] mb-2" />
              <h3 className="text-sm font-bold text-[#13294B]">Users &amp; Role Access</h3>
              <p className="text-xs text-[#4A5568] mt-1">Manage institutional accounts, provisioning, recovery, and role governance.</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('activity')}
              className="text-left bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] p-5 hover:bg-[#F4EFE6]/50 transition"
            >
              <Activity className="w-5 h-5 text-[#13294B] mb-2" />
              <h3 className="text-sm font-bold text-[#13294B]">Audit &amp; Security Logs</h3>
              <p className="text-xs text-[#4A5568] mt-1">Inspect immutable login events, permission changes, and denied access alerts.</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('backups')}
              className="text-left bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] p-5 hover:bg-[#F4EFE6]/50 transition"
            >
              <Database className="w-5 h-5 text-[#13294B] mb-2" />
              <h3 className="text-sm font-bold text-[#13294B]">Health, Backups &amp; Gateways</h3>
              <p className="text-xs text-[#4A5568] mt-1">
                {platformOverview?.backups?.totalBackups ?? 0} snapshots stored • School charter &amp; gateway health active.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('permissions')}
              className="text-left bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] p-5 hover:bg-[#F4EFE6]/50 transition"
            >
              <ShieldAlert className="w-5 h-5 text-[#13294B] mb-2" />
              <h3 className="text-sm font-bold text-[#13294B]">Three-Tier Hierarchy Matrix</h3>
              <p className="text-xs text-[#4A5568] mt-1">Configure Tier 1/2/3 boundaries, presets, and delegated permissions.</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.('configuration')}
              className="text-left bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] p-5 hover:bg-[#F4EFE6]/50 transition"
            >
              <Settings className="w-5 h-5 text-[#13294B] mb-2" />
              <h3 className="text-sm font-bold text-[#13294B]">System Configuration</h3>
              <p className="text-xs text-[#4A5568] mt-1">Academic year rules, working days, fee instalments &amp; session policies.</p>
            </button>
          </div>

          {canOpenPlatformRoute && showTenancyDrawer && (
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">
                  Institutions &amp; Tenancy ({institutions.length})
                </h3>
                <p className="text-xs text-[#4A5568]">
                  Multi-tenant infrastructure provisioning — kept separate from daily single-school Principal operations.
                </p>
              </div>
              <form onSubmit={handleCreateInstitution} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  required
                  value={instForm.name}
                  onChange={(e) => setInstForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Institution Name *"
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-xs text-[#1A202C]"
                />
                <input
                  required
                  value={instForm.code}
                  onChange={(e) => setInstForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="School Code (e.g. SCH-SV-02) *"
                  className="rounded-xl border border-[#C5BBAE] px-3 py-2 text-xs text-[#1A202C]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#13294B] text-[#FFFFFF] px-4 py-2 text-xs font-semibold hover:bg-[#0C1B33] disabled:opacity-50"
                >
                  {saving ? 'Provisioning...' : 'Provision Tenant'}
                </button>
              </form>
              {institutions.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {institutions.map((inst, i) => (
                    <div key={inst._id || i} className="rounded-xl bg-[#F4EFE6] border border-[#C5BBAE] p-3.5 text-xs flex justify-between items-center">
                      <div>
                        <p className="font-bold text-[#13294B]">{inst.name || 'Sri Vidya EM High School'}</p>
                        <p className="font-mono text-[11px] text-[#4A5568]">{inst.code || 'SCH-SRIVIDYA-001'}</p>
                      </div>
                      <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2.5 py-0.5 text-[10px] font-bold text-[#8A6116]">
                        {inst.status || 'ACTIVE'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: 31. BACKUP & DATA MANAGEMENT */}
      {section === 'backups' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#4A5568]">Database Backup Status</p>
              <p className="text-lg font-bold text-[#13294B] mt-1">
                {backupOverview?.status || (backups.length > 0 ? 'HEALTHY / ENCRYPTED' : 'READY')}
              </p>
            </div>
            <div className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#4A5568]">Last Backup Date</p>
              <p className="text-sm font-bold text-[#13294B] mt-1.5">
                {latestBackup ? fmtDateTime(latestBackup.completionTime || latestBackup.createdAt) : 'No backups yet'}
              </p>
            </div>
            <div className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#4A5568]">Scheduled Backup</p>
              <p className="text-sm font-bold text-[#13294B] mt-1.5">
                {backupOverview?.schedule || 'Daily 02:00 AM IST'}
              </p>
            </div>
            <div className="rounded-xl bg-[#FFFFFF] border border-[#C5BBAE] p-4">
              <p className="text-[11px] font-bold uppercase text-[#4A5568]">Verified Snapshots</p>
              <p className="text-2xl font-bold text-[#8A6116] mt-1">
                {verifiedBackupsCount} / {backups.length}
              </p>
            </div>
          </div>

          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EAE2D3] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">Backup History &amp; Export Controls</h3>
                <p className="text-xs text-[#4A5568]">
                  AES-256 encrypted snapshots • All verification &amp; archive exports are audit-logged
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#C5BBAE] bg-[#F4EFE6] text-[11px] uppercase text-[#4A5568]">
                    <th className="py-3 px-4">Backup ID</th>
                    <th className="py-3 px-4">Snapshot Name</th>
                    <th className="py-3 px-4">Scope &amp; Size</th>
                    <th className="py-3 px-4">Verification</th>
                    <th className="py-3 px-4">Completed At</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3]">
                  {backups.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-[#4A5568]">
                        No database backup snapshots recorded yet.
                      </td>
                    </tr>
                  ) : (
                    backups.map((b) => (
                      <tr key={b.backupId || b._id} className="hover:bg-[#F4EFE6]/50">
                        <td className="py-3 px-4 font-mono font-bold text-[#13294B]">{b.backupId || b._id}</td>
                        <td className="py-3 px-4 text-[#1A202C] font-medium">{b.name || 'Database Snapshot'}</td>
                        <td className="py-3 px-4 text-[#4A5568]">{b.scope || 'DATABASE'} · {b.sizeFormatted || '—'}</td>
                        <td className="py-3 px-4">
                          <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2.5 py-0.5 text-[10px] font-bold text-[#8A6116]">
                            {b.verificationStatus || b.status || 'SUCCESS'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[11px] text-[#4A5568]">{fmtDateTime(b.completionTime || b.createdAt)}</td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleVerifyBackup(b.backupId || b._id)}
                            className="rounded-lg border border-[#C5BBAE] px-2.5 py-1 text-[11px] font-semibold text-[#13294B] hover:bg-[#EAE2D3]"
                          >
                            Verify Integrity
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDownloadBackup(b.backupId || b._id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#13294B] text-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#0C1B33]"
                          >
                            <Download className="w-3 h-3" />
                            Export
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Data Restoration Requests & Recovery Records */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">
                  Data Restoration Requests &amp; Recovery Records ({recoveryRequests.length})
                </h3>
                <p className="text-[#4A5568]">
                  Restoration requires a typed security confirmation phrase and explicit Principal / Super Admin approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestoreModalOpen(true)}
                className="rounded-xl bg-[#13294B] text-[#FFFFFF] px-3.5 py-2 font-semibold hover:bg-[#0C1B33]"
              >
                + Initiate Restoration Request
              </button>
            </div>
            {recoveryRequests.length === 0 ? (
              <div className="rounded-xl bg-[#F4EFE6] p-4 text-[#4A5568]">
                No data restoration or point-in-time recovery requests logged.
              </div>
            ) : (
              <div className="divide-y divide-[#EAE2D3]">
                {recoveryRequests.map((req) => (
                  <div key={req.recoveryId || req._id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-[#13294B]">
                        {req.recoveryId || req._id} • Snapshot {req.backupId || 'Latest'}
                      </div>
                      <div className="text-[#4A5568]">{req.reason || 'Requested recovery operation'}</div>
                      <div className="text-[11px] font-mono text-[#4A5568]">
                        Requested by {req.requestedBy || 'Admin'} • {fmtDateTime(req.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#8A6116]">
                        {req.status || 'PENDING'}
                      </span>
                      {['PENDING', 'PENDING_APPROVAL'].includes(String(req.status || '').toUpperCase()) && (
                        <button
                          type="button"
                          onClick={() => {
                            setApproveRestoreTarget(req);
                            setApprovePhrase('');
                          }}
                          className="rounded-lg bg-[#13294B] text-[#FFFFFF] px-3 py-1 font-semibold hover:bg-[#0C1B33]"
                        >
                          Authorize Restore
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: 32. SYSTEM CONFIGURATION */}
      {section === 'config' && (
        <form onSubmit={handleSaveConfig} className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap gap-2 border-b border-[#EAE2D3] pb-3">
            {[
              { id: 'profile', label: 'School Profile & Charter' },
              { id: 'academic', label: 'Academic Year, Attendance & Exams' },
              { id: 'operational', label: 'Working Days, Fees, Notifications & Sessions' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setConfigSubTab(t.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  configSubTab === t.id
                    ? 'bg-[#13294B] text-[#FFFFFF]'
                    : 'bg-[#F4EFE6] text-[#13294B] hover:bg-[#EAE2D3]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {configSubTab === 'profile' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Institution Legal Name</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Display Title</label>
                <input
                  type="text"
                  value={profileForm.displayName}
                  onChange={(e) => setProfileForm((p) => ({ ...p, displayName: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Primary Contact Phone</label>
                <input
                  type="text"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Official Email</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Board Affiliation</label>
                <input
                  type="text"
                  value={profileForm.board}
                  onChange={(e) => setProfileForm((p) => ({ ...p, board: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Recognition &amp; U-DISE+</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Recognition No."
                    value={profileForm.recognitionNumber}
                    onChange={(e) => setProfileForm((p) => ({ ...p, recognitionNumber: e.target.value }))}
                    className="w-1/2 rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                  />
                  <input
                    type="text"
                    placeholder="U-DISE+ Code"
                    value={profileForm.udise}
                    onChange={(e) => setProfileForm((p) => ({ ...p, udise: e.target.value }))}
                    className="w-1/2 rounded-xl border border-[#C5BBAE] px-3 py-2 text-[#1A202C]"
                  />
                </div>
              </div>
            </div>
          )}

          {configSubTab === 'academic' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Current Academic Year</label>
                <input
                  value={academicCfgForm.currentAcademicYear}
                  onChange={(e) => setAcademicCfgForm((p) => ({ ...p, currentAcademicYear: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Academic Calendar Structure</label>
                <input
                  value={academicCfgForm.academicYearStructure}
                  onChange={(e) => setAcademicCfgForm((p) => ({ ...p, academicYearStructure: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Class Naming Settings</label>
                <input
                  value={academicCfgForm.classNamingConvention}
                  onChange={(e) => setAcademicCfgForm((p) => ({ ...p, classNamingConvention: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Section Naming Rule</label>
                <input
                  value={academicCfgForm.sectionNamingRule}
                  onChange={(e) => setAcademicCfgForm((p) => ({ ...p, sectionNamingRule: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Subject Pass % / Aggregate Pass %</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={academicCfgForm.minSubjectPct}
                    onChange={(e) => setAcademicCfgForm((p) => ({ ...p, minSubjectPct: e.target.value }))}
                    className="w-1/2 rounded-xl border border-[#C5BBAE] px-3 py-2"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={academicCfgForm.minAggregatePct}
                    onChange={(e) => setAcademicCfgForm((p) => ({ ...p, minAggregatePct: e.target.value }))}
                    className="w-1/2 rounded-xl border border-[#C5BBAE] px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#13294B] mb-1">Min Attendance % / Condonation %</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={academicCfgForm.minExamEligibilityPct}
                    onChange={(e) => setAcademicCfgForm((p) => ({ ...p, minExamEligibilityPct: e.target.value }))}
                    className="w-1/2 rounded-xl border border-[#C5BBAE] px-3 py-2"
                  />
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={academicCfgForm.condonationAllowancePct}
                    onChange={(e) => setAcademicCfgForm((p) => ({ ...p, condonationAllowancePct: e.target.value }))}
                    className="w-1/2 rounded-xl border border-[#C5BBAE] px-3 py-2"
                  />
                </div>
              </div>
            </div>
          )}

          {configSubTab === 'operational' && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#13294B] mb-2">School Working Days</label>
                <div className="flex flex-wrap gap-2">
                  {WORKING_DAYS_OPTIONS.map((day) => {
                    const active = operationalCfgForm.workingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() =>
                          setOperationalCfgForm((p) => ({
                            ...p,
                            workingDays: active
                              ? p.workingDays.filter((d) => d !== day)
                              : [...p.workingDays, day],
                          }))
                        }
                        className={`rounded-xl px-3 py-1.5 font-semibold border ${
                          active
                            ? 'bg-[#13294B] text-[#FFFFFF] border-[#13294B]'
                            : 'bg-[#F4EFE6] text-[#13294B] border-[#C5BBAE]'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-[#13294B] mb-1">Periods Per Day</label>
                  <input
                    type="number"
                    min={4}
                    max={12}
                    value={operationalCfgForm.periodsPerDay}
                    onChange={(e) => setOperationalCfgForm((p) => ({ ...p, periodsPerDay: e.target.value }))}
                    className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#13294B] mb-1">Period Duration (Mins)</label>
                  <input
                    type="number"
                    min={20}
                    max={90}
                    value={operationalCfgForm.periodDurationMins}
                    onChange={(e) => setOperationalCfgForm((p) => ({ ...p, periodDurationMins: e.target.value }))}
                    className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#13294B] mb-1">Fee Instalment Policy</label>
                  <input
                    value={operationalCfgForm.feeConvention}
                    onChange={(e) => setOperationalCfgForm((p) => ({ ...p, feeConvention: e.target.value }))}
                    className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#13294B] mb-1">Language &amp; Session Timeout</label>
                  <div className="flex gap-2">
                    <select
                      value={operationalCfgForm.defaultLanguage}
                      onChange={(e) => setOperationalCfgForm((p) => ({ ...p, defaultLanguage: e.target.value }))}
                      className="w-1/2 rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-2 py-2"
                    >
                      <option value="en-IN">English (IN)</option>
                      <option value="te-IN">Telugu (తెలుగు)</option>
                      <option value="hi-IN">Hindi (हिन्दी)</option>
                    </select>
                    <input
                      type="number"
                      min={15}
                      max={1440}
                      title="Session timeout (minutes)"
                      value={operationalCfgForm.sessionTimeoutMinutes}
                      onChange={(e) => setOperationalCfgForm((p) => ({ ...p, sessionTimeoutMinutes: e.target.value }))}
                      className="w-1/2 rounded-xl border border-[#C5BBAE] px-2 py-2"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 font-semibold text-[#13294B]">
                  <input
                    type="checkbox"
                    checked={operationalCfgForm.notifySms}
                    onChange={(e) => setOperationalCfgForm((p) => ({ ...p, notifySms: e.target.checked }))}
                  />
                  <span>SMS Notification Dispatch Enabled</span>
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-[#13294B]">
                  <input
                    type="checkbox"
                    checked={operationalCfgForm.notifyEmail}
                    onChange={(e) => setOperationalCfgForm((p) => ({ ...p, notifyEmail: e.target.checked }))}
                  />
                  <span>Email Notification Dispatch Enabled</span>
                </label>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-[#EAE2D3]">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#13294B] text-[#FFFFFF] px-4 py-2 text-xs font-semibold hover:bg-[#0C1B33] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      )}

      {/* MODAL: ACCOUNT RESET & RECOVERY */}
      <BottomSheetModal
        open={Boolean(recoveryTarget)}
        onClose={() => setRecoveryTarget(null)}
        title={`Account Reset & Recovery — ${recoveryTarget?.fullName || ''}`}
        subtitle={`@${recoveryTarget?.username || ''} (${recoveryTarget?.role || ''})`}
      >
        <form onSubmit={handleSubmitRecovery} className="space-y-3 text-xs">
          <input
            type="password"
            minLength={6}
            value={recoveryForm.newPassword}
            onChange={(e) => setRecoveryForm((f) => ({ ...f, newPassword: e.target.value }))}
            placeholder="New Recovery Password (optional, min 6 chars)"
            className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
          />
          <label className="flex items-center gap-2 font-semibold text-[#13294B]">
            <input
              type="checkbox"
              checked={recoveryForm.unlockAccount}
              onChange={(e) => setRecoveryForm((f) => ({ ...f, unlockAccount: e.target.checked }))}
            />
            <span>Clear Lockout, Reset Failed Attempts &amp; Activate Account</span>
          </label>
          <input
            value={recoveryForm.reason}
            onChange={(e) => setRecoveryForm((f) => ({ ...f, reason: e.target.value }))}
            placeholder="Audit reason for reset / recovery"
            className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRecoveryTarget(null)} className="rounded-xl border border-[#C5BBAE] px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-xl bg-[#13294B] text-[#FFFFFF] px-4 py-2 font-semibold">
              {saving ? 'Processing...' : 'Execute Recovery'}
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: ACCOUNT ACTIVITY INSPECTOR */}
      <BottomSheetModal
        open={Boolean(activityTarget)}
        onClose={() => setActivityTarget(null)}
        title={`Account Activity — ${activityTarget?.fullName || ''}`}
        subtitle={`Last Login: ${fmtDateTime(activityTarget?.lastLogin)} • Failed Attempts: ${activityTarget?.failedLoginAttempts || 0}`}
      >
        <div className="space-y-2 text-xs max-h-80 overflow-y-auto">
          {activityLogs.length === 0 ? (
            <div className="rounded-xl bg-[#F4EFE6] p-4 text-[#4A5568]">No recorded audit events for this account yet.</div>
          ) : (
            activityLogs.map((log) => (
              <div key={log._id} className="rounded-xl bg-[#F4EFE6] border border-[#C5BBAE] p-3 flex justify-between gap-2">
                <div>
                  <div className="font-bold text-[#13294B]">{log.action} ({log.module})</div>
                  <div className="text-[#4A5568]">{log.reason || log.recordReference}</div>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-[10px] font-bold text-[#8A6116]">{log.result || 'SUCCESS'}</span>
                  <div className="font-mono text-[10px] text-[#4A5568]">{fmtDateTime(log.createdAt || log.timestamp)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </BottomSheetModal>

      {/* MODAL: REQUEST DATA RESTORATION (SECURITY VERIFICATION) */}
      <BottomSheetModal
        open={restoreModalOpen}
        onClose={() => setRestoreModalOpen(false)}
        title="Initiate Database Restoration Request"
        subtitle="Destructive data operations require strong security confirmation"
      >
        <form onSubmit={handleCreateRestoreRequest} className="space-y-3 text-xs">
          <select
            required
            value={restoreForm.backupId}
            onChange={(e) => setRestoreForm((f) => ({ ...f, backupId: e.target.value }))}
            className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2"
          >
            <option value="">Select Snapshot to Restore *</option>
            {backups.map((b) => (
              <option key={b.backupId || b._id} value={b.backupId || b._id}>
                {b.backupId || b._id} — {b.name || 'Snapshot'} ({fmtDateTime(b.completionTime || b.createdAt)})
              </option>
            ))}
          </select>
          <textarea
            required
            rows={2}
            value={restoreForm.reason}
            onChange={(e) => setRestoreForm((f) => ({ ...f, reason: e.target.value }))}
            placeholder="Incident / recovery justification *"
            className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2"
          />
          <div>
            <label className="block font-bold text-[#8A6116] mb-1">
              Security Confirmation: Type CONFIRM RESTORE *
            </label>
            <input
              required
              value={restoreForm.confirmPhrase}
              onChange={(e) => setRestoreForm((f) => ({ ...f, confirmPhrase: e.target.value }))}
              placeholder="CONFIRM RESTORE"
              className="w-full rounded-xl border border-[#B48327] bg-[#FBF3DB] px-3 py-2 font-mono font-bold text-[#13294B]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRestoreModalOpen(false)} className="rounded-xl border border-[#C5BBAE] px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-xl bg-[#13294B] text-[#FFFFFF] px-4 py-2 font-semibold">
              {saving ? 'Logging...' : 'Submit Restoration Request'}
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: AUTHORIZE RESTORE EXECUTION */}
      <BottomSheetModal
        open={Boolean(approveRestoreTarget)}
        onClose={() => setApproveRestoreTarget(null)}
        title={`Authorize Recovery — ${approveRestoreTarget?.recoveryId || ''}`}
        subtitle="Second-factor security verification required"
      >
        <form onSubmit={handleApproveRestore} className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#FBF3DB] border border-[#B48327] p-3 text-[#1A202C]">
            Target Snapshot: <strong>{approveRestoreTarget?.backupId || 'Latest'}</strong>
          </div>
          <div>
            <label className="block font-bold text-[#8A6116] mb-1">
              Security Confirmation: Type CONFIRM APPROVAL *
            </label>
            <input
              required
              value={approvePhrase}
              onChange={(e) => setApprovePhrase(e.target.value)}
              placeholder="CONFIRM APPROVAL"
              className="w-full rounded-xl border border-[#B48327] bg-[#FBF3DB] px-3 py-2 font-mono font-bold text-[#13294B]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setApproveRestoreTarget(null)} className="rounded-xl border border-[#C5BBAE] px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-xl bg-[#13294B] text-[#FFFFFF] px-4 py-2 font-semibold">
              {saving ? 'Authorizing...' : 'Approve & Log Recovery'}
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
