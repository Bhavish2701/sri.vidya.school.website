import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  BookOpen,
  Building2,
  Download,
  Edit3,
  Eye,
  Filter,
  Hash,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import MinimalSelect from '../MinimalSelect';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const ACCOUNT_PROVISIONING_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
]);

const EXECUTIVE_SUPERVISION_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
]);

const SUB_TABS = [
  { key: 'directory', label: 'Faculty Directory', icon: Users },
  { key: 'allocations', label: 'Subjects & Class Teacher', icon: BookOpen },
  { key: 'employee-ids', label: 'Employee IDs', icon: Hash },
  { key: 'contacts', label: 'Contact & Employment', icon: Phone },
  { key: 'accounts', label: 'Account Status & Access', icon: ShieldCheck },
  { key: 'supervision', label: 'Availability & Supervision', icon: UserCheck },
];

const DEPARTMENT_OPTIONS = [
  'Mathematics',
  'Sciences',
  'Languages',
  'Social Studies',
  'Primary Wing',
  'Computer Science',
  'Physical Education',
  'Administration',
].map((d) => ({ value: d, label: d }));

const DESIGNATION_OPTIONS = [
  'Teaching Faculty',
  'Senior PGT Faculty',
  'TGT Faculty',
  'PRT Primary Faculty',
  'Head of Department (HOD)',
  'Lab Assistant',
  'Physical Director',
  'Office Administrator',
].map((d) => ({ value: d, label: d }));

const EMPLOYMENT_TYPE_OPTIONS = [
  { value: 'Permanent', label: 'Permanent' },
  { value: 'Probation', label: 'Probation' },
  { value: 'Contract', label: 'Contract' },
  { value: 'Guest Faculty', label: 'Guest Faculty' },
];

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_LEAVE', label: 'On Leave' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'RESIGNED', label: 'Resigned' },
];

const SECTION_OPTIONS = ['A', 'B', 'C', 'D'].map((s) => ({ value: s, label: `Section ${s}` }));

const BLOOD_GROUP_OPTIONS = [
  { value: '', label: 'Not Recorded' },
  ...['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => ({ value: b, label: b })),
];

const PERMISSION_KEYS = [
  { key: 'canMarkAttendance', label: 'Mark Daily Attendance' },
  { key: 'canEnterMarks', label: 'Enter Examination Marks' },
  { key: 'canCreateExams', label: 'Create Exam Blueprints' },
  { key: 'canViewAllStudents', label: 'View All Class Students' },
  { key: 'canManageMaterials', label: 'Upload Study Materials & Homework' },
  { key: 'canSendAnnouncements', label: 'Send Class Announcements' },
  { key: 'canViewReports', label: 'View Academic Reports' },
];

export default function FacultyManagementSuite({
  user,
  teachers = [],
  onReload,
}) {
  const [subTab, setSubTab] = useState('directory');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [catFilter, setCatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Employee ID helpers & Non-teaching staff
  const [nextEmpInfo, setNextEmpInfo] = useState({ nextEmployeeId: 'SV-TEA-001', totalFaculty: 0 });
  const [empCheckQuery, setEmpCheckQuery] = useState('');
  const [empCheckResult, setEmpCheckResult] = useState(null);
  const [nonTeachingStaff, setNonTeachingStaff] = useState([]);
  const [supervisionData, setSupervisionData] = useState(null);
  const [supervisionLoading, setSupervisionLoading] = useState(false);

  const isExecutiveSupervisor = EXECUTIVE_SUPERVISION_ROLES.has(
    String(user?.role || '').toUpperCase()
  );
  const visibleSubTabs = useMemo(
    () => (isExecutiveSupervisor ? SUB_TABS : SUB_TABS.filter((t) => t.key !== 'supervision')),
    [isExecutiveSupervisor]
  );

  // Modals
  const [addModal, setAddModal] = useState(false);
  const [profileModal, setProfileModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [allocModal, setAllocModal] = useState(false);
  const [empIdModal, setEmpIdModal] = useState(false);
  const [statusModal, setStatusModal] = useState(false);
  const [accountModal, setAccountModal] = useState(false);
  const [permModal, setPermModal] = useState(false);
  const [modalError, setModalError] = useState('');

  const [selectedTeacher, setSelectedTeacher] = useState(null);

  const canManageAccountsAndPerms = ACCOUNT_PROVISIONING_ROLES.has(
    String(user?.role || '').toUpperCase()
  );

  // Forms
  const [addForm, setAddForm] = useState({
    employeeId: '',
    fullName: '',
    gender: 'female',
    staffCategory: 'Teaching',
    designation: 'Teaching Faculty',
    department: 'Mathematics',
    employmentType: 'Permanent',
    qualification: 'M.Sc, B.Ed',
    experienceYears: '3',
    specialization: 'Mathematics',
    assignedSubjectsText: 'Mathematics',
    email: '',
    phone: '',
    address: '',
    bloodGroup: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    emergencyName: '',
    emergencyRelation: '',
    emergencyPhone: '',
    initialClass: '',
    initialSection: 'A',
    initialSubject: 'Mathematics',
    isClassTeacher: false,
    createAccount: false,
  });

  const [editForm, setEditForm] = useState({
    _id: '',
    employeeId: '',
    fullName: '',
    gender: 'female',
    staffCategory: 'Teaching',
    designation: 'Teaching Faculty',
    department: 'Mathematics',
    employmentType: 'Permanent',
    qualification: '',
    experienceYears: '0',
    specialization: '',
    email: '',
    phone: '',
    address: '',
    bloodGroup: '',
    joiningDate: '',
    emergencyName: '',
    emergencyRelation: '',
    emergencyPhone: '',
    auditReason: '',
  });

  const [allocForm, setAllocForm] = useState({
    teacherId: '',
    teacherName: '',
    employeeId: '',
    subjectsText: '',
    assignedClasses: [],
    newClass: 'Class 10',
    newSection: 'A',
    newSubject: 'Mathematics',
    newIsClassTeacher: false,
    reason: '',
  });

  const [empIdForm, setEmpIdForm] = useState({
    teacherId: '',
    teacherName: '',
    currentEmpId: '',
    newEmpId: '',
    reason: '',
  });

  const [statusForm, setStatusForm] = useState({
    teacherId: '',
    teacherName: '',
    employeeId: '',
    nextStatus: 'ACTIVE',
    reason: '',
  });

  const [accountForm, setAccountForm] = useState({
    teacherId: '',
    teacherName: '',
    employeeId: '',
    username: '',
    password: '',
    role: 'TEACHER',
    isActive: true,
  });
  const isPrincipalLevel = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(
    String(user?.role || '').toUpperCase()
  );

  const [permForm, setPermForm] = useState({
    teacherId: '',
    teacherName: '',
    employeeId: '',
    permissions: {
      canMarkAttendance: true,
      canEnterMarks: true,
      canCreateExams: false,
      canViewAllStudents: false,
      canManageMaterials: true,
      canSendAnnouncements: true,
      canViewReports: true,
    },
    reason: '',
  });

  const safeTeachers = Array.isArray(teachers) ? teachers : [];
  const manageableTeachers = useMemo(
    () => safeTeachers.filter((t) => !t.isExecutiveLeadership),
    [safeTeachers]
  );

  function notify(text, type = 'success') {
    setFeedback({ type, text });
  }

  async function refreshNextEmployeeId(category = 'Teaching') {
    try {
      const res = await api.getNextEmployeeId(category);
      if (res?.data) setNextEmpInfo(res.data);
      return res?.data?.nextEmployeeId || 'SV-TEA-001';
    } catch {
      return `SV-TEA-${String(manageableTeachers.length + 1).padStart(3, '0')}`;
    }
  }

  async function loadSupervision() {
    if (!isExecutiveSupervisor) return;
    setSupervisionLoading(true);
    try {
      const res = await api.getSubSuperAdminFacultySupervision();
      setSupervisionData(res?.data || null);
    } catch {
      setSupervisionData(null);
    } finally {
      setSupervisionLoading(false);
    }
  }

  useEffect(() => {
    if (isExecutiveSupervisor) {
      loadSupervision();
    }
  }, [isExecutiveSupervisor, safeTeachers.length]);

  async function loadNonTeaching() {
    try {
      const res = await api.getNonTeachingStaff();
      const list = res?.data?.staff || [];
      setNonTeachingStaff(Array.isArray(list) ? list : []);
    } catch {
      setNonTeachingStaff([]);
    }
  }

  useEffect(() => {
    refreshNextEmployeeId('Teaching');
    loadNonTeaching();
  }, [safeTeachers.length]);

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return safeTeachers.filter((t) => {
      const name = String(t.fullName || t.name || '').toLowerCase();
      const empId = String(t.employeeId || '').toLowerCase();
      const desig = String(t.designation || '').toLowerCase();
      const dept = String(t.department || '').toLowerCase();
      const subj = [...(t.assignedSubjects || []), t.specialization || ''].join(' ').toLowerCase();
      const email = String(t.email || '').toLowerCase();
      const phone = String(t.phone || '').toLowerCase();
      const matchQ =
        !q ||
        name.includes(q) ||
        empId.includes(q) ||
        desig.includes(q) ||
        dept.includes(q) ||
        subj.includes(q) ||
        email.includes(q) ||
        phone.includes(q);
      const matchDept = deptFilter === 'ALL' || dept.includes(deptFilter.toLowerCase()) || subj.includes(deptFilter.toLowerCase());
      const catVal = t.staffCategory || (t.isExecutiveLeadership ? 'Non-Teaching' : 'Teaching');
      const matchCat = catFilter === 'ALL' || catVal === catFilter;
      const matchSt = statusFilter === 'ALL' || String(t.status || 'ACTIVE').toUpperCase() === statusFilter;
      return matchQ && matchDept && matchCat && matchSt;
    });
  }, [safeTeachers, search, deptFilter, catFilter, statusFilter]);

  // Modal openers
  async function openAddModal() {
    setModalError('');
    const nextId = await refreshNextEmployeeId('Teaching');
    setAddForm({
      employeeId: nextId,
      fullName: '',
      gender: 'female',
      staffCategory: 'Teaching',
      designation: 'Teaching Faculty',
      department: 'Mathematics',
      employmentType: 'Permanent',
      qualification: 'M.Sc, B.Ed',
      experienceYears: '3',
      specialization: 'Mathematics',
      assignedSubjectsText: 'Mathematics',
      email: '',
      phone: '',
      address: '',
      bloodGroup: '',
      joiningDate: new Date().toISOString().slice(0, 10),
      emergencyName: '',
      emergencyRelation: '',
      emergencyPhone: '',
      initialClass: '',
      initialSection: 'A',
      initialSubject: 'Mathematics',
      isClassTeacher: false,
      createAccount: false,
    });
    setAddModal(true);
  }

  async function openProfileModal(t) {
    setSelectedTeacher(t);
    setProfileModal(true);
    if (t._id && !t.isExecutiveLeadership) {
      try {
        const res = await api.getTeacher(t._id);
        if (res?.data?.teacher) setSelectedTeacher(res.data.teacher);
      } catch {}
    }
  }

  function openEditModal(t) {
    setModalError('');
    const ec = t.emergencyContact || {};
    setEditForm({
      _id: t._id,
      employeeId: t.employeeId || '',
      fullName: t.fullName || '',
      gender: String(t.gender || 'female').toLowerCase(),
      staffCategory: t.staffCategory || 'Teaching',
      designation: t.designation || 'Teaching Faculty',
      department: t.department || 'Academics',
      employmentType: t.employmentType || 'Permanent',
      qualification: t.qualification || '',
      experienceYears: String(t.experienceYears ?? 0),
      specialization: t.specialization || '',
      email: t.email || '',
      phone: t.phone || '',
      address: t.address || '',
      bloodGroup: t.bloodGroup || '',
      joiningDate: t.joiningDate ? String(t.joiningDate).slice(0, 10) : '',
      emergencyName: ec.name || '',
      emergencyRelation: ec.relation || '',
      emergencyPhone: ec.phone || '',
      auditReason: '',
    });
    setEditModal(true);
  }

  function openAllocModal(t) {
    setModalError('');
    const subjectsList =
      Array.isArray(t.assignedSubjects) && t.assignedSubjects.length > 0
        ? t.assignedSubjects
        : [t.specialization || 'Mathematics'].filter(Boolean);
    setAllocForm({
      teacherId: t._id,
      teacherName: t.fullName,
      employeeId: t.employeeId,
      subjectsText: subjectsList.join(', '),
      assignedClasses: Array.isArray(t.assignedClasses) ? [...t.assignedClasses] : [],
      newClass: 'Class 10',
      newSection: 'A',
      newSubject: subjectsList[0] || 'Mathematics',
      newIsClassTeacher: false,
      reason: '',
    });
    setAllocModal(true);
  }

  function openEmpIdModal(t) {
    setModalError('');
    setEmpIdForm({
      teacherId: t._id,
      teacherName: t.fullName,
      currentEmpId: t.employeeId,
      newEmpId: t.employeeId,
      reason: '',
    });
    setEmpIdModal(true);
  }

  function openStatusModal(t) {
    setModalError('');
    setStatusForm({
      teacherId: t._id,
      teacherName: t.fullName,
      employeeId: t.employeeId,
      nextStatus: String(t.status || 'ACTIVE').toUpperCase(),
      reason: '',
    });
    setStatusModal(true);
  }

  function openAccountModal(t) {
    setModalError('');
    setAccountForm({
      teacherId: t._id,
      teacherName: t.fullName,
      employeeId: t.employeeId,
      username: t.user?.username || String(t.employeeId || '').toLowerCase(),
      password: '',
      role: t.user?.role || 'TEACHER',
      isActive: t.accountStatus !== 'DISABLED',
    });
    setAccountModal(true);
  }

  function openPermModal(t) {
    setModalError('');
    setPermForm({
      teacherId: t._id,
      teacherName: t.fullName,
      employeeId: t.employeeId,
      permissions: {
        canMarkAttendance: t.permissions?.canMarkAttendance !== false,
        canEnterMarks: t.permissions?.canEnterMarks !== false,
        canCreateExams: Boolean(t.permissions?.canCreateExams),
        canViewAllStudents: Boolean(t.permissions?.canViewAllStudents),
        canManageMaterials: t.permissions?.canManageMaterials !== false,
        canSendAnnouncements: t.permissions?.canSendAnnouncements !== false,
        canViewReports: t.permissions?.canViewReports !== false,
      },
      reason: '',
    });
    setPermModal(true);
  }

  // Submit handlers
  async function handleAddSubmit(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const assignedSubjects = addForm.assignedSubjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const assignedClasses = addForm.initialClass
        ? [
            {
              class: normalizeClassForApi(addForm.initialClass),
              section: addForm.initialSection || 'A',
              subject: addForm.initialSubject.trim() || addForm.specialization || 'General',
              isClassTeacher: Boolean(addForm.isClassTeacher),
            },
          ]
        : [];
      const payload = {
        employeeId: addForm.employeeId.trim().toUpperCase(),
        fullName: addForm.fullName.trim(),
        gender: addForm.gender,
        staffCategory: addForm.staffCategory,
        designation: addForm.designation,
        department: addForm.department,
        employmentType: addForm.employmentType,
        qualification: addForm.qualification.trim(),
        experienceYears: Number(addForm.experienceYears) || 0,
        specialization: addForm.specialization.trim() || assignedSubjects[0] || 'General',
        assignedSubjects,
        assignedClasses,
        email: addForm.email.trim(),
        phone: addForm.phone.trim(),
        address: addForm.address.trim() || 'Visakhapatnam, Andhra Pradesh',
        bloodGroup: addForm.bloodGroup || undefined,
        joiningDate: addForm.joiningDate || undefined,
        emergencyContact: {
          name: addForm.emergencyName.trim(),
          relation: addForm.emergencyRelation.trim(),
          phone: addForm.emergencyPhone.trim(),
        },
        ...(canManageAccountsAndPerms ? { createAccount: Boolean(addForm.createAccount) } : {}),
      };
      const res = await api.createTeacher(payload);
      const created = res?.data?.teacher || res?.data;
      setAddModal(false);
      notify(
        `Faculty profile created: ${created?.fullName || payload.fullName} (${created?.employeeId || payload.employeeId}).`
      );
      await Promise.all([onReload?.(), refreshNextEmployeeId(addForm.staffCategory)]);
    } catch (err) {
      setModalError(err.message || 'Unable to save faculty member.');
    } finally {
      setSaving(false);
    }
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.updateTeacher(editForm._id, {
        fullName: editForm.fullName.trim(),
        gender: editForm.gender,
        staffCategory: editForm.staffCategory,
        designation: editForm.designation,
        department: editForm.department,
        employmentType: editForm.employmentType,
        qualification: editForm.qualification.trim(),
        experienceYears: Number(editForm.experienceYears) || 0,
        specialization: editForm.specialization.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        address: editForm.address.trim(),
        bloodGroup: editForm.bloodGroup || undefined,
        joiningDate: editForm.joiningDate || undefined,
        emergencyContact: {
          name: editForm.emergencyName.trim(),
          relation: editForm.emergencyRelation.trim(),
          phone: editForm.emergencyPhone.trim(),
        },
        auditReason: editForm.auditReason.trim() || 'Faculty profile updated via Sub Admin portal',
      });
      setEditModal(false);
      notify(`Updated faculty profile for ${editForm.fullName} (${editForm.employeeId}).`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not update faculty profile.');
    } finally {
      setSaving(false);
    }
  }

  function addClassAllocationRow() {
    const cls = normalizeClassForApi(allocForm.newClass);
    const sec = allocForm.newSection || 'A';
    const sub = allocForm.newSubject.trim() || 'General';
    setAllocForm((prev) => {
      const filtered = prev.assignedClasses.filter(
        (a) => !(a.class === cls && a.section === sec && a.subject === sub)
      );
      return {
        ...prev,
        assignedClasses: [
          ...filtered,
          { class: cls, section: sec, subject: sub, isClassTeacher: Boolean(prev.newIsClassTeacher) },
        ],
      };
    });
  }

  async function handleAllocSubmit(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const subjects = allocForm.subjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await api.updateTeacherAllocations(allocForm.teacherId, {
        assignedSubjects: subjects,
        assignedClasses: allocForm.assignedClasses,
        reason: allocForm.reason.trim() || 'Updated subject & class teacher allocations',
      });
      setAllocModal(false);
      notify(`Updated subject & class teacher allocations for ${allocForm.teacherName}.`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not save allocations.');
    } finally {
      setSaving(false);
    }
  }

  async function handleEmpIdSubmit(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.updateEmployeeId(empIdForm.teacherId, {
        employeeId: empIdForm.newEmpId.trim().toUpperCase(),
        reason: empIdForm.reason.trim() || `Changed from ${empIdForm.currentEmpId}`,
      });
      setEmpIdModal(false);
      notify(`Employee ID updated to ${empIdForm.newEmpId.trim().toUpperCase()} for ${empIdForm.teacherName}.`);
      await Promise.all([onReload?.(), refreshNextEmployeeId()]);
    } catch (err) {
      setModalError(err.message || 'Unable to update Employee ID.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckEmpId() {
    setEmpCheckResult(null);
    if (!empCheckQuery.trim()) return;
    try {
      const res = await api.checkEmployeeId(empCheckQuery.trim());
      setEmpCheckResult(res?.data || null);
    } catch (err) {
      setEmpCheckResult({ error: err.message });
    }
  }

  async function handleStatusSubmit(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.updateTeacherStatus(statusForm.teacherId, {
        status: statusForm.nextStatus,
        reason: statusForm.reason.trim() || `Status changed to ${statusForm.nextStatus}`,
      });
      setStatusModal(false);
      notify(`Employment status updated to ${statusForm.nextStatus} for ${statusForm.teacherName}.`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not update status.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAccountSubmit(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.provisionTeacherAccount(accountForm.teacherId, {
        username: accountForm.username.trim(),
        password: accountForm.password || undefined,
        role: isPrincipalLevel ? accountForm.role : undefined,
        isActive: accountForm.isActive,
      });
      setAccountModal(false);
      notify(`Updated login account for ${accountForm.teacherName}.`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Account creation is restricted to authorized roles.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePermSubmit(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.updateTeacherPermissions(permForm.teacherId, {
        permissions: permForm.permissions,
        reason: permForm.reason.trim(),
      });
      setPermModal(false);
      notify(`Updated workspace permissions for ${permForm.teacherName}.`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Permission assignment is restricted to authorized roles.');
    } finally {
      setSaving(false);
    }
  }

  function exportCsv() {
    const header = 'Employee ID,Full Name,Category,Designation,Department,Subjects,Class Teacher,Phone,Email,Employment Status,Account Status\n';
    const rows = filteredTeachers
      .map((t) => {
        const ct = (t.assignedClasses || [])
          .filter((c) => c.isClassTeacher)
          .map((c) => `${formatClassLabel(c.class)}-${c.section}`)
          .join('; ');
        return [
          t.employeeId,
          t.fullName,
          t.staffCategory || 'Teaching',
          t.designation || 'Teaching Faculty',
          t.department || 'Academics',
          (t.assignedSubjects || [t.specialization]).filter(Boolean).join('; '),
          ct || 'None',
          t.phone || '',
          t.email || '',
          t.status || 'ACTIVE',
          t.accountStatus || (t.user ? 'ACTIVE' : 'PENDING_PROVISIONING'),
        ]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',');
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Sri_Vidya_Faculty_Staff_Directory.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeCount = manageableTeachers.filter((t) => String(t.status || 'ACTIVE').toUpperCase() === 'ACTIVE').length;
  const classTeachersCount = manageableTeachers.filter((t) =>
    (t.assignedClasses || []).some((c) => c.isClassTeacher)
  ).length;

  return (
    <div className="space-y-4">
      {/* KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'FACULTY & STAFF', val: safeTeachers.length, sub: `${manageableTeachers.length} teaching/staff records` },
          { label: 'ACTIVE DUTY', val: activeCount, sub: `${manageableTeachers.length - activeCount} leave / inactive` },
          { label: 'CLASS TEACHERS', val: classTeachersCount, sub: 'Assigned section mentors' },
          { label: 'NEXT EMPLOYEE ID', val: nextEmpInfo.nextEmployeeId, sub: canManageAccountsAndPerms ? 'Executive Provisioning Active' : 'Sub Admin Directory Mode' },
        ].map((k) => (
          <div key={k.label} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-4 sm:p-5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">{k.label}</div>
            <div className="text-xl sm:text-2xl font-bold font-mono mt-1.5 text-brand-dark">{k.val}</div>
            <div className="text-[11px] text-brand-dark/60 mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Role Governance Notice */}
      {!canManageAccountsAndPerms && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-800" />
          <div>
            <strong>Account Governance Boundary:</strong> You can monitor faculty &amp; staff profiles, Employee IDs, designations, departments, subject &amp; class-teacher allocations, availability, and employment status.{' '}
            <strong>Account creation and privileged account changes remain strictly restricted to the Super Admin / Principal.</strong>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback.text && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2 border ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-accent-soft border-brand-accent/25 text-brand-accent'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback({ type: '', text: '' })} className="font-mono text-[10px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-2 flex gap-1.5 overflow-x-auto no-scrollbar">
        {visibleSubTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setSubTab(t.key)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-brand-dark text-white'
                  : 'bg-surface-tint text-brand-dark/75 hover:text-brand-dark'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. FACULTY DIRECTORY */}
      {subTab === 'directory' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Faculty &amp; Staff Directory</h3>
              <p className="text-xs text-brand-dark/60">
                Manage authorized employee profiles, designations, subjects, class teacher duties, and employment status.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportCsv}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" /> Add Faculty Member
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, employee ID, department, subject, phone..."
                className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2.5 text-xs outline-none"
              />
            </div>
            <MinimalSelect
              value={deptFilter}
              onChange={setDeptFilter}
              label="Department"
              options={[{ value: 'ALL', label: 'All Departments' }, ...DEPARTMENT_OPTIONS]}
            />
            <MinimalSelect
              value={catFilter}
              onChange={setCatFilter}
              label="Category"
              options={[
                { value: 'ALL', label: 'All Categories' },
                { value: 'Teaching', label: 'Teaching Faculty' },
                { value: 'Non-Teaching', label: 'Non-Teaching / Admin' },
              ]}
            />
            <MinimalSelect
              value={statusFilter}
              onChange={setStatusFilter}
              label="Status"
              options={[{ value: 'ALL', label: 'All Statuses' }, ...STATUS_OPTIONS]}
            />
          </div>

          {(search || deptFilter !== 'ALL' || catFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <div className="flex items-center justify-between text-xs text-brand-dark/65">
              <span>Showing <strong>{filteredTeachers.length}</strong> of <strong>{safeTeachers.length}</strong> staff records</span>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDeptFilter('ALL');
                  setCatFilter('ALL');
                  setStatusFilter('ALL');
                }}
                className="font-bold text-brand-accent inline-flex items-center gap-1"
              >
                <Filter className="w-3 h-3" /> Reset Filters
              </button>
            </div>
          )}

          {filteredTeachers.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-muted">
              No faculty or staff records match your current search and filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-ink-muted">
                    <th className="py-2.5 pr-3">Employee ID</th>
                    <th className="py-2.5 pr-3">Name &amp; Designation</th>
                    <th className="py-2.5 pr-3">Department</th>
                    <th className="py-2.5 pr-3">Subjects &amp; Class Teacher</th>
                    <th className="py-2.5 pr-3">Contact</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTeachers.map((t) => {
                    const isExec = Boolean(t.isExecutiveLeadership);
                    const subjects =
                      Array.isArray(t.assignedSubjects) && t.assignedSubjects.length > 0
                        ? t.assignedSubjects.join(', ')
                        : t.specialization || 'General';
                    const classTeacherOf = (t.assignedClasses || [])
                      .filter((c) => c.isClassTeacher)
                      .map((c) => `${formatClassLabel(c.class)}-${c.section}`);
                    const st = String(t.status || 'ACTIVE').toUpperCase();
                    return (
                      <tr key={t._id || t.employeeId} className="border-b border-black/5 hover:bg-surface-tint/60">
                        <td className="py-3 pr-3 font-mono font-bold text-brand-dark">{t.employeeId}</td>
                        <td className="py-3 pr-3">
                          <div className="font-bold">{t.fullName}</div>
                          <div className="text-[10.5px] text-brand-dark/60">{t.designation || 'Teaching Faculty'}</div>
                        </td>
                        <td className="py-3 pr-3">{t.department || 'Academics'}</td>
                        <td className="py-3 pr-3">
                          <div className="font-medium">{subjects}</div>
                          {classTeacherOf.length > 0 ? (
                            <div className="font-mono text-[10px] text-emerald-700 font-bold mt-0.5">
                              Class Teacher: {classTeacherOf.join(', ')}
                            </div>
                          ) : (
                            <div className="font-mono text-[10px] text-ink-muted mt-0.5">
                              {(t.assignedClasses || []).length} class allocation(s)
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-mono">{t.phone || '—'}</div>
                          <div className="text-[10.5px] text-ink-muted">{t.email || '—'}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                              st === 'ACTIVE'
                                ? 'bg-emerald-500/15 text-emerald-700'
                                : st === 'ON_LEAVE'
                                ? 'bg-amber-500/15 text-amber-800'
                                : 'bg-black/10 text-brand-dark/70'
                            }`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openProfileModal(t)}
                              className="rounded-full bg-brand-dark text-white px-2.5 py-1 text-[10.5px] font-bold inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" /> Profile
                            </button>
                            {!isExec && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(t)}
                                  className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-1 text-[10.5px] font-bold"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openAllocModal(t)}
                                  className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-1 text-[10.5px] font-bold"
                                >
                                  Allocate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openStatusModal(t)}
                                  className="rounded-full bg-surface-tint border border-black/10 px-2 py-1 text-[10.5px] font-bold"
                                >
                                  Status
                                </button>
                              </>
                            )}
                          </div>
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

      {/* 2. SUBJECT & CLASS TEACHER ALLOCATION */}
      {subTab === 'allocations' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold">Subject &amp; Class Teacher Allocation</h3>
            <p className="text-xs text-brand-dark/60">
              Assign teaching subjects, class-section responsibilities, and Class Teacher designations across the school.
            </p>
          </div>
          {manageableTeachers.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-muted">No faculty members available for allocation yet.</div>
          ) : (
            <div className="space-y-2.5">
              {manageableTeachers.map((t) => {
                const subjects = (t.assignedSubjects && t.assignedSubjects.length > 0 ? t.assignedSubjects : [t.specialization]).filter(Boolean);
                const classes = t.assignedClasses || [];
                return (
                  <div key={t._id} className="rounded-2xl bg-surface-tint p-4 text-xs flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-brand-accent">{t.employeeId}</span>
                        <span className="font-bold text-sm">{t.fullName}</span>
                        <span className="text-brand-dark/60">({t.designation || 'Faculty'} • {t.department || 'Academics'})</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {subjects.map((sub) => (
                          <span key={sub} className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-semibold text-[11px]">
                            {sub}
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {classes.length === 0 ? (
                          <span className="text-ink-muted">No class-section allocations assigned yet</span>
                        ) : (
                          classes.map((c, idx) => (
                            <span
                              key={idx}
                              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold border ${
                                c.isClassTeacher
                                  ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30'
                                  : 'bg-surface-card border-black/10 text-brand-dark/75'
                              }`}
                            >
                              {formatClassLabel(c.class)}-{c.section} ({c.subject}){c.isClassTeacher ? ' ★ Class Teacher' : ''}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAllocModal(t)}
                      className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold shrink-0"
                    >
                      Manage Allocations
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. EMPLOYEE IDS */}
      {subTab === 'employee-ids' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Employee ID Management</h3>
              <p className="text-xs text-brand-dark/60">
                Sequential Employee ID tracking, retired-ID guardrails, availability check, and audited reassignment.
              </p>
            </div>
            <button
              type="button"
              onClick={() => refreshNextEmployeeId('Teaching')}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Next: {nextEmpInfo.nextEmployeeId}
            </button>
          </div>

          <div className="rounded-2xl bg-surface-tint p-4 space-y-2.5 text-xs">
            <div className="font-bold">Check Employee ID Availability</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={empCheckQuery}
                onChange={(e) => setEmpCheckQuery(e.target.value)}
                placeholder="Enter Employee ID (e.g. SV-TEA-005)"
                className="flex-1 min-w-0 rounded-full bg-surface-card border border-black/10 px-4 py-2 font-mono text-xs uppercase outline-none"
              />
              <button
                type="button"
                onClick={handleCheckEmpId}
                className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold"
              >
                Check Availability
              </button>
            </div>
            {empCheckResult && (
              <div className="font-mono text-[11px]">
                {empCheckResult.error ? (
                  <span className="text-red-600">{empCheckResult.error}</span>
                ) : empCheckResult.available ? (
                  <span className="text-emerald-700 font-bold">✓ {empCheckResult.employeeId} is AVAILABLE.</span>
                ) : empCheckResult.retired ? (
                  <span className="text-red-700 font-bold">✕ {empCheckResult.employeeId} is permanently retired and cannot be reused.</span>
                ) : (
                  <span className="text-amber-800 font-bold">
                    ✕ {empCheckResult.employeeId} is assigned to {empCheckResult.conflict?.fullName}.
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-ink-muted">
                  <th className="py-2.5 pr-4">Employee ID</th>
                  <th className="py-2.5 pr-4">Full Name</th>
                  <th className="py-2.5 pr-4">Designation &amp; Department</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {manageableTeachers.map((t) => (
                  <tr key={t._id} className="border-b border-black/5">
                    <td className="py-3 pr-4 font-mono font-bold">{t.employeeId}</td>
                    <td className="py-3 pr-4 font-bold">{t.fullName}</td>
                    <td className="py-3 pr-4">{t.designation || 'Faculty'} • {t.department || 'Academics'}</td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEmpIdModal(t)}
                        className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[11px] font-bold hover:border-brand-accent"
                      >
                        Update Employee ID
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. STAFF CONTACT & EMPLOYMENT INFO */}
      {subTab === 'contacts' && (
        <div className="space-y-4">
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold">Staff Contact &amp; Employment Information</h3>
              <p className="text-xs text-brand-dark/60">
                Phone, email, residential address, emergency contact, qualifications, joining date, and tenure details.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-ink-muted">
                    <th className="py-2.5 pr-3">Employee</th>
                    <th className="py-2.5 pr-3">Contact Details</th>
                    <th className="py-2.5 pr-3">Emergency Contact</th>
                    <th className="py-2.5 pr-3">Employment Info</th>
                    <th className="py-2.5 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody>
                  {manageableTeachers.map((t) => {
                    const ec = t.emergencyContact || {};
                    return (
                      <tr key={t._id} className="border-b border-black/5">
                        <td className="py-3 pr-3">
                          <div className="font-bold">{t.fullName}</div>
                          <div className="font-mono text-[10.5px] text-brand-accent">{t.employeeId}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-mono">{t.phone}</div>
                          <div className="text-[10.5px] text-brand-dark/60">{t.email}</div>
                          <div className="text-[10.5px] text-ink-muted truncate max-w-[200px]">{t.address || '—'}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <div>{ec.name || 'Not Set'} {ec.relation ? `(${ec.relation})` : ''}</div>
                          <div className="font-mono text-[10.5px] text-ink-muted">{ec.phone || ''}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-semibold">{t.employmentType || 'Permanent'} • {t.qualification || 'B.Ed'}</div>
                          <div className="font-mono text-[10.5px] text-ink-muted">
                            Joined: {t.joiningDate ? String(t.joiningDate).slice(0, 10) : '—'} • {t.experienceYears ?? 0} yrs exp
                          </div>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditModal(t)}
                            className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[11px] font-bold hover:border-brand-accent"
                          >
                            Edit Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {nonTeachingStaff.length > 0 && (
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
              <h3 className="text-base font-bold">Administrative &amp; Non-Teaching Staff Register</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {nonTeachingStaff.map((st) => (
                  <div key={st._id || st.employeeId} className="rounded-2xl bg-surface-tint p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">{st.fullName}</span>
                      <span className="font-mono text-[10px] font-bold text-brand-accent">{st.employeeId}</span>
                    </div>
                    <div className="text-brand-dark/70">{st.designation} • {st.department}</div>
                    <div className="font-mono text-[10.5px] text-ink-muted">{st.email} {st.phone ? `• ${st.phone}` : ''}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. EMPLOYEE ACCOUNT STATUS & RESTRICTED PERMISSIONS */}
      {subTab === 'accounts' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Employee Account Status &amp; Permissions</h3>
              <p className="text-xs text-brand-dark/60">
                Sub Admin can update employment status. Account provisioning and workspace permission assignment require Principal, Vice Principal, or Super Admin authorization.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold inline-flex items-center gap-1.5 ${
                canManageAccountsAndPerms
                  ? 'bg-emerald-500/15 text-emerald-700'
                  : 'bg-amber-500/15 text-amber-900'
              }`}
            >
              {canManageAccountsAndPerms ? <ShieldCheck className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {canManageAccountsAndPerms ? 'Authorized for Account & Permission Control' : 'Account & Permission Actions Restricted'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-ink-muted">
                  <th className="py-2.5 pr-3">Employee</th>
                  <th className="py-2.5 pr-3">Employment Status</th>
                  <th className="py-2.5 pr-3">Login Account Status</th>
                  <th className="py-2.5 pr-3">Username</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {manageableTeachers.map((t) => {
                  const accStatus = t.accountStatus || (t.user ? (t.user.isActive === false ? 'DISABLED' : 'ACTIVE') : 'PENDING_PROVISIONING');
                  return (
                    <tr key={t._id} className="border-b border-black/5">
                      <td className="py-3 pr-3">
                        <div className="font-bold">{t.fullName}</div>
                        <div className="font-mono text-[10.5px] text-ink-muted">{t.employeeId} • {t.designation || 'Faculty'}</div>
                      </td>
                      <td className="py-3 pr-3 font-mono font-bold uppercase">{t.status || 'ACTIVE'}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                            accStatus === 'ACTIVE'
                              ? 'bg-emerald-500/15 text-emerald-700'
                              : accStatus === 'PENDING_PROVISIONING'
                              ? 'bg-amber-500/15 text-amber-800'
                              : 'bg-red-500/15 text-red-700'
                          }`}
                        >
                          {accStatus}
                        </span>
                      </td>
                      <td className="py-3 pr-3 font-mono text-brand-dark/65">
                        {t.user?.username || 'Not Provisioned'}
                        {t.user?.role ? ` (${t.user.role})` : ''}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openStatusModal(t)}
                            className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[10.5px] font-bold"
                          >
                            Employment Status
                          </button>
                          {canManageAccountsAndPerms ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openAccountModal(t)}
                                className="rounded-full bg-brand-dark text-white px-3 py-1 text-[10.5px] font-bold inline-flex items-center gap-1"
                              >
                                <KeyRound className="w-3 h-3" /> {t.user ? 'Manage Account' : 'Create Account'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openPermModal(t)}
                                className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[10.5px] font-bold"
                              >
                                Permissions
                              </button>
                            </>
                          ) : (
                            <span
                              className="rounded-full bg-black/5 text-ink-muted px-3 py-1 text-[10.5px] font-semibold inline-flex items-center gap-1"
                              title="Account creation & privileged changes remain restricted to Super Admin / Principal"
                            >
                              <Lock className="w-3 h-3" /> Super Admin Only
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. SUB SUPER ADMIN: AVAILABILITY & FACULTY COORDINATION SUPERVISION */}
      {subTab === 'supervision' && isExecutiveSupervisor && (
        <div className="space-y-4">
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">Staff Availability &amp; Faculty Coordination Supervision</h3>
                <p className="text-xs text-brand-dark/60">
                  Daily availability, department coverage, class teacher mentoring, and subject coordination oversight
                </p>
              </div>
              <button
                type="button"
                onClick={loadSupervision}
                disabled={supervisionLoading}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${supervisionLoading ? 'animate-spin' : ''}`} />
                <span>{supervisionLoading ? 'Refreshing...' : 'Refresh Availability'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: 'TOTAL STAFF', val: supervisionData?.availabilitySummary?.totalStaff ?? manageableTeachers.length },
                { label: 'PRESENT TODAY', val: supervisionData?.availabilitySummary?.presentToday ?? 0 },
                { label: 'LATE ARRIVALS', val: supervisionData?.availabilitySummary?.lateToday ?? 0 },
                { label: 'ON LEAVE TODAY', val: supervisionData?.availabilitySummary?.onLeaveToday ?? 0 },
                { label: 'NOT MARKED / OTHER', val: supervisionData?.availabilitySummary?.notMarkedToday ?? 0 },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl bg-surface-tint border border-black/5 p-4">
                  <div className="font-mono text-[10px] uppercase text-ink-muted">{k.label}</div>
                  <div className="text-xl font-bold font-mono mt-1">{k.val}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Department Summary */}
          {Array.isArray(supervisionData?.departmentSummary) && supervisionData.departmentSummary.length > 0 && (
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3 text-xs">
              <h4 className="text-sm font-bold">Department Coverage &amp; Class Teacher Allocation</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {supervisionData.departmentSummary.map((dept) => (
                  <div key={dept.department} className="rounded-2xl bg-surface-tint p-3.5 space-y-1">
                    <div className="font-bold">{dept.department}</div>
                    <div className="font-mono text-[10px] text-brand-dark/65">
                      {dept.active}/{dept.total} active • {dept.classTeachers} class teachers
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Faculty Availability Table */}
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3 text-xs">
            <h4 className="text-sm font-bold">Faculty Availability &amp; Coordination Roster</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-ink-muted">
                    <th className="py-2 pr-3">Emp ID</th>
                    <th className="py-2 pr-3">Name &amp; Designation</th>
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 pr-3">Class Teacher</th>
                    <th className="py-2 pr-3">Subjects</th>
                    <th className="py-2 pr-3">Availability Today</th>
                    <th className="py-2">Duty Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(supervisionData?.staff || []).map((st) => (
                    <tr key={st._id} className="border-b border-black/5">
                      <td className="py-2.5 pr-3 font-mono font-bold">{st.employeeId}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-bold">{st.fullName}</div>
                        <div className="text-[11px] text-brand-dark/60">{st.designation}</div>
                      </td>
                      <td className="py-2.5 pr-3">{st.department}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">
                        {st.classTeacherOf?.length > 0 ? st.classTeacherOf.join(', ') : '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-[11px]">
                        {st.assignedSubjects?.length > 0 ? st.assignedSubjects.join(', ') : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                            st.availabilityToday === 'PRESENT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ['LATE', 'ON_APPROVED_LEAVE', 'ON_LEAVE', 'LEAVE'].includes(st.availabilityToday)
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-black/5 text-brand-dark/70'
                          }`}
                        >
                          {st.availabilityToday}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-[10.5px] font-bold">{st.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: ADD FACULTY MEMBER */}
      <BottomSheetModal open={addModal} onClose={() => setAddModal(false)} title="Add Faculty / Staff Member" subtitle={`Next Employee ID: ${nextEmpInfo.nextEmployeeId}`}>
        <form onSubmit={handleAddSubmit} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="font-mono text-[10px] uppercase text-ink-muted block mb-1">Employee ID *</label>
              <input required value={addForm.employeeId} onChange={(e) => setAddForm({ ...addForm, employeeId: e.target.value })} className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono uppercase outline-none" />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-ink-muted block mb-1">Full Legal Name *</label>
              <input required value={addForm.fullName} onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })} placeholder="Faculty Full Name" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <MinimalSelect value={addForm.staffCategory} onChange={(v) => setAddForm({ ...addForm, staffCategory: v })} label="Category" options={[{ value: 'Teaching', label: 'Teaching' }, { value: 'Non-Teaching', label: 'Non-Teaching' }]} />
            <MinimalSelect value={addForm.designation} onChange={(v) => setAddForm({ ...addForm, designation: v })} label="Designation" options={DESIGNATION_OPTIONS} />
            <MinimalSelect value={addForm.department} onChange={(v) => setAddForm({ ...addForm, department: v })} label="Department" options={DEPARTMENT_OPTIONS} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input required type="email" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} placeholder="Official Email *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input required minLength={10} value={addForm.phone} onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })} placeholder="Mobile Phone (10 digits) *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
            <MinimalSelect value={addForm.gender} onChange={(v) => setAddForm({ ...addForm, gender: v })} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <MinimalSelect value={addForm.employmentType} onChange={(v) => setAddForm({ ...addForm, employmentType: v })} options={EMPLOYMENT_TYPE_OPTIONS} />
            <input value={addForm.qualification} onChange={(e) => setAddForm({ ...addForm, qualification: e.target.value })} placeholder="Qualification" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <input type="number" min={0} value={addForm.experienceYears} onChange={(e) => setAddForm({ ...addForm, experienceYears: e.target.value })} placeholder="Exp (Yrs)" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <input type="date" value={addForm.joiningDate} onChange={(e) => setAddForm({ ...addForm, joiningDate: e.target.value })} className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input value={addForm.assignedSubjectsText} onChange={(e) => setAddForm({ ...addForm, assignedSubjectsText: e.target.value, specialization: e.target.value.split(',')[0] || '' })} placeholder="Allocated Subjects (comma-separated)" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <MinimalSelect value={addForm.bloodGroup} onChange={(v) => setAddForm({ ...addForm, bloodGroup: v })} options={BLOOD_GROUP_OPTIONS} />
          </div>
          <div className="rounded-2xl bg-surface-tint p-3 space-y-2">
            <div className="font-bold">Initial Class / Class Teacher Allocation (Optional)</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <MinimalSelect value={addForm.initialClass} onChange={(v) => setAddForm({ ...addForm, initialClass: v })} options={[{ value: '', label: 'No Class Assigned Yet' }, ...CLASS_OPTIONS]} />
              <MinimalSelect value={addForm.initialSection} onChange={(v) => setAddForm({ ...addForm, initialSection: v })} options={SECTION_OPTIONS} />
              <input value={addForm.initialSubject} onChange={(e) => setAddForm({ ...addForm, initialSubject: e.target.value })} placeholder="Class Subject" className="w-full rounded-full bg-surface-card border border-black/10 px-3 py-2 outline-none" />
            </div>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={addForm.isClassTeacher} onChange={(e) => setAddForm({ ...addForm, isClassTeacher: e.target.checked })} />
              <span>Designate as Class Teacher for selected class &amp; section</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input value={addForm.emergencyName} onChange={(e) => setAddForm({ ...addForm, emergencyName: e.target.value })} placeholder="Emergency Contact Name" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <input value={addForm.emergencyRelation} onChange={(e) => setAddForm({ ...addForm, emergencyRelation: e.target.value })} placeholder="Relation" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <input value={addForm.emergencyPhone} onChange={(e) => setAddForm({ ...addForm, emergencyPhone: e.target.value })} placeholder="Emergency Phone" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none" />
          </div>
          <input value={addForm.address} onChange={(e) => setAddForm({ ...addForm, address: e.target.value })} placeholder="Residential Address" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          {canManageAccountsAndPerms ? (
            <label className="flex items-center gap-2 font-medium rounded-2xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5">
              <input type="checkbox" checked={addForm.createAccount} onChange={(e) => setAddForm({ ...addForm, createAccount: e.target.checked })} />
              <span>Provision Faculty Login Account immediately (Authorized Executive Action)</span>
            </label>
          ) : (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2.5 text-[11px] text-amber-900 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Saved with <strong>Pending Account Provisioning</strong>. Login creation &amp; permissions require Principal / Vice Principal / Super Admin.</span>
            </div>
          )}
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Saving Faculty Record...' : 'Save Faculty Member'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 2: FACULTY PROFILE MODAL */}
      <BottomSheetModal
        open={profileModal && Boolean(selectedTeacher)}
        onClose={() => setProfileModal(false)}
        title={selectedTeacher?.fullName || 'Faculty Profile'}
        subtitle={`${selectedTeacher?.employeeId || ''} • ${selectedTeacher?.designation || 'Teaching Faculty'} • ${selectedTeacher?.department || 'Academics'}`}
      >
        {selectedTeacher && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-surface-tint p-3">
                <div className="font-mono text-[9.5px] uppercase text-ink-muted">Employee ID</div>
                <div className="font-mono font-bold mt-0.5">{selectedTeacher.employeeId}</div>
              </div>
              <div className="rounded-xl bg-surface-tint p-3">
                <div className="font-mono text-[9.5px] uppercase text-ink-muted">Employment Status</div>
                <div className="font-mono font-bold mt-0.5">{selectedTeacher.status || 'ACTIVE'}</div>
              </div>
              <div className="rounded-xl bg-surface-tint p-3">
                <div className="font-mono text-[9.5px] uppercase text-ink-muted">Account Status</div>
                <div className="font-mono font-bold mt-0.5">
                  {selectedTeacher.accountStatus || (selectedTeacher.user ? 'ACTIVE' : 'PENDING_PROVISIONING')}
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-surface-tint p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div><span className="text-ink-muted">Category:</span> <strong>{selectedTeacher.staffCategory || 'Teaching'}</strong></div>
              <div><span className="text-ink-muted">Employment Type:</span> <strong>{selectedTeacher.employmentType || 'Permanent'}</strong></div>
              <div><span className="text-ink-muted">Qualification:</span> <strong>{selectedTeacher.qualification || '—'}</strong></div>
              <div><span className="text-ink-muted">Experience:</span> <strong>{selectedTeacher.experienceYears ?? 0} Years</strong></div>
              <div><span className="text-ink-muted">Phone:</span> <strong className="font-mono">{selectedTeacher.phone || '—'}</strong></div>
              <div><span className="text-ink-muted">Email:</span> <strong>{selectedTeacher.email || '—'}</strong></div>
              <div className="sm:col-span-2"><span className="text-ink-muted">Address:</span> <strong>{selectedTeacher.address || '—'}</strong></div>
            </div>
            <div className="rounded-2xl bg-surface-tint p-3.5 space-y-1.5">
              <div className="font-bold">Allocated Subjects &amp; Classes</div>
              <div>Subjects: <strong>{(selectedTeacher.assignedSubjects || [selectedTeacher.specialization]).filter(Boolean).join(', ') || 'None'}</strong></div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(selectedTeacher.assignedClasses || []).length === 0 ? (
                  <span className="text-ink-muted">No classes allocated</span>
                ) : (
                  selectedTeacher.assignedClasses.map((c, idx) => (
                    <span key={idx} className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                      {formatClassLabel(c.class)}-{c.section} ({c.subject}){c.isClassTeacher ? ' ★ Class Teacher' : ''}
                    </span>
                  ))
                )}
              </div>
            </div>
            {!selectedTeacher.isExecutiveLeadership && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => { setProfileModal(false); openEditModal(selectedTeacher); }} className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold">Edit Profile</button>
                <button type="button" onClick={() => { setProfileModal(false); openAllocModal(selectedTeacher); }} className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold">Allocate Subjects / Class</button>
                <button type="button" onClick={() => { setProfileModal(false); openEmpIdModal(selectedTeacher); }} className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold">Employee ID</button>
                <button type="button" onClick={() => { setProfileModal(false); openStatusModal(selectedTeacher); }} className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold">Employment Status</button>
              </div>
            )}
          </div>
        )}
      </BottomSheetModal>

      {/* MODAL 3: EDIT FACULTY PROFILE */}
      <BottomSheetModal open={editModal} onClose={() => setEditModal(false)} title="Edit Faculty Profile" subtitle={editForm.employeeId}>
        <form onSubmit={handleEditSubmit} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} placeholder="Full Name *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <MinimalSelect value={editForm.gender} onChange={(v) => setEditForm({ ...editForm, gender: v })} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'other', label: 'Other' }]} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <MinimalSelect value={editForm.staffCategory} onChange={(v) => setEditForm({ ...editForm, staffCategory: v })} options={[{ value: 'Teaching', label: 'Teaching' }, { value: 'Non-Teaching', label: 'Non-Teaching' }]} />
            <MinimalSelect value={editForm.designation} onChange={(v) => setEditForm({ ...editForm, designation: v })} options={DESIGNATION_OPTIONS} />
            <MinimalSelect value={editForm.department} onChange={(v) => setEditForm({ ...editForm, department: v })} options={DEPARTMENT_OPTIONS} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <MinimalSelect value={editForm.employmentType} onChange={(v) => setEditForm({ ...editForm, employmentType: v })} options={EMPLOYMENT_TYPE_OPTIONS} />
            <input value={editForm.qualification} onChange={(e) => setEditForm({ ...editForm, qualification: e.target.value })} placeholder="Qualification" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <input type="number" min={0} value={editForm.experienceYears} onChange={(e) => setEditForm({ ...editForm, experienceYears: e.target.value })} placeholder="Exp Yrs" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <input type="date" value={editForm.joiningDate} onChange={(e) => setEditForm({ ...editForm, joiningDate: e.target.value })} className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input required value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} placeholder="Phone *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
            <input required type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} placeholder="Email *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <MinimalSelect value={editForm.bloodGroup} onChange={(v) => setEditForm({ ...editForm, bloodGroup: v })} options={BLOOD_GROUP_OPTIONS} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input value={editForm.emergencyName} onChange={(e) => setEditForm({ ...editForm, emergencyName: e.target.value })} placeholder="Emergency Contact Name" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <input value={editForm.emergencyRelation} onChange={(e) => setEditForm({ ...editForm, emergencyRelation: e.target.value })} placeholder="Relation" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <input value={editForm.emergencyPhone} onChange={(e) => setEditForm({ ...editForm, emergencyPhone: e.target.value })} placeholder="Emergency Phone" className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none" />
          </div>
          <input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} placeholder="Residential Address" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <input value={editForm.auditReason} onChange={(e) => setEditForm({ ...editForm, auditReason: e.target.value })} placeholder="Audit Note / Reason for Change" className="w-full rounded-full bg-amber-50 border border-amber-300 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Saving Profile...' : 'Save Faculty Profile'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 4: SUBJECT & CLASS TEACHER ALLOCATIONS */}
      <BottomSheetModal open={allocModal} onClose={() => setAllocModal(false)} title="Subject & Class Teacher Allocation" subtitle={`${allocForm.teacherName} (${allocForm.employeeId})`}>
        <form onSubmit={handleAllocSubmit} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div>
            <label className="font-mono text-[10px] uppercase text-ink-muted block mb-1">Allocated Subjects (comma-separated)</label>
            <input value={allocForm.subjectsText} onChange={(e) => setAllocForm({ ...allocForm, subjectsText: e.target.value })} placeholder="Mathematics, Physics" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          </div>
          <div className="rounded-2xl bg-surface-tint p-3 space-y-2">
            <div className="font-bold">Add Class &amp; Class Teacher Assignment</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <MinimalSelect value={allocForm.newClass} onChange={(v) => setAllocForm({ ...allocForm, newClass: v })} options={CLASS_OPTIONS} />
              <MinimalSelect value={allocForm.newSection} onChange={(v) => setAllocForm({ ...allocForm, newSection: v })} options={SECTION_OPTIONS} />
              <input value={allocForm.newSubject} onChange={(e) => setAllocForm({ ...allocForm, newSubject: e.target.value })} placeholder="Subject" className="w-full rounded-full bg-surface-card border border-black/10 px-3 py-2 outline-none" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 font-medium">
                <input type="checkbox" checked={allocForm.newIsClassTeacher} onChange={(e) => setAllocForm({ ...allocForm, newIsClassTeacher: e.target.checked })} />
                <span>Class Teacher</span>
              </label>
              <button type="button" onClick={addClassAllocationRow} className="rounded-full bg-surface-card border border-black/15 px-3.5 py-1.5 font-bold">
                + Add Allocation
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            {allocForm.assignedClasses.map((c, idx) => (
              <div key={idx} className="rounded-xl bg-surface-tint px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-mono font-bold">
                  {formatClassLabel(c.class)}-{c.section} • {c.subject} {c.isClassTeacher ? '(Class Teacher)' : ''}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAllocForm((prev) => ({
                      ...prev,
                      assignedClasses: prev.assignedClasses.filter((_, i) => i !== idx),
                    }))
                  }
                  className="text-red-600 font-bold"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <input value={allocForm.reason} onChange={(e) => setAllocForm({ ...allocForm, reason: e.target.value })} placeholder="Allocation Reason / Term Note" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Saving Allocations...' : 'Save Subject & Class Teacher Allocations'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 5: UPDATE EMPLOYEE ID */}
      <BottomSheetModal open={empIdModal} onClose={() => setEmpIdModal(false)} title="Update Employee ID" subtitle={empIdForm.teacherName}>
        <form onSubmit={handleEmpIdSubmit} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <input readOnly value={empIdForm.currentEmpId} className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono opacity-75 outline-none" />
          <input required value={empIdForm.newEmpId} onChange={(e) => setEmpIdForm({ ...empIdForm, newEmpId: e.target.value })} placeholder="New Employee ID *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono uppercase outline-none" />
          <input required value={empIdForm.reason} onChange={(e) => setEmpIdForm({ ...empIdForm, reason: e.target.value })} placeholder="Reason for Employee ID Update *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Updating...' : 'Update Employee ID'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 6: EMPLOYMENT STATUS */}
      <BottomSheetModal open={statusModal} onClose={() => setStatusModal(false)} title="Update Employment Status" subtitle={`${statusForm.teacherName} (${statusForm.employeeId})`}>
        <form onSubmit={handleStatusSubmit} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <MinimalSelect value={statusForm.nextStatus} onChange={(v) => setStatusForm({ ...statusForm, nextStatus: v })} options={STATUS_OPTIONS} />
          <input required value={statusForm.reason} onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })} placeholder="Reason for Status Change *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Updating Status...' : 'Update Employment Status'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 7: PROVISION ACCOUNT (AUTHORIZED ROLES ONLY) */}
      <BottomSheetModal open={accountModal} onClose={() => setAccountModal(false)} title="Provision / Update Login Account" subtitle={`${accountForm.teacherName} (${accountForm.employeeId})`}>
        <form onSubmit={handleAccountSubmit} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <input required value={accountForm.username} onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })} placeholder="Login Username *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
          <input type="password" value={accountForm.password} onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })} placeholder="Initial / Reset Password (optional, min 6 chars)" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          {isPrincipalLevel && (
            <div>
              <label className="font-mono text-[10px] uppercase text-ink-muted block mb-1">
                Employee Portal Role Assignment (Audited)
              </label>
              <select
                value={accountForm.role}
                onChange={(e) => setAccountForm({ ...accountForm, role: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none"
              >
                <option value="TEACHER">TEACHER (Faculty Portal)</option>
                <option value="SUB_ADMIN">SUB_ADMIN (Management / Office Desk)</option>
                <option value="OFFICE">OFFICE (Front-Office Staff)</option>
                <option value="FINANCE">FINANCE (Accounts &amp; Receipts)</option>
                <option value="TRANSPORT">TRANSPORT (Fleet Operations)</option>
                <option value="VICE_PRINCIPAL">VICE_PRINCIPAL (Sub Super Admin)</option>
                <option value="SUB_SUPER_ADMIN">SUB_SUPER_ADMIN (Senior Governance)</option>
              </select>
            </div>
          )}
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={accountForm.isActive} onChange={(e) => setAccountForm({ ...accountForm, isActive: e.target.checked })} />
            <span>Login Account Active</span>
          </label>
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Saving Account...' : 'Save Account Settings'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 8: ASSIGN PERMISSIONS (AUTHORIZED ROLES ONLY) */}
      <BottomSheetModal open={permModal} onClose={() => setPermModal(false)} title="Assign Faculty Permissions" subtitle={`${permForm.teacherName} (${permForm.employeeId})`}>
        <form onSubmit={handlePermSubmit} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div className="space-y-2">
            {PERMISSION_KEYS.map((p) => (
              <label key={p.key} className="flex items-center justify-between rounded-xl bg-surface-tint px-3.5 py-2.5 font-medium">
                <span>{p.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(permForm.permissions[p.key])}
                  onChange={(e) =>
                    setPermForm((prev) => ({
                      ...prev,
                      permissions: { ...prev.permissions, [p.key]: e.target.checked },
                    }))
                  }
                />
              </label>
            ))}
          </div>
          <input value={permForm.reason} onChange={(e) => setPermForm({ ...permForm, reason: e.target.value })} placeholder="Permission Change Note" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Saving Permissions...' : 'Save Faculty Permissions'}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
}
