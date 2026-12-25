import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FilePlus2,
  FileText,
  Filter,
  Hash,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import MinimalSelect from '../MinimalSelect';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const SUB_TABS = [
  { key: 'directory', label: 'Student Directory', icon: Users },
  { key: 'admissions', label: 'Admissions', icon: UserPlus },
  { key: 'adm-numbers', label: 'Admission Numbers', icon: Hash },
  { key: 'class-allocation', label: 'Class & Section Allocation', icon: Building2 },
  { key: 'documents', label: 'Document Uploads', icon: FileCheck2 },
  { key: 'parents', label: 'Parents & Guardians', icon: UserCheck },
  { key: 'status-tc', label: 'Status & TC Requests', icon: FileText },
  { key: 'promotion-archival', label: 'Promotion & Archival', icon: Archive },
  { key: 'oversight', label: 'Status Changes & Admin Issues', icon: ShieldAlert },
];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'TRANSFERRED', label: 'Transferred' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
  { value: 'ALUMNI', label: 'Alumni' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const SECTION_OPTIONS = [
  { value: 'A', label: 'Section A' },
  { value: 'B', label: 'Section B' },
  { value: 'C', label: 'Section C' },
  { value: 'D', label: 'Section D' },
];

const BLOOD_GROUP_OPTIONS = [
  { value: '', label: 'Not Recorded' },
  ...['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => ({ value: b, label: b })),
];

const DOC_CATEGORY_OPTIONS = [
  { value: 'Identification', label: 'Identification (Birth Cert / Aadhaar / Photo)' },
  { value: 'Academic Records', label: 'Academic Records (Previous TC / Marksheet)' },
  { value: 'Medical/Fitness', label: 'Medical / Fitness Certificate' },
  { value: 'Legal/Clearance', label: 'Legal / Caste / Income / Custody' },
  { value: 'Financial', label: 'Financial / Bank Mandate' },
];

const DOC_TYPE_OPTIONS = [
  'Birth Certificate',
  'Aadhaar Card',
  'Transfer Certificate',
  'Previous Marksheet',
  'Passport Photo',
  'Parent ID',
  'Conduct Certificate',
  'Medical Fitness',
  'Income Certificate',
].map((t) => ({ value: t, label: t }));

export default function StudentManagementSuite({
  user = null,
  myPermissions = null,
  students = [],
  admissions = [],
  classes = [],
  externalAction = null,
  onClearExternalAction,
  onOpenDossier,
  onReload,
}) {
  const [subTab, setSubTab] = useState('directory');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  // Directory filters & selection
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [feeFilter, setFeeFilter] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState([]);

  // Supplementary live data
  const [documents, setDocuments] = useState([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [transfers, setTransfers] = useState([]);
  const [transfersLoading, setTransfersLoading] = useState(false);
  const [nextAdmInfo, setNextAdmInfo] = useState({ nextAdmissionNo: 'SV-0001', highestSequence: 0, totalStudents: 0 });
  const [admCheckQuery, setAdmCheckQuery] = useState('');
  const [admCheckResult, setAdmCheckResult] = useState(null);

  // Secondary filters
  const [admSearch, setAdmSearch] = useState('');
  const [admStatusFilter, setAdmStatusFilter] = useState('ALL');
  const [docSearch, setDocSearch] = useState('');
  const [docStatusFilter, setDocStatusFilter] = useState('ALL');
  const [parentSearch, setParentSearch] = useState('');
  const [tcSearch, setTcSearch] = useState('');
  const [oversight, setOversight] = useState(null);
  const [oversightLoading, setOversightLoading] = useState(false);

  const isExecutiveSupervisor = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(
    String(user?.role || '').toUpperCase()
  );
  const isSuperPrincipal = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(
    String(user?.role || '').toUpperCase()
  );
  const studentPerm = myPermissions?.modules?.students;
  const canCreateStudents = isSuperPrincipal || !studentPerm || Boolean(studentPerm.create);
  const canEditStudents = isSuperPrincipal || !studentPerm || Boolean(studentPerm.edit);
  const visibleSubTabs = useMemo(
    () =>
      SUB_TABS.filter((t) => {
        if (t.key === 'oversight') return isExecutiveSupervisor;
        if (t.key === 'promotion-archival') return isSuperPrincipal;
        if (t.key === 'add') return canCreateStudents;
        return true;
      }),
    [isExecutiveSupervisor, isSuperPrincipal, canCreateStudents]
  );

  // Promotion & Archival state
  const [promoForm, setPromoForm] = useState({
    fromClass: 'Class 9',
    fromSection: 'ALL',
    toClass: 'Class 10',
    toSection: 'KEEP',
    academicYear: '2026-2027',
    graduateToAlumni: false,
    reason: '',
  });
  const [archiveTargetId, setArchiveTargetId] = useState('');
  const [archiveReason, setArchiveReason] = useState('');
  const [archivalRequests, setArchivalRequests] = useState([]);

  async function loadArchivals() {
    if (!isSuperPrincipal) return;
    try {
      const res = await api.getStudentArchivals();
      const rows = res?.data?.records || res?.records || res?.data?.requests || [];
      setArchivalRequests(Array.isArray(rows) ? rows : []);
    } catch {
      setArchivalRequests([]);
    }
  }

  useEffect(() => {
    if (subTab === 'promotion-archival' && isSuperPrincipal) {
      loadArchivals();
    }
  }, [subTab, isSuperPrincipal]);

  async function handlePromoteStudents(e, useSelected = false) {
    if (e && e.preventDefault) e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.promoteStudents({
        ...(useSelected && selectedIds.length > 0 ? { studentIds: selectedIds } : {}),
        fromClass: promoForm.fromClass,
        fromSection: promoForm.fromSection,
        toClass: promoForm.toClass,
        toSection: promoForm.toSection,
        graduateToAlumni: promoForm.graduateToAlumni,
        academicYear: promoForm.academicYear,
        reason: promoForm.reason.trim(),
      });
      setFeedback({ type: 'success', text: res?.message || 'Student promotion completed and logged.' });
      setSelectedIds([]);
      await onReload?.();
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to promote students.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveStudent(e) {
    e.preventDefault();
    if (!archiveTargetId) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.archiveStudentRecord(archiveTargetId, {
        reason: archiveReason.trim() || 'Archived by Principal / Super Admin',
      });
      setFeedback({ type: 'success', text: res?.message || 'Student record archived cleanly.' });
      setArchiveTargetId('');
      setArchiveReason('');
      await Promise.all([onReload?.(), loadArchivals()]);
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to archive student record.' });
    } finally {
      setSaving(false);
    }
  }

  // Modals
  const [newAdmissionModal, setNewAdmissionModal] = useState(false);
  const [newAppModal, setNewAppModal] = useState(false);
  const [editStudentModal, setEditStudentModal] = useState(false);
  const [admNoModal, setAdmNoModal] = useState(false);
  const [allocateModal, setAllocateModal] = useState(false);
  const [statusModal, setStatusModal] = useState(false);
  const [uploadDocModal, setUploadDocModal] = useState(false);
  const [editGuardianModal, setEditGuardianModal] = useState(false);
  const [newTcModal, setNewTcModal] = useState(false);
  const [modalError, setModalError] = useState('');

  // Form states
  const [newStuForm, setNewStuForm] = useState({
    admissionNo: '',
    fullName: '',
    gender: 'male',
    dob: '',
    bloodGroup: '',
    motherTongue: 'Telugu',
    class: 'Class 10',
    section: 'A',
    academicYear: '2026-2027',
    parentName: '',
    guardianRelationship: 'Father',
    parentPhone: '',
    email: '',
    address: '',
    previousSchool: '',
    admissionCategory: 'General Merit',
    feeCategory: 'Standard Board Fee',
  });

  const [newAppForm, setNewAppForm] = useState({
    studentName: '',
    dob: '2014-06-15',
    gender: 'Male',
    applyingClass: '8',
    parentName: '',
    phone: '',
    email: '',
    address: '',
    prevSchool: '',
    academicYear: '2026-2027',
  });

  const [editForm, setEditForm] = useState({
    _id: '',
    admissionNo: '',
    fullName: '',
    dob: '',
    gender: 'male',
    bloodGroup: '',
    motherTongue: '',
    class: 'Class 10',
    section: 'A',
    rollNo: '',
    academicYear: '2026-2027',
    parentName: '',
    guardianRelationship: 'Father',
    parentPhone: '',
    email: '',
    address: '',
    status: 'ACTIVE',
    feeStatus: 'Pending',
    auditReason: '',
  });

  const [admNoForm, setAdmNoForm] = useState({
    studentId: '',
    studentName: '',
    currentAdmNo: '',
    newAdmNo: '',
    reason: '',
  });

  const [allocateForm, setAllocateForm] = useState({
    studentIds: [],
    targetClass: 'Class 10',
    targetSection: 'A',
    academicYear: '2026-2027',
    reason: '',
  });

  const [statusForm, setStatusForm] = useState({
    studentId: '',
    studentName: '',
    admissionNo: '',
    currentStatus: 'ACTIVE',
    nextStatus: 'ACTIVE',
    reason: '',
  });

  const [docForm, setDocForm] = useState({
    studentId: '',
    category: 'Identification',
    docType: 'Birth Certificate',
    title: '',
    docNumber: '',
    docSource: 'Uploaded Online',
    notes: '',
    status: 'Pending Verification',
    fileName: '',
    fileSize: '',
    mimeType: 'application/pdf',
    fileUrl: '',
  });

  const [guardianForm, setGuardianForm] = useState({
    studentId: '',
    studentName: '',
    admissionNo: '',
    guardianName: '',
    relation: 'Father',
    phone: '',
    email: '',
    address: '',
    isVerified: true,
    emergencyName: '',
    emergencyRelation: 'Mother',
    emergencyPhone: '',
  });

  const [tcForm, setTcForm] = useState({
    studentId: '',
    exitType: 'Transfer Certificate',
    reasonForLeaving: 'Parent Job Transfer / Relocation',
    lastAttendanceDate: new Date().toISOString().slice(0, 10),
    destSchool: '',
    destCity: '',
    requesterName: '',
    requesterRelation: 'Father',
    requesterPhone: '',
  });

  const safeStudents = Array.isArray(students) ? students : [];
  const safeAdmissions = Array.isArray(admissions) ? admissions : [];

  function notify(text, type = 'success') {
    setFeedback({ type, text });
  }

  async function refreshNextAdmNo() {
    try {
      const res = await api.getNextAdmissionNumber();
      if (res?.data) setNextAdmInfo(res.data);
      return res?.data?.nextAdmissionNo || 'SV-0001';
    } catch {
      const fallback = `SV-${String(safeStudents.length + 1).padStart(4, '0')}`;
      setNextAdmInfo((prev) => ({ ...prev, nextAdmissionNo: fallback }));
      return fallback;
    }
  }

  async function loadDocuments() {
    setDocsLoading(true);
    try {
      const res = await api.getStudentDocuments(null, 'limit=500');
      const list = res?.data?.documents || res?.data || [];
      setDocuments(Array.isArray(list) ? list : []);
    } catch {
      setDocuments([]);
    } finally {
      setDocsLoading(false);
    }
  }

  async function loadTransfers() {
    setTransfersLoading(true);
    try {
      const res = await api.getTransfers();
      const list = res?.data?.records || res?.data || [];
      setTransfers(Array.isArray(list) ? list : []);
    } catch {
      setTransfers([]);
    } finally {
      setTransfersLoading(false);
    }
  }

  async function loadOversight() {
    if (!isExecutiveSupervisor) return;
    setOversightLoading(true);
    try {
      const res = await api.getSubSuperAdminStudentsOversight();
      setOversight(res?.data || null);
    } catch {
      setOversight(null);
    } finally {
      setOversightLoading(false);
    }
  }

  useEffect(() => {
    refreshNextAdmNo();
    loadDocuments();
    loadTransfers();
    if (isExecutiveSupervisor) {
      loadOversight();
    }
  }, [safeStudents.length, isExecutiveSupervisor]);

  useEffect(() => {
    if (!externalAction || !externalAction.type || !externalAction.student) return;
    const stu = externalAction.student;
    if (externalAction.type === 'edit') openEditModal(stu);
    else if (externalAction.type === 'allocate') openAllocateModal(stu);
    else if (externalAction.type === 'admno') openAdmNoModal(stu);
    else if (externalAction.type === 'status') openStatusModal(stu);
    else if (externalAction.type === 'doc') openUploadDocModal(stu);
    else if (externalAction.type === 'tc') openNewTcModal(stu);
    onClearExternalAction?.();
  }, [externalAction]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return safeStudents.filter((s) => {
      const name = String(s.fullName || '').toLowerCase();
      const adm = String(s.admissionNo || '').toLowerCase();
      const roll = String(s.rollNo || '').toLowerCase();
      const parent = String(s.parentName || s.guardianDetails?.name || '').toLowerCase();
      const phone = String(s.parentPhone || s.phone || '').toLowerCase();
      const matchesQ = !q || name.includes(q) || adm.includes(q) || roll.includes(q) || parent.includes(q) || phone.includes(q);
      const matchesC = classFilter === 'ALL' || formatClassLabel(s.class) === classFilter;
      const matchesS = sectionFilter === 'ALL' || String(s.section || 'A').toUpperCase() === sectionFilter;
      const matchesSt = statusFilter === 'ALL' || String(s.status || 'ACTIVE').toUpperCase() === statusFilter;
      const matchesFee = feeFilter === 'ALL' || String(s.feeStatus || 'Pending').toLowerCase() === feeFilter.toLowerCase();
      return matchesQ && matchesC && matchesS && matchesSt && matchesFee;
    });
  }, [safeStudents, search, classFilter, sectionFilter, statusFilter, feeFilter]);

  const sectionOccupancy = useMemo(() => {
    const map = new Map();
    safeStudents.forEach((s) => {
      if (['TRANSFERRED', 'WITHDRAWN', 'ARCHIVED', 'DELETED'].includes(String(s.status || '').toUpperCase())) return;
      const clsLabel = formatClassLabel(s.class);
      const sec = String(s.section || 'A').toUpperCase();
      const key = `${clsLabel}__${sec}`;
      if (!map.has(key)) {
        map.set(key, { key, classLabel: clsLabel, rawClass: s.class, section: sec, count: 0 });
      }
      map.get(key).count += 1;
    });
    return Array.from(map.values()).sort((a, b) => a.classLabel.localeCompare(b.classLabel, undefined, { numeric: true }) || a.section.localeCompare(b.section));
  }, [safeStudents]);

  const filteredAdmissions = useMemo(() => {
    const q = admSearch.trim().toLowerCase();
    return safeAdmissions.filter((a) => {
      const name = String(a.studentName || '').toLowerCase();
      const num = String(a.applicationNumber || '').toLowerCase();
      const parent = String(a.parentName || '').toLowerCase();
      const phone = String(a.phone || '').toLowerCase();
      const matchQ = !q || name.includes(q) || num.includes(q) || parent.includes(q) || phone.includes(q);
      const matchSt = admStatusFilter === 'ALL' || String(a.status || '').toUpperCase() === admStatusFilter;
      return matchQ && matchSt;
    });
  }, [safeAdmissions, admSearch, admStatusFilter]);

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return documents.filter((d) => {
      const name = String(d.studentName || d.student?.fullName || '').toLowerCase();
      const adm = String(d.admissionNo || d.student?.admissionNo || '').toLowerCase();
      const title = String(d.title || d.docType || '').toLowerCase();
      const matchQ = !q || name.includes(q) || adm.includes(q) || title.includes(q);
      const matchSt = docStatusFilter === 'ALL' || d.status === docStatusFilter;
      return matchQ && matchSt;
    });
  }, [documents, docSearch, docStatusFilter]);

  const parentRecords = useMemo(() => {
    const q = parentSearch.trim().toLowerCase();
    return safeStudents
      .map((s) => {
        const gd = s.guardianDetails || {};
        const ec = s.emergencyContact || {};
        return {
          student: s,
          studentId: s._id,
          studentName: s.fullName,
          admissionNo: s.admissionNo,
          classLabel: `${formatClassLabel(s.class)}-${s.section || 'A'}`,
          guardianName: gd.name || s.parentName || 'Not Recorded',
          relation: gd.relation || 'Parent',
          phone: gd.phone || s.parentPhone || s.phone || '',
          email: gd.email || s.email || '',
          address: s.address || '',
          isVerified: gd.isVerified !== false,
          emergencyName: ec.name || '',
          emergencyRelation: ec.relation || 'Mother',
          emergencyPhone: ec.phone || '',
        };
      })
      .filter((p) => {
        if (!q) return true;
        return (
          String(p.guardianName).toLowerCase().includes(q) ||
          String(p.phone).toLowerCase().includes(q) ||
          String(p.email).toLowerCase().includes(q) ||
          String(p.studentName).toLowerCase().includes(q) ||
          String(p.admissionNo).toLowerCase().includes(q)
        );
      });
  }, [safeStudents, parentSearch]);

  const filteredTransfers = useMemo(() => {
    const q = tcSearch.trim().toLowerCase();
    return transfers.filter((t) => {
      if (!q) return true;
      return (
        String(t.studentName || '').toLowerCase().includes(q) ||
        String(t.admissionNo || '').toLowerCase().includes(q) ||
        String(t.exitRequestId || '').toLowerCase().includes(q) ||
        String(t.transferCertificate?.tcNumber || '').toLowerCase().includes(q)
      );
    });
  }, [transfers, tcSearch]);

  // Modal openers
  async function openNewAdmissionWizard() {
    setModalError('');
    const nextNo = await refreshNextAdmNo();
    setNewStuForm({
      admissionNo: nextNo,
      fullName: '',
      gender: 'male',
      dob: '',
      bloodGroup: '',
      motherTongue: 'Telugu',
      class: 'Class 10',
      section: 'A',
      academicYear: '2026-2027',
      parentName: '',
      guardianRelationship: 'Father',
      parentPhone: '',
      email: '',
      address: '',
      previousSchool: '',
      admissionCategory: 'General Merit',
      feeCategory: 'Standard Board Fee',
    });
    setNewAdmissionModal(true);
  }

  function openEditModal(student) {
    setModalError('');
    const gd = student.guardianDetails || {};
    setEditForm({
      _id: student._id,
      admissionNo: student.admissionNo || '',
      fullName: student.fullName || '',
      dob: student.dob ? String(student.dob).slice(0, 10) : '',
      gender: String(student.gender || 'male').toLowerCase(),
      bloodGroup: student.bloodGroup || '',
      motherTongue: student.motherTongue || '',
      class: formatClassLabel(student.class),
      section: String(student.section || 'A').toUpperCase(),
      rollNo: student.rollNo || '',
      academicYear: student.academicYear || '2026-2027',
      parentName: gd.name || student.parentName || '',
      guardianRelationship: gd.relation || 'Father',
      parentPhone: gd.phone || student.parentPhone || student.phone || '',
      email: gd.email || student.email || '',
      address: student.address || '',
      status: String(student.status || 'ACTIVE').toUpperCase(),
      feeStatus: student.feeStatus || 'Pending',
      auditReason: '',
    });
    setEditStudentModal(true);
  }

  function openAdmNoModal(student) {
    setModalError('');
    setAdmNoForm({
      studentId: student._id,
      studentName: student.fullName,
      currentAdmNo: student.admissionNo || '',
      newAdmNo: student.admissionNo || '',
      reason: '',
    });
    setAdmNoModal(true);
  }

  function openAllocateModal(studentOrNull = null) {
    setModalError('');
    const ids = studentOrNull ? [studentOrNull._id] : selectedIds;
    if (ids.length === 0) {
      notify('Select at least one student to allocate class & section.', 'error');
      return;
    }
    const firstStu = studentOrNull || safeStudents.find((s) => s._id === ids[0]);
    setAllocateForm({
      studentIds: ids,
      targetClass: firstStu ? formatClassLabel(firstStu.class) : 'Class 10',
      targetSection: firstStu ? String(firstStu.section || 'A').toUpperCase() : 'A',
      academicYear: firstStu?.academicYear || '2026-2027',
      reason: '',
    });
    setAllocateModal(true);
  }

  function openStatusModal(student) {
    setModalError('');
    setStatusForm({
      studentId: student._id,
      studentName: student.fullName,
      admissionNo: student.admissionNo || '',
      currentStatus: String(student.status || 'ACTIVE').toUpperCase(),
      nextStatus: String(student.status || 'ACTIVE').toUpperCase(),
      reason: '',
    });
    setStatusModal(true);
  }

  function openUploadDocModal(student = null) {
    setModalError('');
    const defaultId = student?._id || safeStudents[0]?._id || '';
    setDocForm({
      studentId: defaultId,
      category: 'Identification',
      docType: 'Birth Certificate',
      title: '',
      docNumber: '',
      docSource: 'Uploaded Online',
      notes: '',
      status: 'Pending Verification',
      fileName: '',
      fileSize: '',
      mimeType: 'application/pdf',
      fileUrl: '',
    });
    setUploadDocModal(true);
  }

  function openGuardianModal(rec) {
    setModalError('');
    const s = rec.student || rec;
    const gd = s.guardianDetails || {};
    const ec = s.emergencyContact || {};
    setGuardianForm({
      studentId: s._id,
      studentName: s.fullName,
      admissionNo: s.admissionNo,
      guardianName: gd.name || s.parentName || '',
      relation: gd.relation || 'Father',
      phone: gd.phone || s.parentPhone || s.phone || '',
      email: gd.email || s.email || '',
      address: s.address || '',
      isVerified: gd.isVerified !== false,
      emergencyName: ec.name || '',
      emergencyRelation: ec.relation || 'Mother',
      emergencyPhone: ec.phone || '',
    });
    setEditGuardianModal(true);
  }

  function openNewTcModal(student = null) {
    setModalError('');
    const s = student || safeStudents[0];
    const gd = s?.guardianDetails || {};
    setTcForm({
      studentId: s?._id || '',
      exitType: 'Transfer Certificate',
      reasonForLeaving: 'Parent Job Transfer / Relocation',
      lastAttendanceDate: new Date().toISOString().slice(0, 10),
      destSchool: '',
      destCity: '',
      requesterName: gd.name || s?.parentName || '',
      requesterRelation: gd.relation || 'Father',
      requesterPhone: gd.phone || s?.parentPhone || s?.phone || '',
    });
    setNewTcModal(true);
  }

  // Submit handlers
  async function handleCreateStudent(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const payload = {
        admissionNo: newStuForm.admissionNo.trim().toUpperCase(),
        fullName: newStuForm.fullName.trim(),
        gender: newStuForm.gender,
        dob: newStuForm.dob || undefined,
        bloodGroup: newStuForm.bloodGroup || undefined,
        motherTongue: newStuForm.motherTongue.trim(),
        class: normalizeClassForApi(newStuForm.class),
        section: newStuForm.section,
        academicYear: newStuForm.academicYear,
        parentName: newStuForm.parentName.trim(),
        guardianRelationship: newStuForm.guardianRelationship,
        parentPhone: newStuForm.parentPhone.trim(),
        phone: newStuForm.parentPhone.trim(),
        email: newStuForm.email.trim(),
        address: newStuForm.address.trim(),
        previousSchool: newStuForm.previousSchool.trim(),
        admissionCategory: newStuForm.admissionCategory,
        feeCategory: newStuForm.feeCategory,
        admissionDate: new Date().toISOString().slice(0, 10),
        status: 'ACTIVE',
      };
      const res = await api.createStudent(payload);
      const created = res?.data?.student || res?.data;
      setNewAdmissionModal(false);
      notify(`New admission saved: ${created?.fullName || payload.fullName} (${created?.admissionNo || payload.admissionNo})`);
      await Promise.all([onReload?.(), refreshNextAdmNo()]);
    } catch (err) {
      setModalError(err.message || 'Unable to register student.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateApplication(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const res = await api.submitAdmission({
        ...newAppForm,
        applyingClass: normalizeClassForApi(newAppForm.applyingClass),
        admissionSource: 'OFFLINE_WALKIN',
      });
      setNewAppModal(false);
      notify(`Application ${res?.data?.applicationNumber || ''} submitted.`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not submit admission application.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAdmissionStatus(appId, status) {
    try {
      await api.updateAdmissionStatus(appId, status, `Processed by Sub Admin (${status})`);
      notify(`Application updated to ${status}.`);
      await Promise.all([onReload?.(), refreshNextAdmNo()]);
    } catch (err) {
      notify(err.message || 'Unable to update application.', 'error');
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setModalError('');
    if (!editForm.auditReason.trim()) {
      setModalError('Please provide an audit justification for modifying student details.');
      return;
    }
    setSaving(true);
    try {
      await api.updateStudent(editForm._id, {
        fullName: editForm.fullName.trim(),
        dob: editForm.dob,
        gender: editForm.gender,
        bloodGroup: editForm.bloodGroup || undefined,
        motherTongue: editForm.motherTongue.trim(),
        class: normalizeClassForApi(editForm.class),
        section: editForm.section,
        rollNo: editForm.rollNo.trim(),
        academicYear: editForm.academicYear,
        parentName: editForm.parentName.trim(),
        guardianRelationship: editForm.guardianRelationship,
        parentPhone: editForm.parentPhone.trim(),
        phone: editForm.parentPhone.trim(),
        email: editForm.email.trim(),
        address: editForm.address.trim(),
        status: editForm.status,
        feeStatus: editForm.feeStatus,
        auditReason: editForm.auditReason.trim(),
      });
      setEditStudentModal(false);
      notify(`Updated record for ${editForm.fullName} (${editForm.admissionNo}).`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Unable to update student details.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAdmNo(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.updateAdmissionNumber(admNoForm.studentId, {
        admissionNo: admNoForm.newAdmNo.trim().toUpperCase(),
        reason: admNoForm.reason.trim() || `Updated from ${admNoForm.currentAdmNo}`,
      });
      setAdmNoModal(false);
      notify(`Admission number updated to ${admNoForm.newAdmNo.trim().toUpperCase()} for ${admNoForm.studentName}.`);
      await Promise.all([onReload?.(), refreshNextAdmNo()]);
    } catch (err) {
      setModalError(err.message || 'Unable to update admission number.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckAdmNo() {
    setAdmCheckResult(null);
    if (!admCheckQuery.trim()) return;
    try {
      const res = await api.checkAdmissionNumber(admCheckQuery.trim());
      setAdmCheckResult(res?.data || null);
    } catch (err) {
      setAdmCheckResult({ error: err.message });
    }
  }

  async function handleSaveAllocate(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const res = await api.allocateStudentClass({
        studentIds: allocateForm.studentIds,
        targetClass: normalizeClassForApi(allocateForm.targetClass),
        targetSection: allocateForm.targetSection,
        academicYear: allocateForm.academicYear,
        reason: allocateForm.reason.trim(),
      });
      setAllocateModal(false);
      setSelectedIds([]);
      notify(res?.message || `Allocated ${allocateForm.studentIds.length} student(s) to ${allocateForm.targetClass} Section ${allocateForm.targetSection}.`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not allocate class & section.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveStatus(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.updateStudentStatus(statusForm.studentId, {
        status: statusForm.nextStatus,
        reason: statusForm.reason.trim() || `Status changed to ${statusForm.nextStatus}`,
      });
      setStatusModal(false);
      notify(`Student status updated to ${statusForm.nextStatus} for ${statusForm.studentName}.`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not update student status.');
    } finally {
      setSaving(false);
    }
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setModalError('File size exceeds 5 MB limit.');
      return;
    }
    const sizeText = file.size > 1024 * 1024 ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
    setDocForm((prev) => ({
      ...prev,
      fileName: file.name,
      fileSize: sizeText,
      mimeType: file.type || 'application/pdf',
      fileUrl: dataUrl,
      title: prev.title || file.name.replace(/\.[^.]+$/, ''),
    }));
  }

  async function handleUploadDoc(e) {
    e.preventDefault();
    setModalError('');
    if (!docForm.studentId) {
      setModalError('Please select a student.');
      return;
    }
    setSaving(true);
    try {
      await api.uploadStudentDocument(docForm.studentId, {
        category: docForm.category,
        docType: docForm.docType,
        title: docForm.title.trim() || docForm.docType,
        docNumber: docForm.docNumber.trim(),
        docSource: docForm.docSource,
        notes: docForm.notes.trim(),
        status: docForm.status,
        fileName: docForm.fileName,
        fileSize: docForm.fileSize,
        mimeType: docForm.mimeType,
        fileUrl: docForm.fileUrl,
      });
      setUploadDocModal(false);
      notify(`Document '${docForm.title || docForm.docType}' uploaded successfully.`);
      loadDocuments();
    } catch (err) {
      setModalError(err.message || 'Unable to upload student document.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDocAction(docId, nextStatus) {
    try {
      await api.verifyStudentDocument(docId, nextStatus, `Reviewed by Sub Admin (${nextStatus})`);
      notify(`Document marked as ${nextStatus}.`);
      loadDocuments();
    } catch (err) {
      notify(err.message || 'Failed to update document status.', 'error');
    }
  }

  async function handleDeleteDoc(docId) {
    if (!window.confirm('Delete this student document permanently from the repository?')) return;
    try {
      await api.deleteStudentDocument(docId);
      notify('Document deleted from repository.');
      loadDocuments();
    } catch (err) {
      notify(err.message || 'Failed to delete document.', 'error');
    }
  }

  async function handleSaveGuardian(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.updateStudent(guardianForm.studentId, {
        parentName: guardianForm.guardianName.trim(),
        parentPhone: guardianForm.phone.trim(),
        phone: guardianForm.phone.trim(),
        email: guardianForm.email.trim(),
        address: guardianForm.address.trim(),
        guardianDetails: {
          name: guardianForm.guardianName.trim(),
          relation: guardianForm.relation,
          phone: guardianForm.phone.trim(),
          email: guardianForm.email.trim(),
          isVerified: guardianForm.isVerified,
        },
        emergencyContact: {
          name: guardianForm.emergencyName.trim(),
          relation: guardianForm.emergencyRelation,
          phone: guardianForm.emergencyPhone.trim(),
        },
        auditReason: 'Parent & Guardian contact details updated by Sub Admin',
      });
      setEditGuardianModal(false);
      notify(`Parent / guardian record updated for ${guardianForm.studentName}.`);
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not save guardian information.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateTcRequest(e) {
    e.preventDefault();
    setModalError('');
    const stu = safeStudents.find((s) => s._id === tcForm.studentId);
    if (!stu) {
      setModalError('Select an enrolled student.');
      return;
    }
    setSaving(true);
    try {
      await api.createTransfer({
        studentRef: stu._id,
        admissionNo: stu.admissionNo,
        studentName: stu.fullName,
        class: stu.class,
        section: stu.section || 'A',
        exitType: tcForm.exitType,
        reasonForLeaving: tcForm.reasonForLeaving,
        lastAttendanceDate: tcForm.lastAttendanceDate,
        destinationInstitution: { schoolName: tcForm.destSchool.trim(), city: tcForm.destCity.trim() },
        parentVerification: {
          requesterName: tcForm.requesterName.trim(),
          relationship: tcForm.requesterRelation,
          phone: tcForm.requesterPhone.trim(),
        },
      });
      setNewTcModal(false);
      notify(`Transfer Certificate request submitted for ${stu.fullName} (${stu.admissionNo}).`);
      loadTransfers();
    } catch (err) {
      setModalError(err.message || 'Unable to submit TC request.');
    } finally {
      setSaving(false);
    }
  }

  async function handleClearance(tcId, deptKey) {
    try {
      await api.updateTransferClearance(tcId, { deptKey, status: 'Cleared', remarks: 'Cleared by Sub Admin Desk' });
      notify(`${deptKey} clearance updated.`);
      loadTransfers();
    } catch (err) {
      notify(err.message || 'Failed to update clearance.', 'error');
    }
  }

  function exportDirectoryCsv() {
    const header = 'Admission No,Full Name,Class,Section,Roll No,Status,Fee Status,Guardian,Phone,Email\n';
    const rows = filteredStudents
      .map((s) =>
        [
          s.admissionNo,
          s.fullName,
          formatClassLabel(s.class),
          s.section || 'A',
          s.rollNo || '',
          s.status || 'ACTIVE',
          s.feeStatus || 'Pending',
          s.guardianDetails?.name || s.parentName || '',
          s.parentPhone || s.phone || '',
          s.email || '',
        ]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Sri_Vidya_Student_Directory.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeCount = safeStudents.filter((s) => String(s.status || 'ACTIVE').toUpperCase() === 'ACTIVE').length;
  const inactiveCount = safeStudents.length - activeCount;
  const feePendingCount = safeStudents.filter((s) => String(s.feeStatus || 'Pending').toLowerCase() !== 'paid').length;

  const studentSelectOptions = safeStudents.map((s) => ({
    value: s._id,
    label: `${s.fullName} (${s.admissionNo})`,
    meta: `${formatClassLabel(s.class)}-${s.section || 'A'}`,
  }));

  return (
    <div className="space-y-4">
      {/* KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'TOTAL STUDENTS', val: safeStudents.length, sub: `${filteredStudents.length} matching filters` },
          { label: 'ACTIVE ENROLLED', val: activeCount, sub: 'In active academic roster' },
          { label: 'INACTIVE / TC / ALUMNI', val: inactiveCount, sub: `${transfers.length} TC requests logged` },
          { label: 'NEXT ADMISSION NO', val: nextAdmInfo.nextAdmissionNo, sub: `${feePendingCount} fee dues pending` },
        ].map((k) => (
          <div key={k.label} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-4 sm:p-5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/50">{k.label}</div>
            <div className="text-xl sm:text-2xl font-bold font-mono mt-1.5 text-brand-dark">{k.val}</div>
            <div className="text-[11px] text-brand-dark/60 mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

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

      {/* Sub-navigation strip */}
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

      {/* 1. STUDENT DIRECTORY */}
      {subTab === 'directory' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Student Directory &amp; Search</h3>
              <p className="text-xs text-brand-dark/60">
                Search, filter, edit student records, allocate classes, upload documents, and manage status.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => openAllocateModal(null)}
                  className="rounded-full bg-accent-gold-ink text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-brand-dark"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" /> Allocate Class ({selectedIds.length})
                </button>
              )}
              <button
                type="button"
                onClick={exportDirectoryCsv}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={openNewAdmissionWizard}
                className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add New Admission
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, adm no, roll, parent, phone..."
                className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2.5 text-xs outline-none"
              />
            </div>
            <MinimalSelect
              value={classFilter}
              onChange={setClassFilter}
              label="Class"
              options={[{ value: 'ALL', label: 'All Classes' }, ...CLASS_OPTIONS]}
            />
            <MinimalSelect
              value={sectionFilter}
              onChange={setSectionFilter}
              label="Section"
              options={[{ value: 'ALL', label: 'All Sections' }, ...SECTION_OPTIONS]}
            />
            <MinimalSelect
              value={statusFilter}
              onChange={setStatusFilter}
              label="Status"
              options={STATUS_OPTIONS}
            />
            <MinimalSelect
              value={feeFilter}
              onChange={setFeeFilter}
              label="Fee Status"
              options={[
                { value: 'ALL', label: 'All Fee Status' },
                { value: 'Paid', label: 'Fee Paid' },
                { value: 'Partial', label: 'Fee Partial' },
                { value: 'Pending', label: 'Fee Pending' },
              ]}
            />
          </div>

          {(search || classFilter !== 'ALL' || sectionFilter !== 'ALL' || statusFilter !== 'ALL' || feeFilter !== 'ALL') && (
            <div className="flex items-center justify-between text-xs text-brand-dark/65">
              <span>
                Showing <strong>{filteredStudents.length}</strong> of <strong>{safeStudents.length}</strong> students
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setClassFilter('ALL');
                  setSectionFilter('ALL');
                  setStatusFilter('ALL');
                  setFeeFilter('ALL');
                }}
                className="font-bold text-brand-accent inline-flex items-center gap-1"
              >
                <Filter className="w-3 h-3" /> Reset Filters
              </button>
            </div>
          )}

          {filteredStudents.length === 0 ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">
              No student records match the current search and filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/50">
                    <th className="py-2.5 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.length > 0 && selectedIds.length === filteredStudents.length}
                        onChange={(e) =>
                          setSelectedIds(e.target.checked ? filteredStudents.map((s) => s._id) : [])
                        }
                      />
                    </th>
                    <th className="py-2.5 pr-3">Adm No</th>
                    <th className="py-2.5 pr-3">Student</th>
                    <th className="py-2.5 pr-3">Class &amp; Sec</th>
                    <th className="py-2.5 pr-3">Roll</th>
                    <th className="py-2.5 pr-3">Guardian &amp; Phone</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s) => {
                    const checked = selectedIds.includes(s._id);
                    const st = String(s.status || 'ACTIVE').toUpperCase();
                    return (
                      <tr key={s._id} className="border-b border-black/5 hover:bg-surface-tint/60">
                        <td className="py-3 pr-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, s._id] : prev.filter((id) => id !== s._id)
                              )
                            }
                          />
                        </td>
                        <td className="py-3 pr-3 font-mono font-bold text-brand-dark">{s.admissionNo}</td>
                        <td className="py-3 pr-3">
                          <div className="font-bold">{s.fullName}</div>
                          <div className="text-[10.5px] text-brand-dark/55 capitalize">{s.gender || '—'}</div>
                        </td>
                        <td className="py-3 pr-3 font-medium">
                          {formatClassLabel(s.class)} • Sec {s.section || 'A'}
                        </td>
                        <td className="py-3 pr-3 font-mono">#{s.rollNo || '—'}</td>
                        <td className="py-3 pr-3">
                          <div className="font-medium">{s.guardianDetails?.name || s.parentName || '—'}</div>
                          <div className="font-mono text-[10.5px] text-brand-dark/55">{s.parentPhone || s.phone || '—'}</div>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                              st === 'ACTIVE'
                                ? 'bg-emerald-500/15 text-emerald-700'
                                : st === 'TRANSFERRED' || st === 'WITHDRAWN'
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
                              onClick={() => onOpenDossier?.(s)}
                              className="rounded-full bg-brand-dark text-white px-2.5 py-1 text-[10.5px] font-bold inline-flex items-center gap-1"
                              title="Open Full Student Dossier"
                            >
                              <Eye className="w-3 h-3" /> Dossier
                            </button>
                            {canEditStudents && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(s)}
                                  className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-1 text-[10.5px] font-bold inline-flex items-center gap-1"
                                  title="Edit Student Details"
                                >
                                  <Edit3 className="w-3 h-3" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openAllocateModal(s)}
                                  className="rounded-full bg-surface-tint border border-black/10 px-2 py-1 text-[10.5px] font-bold"
                                  title="Allocate Class & Section"
                                >
                                  Class
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openStatusModal(s)}
                                  className="rounded-full bg-surface-tint border border-black/10 px-2 py-1 text-[10.5px] font-bold"
                                  title="Manage Status"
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

      {/* 2. ADMISSIONS */}
      {subTab === 'admissions' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Student Admissions &amp; New Enrolment</h3>
              <p className="text-xs text-brand-dark/60">
                Add direct new admissions, log walk-in applications, and convert approved applicants into enrolled students.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalError('');
                  setNewAppModal(true);
                }}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <FilePlus2 className="w-3.5 h-3.5" /> Log Application
              </button>
              <button
                type="button"
                onClick={openNewAdmissionWizard}
                className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" /> Direct New Admission
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative sm:col-span-2">
              <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40" />
              <input
                type="text"
                value={admSearch}
                onChange={(e) => setAdmSearch(e.target.value)}
                placeholder="Search application number, applicant, parent, phone..."
                className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 text-xs outline-none"
              />
            </div>
            <MinimalSelect
              value={admStatusFilter}
              onChange={setAdmStatusFilter}
              label="Application Status"
              options={[
                { value: 'ALL', label: 'All Application Statuses' },
                { value: 'SUBMITTED', label: 'Submitted' },
                { value: 'UNDER_REVIEW', label: 'Under Review' },
                { value: 'DOCUMENT_VERIFICATION', label: 'Doc Verification' },
                { value: 'APPROVED', label: 'Approved / Enrolled' },
                { value: 'REJECTED', label: 'Rejected' },
              ]}
            />
          </div>

          {filteredAdmissions.length === 0 ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">
              No admission applications found. Use &ldquo;Direct New Admission&rdquo; or &ldquo;Log Application&rdquo;.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAdmissions.map((a) => (
                <div key={a._id} className="rounded-2xl bg-surface-tint p-4 text-xs flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-brand-accent">{a.applicationNumber}</span>
                      <span className="font-bold text-sm">{a.studentName}</span>
                      <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px]">
                        {formatClassLabel(a.applyingClass)}
                      </span>
                    </div>
                    <div className="text-brand-dark/65 mt-1">
                      Parent: {a.parentName} • Phone: {a.phone} • Status: <strong className="font-mono">{a.status}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {a.status !== 'APPROVED' && a.status !== 'REJECTED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAdmissionStatus(a._id, 'UNDER_REVIEW')}
                          className="rounded-full bg-surface-card border border-black/10 px-3 py-1.5 font-bold"
                        >
                          Mark Review
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdmissionStatus(a._id, 'APPROVED')}
                          className="rounded-full bg-emerald-600 text-white px-3 py-1.5 font-bold"
                        >
                          Approve &amp; Enroll
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdmissionStatus(a._id, 'REJECTED')}
                          className="rounded-full bg-red-600 text-white px-3 py-1.5 font-bold"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {a.status === 'APPROVED' && (
                      <span className="rounded-full bg-emerald-500/15 text-emerald-700 px-3 py-1 font-mono text-[10px] font-bold">
                        ENROLLED
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. ADMISSION NUMBER MANAGEMENT */}
      {subTab === 'adm-numbers' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Admission Number Management</h3>
              <p className="text-xs text-brand-dark/60">
                Auto-sequence tracking, availability lookup, and audited admission number reassignment.
              </p>
            </div>
            <button
              type="button"
              onClick={refreshNextAdmNo}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Next: {nextAdmInfo.nextAdmissionNo}
            </button>
          </div>

          <div className="rounded-2xl bg-surface-tint p-4 space-y-2.5 text-xs">
            <div className="font-bold">Check Admission Number Availability</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={admCheckQuery}
                onChange={(e) => setAdmCheckQuery(e.target.value)}
                placeholder="Enter Admission Number to check (e.g. SV-0050)"
                className="flex-1 min-w-0 rounded-full bg-surface-card border border-black/10 px-4 py-2 font-mono text-xs outline-none uppercase"
              />
              <button
                type="button"
                onClick={handleCheckAdmNo}
                className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold"
              >
                Check Availability
              </button>
            </div>
            {admCheckResult && (
              <div className="font-mono text-[11px]">
                {admCheckResult.error ? (
                  <span className="text-red-600">{admCheckResult.error}</span>
                ) : admCheckResult.available ? (
                  <span className="text-emerald-700 font-bold">
                    ✓ {admCheckResult.admissionNo} is AVAILABLE for assignment.
                  </span>
                ) : (
                  <span className="text-amber-800 font-bold">
                    ✕ {admCheckResult.admissionNo} is already assigned to {admCheckResult.conflict?.fullName} ({formatClassLabel(admCheckResult.conflict?.class)}-{admCheckResult.conflict?.section}).
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/50">
                  <th className="py-2.5 pr-4">Admission No</th>
                  <th className="py-2.5 pr-4">Student ID</th>
                  <th className="py-2.5 pr-4">Student Name</th>
                  <th className="py-2.5 pr-4">Class &amp; Sec</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {safeStudents.map((s) => (
                  <tr key={s._id} className="border-b border-black/5">
                    <td className="py-3 pr-4 font-mono font-bold text-brand-dark">{s.admissionNo}</td>
                    <td className="py-3 pr-4 font-mono text-brand-dark/65">{s.studentId || `STU-${s.admissionNo}`}</td>
                    <td className="py-3 pr-4 font-bold">{s.fullName}</td>
                    <td className="py-3 pr-4">{formatClassLabel(s.class)} • Sec {s.section || 'A'}</td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openAdmNoModal(s)}
                        className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[11px] font-bold hover:border-brand-accent"
                      >
                        Update Adm No
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. CLASS & SECTION ALLOCATION */}
      {subTab === 'class-allocation' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Class &amp; Section Allocation</h3>
              <p className="text-xs text-brand-dark/60">
                Inspect live section strength and transfer single or multiple students between classes and sections with automatic roll number recalculation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (selectedIds.length === 0 && safeStudents[0]) {
                  openAllocateModal(safeStudents[0]);
                } else {
                  openAllocateModal(null);
                }
              }}
              className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" /> Allocate Class &amp; Section
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {sectionOccupancy.map((sec) => (
              <button
                key={sec.key}
                type="button"
                onClick={() => {
                  setClassFilter(sec.classLabel);
                  setSectionFilter(sec.section);
                  setSubTab('directory');
                }}
                className="text-left rounded-2xl bg-surface-tint border border-black/10 p-3 hover:border-brand-accent transition-colors"
              >
                <div className="font-bold text-xs">{sec.classLabel}</div>
                <div className="font-mono text-[10px] text-brand-dark/55">Section {sec.section}</div>
                <div className="font-mono text-base font-bold text-brand-accent mt-1">{sec.count} Students</div>
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/50">
                  <th className="py-2.5 pr-3">Adm No</th>
                  <th className="py-2.5 pr-3">Student</th>
                  <th className="py-2.5 pr-3">Current Class &amp; Section</th>
                  <th className="py-2.5 pr-3">Roll No</th>
                  <th className="py-2.5 text-right">Allocate</th>
                </tr>
              </thead>
              <tbody>
                {safeStudents.map((s) => (
                  <tr key={s._id} className="border-b border-black/5">
                    <td className="py-2.5 pr-3 font-mono font-bold">{s.admissionNo}</td>
                    <td className="py-2.5 pr-3 font-bold">{s.fullName}</td>
                    <td className="py-2.5 pr-3">{formatClassLabel(s.class)} • Section {s.section || 'A'}</td>
                    <td className="py-2.5 pr-3 font-mono">#{s.rollNo || '—'}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openAllocateModal(s)}
                        className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[11px] font-bold hover:border-brand-accent"
                      >
                        Change Class / Section
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. DOCUMENT UPLOADS */}
      {subTab === 'documents' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Student Document Uploads &amp; Verification</h3>
              <p className="text-xs text-brand-dark/60">
                Upload birth certificates, Aadhaar, transfer certificates, and verify submitted student documents.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openUploadDocModal(null)}
              className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Document
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative sm:col-span-2">
              <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40" />
              <input
                type="text"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Search student, admission no, or document title..."
                className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 text-xs outline-none"
              />
            </div>
            <MinimalSelect
              value={docStatusFilter}
              onChange={setDocStatusFilter}
              label="Verification Status"
              options={[
                { value: 'ALL', label: 'All Document Statuses' },
                { value: 'Verified', label: 'Verified' },
                { value: 'Pending Verification', label: 'Pending Verification' },
                { value: 'Rejected or Invalid', label: 'Rejected / Invalid' },
              ]}
            />
          </div>

          {docsLoading ? (
            <div className="py-8 text-center text-xs text-brand-dark/55">Loading student documents...</div>
          ) : filteredDocs.length === 0 ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">
              No student documents found. Click &ldquo;Upload Document&rdquo; to attach a file to any student profile.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredDocs.map((d) => (
                <div key={d._id} className="rounded-2xl bg-surface-tint p-4 text-xs flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm">{d.title || d.docType}</span>
                      <span className="font-mono text-[10px] text-brand-accent">{d.admissionNo || d.student?.admissionNo}</span>
                      <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 text-[10px]">{d.docType}</span>
                    </div>
                    <div className="text-brand-dark/65 mt-1">
                      Student: <strong>{d.studentName || d.student?.fullName}</strong> • Mode: {d.docSource || 'Online'} {d.docNumber ? `• Ref: ${d.docNumber}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-1 font-mono text-[10px] font-bold">
                      {d.status}
                    </span>
                    {d.fileUrl && (
                      <a
                        href={d.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-bold"
                      >
                        View File
                      </a>
                    )}
                    {d.status !== 'Verified' && (
                      <button
                        type="button"
                        onClick={() => handleDocAction(d._id, 'Verified')}
                        className="rounded-full bg-emerald-600 text-white px-3 py-1 font-bold"
                      >
                        Verify
                      </button>
                    )}
                    {d.status !== 'Rejected or Invalid' && (
                      <button
                        type="button"
                        onClick={() => handleDocAction(d._id, 'Rejected or Invalid')}
                        className="rounded-full bg-amber-600 text-white px-3 py-1 font-bold"
                      >
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(d._id)}
                      className="rounded-full bg-surface-card border border-red-200 text-red-600 p-1.5"
                      title="Delete Document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. PARENTS & GUARDIANS */}
      {subTab === 'parents' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Parent &amp; Guardian Information</h3>
              <p className="text-xs text-brand-dark/60">
                Manage primary parents, legal guardians, emergency contacts, and contact verification status.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40" />
              <input
                type="text"
                value={parentSearch}
                onChange={(e) => setParentSearch(e.target.value)}
                placeholder="Search guardian, phone, student..."
                className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 text-xs outline-none"
              />
            </div>
          </div>

          {parentRecords.length === 0 ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">No guardian records match your search.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/50">
                    <th className="py-2.5 pr-3">Guardian</th>
                    <th className="py-2.5 pr-3">Linked Student</th>
                    <th className="py-2.5 pr-3">Contact &amp; Email</th>
                    <th className="py-2.5 pr-3">Emergency Contact</th>
                    <th className="py-2.5 pr-3">KYC</th>
                    <th className="py-2.5 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody>
                  {parentRecords.map((p) => (
                    <tr key={p.studentId} className="border-b border-black/5">
                      <td className="py-3 pr-3">
                        <div className="font-bold">{p.guardianName}</div>
                        <div className="text-[10.5px] text-brand-dark/55">{p.relation}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-bold">{p.studentName}</div>
                        <div className="font-mono text-[10.5px] text-brand-dark/55">{p.admissionNo} • {p.classLabel}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-mono">{p.phone || '—'}</div>
                        <div className="text-[10.5px] text-brand-dark/55">{p.email || '—'}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div>{p.emergencyName || 'Not set'}</div>
                        <div className="font-mono text-[10.5px] text-brand-dark/55">{p.emergencyPhone || ''}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-700 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                          <BadgeCheck className="w-3 h-3" /> {p.isVerified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openGuardianModal(p)}
                          className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[11px] font-bold hover:border-brand-accent"
                        >
                          Edit Guardian
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 7. STATUS & TC REQUESTS */}
      {subTab === 'status-tc' && (
        <div className="space-y-4">
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">Transfer Certificate (TC) Requests</h3>
                <p className="text-xs text-brand-dark/60">
                  Submit new Transfer Certificate requests, track department clearances, and route for Principal sign-off.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/tc"
                  className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold"
                >
                  TC Verification Desk
                </a>
                <button
                  type="button"
                  onClick={() => openNewTcModal(null)}
                  className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> New TC Request
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-dark/40" />
              <input
                type="text"
                value={tcSearch}
                onChange={(e) => setTcSearch(e.target.value)}
                placeholder="Search TC request ID, student name, admission no, or TC number..."
                className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 text-xs outline-none"
              />
            </div>

            {transfersLoading ? (
              <div className="py-8 text-center text-xs text-brand-dark/55">Loading Transfer Certificate queue...</div>
            ) : filteredTransfers.length === 0 ? (
              <div className="py-8 text-center text-xs text-brand-dark/55">No Transfer Certificate requests logged yet.</div>
            ) : (
              <div className="space-y-2.5">
                {filteredTransfers.map((t) => {
                  const cl = t.departmentClearances || {};
                  return (
                    <div key={t._id || t.exitRequestId} className="rounded-2xl bg-surface-tint p-4 text-xs flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-brand-accent">{t.exitRequestId}</span>
                          <span className="font-bold text-sm">{t.studentName}</span>
                          <span className="font-mono text-[10.5px] text-brand-dark/60">({t.admissionNo}) • Class {t.class}-{t.section}</span>
                        </div>
                        <div className="text-brand-dark/65">
                          Reason: {t.reasonForLeaving || t.exitType} • Status: <strong className="font-mono">{t.status}</strong>
                          {t.transferCertificate?.tcNumber ? ` • TC No: ${t.transferCertificate.tcNumber}` : ''}
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {['academics', 'finance', 'library', 'transport'].map((dept) => {
                            const st = cl[dept]?.status || 'Pending';
                            return (
                              <button
                                key={dept}
                                type="button"
                                onClick={() => st !== 'Cleared' && handleClearance(t._id, dept)}
                                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold border ${
                                  st === 'Cleared'
                                    ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30'
                                    : 'bg-surface-card border-black/15 text-brand-dark/70 hover:border-brand-accent'
                                }`}
                                title={st === 'Cleared' ? `${dept} cleared` : `Click to mark ${dept} cleared`}
                              >
                                {dept}: {st}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <a
                        href={`/tc?admNo=${encodeURIComponent(t.admissionNo || '')}`}
                        className="rounded-full bg-surface-card border border-black/10 px-3.5 py-1.5 font-bold"
                      >
                        Print / View TC
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
            <h3 className="text-base font-bold">Quick Student Status Management</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/50">
                    <th className="py-2 pr-3">Adm No</th>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3">Current Status</th>
                    <th className="py-2 text-right">Update</th>
                  </tr>
                </thead>
                <tbody>
                  {safeStudents.slice(0, 25).map((s) => (
                    <tr key={s._id} className="border-b border-black/5">
                      <td className="py-2.5 pr-3 font-mono font-bold">{s.admissionNo}</td>
                      <td className="py-2.5 pr-3 font-bold">{s.fullName}</td>
                      <td className="py-2.5 pr-3">{formatClassLabel(s.class)}-{s.section || 'A'}</td>
                      <td className="py-2.5 pr-3 font-mono uppercase">{s.status || 'ACTIVE'}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openStatusModal(s)}
                          className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[11px] font-bold"
                        >
                          Change Status
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 8. SUB SUPER ADMIN: STATUS CHANGES, TC MONITORING & ADMIN ISSUES */}
      {subTab === 'oversight' && isExecutiveSupervisor && (
        <div className="space-y-4">
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">Student Status Review &amp; Administrative Issues Oversight</h3>
                <p className="text-xs text-brand-dark/60">
                  Sub Super Admin monitoring of status transitions, Transfer Certificate requests, and student administrative escalations
                </p>
              </div>
              <button
                type="button"
                onClick={loadOversight}
                disabled={oversightLoading}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${oversightLoading ? 'animate-spin' : ''}`} />
                <span>{oversightLoading ? 'Refreshing...' : 'Refresh Oversight'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'NON-ACTIVE STUDENTS', val: oversight?.summary?.nonActiveCount ?? inactiveCount, sub: 'Inactive, Suspended, TC, Alumni' },
                { label: 'STATUS CHANGE LOGS', val: oversight?.summary?.statusChangesCount ?? 0, sub: 'Audited student & transfer actions' },
                { label: 'PENDING TC REQUESTS', val: oversight?.summary?.pendingTcRequests ?? 0, sub: 'Certificates & student exits' },
                { label: 'ADMIN ISSUES OPEN', val: oversight?.summary?.openAdminIssuesCount ?? 0, sub: 'Discipline, corrections & tickets' },
              ].map((card) => (
                <div key={card.label} className="rounded-2xl bg-surface-tint border border-black/5 p-4">
                  <div className="font-mono text-[10px] uppercase text-brand-dark/55">{card.label}</div>
                  <div className="text-xl font-bold font-mono mt-1">{card.val}</div>
                  <div className="text-[11px] text-brand-dark/60 mt-0.5">{card.sub}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3">
              <h4 className="text-sm font-bold">Student-Related Administrative Issues</h4>
              {(!oversight?.administrativeIssues || oversight.administrativeIssues.length === 0) ? (
                <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
                  No open discipline, correction, or support issues recorded.
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {oversight.administrativeIssues.map((issue, idx) => (
                    <div key={`${issue.issueType}-${issue.id || idx}`} className="rounded-2xl bg-surface-tint px-4 py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="rounded-full bg-brand-dark text-white px-2 py-0.5 font-mono text-[9px] font-bold shrink-0">
                            {issue.issueType}
                          </span>
                          <span className="font-bold truncate">{issue.title}</span>
                        </div>
                        <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-mono text-[9.5px] font-bold shrink-0">
                          {issue.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-brand-dark/70">
                        {issue.studentName} {issue.admissionNo ? `(${issue.admissionNo})` : ''} • {issue.classSection}
                      </div>
                      {issue.description && (
                        <div className="text-[11px] text-brand-dark/60">{issue.description}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3">
              <h4 className="text-sm font-bold">Recent Student Status Changes (Audit Log)</h4>
              {(!oversight?.statusChanges || oversight.statusChanges.length === 0) ? (
                <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
                  No recent student or transfer status changes logged.
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {oversight.statusChanges.slice(0, 15).map((log, idx) => (
                    <div key={log._id || idx} className="rounded-2xl bg-surface-tint px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{log.action}</span>
                        <span className="font-mono text-[10px] text-brand-dark/55">
                          {log.createdAt ? String(log.createdAt).slice(0, 10) : ''}
                        </span>
                      </div>
                      <div className="text-[11px] text-brand-dark/70 mt-0.5">
                        Ref: {log.recordReference} • By {log.user} ({log.role})
                      </div>
                      {log.reason && <div className="text-[11px] text-brand-dark/60 mt-0.5">{log.reason}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3 text-xs">
            <h4 className="text-sm font-bold">Non-Active Roster &amp; Transfer Certificate Review</h4>
            {(!oversight?.nonActiveStudents || oversight.nonActiveStudents.length === 0) ? (
              <div className="rounded-2xl bg-surface-tint px-4 py-5 text-center text-brand-dark/55">
                All students are currently in ACTIVE status.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                      <th className="py-2 pr-3">Adm No</th>
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Class</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Dossier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {oversight.nonActiveStudents.slice(0, 20).map((stu) => (
                      <tr key={stu._id} className="border-b border-black/5">
                        <td className="py-2.5 pr-3 font-mono font-bold">{stu.admissionNo}</td>
                        <td className="py-2.5 pr-3 font-semibold">{stu.fullName}</td>
                        <td className="py-2.5 pr-3">{formatClassLabel(stu.class)}-{stu.section || 'A'}</td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                            {stu.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenDossier && onOpenDossier(stu)}
                            className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold"
                          >
                            View Dossier
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'promotion-archival' && isSuperPrincipal && (
        <div className="space-y-5 text-xs">
          {/* Student Promotion Panel */}
          <form
            onSubmit={(e) => handlePromoteStudents(e, false)}
            className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">Student Promotion &amp; Alumni Progression</h3>
                <p className="text-xs text-brand-dark/60">
                  Promote an entire class section (or {selectedIds.length} selected directory students) to the next grade or Alumni roll.
                </p>
              </div>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handlePromoteStudents(null, true)}
                  className="rounded-full bg-accent-gold-ink text-white px-4 py-2 font-bold disabled:opacity-50 hover:bg-brand-dark"
                >
                  Promote {selectedIds.length} Selected Students
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Source Class</label>
                <MinimalSelect
                  value={promoForm.fromClass}
                  onChange={(v) => setPromoForm({ ...promoForm, fromClass: v })}
                  options={CLASS_OPTIONS}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Source Section</label>
                <MinimalSelect
                  value={promoForm.fromSection}
                  onChange={(v) => setPromoForm({ ...promoForm, fromSection: v })}
                  options={[{ value: 'ALL', label: 'All Sections' }, ...SECTION_OPTIONS]}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Target Class</label>
                <MinimalSelect
                  value={promoForm.toClass}
                  onChange={(v) => setPromoForm({ ...promoForm, toClass: v })}
                  options={CLASS_OPTIONS}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Target Section</label>
                <MinimalSelect
                  value={promoForm.toSection}
                  onChange={(v) => setPromoForm({ ...promoForm, toSection: v })}
                  options={[{ value: 'KEEP', label: 'Keep Existing Section' }, ...SECTION_OPTIONS]}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Academic Year</label>
                <input
                  value={promoForm.academicYear}
                  onChange={(e) => setPromoForm({ ...promoForm, academicYear: e.target.value })}
                  className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={promoForm.graduateToAlumni}
                  onChange={(e) => setPromoForm({ ...promoForm, graduateToAlumni: e.target.checked })}
                />
                <span>Graduate to ALUMNI (e.g., Class 10 Pass-Out Batch)</span>
              </label>
              <div className="flex flex-1 max-w-md items-center gap-2">
                <input
                  value={promoForm.reason}
                  onChange={(e) => setPromoForm({ ...promoForm, reason: e.target.value })}
                  placeholder="Promotion / audit note (optional)"
                  className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold shrink-0 disabled:opacity-50"
                >
                  {saving ? 'Promoting...' : 'Promote Class'}
                </button>
              </div>
            </div>
          </form>

          {/* Student Record Archival */}
          <form
            onSubmit={handleArchiveStudent}
            className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 sm:p-6 space-y-4"
          >
            <div>
              <h3 className="text-base font-bold">Student Record Archival (Permanent Retention)</h3>
              <p className="text-xs text-brand-dark/60">
                Archive graduated, withdrawn, or inactive student profiles while permanently preserving academic transcripts, fee ledgers, and dossier records.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                required
                value={archiveTargetId}
                onChange={(e) => setArchiveTargetId(e.target.value)}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none"
              >
                <option value="">Select Student to Archive *</option>
                {safeStudents
                  .filter((s) => String(s.status || '').toUpperCase() !== 'ARCHIVED')
                  .map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.admissionNo} — {s.fullName} ({formatClassLabel(s.class)} {s.section || 'A'})
                    </option>
                  ))}
              </select>
              <input
                value={archiveReason}
                onChange={(e) => setArchiveReason(e.target.value)}
                placeholder="Archival reason (e.g., Year-end archival / TC issued)"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
              />
              <button
                type="submit"
                disabled={saving || !archiveTargetId}
                className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold disabled:opacity-50"
              >
                Archive Student Record
              </button>
            </div>

            <div className="pt-2">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55 mb-2">
                Archived Student Records ({safeStudents.filter((s) => String(s.status || '').toUpperCase() === 'ARCHIVED').length})
              </div>
              {safeStudents.filter((s) => String(s.status || '').toUpperCase() === 'ARCHIVED').length === 0 && archivalRequests.length === 0 ? (
                <div className="rounded-2xl bg-surface-tint px-4 py-4 text-brand-dark/55">
                  No archived student records in vault yet.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {safeStudents
                    .filter((s) => String(s.status || '').toUpperCase() === 'ARCHIVED')
                    .slice(0, 15)
                    .map((stu) => (
                      <div key={stu._id} className="rounded-xl bg-surface-tint px-4 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-brand-accent mr-2">{stu.admissionNo}</span>
                          <span className="font-bold">{stu.fullName}</span>
                          <span className="ml-2 text-brand-dark/60">({formatClassLabel(stu.class)} {stu.section || 'A'})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenDossier && onOpenDossier(stu)}
                          className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-bold"
                        >
                          Open Historical Dossier
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {/* MODAL 1: ADD NEW ADMISSION (DIRECT ENROLLMENT) */}
      <BottomSheetModal open={newAdmissionModal} onClose={() => setNewAdmissionModal(false)} title="Add New Student Admission" subtitle={`Next Official Sequence: ${nextAdmInfo.nextAdmissionNo}`}>
        <form onSubmit={handleCreateStudent} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Admission No *</label>
              <input required value={newStuForm.admissionNo} onChange={(e) => setNewStuForm({ ...newStuForm, admissionNo: e.target.value })} className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono uppercase outline-none" />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Full Legal Name *</label>
              <input required value={newStuForm.fullName} onChange={(e) => setNewStuForm({ ...newStuForm, fullName: e.target.value })} placeholder="Student Full Name" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Gender *</label>
              <MinimalSelect value={newStuForm.gender} onChange={(v) => setNewStuForm({ ...newStuForm, gender: v })} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }]} />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Date of Birth</label>
              <input type="date" value={newStuForm.dob} onChange={(e) => setNewStuForm({ ...newStuForm, dob: e.target.value })} className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Blood Group</label>
              <MinimalSelect value={newStuForm.bloodGroup} onChange={(v) => setNewStuForm({ ...newStuForm, bloodGroup: v })} options={BLOOD_GROUP_OPTIONS} />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Mother Tongue</label>
              <input value={newStuForm.motherTongue} onChange={(e) => setNewStuForm({ ...newStuForm, motherTongue: e.target.value })} className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Class *</label>
              <MinimalSelect value={newStuForm.class} onChange={(v) => setNewStuForm({ ...newStuForm, class: v })} options={CLASS_OPTIONS} />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Section *</label>
              <MinimalSelect value={newStuForm.section} onChange={(v) => setNewStuForm({ ...newStuForm, section: v })} options={SECTION_OPTIONS} />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Academic Year</label>
              <input value={newStuForm.academicYear} onChange={(e) => setNewStuForm({ ...newStuForm, academicYear: e.target.value })} className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Guardian Name *</label>
              <input required value={newStuForm.parentName} onChange={(e) => setNewStuForm({ ...newStuForm, parentName: e.target.value })} placeholder="Parent / Guardian Name" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Relationship</label>
              <MinimalSelect value={newStuForm.guardianRelationship} onChange={(v) => setNewStuForm({ ...newStuForm, guardianRelationship: v })} options={['Father', 'Mother', 'Legal Guardian'].map((r) => ({ value: r, label: r }))} />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Mobile Phone *</label>
              <input required value={newStuForm.parentPhone} onChange={(e) => setNewStuForm({ ...newStuForm, parentPhone: e.target.value })} placeholder="10-digit mobile" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input type="email" value={newStuForm.email} onChange={(e) => setNewStuForm({ ...newStuForm, email: e.target.value })} placeholder="Parent / Student Email" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input value={newStuForm.previousSchool} onChange={(e) => setNewStuForm({ ...newStuForm, previousSchool: e.target.value })} placeholder="Previous School (if transfer)" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          </div>
          <input value={newStuForm.address} onChange={(e) => setNewStuForm({ ...newStuForm, address: e.target.value })} placeholder="Residential Address" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Enrolling Student...' : 'Confirm & Enroll Student'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 2: LOG ADMISSION APPLICATION */}
      <BottomSheetModal open={newAppModal} onClose={() => setNewAppModal(false)} title="Log Walk-In Admission Application">
        <form onSubmit={handleCreateApplication} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <input required value={newAppForm.studentName} onChange={(e) => setNewAppForm({ ...newAppForm, studentName: e.target.value })} placeholder="Applicant Full Name *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <div className="grid grid-cols-3 gap-2.5">
            <input type="date" required value={newAppForm.dob} onChange={(e) => setNewAppForm({ ...newAppForm, dob: e.target.value })} className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
            <MinimalSelect value={newAppForm.gender} onChange={(v) => setNewAppForm({ ...newAppForm, gender: v })} options={['Male', 'Female', 'Other'].map((g) => ({ value: g, label: g }))} />
            <MinimalSelect value={newAppForm.applyingClass} onChange={(v) => setNewAppForm({ ...newAppForm, applyingClass: v })} options={CLASS_OPTIONS.map((c) => ({ value: normalizeClassForApi(c.value), label: c.label }))} />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input required value={newAppForm.parentName} onChange={(e) => setNewAppForm({ ...newAppForm, parentName: e.target.value })} placeholder="Parent Name *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input required value={newAppForm.phone} onChange={(e) => setNewAppForm({ ...newAppForm, phone: e.target.value })} placeholder="Phone *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          </div>
          <input value={newAppForm.address} onChange={(e) => setNewAppForm({ ...newAppForm, address: e.target.value })} placeholder="Address" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Submitting Application...' : 'Submit Admission Application'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 3: EDIT STUDENT DETAILS */}
      <BottomSheetModal open={editStudentModal} onClose={() => setEditStudentModal(false)} title="Edit Student Details" subtitle={`${editForm.admissionNo} • Audited Record Update`}>
        <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} placeholder="Full Name *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input type="date" value={editForm.dob} onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })} className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <MinimalSelect value={editForm.gender} onChange={(v) => setEditForm({ ...editForm, gender: v })} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }]} />
            <MinimalSelect value={editForm.bloodGroup} onChange={(v) => setEditForm({ ...editForm, bloodGroup: v })} options={BLOOD_GROUP_OPTIONS} />
            <input value={editForm.motherTongue} onChange={(e) => setEditForm({ ...editForm, motherTongue: e.target.value })} placeholder="Mother Tongue" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none" />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <MinimalSelect value={editForm.class} onChange={(v) => setEditForm({ ...editForm, class: v })} options={CLASS_OPTIONS} />
            <MinimalSelect value={editForm.section} onChange={(v) => setEditForm({ ...editForm, section: v })} options={SECTION_OPTIONS} />
            <input value={editForm.rollNo} onChange={(e) => setEditForm({ ...editForm, rollNo: e.target.value })} placeholder="Roll No" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input value={editForm.parentName} onChange={(e) => setEditForm({ ...editForm, parentName: e.target.value })} placeholder="Guardian Name" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <MinimalSelect value={editForm.guardianRelationship} onChange={(v) => setEditForm({ ...editForm, guardianRelationship: v })} options={['Father', 'Mother', 'Legal Guardian'].map((r) => ({ value: r, label: r }))} />
            <input value={editForm.parentPhone} onChange={(e) => setEditForm({ ...editForm, parentPhone: e.target.value })} placeholder="Phone" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} placeholder="Email" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <MinimalSelect value={editForm.status} onChange={(v) => setEditForm({ ...editForm, status: v })} options={STATUS_OPTIONS.filter((o) => o.value !== 'ALL')} />
            <MinimalSelect value={editForm.feeStatus} onChange={(v) => setEditForm({ ...editForm, feeStatus: v })} options={['Paid', 'Partial', 'Pending'].map((f) => ({ value: f, label: f }))} />
          </div>
          <input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} placeholder="Residential Address" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <input required value={editForm.auditReason} onChange={(e) => setEditForm({ ...editForm, auditReason: e.target.value })} placeholder="Mandatory Audit Reason for Modification *" className="w-full min-w-0 rounded-full bg-amber-50 border border-amber-300 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Saving Student Details...' : 'Save Changes & Log Audit'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 4: ADMISSION NUMBER MANAGEMENT */}
      <BottomSheetModal open={admNoModal} onClose={() => setAdmNoModal(false)} title="Update Admission Number" subtitle={admNoForm.studentName}>
        <form onSubmit={handleSaveAdmNo} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div>
            <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Current Admission Number</label>
            <input readOnly value={admNoForm.currentAdmNo} className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono font-bold outline-none opacity-75" />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">New Admission Number *</label>
            <input required value={admNoForm.newAdmNo} onChange={(e) => setAdmNoForm({ ...admNoForm, newAdmNo: e.target.value })} className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono uppercase outline-none" />
          </div>
          <input required value={admNoForm.reason} onChange={(e) => setAdmNoForm({ ...admNoForm, reason: e.target.value })} placeholder="Reason for Admission Number Change *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Updating Admission Number...' : 'Update & Sync References'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 5: CLASS & SECTION ALLOCATION */}
      <BottomSheetModal open={allocateModal} onClose={() => setAllocateModal(false)} title="Allocate Class & Section" subtitle={`${allocateForm.studentIds.length} Student(s) Selected`}>
        <form onSubmit={handleSaveAllocate} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Target Class *</label>
              <MinimalSelect value={allocateForm.targetClass} onChange={(v) => setAllocateForm({ ...allocateForm, targetClass: v })} options={CLASS_OPTIONS} />
            </div>
            <div>
              <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Target Section *</label>
              <MinimalSelect value={allocateForm.targetSection} onChange={(v) => setAllocateForm({ ...allocateForm, targetSection: v })} options={SECTION_OPTIONS} />
            </div>
          </div>
          <input value={allocateForm.academicYear} onChange={(e) => setAllocateForm({ ...allocateForm, academicYear: e.target.value })} placeholder="Academic Year (e.g. 2026-2027)" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
          <input value={allocateForm.reason} onChange={(e) => setAllocateForm({ ...allocateForm, reason: e.target.value })} placeholder="Allocation Remark (optional)" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Allocating...' : 'Confirm Class & Section Allocation'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 6: STUDENT STATUS MANAGEMENT */}
      <BottomSheetModal open={statusModal} onClose={() => setStatusModal(false)} title="Manage Student Status" subtitle={`${statusForm.studentName} (${statusForm.admissionNo})`}>
        <form onSubmit={handleSaveStatus} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div>
            <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">New Student Status *</label>
            <MinimalSelect value={statusForm.nextStatus} onChange={(v) => setStatusForm({ ...statusForm, nextStatus: v })} options={STATUS_OPTIONS.filter((o) => o.value !== 'ALL')} />
          </div>
          <input required value={statusForm.reason} onChange={(e) => setStatusForm({ ...statusForm, reason: e.target.value })} placeholder="Reason for Status Change *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Updating Status...' : 'Update Student Status'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 7: UPLOAD STUDENT DOCUMENT */}
      <BottomSheetModal open={uploadDocModal} onClose={() => setUploadDocModal(false)} title="Upload Student Document">
        <form onSubmit={handleUploadDoc} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div>
            <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Select Student *</label>
            <MinimalSelect value={docForm.studentId} onChange={(v) => setDocForm({ ...docForm, studentId: v })} options={studentSelectOptions} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <MinimalSelect value={docForm.category} onChange={(v) => setDocForm({ ...docForm, category: v })} options={DOC_CATEGORY_OPTIONS} />
            <MinimalSelect value={docForm.docType} onChange={(v) => setDocForm({ ...docForm, docType: v })} options={DOC_TYPE_OPTIONS} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} placeholder="Document Title" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input value={docForm.docNumber} onChange={(e) => setDocForm({ ...docForm, docNumber: e.target.value })} placeholder="Reference / Cert No" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <MinimalSelect value={docForm.docSource} onChange={(v) => setDocForm({ ...docForm, docSource: v })} options={['Uploaded Online', 'Received Physically'].map((m) => ({ value: m, label: m }))} />
            <MinimalSelect value={docForm.status} onChange={(v) => setDocForm({ ...docForm, status: v })} options={['Pending Verification', 'Verified'].map((s) => ({ value: s, label: s }))} />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Attach File (PDF / Image up to 5 MB)</label>
            <input type="file" accept=".pdf,image/*" onChange={handleFileSelect} className="w-full text-xs" />
            {docForm.fileName && <div className="mt-1 font-mono text-[10px] text-emerald-700">Selected: {docForm.fileName} ({docForm.fileSize})</div>}
          </div>
          <input value={docForm.notes} onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })} placeholder="Verification / Intake Notes" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Uploading Document...' : 'Save Document Record'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 8: EDIT GUARDIAN INFORMATION */}
      <BottomSheetModal open={editGuardianModal} onClose={() => setEditGuardianModal(false)} title="Parent & Guardian Information" subtitle={`${guardianForm.studentName} (${guardianForm.admissionNo})`}>
        <form onSubmit={handleSaveGuardian} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input required value={guardianForm.guardianName} onChange={(e) => setGuardianForm({ ...guardianForm, guardianName: e.target.value })} placeholder="Primary Guardian Name *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <MinimalSelect value={guardianForm.relation} onChange={(v) => setGuardianForm({ ...guardianForm, relation: v })} options={['Father', 'Mother', 'Legal Guardian', 'Grandparent'].map((r) => ({ value: r, label: r }))} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input required value={guardianForm.phone} onChange={(e) => setGuardianForm({ ...guardianForm, phone: e.target.value })} placeholder="Primary Phone *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
            <input type="email" value={guardianForm.email} onChange={(e) => setGuardianForm({ ...guardianForm, email: e.target.value })} placeholder="Guardian Email" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          </div>
          <input value={guardianForm.address} onChange={(e) => setGuardianForm({ ...guardianForm, address: e.target.value })} placeholder="Residential Address" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input value={guardianForm.emergencyName} onChange={(e) => setGuardianForm({ ...guardianForm, emergencyName: e.target.value })} placeholder="Emergency Contact Name" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input value={guardianForm.emergencyRelation} onChange={(e) => setGuardianForm({ ...guardianForm, emergencyRelation: e.target.value })} placeholder="Relation" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input value={guardianForm.emergencyPhone} onChange={(e) => setGuardianForm({ ...guardianForm, emergencyPhone: e.target.value })} placeholder="Emergency Phone" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
          </div>
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={guardianForm.isVerified} onChange={(e) => setGuardianForm({ ...guardianForm, isVerified: e.target.checked })} />
            <span>Guardian Identity &amp; Phone Verified</span>
          </label>
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Saving Guardian Info...' : 'Save Parent & Guardian Details'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL 9: NEW TC REQUEST */}
      <BottomSheetModal open={newTcModal} onClose={() => setNewTcModal(false)} title="Submit Transfer Certificate Request">
        <form onSubmit={handleCreateTcRequest} className="space-y-3 text-xs">
          {modalError && <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">{modalError}</div>}
          <div>
            <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Student *</label>
            <MinimalSelect
              value={tcForm.studentId}
              onChange={(v) => {
                const s = safeStudents.find((st) => st._id === v);
                const gd = s?.guardianDetails || {};
                setTcForm({
                  ...tcForm,
                  studentId: v,
                  requesterName: gd.name || s?.parentName || '',
                  requesterPhone: gd.phone || s?.parentPhone || s?.phone || '',
                });
              }}
              options={studentSelectOptions}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <MinimalSelect value={tcForm.exitType} onChange={(v) => setTcForm({ ...tcForm, exitType: v })} options={['Transfer Certificate', 'Withdrawal', 'Course Completion'].map((t) => ({ value: t, label: t }))} />
            <input type="date" value={tcForm.lastAttendanceDate} onChange={(e) => setTcForm({ ...tcForm, lastAttendanceDate: e.target.value })} className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          </div>
          <input required value={tcForm.reasonForLeaving} onChange={(e) => setTcForm({ ...tcForm, reasonForLeaving: e.target.value })} placeholder="Reason for Transfer / Leaving *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input required value={tcForm.requesterName} onChange={(e) => setTcForm({ ...tcForm, requesterName: e.target.value })} placeholder="Requester Name *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input value={tcForm.requesterRelation} onChange={(e) => setTcForm({ ...tcForm, requesterRelation: e.target.value })} placeholder="Relationship" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input required value={tcForm.requesterPhone} onChange={(e) => setTcForm({ ...tcForm, requesterPhone: e.target.value })} placeholder="Requester Phone *" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input value={tcForm.destSchool} onChange={(e) => setTcForm({ ...tcForm, destSchool: e.target.value })} placeholder="Destination School" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
            <input value={tcForm.destCity} onChange={(e) => setTcForm({ ...tcForm, destCity: e.target.value })} placeholder="Destination City" className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none" />
          </div>
          <button type="submit" disabled={saving} className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60">
            {saving ? 'Submitting TC Request...' : 'Submit TC Request'}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
}
