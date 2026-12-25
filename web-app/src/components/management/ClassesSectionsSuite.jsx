import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  GraduationCap,
  Layers,
  Plus,
  Power,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import MinimalSelect from '../MinimalSelect';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const GRADE_PROGRESSION = [
  { key: 'Nursery', label: 'Nursery', wing: 'PRE_PRIMARY', wingLabel: 'Pre-Primary' },
  { key: 'LKG', label: 'LKG', wing: 'PRE_PRIMARY', wingLabel: 'Pre-Primary' },
  { key: 'UKG', label: 'UKG', wing: 'PRE_PRIMARY', wingLabel: 'Pre-Primary' },
  { key: '1', label: 'Class 1', wing: 'PRIMARY', wingLabel: 'Primary' },
  { key: '2', label: 'Class 2', wing: 'PRIMARY', wingLabel: 'Primary' },
  { key: '3', label: 'Class 3', wing: 'PRIMARY', wingLabel: 'Primary' },
  { key: '4', label: 'Class 4', wing: 'PRIMARY', wingLabel: 'Primary' },
  { key: '5', label: 'Class 5', wing: 'PRIMARY', wingLabel: 'Primary' },
  { key: '6', label: 'Class 6', wing: 'MIDDLE', wingLabel: 'Middle' },
  { key: '7', label: 'Class 7', wing: 'MIDDLE', wingLabel: 'Middle' },
  { key: '8', label: 'Class 8', wing: 'MIDDLE', wingLabel: 'Middle' },
  { key: '9', label: 'Class 9', wing: 'SECONDARY', wingLabel: 'Secondary' },
  { key: '10', label: 'Class 10', wing: 'SECONDARY', wingLabel: 'Secondary' },
];

const GRADE_ORDER_MAP = Object.fromEntries(GRADE_PROGRESSION.map((g, i) => [g.key, i]));

const SECTION_OPTIONS = ['A', 'B', 'C', 'D', 'E', 'F'].map((s) => ({
  value: s,
  label: `Section ${s}`,
}));

const ACADEMIC_YEAR_OPTIONS = [
  { value: '2026-2027', label: '2026-2027 (Current)' },
  { value: '2025-2026', label: '2025-2026' },
  { value: '2027-2028', label: '2027-2028' },
];

const WING_FILTERS = [
  { value: 'ALL', label: 'All Wings (Nursery – Class 10)' },
  { value: 'PRE_PRIMARY', label: 'Pre-Primary (Nursery, LKG, UKG)' },
  { value: 'PRIMARY', label: 'Primary (Class 1 – Class 5)' },
  { value: 'MIDDLE', label: 'Middle (Class 6 – Class 8)' },
  { value: 'SECONDARY', label: 'Secondary (Class 9 – Class 10)' },
];

function getWingForClass(rawClass) {
  const norm = normalizeClassForApi(rawClass);
  const found = GRADE_PROGRESSION.find((g) => g.key === norm);
  return found ? found.wing : 'OTHER';
}

function getWingLabelForClass(rawClass) {
  const norm = normalizeClassForApi(rawClass);
  const found = GRADE_PROGRESSION.find((g) => g.key === norm);
  return found ? found.wingLabel : 'Custom Grade';
}

function sortSections(a, b) {
  const ka = normalizeClassForApi(a.className || a.name);
  const kb = normalizeClassForApi(b.className || b.name);
  const ia = GRADE_ORDER_MAP[ka] ?? 99;
  const ib = GRADE_ORDER_MAP[kb] ?? 99;
  if (ia !== ib) return ia - ib;
  return String(a.section || '').localeCompare(String(b.section || ''));
}

export default function ClassesSectionsSuite({
  user = null,
  classes = [],
  grades = [],
  students = [],
  teachers = [],
  onReload,
}) {
  const [subView, setSubView] = useState('sections'); // 'sections' | 'grades' | 'strength'
  const [search, setSearch] = useState('');
  const [wingFilter, setWingFilter] = useState('ALL');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'INACTIVE'
  const [yearFilter, setYearFilter] = useState('ALL');

  const [banner, setBanner] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  // Create / Edit Class Section Modal
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [classForm, setClassForm] = useState({
    className: 'Nursery',
    section: 'A',
    academicYear: '2026-2027',
    roomNumber: '',
    capacity: 40,
    status: 'ACTIVE',
    classTeacher: '',
  });

  // Class Teacher Assignment Modal
  const [teacherModalTarget, setTeacherModalTarget] = useState(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');

  // Student Allocation Modal
  const [allocateTarget, setAllocateTarget] = useState(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [allocateSearch, setAllocateSearch] = useState('');
  const [allocateSourceFilter, setAllocateSourceFilter] = useState('OTHER_ONLY'); // 'OTHER_ONLY' | 'ALL'
  const [allocateReason, setAllocateReason] = useState('');

  // Section Roster Inspector Modal
  const [rosterTarget, setRosterTarget] = useState(null);
  const [rosterDetail, setRosterDetail] = useState(null);
  const [rosterLoading, setRosterLoading] = useState(false);

  // Confirm Deactivate Modal (when students are currently enrolled)
  const [toggleStatusTarget, setToggleStatusTarget] = useState(null);

  // Academic Structure Change Requests (Sub Super Admin review + submission)
  const [structureRequests, setStructureRequests] = useState([]);
  const [structureSummary, setStructureSummary] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [structureLoading, setStructureLoading] = useState(false);
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [reqForm, setReqForm] = useState({
    requestType: 'NEW_SECTION',
    className: '6',
    section: 'D',
    academicYear: '2026-2027',
    capacity: 40,
    roomNumber: '',
    reason: '',
  });
  const [reviewRemarksMap, setReviewRemarksMap] = useState({});

  const isExecutiveReviewer = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(
    String(user?.role || '').toUpperCase()
  );
  const isPrincipalLevel = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(
    String(user?.role || '').toUpperCase()
  );

  const [academicYearsList, setAcademicYearsList] = useState([]);
  const [newYearForm, setNewYearForm] = useState({
    name: '2027-2028',
    startDate: '2027-06-01',
    endDate: '2028-04-30',
    isCurrent: false,
  });
  const [classPromoForm, setClassPromoForm] = useState({
    fromClass: 'Class 9',
    fromSection: 'ALL',
    toClass: 'Class 10',
    toSection: 'KEEP',
    academicYear: '2026-2027',
    graduateToAlumni: false,
  });

  async function loadAcademicYears() {
    try {
      const res = await api.getAcademicYears();
      const rows = res?.data?.years || res?.data?.academicYears || res?.years || [];
      setAcademicYearsList(Array.isArray(rows) ? rows : []);
    } catch {
      setAcademicYearsList([]);
    }
  }

  useEffect(() => {
    if (subView === 'year-promotion' && isPrincipalLevel) {
      loadAcademicYears();
    }
  }, [subView, isPrincipalLevel]);

  async function handleCreateAcademicYear(e) {
    e.preventDefault();
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      await api.createAcademicYear(newYearForm);
      setBanner({ type: 'success', text: `Academic year ${newYearForm.name} configured cleanly.` });
      await loadAcademicYears();
      if (onReload) onReload();
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Unable to create academic year.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSetCurrentYear(yearId, name) {
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      await api.setCurrentAcademicYear(yearId);
      setBanner({ type: 'success', text: `${name} activated as Current Academic Year.` });
      await loadAcademicYears();
      if (onReload) onReload();
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Unable to set current academic year.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleRunClassPromotion(e) {
    e.preventDefault();
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.promoteStudents(classPromoForm);
      setBanner({ type: 'success', text: res?.message || 'Class promotion completed.' });
      if (onReload) onReload();
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Unable to execute class promotion.' });
    } finally {
      setSaving(false);
    }
  }

  async function loadStructureRequests() {
    setStructureLoading(true);
    try {
      const res = await api.getAcademicStructureRequests();
      setStructureRequests(Array.isArray(res?.data?.requests) ? res.data.requests : []);
      if (res?.data?.summary) setStructureSummary(res.data.summary);
    } catch {
      setStructureRequests([]);
    } finally {
      setStructureLoading(false);
    }
  }

  useEffect(() => {
    loadStructureRequests();
  }, []);

  async function handleCreateStructureRequest(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createAcademicStructureRequest({
        requestType: reqForm.requestType,
        className: reqForm.className,
        section: reqForm.section,
        academicYear: reqForm.academicYear,
        requestedChanges: {
          capacity: Number(reqForm.capacity) || 40,
          roomNumber: reqForm.roomNumber,
        },
        reason: reqForm.reason,
      });
      setReqModalOpen(false);
      setReqForm({
        requestType: 'NEW_SECTION',
        className: '6',
        section: 'D',
        academicYear: '2026-2027',
        capacity: 40,
        roomNumber: '',
        reason: '',
      });
      setBanner({ type: 'success', text: 'Academic structure change request submitted for executive review.' });
      await loadStructureRequests();
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Unable to submit structure change request.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewStructureRequest(reqItem, status) {
    setSaving(true);
    try {
      await api.reviewAcademicStructureRequest(reqItem._id, {
        status,
        reviewRemarks: reviewRemarksMap[reqItem._id] || `${status} by ${user?.fullName || 'Sub Super Admin'}`,
      });
      setBanner({ type: 'success', text: `Structure request ${reqItem.requestId} ${status.toLowerCase()}.` });
      await loadStructureRequests();
      if (status === 'APPROVED' && onReload) onReload();
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to review structure request.' });
    } finally {
      setSaving(false);
    }
  }

  const safeClasses = Array.isArray(classes) ? classes : [];
  const safeStudents = Array.isArray(students) ? students : [];
  const safeTeachers = Array.isArray(teachers) ? teachers : [];
  const safeGrades = Array.isArray(grades) ? grades : [];

  // Map live active student counts per normalized (className, section)
  const studentCountsMap = useMemo(() => {
    const map = new Map();
    for (const s of safeStudents) {
      if (String(s.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') continue;
      const cls = normalizeClassForApi(s.class);
      const sec = String(s.section || 'A').trim().toUpperCase();
      const key = `${cls}::${sec}`;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [safeStudents]);

  // Enrich ClassSection records with normalized keys, live class strength, vacancy, occupancy%
  const enrichedClasses = useMemo(() => {
    return [...safeClasses]
      .map((c) => {
        const normClass = normalizeClassForApi(c.className || c.name);
        const normSec = String(c.section || 'A').trim().toUpperCase();
        const key = `${normClass}::${normSec}`;
        const liveStudentCount = studentCountsMap.get(key);
        const enrolledCount =
          liveStudentCount !== undefined ? liveStudentCount : Number(c.enrolledCount ?? c.classStrength ?? 0);
        const capacity = Number(c.capacity) || 40;
        const availableSeats = Math.max(0, capacity - enrolledCount);
        const occupancyPercentage =
          capacity > 0 ? Math.min(100, Math.round((enrolledCount / capacity) * 100)) : 0;
        const status = String(c.status || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

        return {
          ...c,
          className: normClass,
          gradeLabel: formatClassLabel(normClass),
          section: normSec,
          academicYear: c.academicYear || '2026-2027',
          capacity,
          enrolledCount,
          availableSeats,
          occupancyPercentage,
          status,
          wing: getWingForClass(normClass),
          wingLabel: getWingLabelForClass(normClass),
        };
      })
      .sort(sortSections);
  }, [safeClasses, studentCountsMap]);

  // Academic Year options discovered dynamically + defaults
  const yearOptions = useMemo(() => {
    const set = new Set(['2026-2027', '2025-2026']);
    for (const c of enrichedClasses) {
      if (c.academicYear) set.add(c.academicYear);
    }
    return Array.from(set);
  }, [enrichedClasses]);

  // Filtered Sections
  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedClasses.filter((c) => {
      if (wingFilter !== 'ALL' && c.wing !== wingFilter) return false;
      if (gradeFilter !== 'ALL' && c.className !== gradeFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (yearFilter !== 'ALL' && c.academicYear !== yearFilter) return false;
      if (q) {
        const teacherName = String(c.classTeacher?.fullName || '').toLowerCase();
        const teacherEmpId = String(c.classTeacher?.employeeId || '').toLowerCase();
        const room = String(c.roomNumber || '').toLowerCase();
        const title = `${c.gradeLabel} section ${c.section} ${c.className}-${c.section}`.toLowerCase();
        if (
          !title.includes(q) &&
          !teacherName.includes(q) &&
          !teacherEmpId.includes(q) &&
          !room.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [enrichedClasses, wingFilter, gradeFilter, statusFilter, yearFilter, search]);

  // Grade Matrix (Nursery, LKG, UKG, Class 1 .. Class 10 + any extra DB grades)
  const gradeMatrix = useMemo(() => {
    const knownKeys = new Set(GRADE_PROGRESSION.map((g) => g.key));
    const allGrades = [...GRADE_PROGRESSION];
    for (const c of enrichedClasses) {
      if (!knownKeys.has(c.className)) {
        knownKeys.add(c.className);
        allGrades.push({
          key: c.className,
          label: formatClassLabel(c.className),
          wing: 'OTHER',
          wingLabel: 'Custom Grade',
        });
      }
    }

    return allGrades
      .filter((g) => wingFilter === 'ALL' || g.wing === wingFilter)
      .map((g) => {
        const secs = enrichedClasses.filter((c) => c.className === g.key);
        const activeSecs = secs.filter((c) => c.status === 'ACTIVE');
        const inactiveSecs = secs.filter((c) => c.status === 'INACTIVE');
        const totalStrength = secs.reduce((sum, s) => sum + s.enrolledCount, 0);
        const totalCapacity = activeSecs.reduce((sum, s) => sum + s.capacity, 0);
        const teacherAssignedCount = activeSecs.filter((s) => Boolean(s.classTeacher?._id || s.classTeacher)).length;
        const dbGrade = safeGrades.find((gr) => normalizeClassForApi(gr.name) === g.key);
        return {
          ...g,
          sections: secs,
          activeCount: activeSecs.length,
          inactiveCount: inactiveSecs.length,
          totalStrength,
          totalCapacity,
          teacherAssignedCount,
          occupancyPercentage:
            totalCapacity > 0 ? Math.min(100, Math.round((totalStrength / totalCapacity) * 100)) : 0,
          dbGrade,
        };
      });
  }, [enrichedClasses, safeGrades, wingFilter]);

  // Overall KPI Summary
  const summaryStats = useMemo(() => {
    const activeSecs = enrichedClasses.filter((c) => c.status === 'ACTIVE');
    const inactiveSecs = enrichedClasses.filter((c) => c.status === 'INACTIVE');
    const totalStrength = activeSecs.reduce((acc, c) => acc + c.enrolledCount, 0);
    const totalCapacity = activeSecs.reduce((acc, c) => acc + c.capacity, 0);
    const withClassTeacher = activeSecs.filter((c) => Boolean(c.classTeacher?._id || c.classTeacher)).length;
    const configuredGradesCount = new Set(activeSecs.map((c) => c.className)).size;

    return {
      configuredGradesCount,
      activeCount: activeSecs.length,
      inactiveCount: inactiveSecs.length,
      totalStrength,
      totalCapacity,
      vacantSeats: Math.max(0, totalCapacity - totalStrength),
      occupancyPercentage:
        totalCapacity > 0 ? Math.min(100, Math.round((totalStrength / totalCapacity) * 100)) : 0,
      withClassTeacher,
    };
  }, [enrichedClasses]);

  function openAddModal(presetClassName = 'Nursery', presetSection = 'A') {
    setModalError('');
    setEditingClass(null);
    setClassForm({
      className: normalizeClassForApi(presetClassName),
      section: presetSection,
      academicYear: yearFilter !== 'ALL' ? yearFilter : '2026-2027',
      roomNumber: '',
      capacity: 40,
      status: 'ACTIVE',
      classTeacher: '',
    });
    setClassModalOpen(true);
  }

  function openEditModal(cls) {
    setModalError('');
    setEditingClass(cls);
    setClassForm({
      className: normalizeClassForApi(cls.className),
      section: String(cls.section || 'A').toUpperCase(),
      academicYear: cls.academicYear || '2026-2027',
      roomNumber: cls.roomNumber || '',
      capacity: Number(cls.capacity) || 40,
      status: cls.status || 'ACTIVE',
      classTeacher: cls.classTeacher?._id || cls.classTeacher || '',
    });
    setClassModalOpen(true);
  }

  async function handleSaveClass(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const payload = {
        className: normalizeClassForApi(classForm.className),
        section: String(classForm.section || 'A').trim().toUpperCase(),
        academicYear: String(classForm.academicYear || '2026-2027').trim(),
        roomNumber: String(classForm.roomNumber || '').trim(),
        capacity: Number(classForm.capacity) || 40,
        status: classForm.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      };
      if (classForm.classTeacher) {
        payload.classTeacher = classForm.classTeacher;
      } else if (editingClass) {
        payload.classTeacher = null;
      }

      if (editingClass?._id) {
        await api.updateClass(editingClass._id, payload);
        setBanner({
          type: 'success',
          text: `Updated ${formatClassLabel(payload.className)} Section ${payload.section} cleanly.`,
        });
      } else {
        await api.createClass(payload);
        setBanner({
          type: 'success',
          text: `Created ${formatClassLabel(payload.className)} Section ${payload.section} (${payload.status}).`,
        });
      }
      setClassModalOpen(false);
      await onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not save class section.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSeedDefaults() {
    setBanner({ type: '', text: '' });
    setSaving(true);
    try {
      const res = await api.seedDefaultClassSections({
        academicYear: yearFilter !== 'ALL' ? yearFilter : '2026-2027',
        sections: ['A', 'B'],
        capacity: 40,
      });
      const createdCount = res?.data?.createdCount ?? res?.createdCount ?? 0;
      setBanner({
        type: 'success',
        text:
          createdCount > 0
            ? `Initialized ${createdCount} Nursery–Class 10 sections (Sections A & B) for the academic structure.`
            : 'All default Nursery to Class 10 (LKG, UKG, Class 1–10) Sections A & B are already configured.',
      });
      await onReload?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to initialize default sections.' });
    } finally {
      setSaving(false);
    }
  }

  async function executeStatusToggle(cls) {
    if (!cls?._id) return;
    const nextStatus = cls.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setSaving(true);
    setModalError('');
    try {
      await api.updateClass(cls._id, { status: nextStatus });
      setToggleStatusTarget(null);
      setBanner({
        type: 'success',
        text: `${cls.gradeLabel} Section ${cls.section} is now ${nextStatus}.`,
      });
      await onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not change section status.');
      setBanner({ type: 'error', text: err.message || 'Could not change section status.' });
    } finally {
      setSaving(false);
    }
  }

  function handleRequestStatusToggle(cls) {
    if (cls.status === 'ACTIVE' && cls.enrolledCount > 0) {
      setModalError('');
      setToggleStatusTarget(cls);
      return;
    }
    executeStatusToggle(cls);
  }

  function openAssignTeacherModal(cls) {
    setModalError('');
    setTeacherSearch('');
    setTeacherModalTarget(cls);
    setSelectedTeacherId(cls.classTeacher?._id || '');
  }

  async function handleAssignTeacher(e) {
    e.preventDefault();
    if (!teacherModalTarget?._id) return;
    setModalError('');
    setSaving(true);
    try {
      if (!selectedTeacherId) {
        await api.updateClass(teacherModalTarget._id, { classTeacher: null });
        setBanner({
          type: 'success',
          text: `Cleared Class Teacher from ${teacherModalTarget.gradeLabel} Section ${teacherModalTarget.section}.`,
        });
      } else {
        await api.assignClassTeacher(teacherModalTarget._id, selectedTeacherId);
        const t = safeTeachers.find((x) => x._id === selectedTeacherId);
        setBanner({
          type: 'success',
          text: `Assigned ${t?.fullName || 'teacher'} as Class Teacher of ${teacherModalTarget.gradeLabel} Section ${teacherModalTarget.section}.`,
        });
      }
      setTeacherModalTarget(null);
      await onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not assign Class Teacher.');
    } finally {
      setSaving(false);
    }
  }

  function openAllocateStudentsModal(cls) {
    setModalError('');
    setAllocateSearch('');
    setAllocateSourceFilter('OTHER_ONLY');
    setAllocateReason('');
    setSelectedStudentIds([]);
    setAllocateTarget(cls);
  }

  const candidateStudentsForAllocation = useMemo(() => {
    if (!allocateTarget) return [];
    const q = allocateSearch.trim().toLowerCase();
    return safeStudents.filter((s) => {
      if (String(s.status || 'ACTIVE').toUpperCase() !== 'ACTIVE') return false;
      const sClass = normalizeClassForApi(s.class);
      const sSec = String(s.section || 'A').trim().toUpperCase();
      const inTarget = sClass === allocateTarget.className && sSec === allocateTarget.section;
      if (inTarget) return false; // Already allocated to this exact section
      if (allocateSourceFilter === 'OTHER_ONLY') {
        // show students from same grade different section OR unassigned / other grades
      }
      if (q) {
        const hay = `${s.fullName || ''} ${s.admissionNo || ''} ${formatClassLabel(sClass)} ${sSec}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allocateTarget, safeStudents, allocateSearch, allocateSourceFilter]);

  function toggleStudentSelection(id) {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleAllocateStudents(e) {
    e.preventDefault();
    if (!allocateTarget?._id) return;
    if (selectedStudentIds.length === 0) {
      setModalError('Select at least one active student to allocate.');
      return;
    }
    setModalError('');
    setSaving(true);
    try {
      await api.allocateClassStudents(allocateTarget._id, {
        studentIds: selectedStudentIds,
        reason: allocateReason,
      });
      setBanner({
        type: 'success',
        text: `Allocated ${selectedStudentIds.length} student(s) to ${allocateTarget.gradeLabel} Section ${allocateTarget.section}.`,
      });
      setAllocateTarget(null);
      await onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not allocate students.');
    } finally {
      setSaving(false);
    }
  }

  async function openRosterModal(cls) {
    setRosterTarget(cls);
    setRosterDetail(null);
    setRosterLoading(true);
    try {
      const res = await api.getClassById(cls._id);
      const detail = res?.data?.class || res?.class || res?.data || res;
      setRosterDetail(detail);
    } catch {
      const fallbackStudents = safeStudents.filter(
        (s) =>
          String(s.status || 'ACTIVE').toUpperCase() === 'ACTIVE' &&
          normalizeClassForApi(s.class) === cls.className &&
          String(s.section || 'A').trim().toUpperCase() === cls.section
      );
      setRosterDetail({ ...cls, students: fallbackStudents });
    } finally {
      setRosterLoading(false);
    }
  }

  const filteredTeachersForModal = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    return safeTeachers
      .filter((t) => {
        const active =
          t.isActive !== false && !['SUSPENDED', 'RESIGNED', 'RETIRED', 'INACTIVE'].includes(String(t.status || 'ACTIVE').toUpperCase());
        if (!active) return false;
        if (!q) return true;
        const hay = `${t.fullName || ''} ${t.employeeId || ''} ${t.department || ''} ${t.designation || ''} ${t.specialization || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => String(a.fullName || '').localeCompare(String(b.fullName || '')));
  }, [safeTeachers, teacherSearch]);

  return (
    <div className="space-y-4">
      {/* Header & Action Bar */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                Classes &amp; Sections Management
              </h2>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700">
                Nursery – Class 10
              </span>
            </div>
            <p className="text-xs text-brand-dark/65 mt-0.5">
              Configure Pre-Primary (Nursery, LKG, UKG) through Class 10 sections, class strength, class teacher assignments, student allocations, and active/inactive sections.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSeedDefaults}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-black/5 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-accent" />
              <span>Initialize Nursery–10</span>
            </button>
            <button
              type="button"
              onClick={() => openAddModal('Nursery', 'A')}
              className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-navy-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Class / Section</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Configured Grades</div>
            <div className="text-lg font-extrabold mt-0.5">{summaryStats.configuredGradesCount} / 13</div>
            <div className="text-[11px] text-brand-dark/55">Nursery, LKG, UKG, 1–10</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Active Sections</div>
            <div className="text-lg font-extrabold mt-0.5 text-emerald-700">{summaryStats.activeCount}</div>
            <div className="text-[11px] text-brand-dark/55">Open for enrollment</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Inactive Sections</div>
            <div className="text-lg font-extrabold mt-0.5 text-amber-700">{summaryStats.inactiveCount}</div>
            <div className="text-[11px] text-brand-dark/55">Paused / archived</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Total Class Strength</div>
            <div className="text-lg font-extrabold mt-0.5">{summaryStats.totalStrength}</div>
            <div className="text-[11px] text-brand-dark/55">Active students placed</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Seats &amp; Capacity</div>
            <div className="text-lg font-extrabold mt-0.5">
              {summaryStats.vacantSeats}{' '}
              <span className="text-xs font-semibold text-brand-dark/55">/ {summaryStats.totalCapacity}</span>
            </div>
            <div className="text-[11px] text-brand-dark/55">{summaryStats.occupancyPercentage}% occupied</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Class Teachers</div>
            <div className="text-lg font-extrabold mt-0.5">
              {summaryStats.withClassTeacher}{' '}
              <span className="text-xs font-semibold text-brand-dark/55">/ {summaryStats.activeCount}</span>
            </div>
            <div className="text-[11px] text-brand-dark/55">Assigned to sections</div>
          </div>
        </div>

        {/* Feedback Banner */}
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

        {/* Sub-Tabs + Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'sections', label: 'Section Directory & Allocations', icon: Layers },
              { key: 'grades', label: 'Nursery – Class 10 Matrix', icon: GraduationCap },
              { key: 'strength', label: 'Class Strength Report', icon: BarChart3 },
              {
                key: 'structure-requests',
                label: `Structure Change Requests${structureSummary.pending > 0 ? ` (${structureSummary.pending})` : ''}`,
                icon: RefreshCw,
              },
              ...(isPrincipalLevel
                ? [{ key: 'year-promotion', label: 'Academic Years & Promotion', icon: Sparkles }]
                : []),
            ].map((t) => {
              const Icon = t.icon;
              const active = subView === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSubView(t.key)}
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

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={wingFilter}
              onChange={(e) => {
                setWingFilter(e.target.value);
                setGradeFilter('ALL');
              }}
              aria-label="Filter by Wing"
              className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
            >
              {WING_FILTERS.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>
            {subView === 'sections' && (
              <>
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  aria-label="Filter by Grade"
                  className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
                >
                  <option value="ALL">All Grades</option>
                  {GRADE_PROGRESSION.filter((g) => wingFilter === 'ALL' || g.wing === wingFilter).map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.label}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by Status"
                  className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active Sections Only</option>
                  <option value="INACTIVE">Inactive Sections Only</option>
                </select>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  aria-label="Filter by Academic Year"
                  className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
                >
                  <option value="ALL">All Academic Years</option>
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      AY {y}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>

        {subView === 'sections' && (
          <div className="relative">
            <Search className="w-4 h-4 text-brand-dark/40 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by class (Nursery, LKG, UKG, Class 1–10), section, room number, or class teacher name / EMP ID..."
              className="w-full rounded-full bg-surface-tint border border-black/10 pl-10 pr-4 py-2.5 text-xs outline-none"
            />
          </div>
        )}
      </div>

      {/* VIEW 1: SECTION DIRECTORY & ALLOCATIONS */}
      {subView === 'sections' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6">
          {filteredClasses.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="text-sm font-bold text-brand-dark/70">
                No class sections match your current filters.
              </div>
              <p className="text-xs text-brand-dark/55 max-w-md mx-auto">
                Click "Add Class / Section" to create a grade section (Nursery, LKG, UKG, Class 1–10) or use "Initialize Nursery–10" to scaffold Sections A &amp; B across all grades.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openAddModal(gradeFilter !== 'ALL' ? gradeFilter : 'Nursery', 'A')}
                  className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Class / Section</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredClasses.map((c) => {
                const isInactive = c.status === 'INACTIVE';
                const teacher = c.classTeacher;
                const occ = c.occupancyPercentage;
                const barTone =
                  occ >= 95 ? 'bg-rose-500' : occ >= 75 ? 'bg-amber-500' : 'bg-emerald-600';

                return (
                  <div
                    key={c._id}
                    className={`rounded-2xl border p-4 text-xs flex flex-col justify-between gap-3 transition ${
                      isInactive
                        ? 'bg-neutral-50/80 border-black/10 opacity-80'
                        : 'bg-surface-tint border-black/10 hover:border-black/20'
                    }`}
                  >
                    <div className="space-y-2.5">
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-sm text-brand-dark">
                              {c.gradeLabel} • Section {c.section}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase ${
                                isInactive
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {c.status}
                            </span>
                          </div>
                          <div className="font-mono text-[10.5px] text-brand-dark/55 mt-0.5">
                            {c.wingLabel} • AY {c.academicYear}
                            {c.roomNumber ? ` • Room ${c.roomNumber}` : ' • Room Unassigned'}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            title="Edit Class / Section"
                            className="w-7 h-7 rounded-full bg-surface-card border border-black/10 flex items-center justify-center hover:bg-black/5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestStatusToggle(c)}
                            title={isInactive ? 'Activate Section' : 'Deactivate Section'}
                            className={`w-7 h-7 rounded-full border flex items-center justify-center ${
                              isInactive
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Class Strength Progress */}
                      <div className="rounded-xl bg-surface-card border border-black/5 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between font-mono text-[10.5px]">
                          <span className="text-brand-dark/65">Class Strength</span>
                          <span className="font-bold">
                            {c.enrolledCount} / {c.capacity} ({c.availableSeats} vacant)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                          <div className={`h-full rounded-full ${barTone}`} style={{ width: `${occ}%` }} />
                        </div>
                      </div>

                      {/* Class Teacher */}
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-card border border-black/5 px-3 py-2">
                        <div className="min-w-0">
                          <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">
                            Class Teacher
                          </div>
                          <div className="font-bold truncate">
                            {teacher?.fullName ? (
                              <>
                                {teacher.fullName}{' '}
                                <span className="font-mono text-[10px] font-normal text-brand-dark/55">
                                  ({teacher.employeeId || 'Staff'})
                                </span>
                              </>
                            ) : (
                              <span className="text-amber-700">Unassigned</span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openAssignTeacherModal(c)}
                          className="shrink-0 rounded-full bg-surface-tint border border-black/10 px-2.5 py-1 text-[10.5px] font-bold hover:bg-black/5"
                        >
                          {teacher ? 'Change' : 'Assign'}
                        </button>
                      </div>
                    </div>

                    {/* Bottom Actions */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openRosterModal(c)}
                        className="rounded-full bg-surface-card border border-black/10 py-1.5 px-3 font-bold inline-flex items-center justify-center gap-1.5 hover:bg-black/5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Roster ({c.enrolledCount})</span>
                      </button>
                      <button
                        type="button"
                        disabled={isInactive}
                        onClick={() => openAllocateStudentsModal(c)}
                        className="rounded-full bg-brand-dark text-white py-1.5 px-3 font-bold inline-flex items-center justify-center gap-1.5 hover:bg-navy-hover disabled:opacity-40"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Allocate Students</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: NURSERY TO CLASS 10 MATRIX */}
      {subView === 'grades' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Academic Grade Structure (Nursery, LKG, UKG, Class 1 – Class 10)</h3>
              <p className="text-xs text-brand-dark/60">
                Inspect configured sections per grade and add new sections directly for any grade level.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {gradeMatrix.map((g) => {
              const existingLetters = new Set(g.sections.map((s) => s.section));
              const nextLetter = ['A', 'B', 'C', 'D', 'E', 'F'].find((l) => !existingLetters.has(l)) || 'A';

              return (
                <div
                  key={g.key}
                  className="rounded-2xl bg-surface-tint border border-black/10 p-4 text-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold">{g.label}</span>
                        <span className="rounded-full bg-surface-card border border-black/10 px-2 py-0.5 font-mono text-[9.5px] font-bold">
                          {g.wingLabel}
                        </span>
                      </div>
                      <div className="font-mono text-[10.5px] text-brand-dark/60 mt-0.5">
                        {g.activeCount} Active • {g.inactiveCount} Inactive • Strength: {g.totalStrength} /{' '}
                        {g.totalCapacity} ({g.occupancyPercentage}%)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAddModal(g.key, nextLetter)}
                      className="rounded-full bg-brand-dark text-white px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-navy-hover"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Sec {nextLetter}</span>
                    </button>
                  </div>

                  {g.sections.length === 0 ? (
                    <div className="rounded-xl bg-surface-card border border-dashed border-black/15 px-3 py-2.5 text-brand-dark/55">
                      No sections configured for {g.label} yet.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {g.sections.map((s) => (
                        <button
                          key={s._id}
                          type="button"
                          onClick={() => openRosterModal(s)}
                          className={`rounded-xl border px-3 py-2 text-left transition ${
                            s.status === 'INACTIVE'
                              ? 'bg-neutral-100 border-black/10 text-brand-dark/55'
                              : 'bg-surface-card border-black/10 hover:border-black/25'
                          }`}
                        >
                          <div className="font-bold flex items-center gap-1.5">
                            <span>Sec {s.section}</span>
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                s.status === 'INACTIVE' ? 'bg-amber-500' : 'bg-emerald-600'
                              }`}
                            />
                          </div>
                          <div className="font-mono text-[10px] text-brand-dark/60">
                            {s.enrolledCount}/{s.capacity} • {s.classTeacher?.fullName || 'No CT'}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 3: CLASS STRENGTH REPORT */}
      {subView === 'strength' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          <div>
            <h3 className="text-sm font-bold">Class Strength &amp; Seat Availability Breakdown</h3>
            <p className="text-xs text-brand-dark/60">
              Live headcount of active enrolled students against section capacity across Nursery to Class 10.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                  <th className="py-2.5 pr-3">Class &amp; Section</th>
                  <th className="py-2.5 px-3">Wing</th>
                  <th className="py-2.5 px-3">Room</th>
                  <th className="py-2.5 px-3">Class Teacher</th>
                  <th className="py-2.5 px-3">Strength</th>
                  <th className="py-2.5 px-3">Capacity</th>
                  <th className="py-2.5 px-3">Vacant</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {enrichedClasses
                  .filter((c) => wingFilter === 'ALL' || c.wing === wingFilter)
                  .map((c) => (
                    <tr key={c._id} className="border-b border-black/5 hover:bg-surface-tint/60">
                      <td className="py-2.5 pr-3 font-bold">
                        {c.gradeLabel} - {c.section}
                      </td>
                      <td className="py-2.5 px-3 text-brand-dark/65">{c.wingLabel}</td>
                      <td className="py-2.5 px-3 font-mono">{c.roomNumber || '—'}</td>
                      <td className="py-2.5 px-3">{c.classTeacher?.fullName || 'Unassigned'}</td>
                      <td className="py-2.5 px-3 font-bold">{c.enrolledCount}</td>
                      <td className="py-2.5 px-3">{c.capacity}</td>
                      <td className="py-2.5 px-3 font-mono">{c.availableSeats}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                            c.status === 'INACTIVE'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-1 text-[10.5px] font-bold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openAssignTeacherModal(c)}
                          className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-1 text-[10.5px] font-bold"
                        >
                          Teacher
                        </button>
                        <button
                          type="button"
                          disabled={c.status === 'INACTIVE'}
                          onClick={() => openAllocateStudentsModal(c)}
                          className="rounded-full bg-brand-dark text-white px-2.5 py-1 text-[10.5px] font-bold disabled:opacity-40"
                        >
                          Allocate
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW: ACADEMIC STRUCTURE CHANGE REQUESTS */}
      {subView === 'structure-requests' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">Academic Structure Change Requests</h3>
              <p className="text-xs text-brand-dark/60">
                Review or submit proposals for new sections, capacity adjustments, or active/inactive section changes
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={loadStructureRequests}
                disabled={structureLoading}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${structureLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => setReqModalOpen(true)}
                className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Request Structure Change</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'TOTAL REQUESTS', val: structureSummary.total },
              { label: 'PENDING REVIEW', val: structureSummary.pending },
              { label: 'APPROVED', val: structureSummary.approved },
              { label: 'REJECTED', val: structureSummary.rejected },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-surface-tint border border-black/5 p-3.5">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">{s.label}</div>
                <div className="text-xl font-bold font-mono mt-1">{s.val}</div>
              </div>
            ))}
          </div>

          {structureRequests.length === 0 ? (
            <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
              No academic structure change requests submitted yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {structureRequests.map((reqItem) => (
                <div
                  key={reqItem._id}
                  className="rounded-2xl bg-surface-tint border border-black/5 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-brand-accent">{reqItem.requestId}</span>
                      <span className="rounded-full bg-brand-dark text-white px-2.5 py-0.5 font-mono text-[9.5px] font-bold">
                        {reqItem.requestType}
                      </span>
                      <span className="font-bold">
                        {formatClassLabel(reqItem.className)} Section {reqItem.section} ({reqItem.academicYear})
                      </span>
                    </div>
                    <div className="text-brand-dark/75">{reqItem.reason}</div>
                    <div className="font-mono text-[10px] text-brand-dark/55">
                      Requested by {reqItem.requestedByName || 'Staff'} ({reqItem.requestedByRole || 'ADMIN'}) •{' '}
                      {reqItem.requestedChanges?.capacity ? `Cap ${reqItem.requestedChanges.capacity} • ` : ''}
                      {reqItem.createdAt ? String(reqItem.createdAt).slice(0, 10) : ''}
                    </div>
                    {reqItem.reviewRemarks && (
                      <div className="text-[11px] text-brand-dark/70 italic">
                        Review note: {reqItem.reviewRemarks}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold ${
                        reqItem.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : reqItem.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {reqItem.status}
                    </span>

                    {isExecutiveReviewer && reqItem.status === 'PENDING_APPROVAL' && (
                      <>
                        <input
                          value={reviewRemarksMap[reqItem._id] || ''}
                          onChange={(e) =>
                            setReviewRemarksMap((prev) => ({ ...prev, [reqItem._id]: e.target.value }))
                          }
                          placeholder="Remarks (optional)"
                          className="rounded-full bg-surface-card border border-black/10 px-3 py-1.5 text-[11px] outline-none"
                        />
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleReviewStructureRequest(reqItem, 'APPROVED')}
                          className="rounded-full bg-emerald-700 text-white px-3 py-1.5 font-bold disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleReviewStructureRequest(reqItem, 'REJECTED')}
                          className="rounded-full bg-rose-700 text-white px-3 py-1.5 font-bold disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {reqModalOpen && (
            <BottomSheetModal
              open={reqModalOpen}
              onClose={() => setReqModalOpen(false)}
              title="Submit Academic Structure Change Request"
              subtitle="Propose new sections, capacity revisions, or status toggles"
            >
              <form onSubmit={handleCreateStructureRequest} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Request Type</label>
                    <select
                      value={reqForm.requestType}
                      onChange={(e) => setReqForm({ ...reqForm, requestType: e.target.value })}
                      className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-semibold outline-none"
                    >
                      <option value="NEW_SECTION">New Section</option>
                      <option value="SECTION_CAPACITY_CHANGE">Section Capacity Change</option>
                      <option value="DEACTIVATE_SECTION">Deactivate Section</option>
                      <option value="ACTIVATE_SECTION">Activate Section</option>
                      <option value="ADD_GRADE">Add Grade</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Grade / Class *</label>
                    <MinimalSelect
                      value={formatClassLabel(reqForm.className)}
                      onChange={(v) => setReqForm({ ...reqForm, className: normalizeClassForApi(v) })}
                      options={CLASS_OPTIONS}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <MinimalSelect
                    value={reqForm.section}
                    onChange={(v) => setReqForm({ ...reqForm, section: v })}
                    label="Section"
                    options={SECTION_OPTIONS}
                  />
                  <div>
                    <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Capacity</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={reqForm.capacity}
                      onChange={(e) => setReqForm({ ...reqForm, capacity: e.target.value })}
                      className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Room</label>
                    <input
                      value={reqForm.roomNumber}
                      onChange={(e) => setReqForm({ ...reqForm, roomNumber: e.target.value })}
                      placeholder="Room 204"
                      className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Justification Reason *</label>
                  <textarea
                    required
                    rows={3}
                    value={reqForm.reason}
                    onChange={(e) => setReqForm({ ...reqForm, reason: e.target.value })}
                    placeholder="Explain enrolment demand or timetable need..."
                    className="w-full rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-full bg-brand-dark text-white py-2.5 font-bold disabled:opacity-50"
                >
                  {saving ? 'Submitting...' : 'Submit Structure Change Request'}
                </button>
              </form>
            </BottomSheetModal>
          )}
        </div>
      )}

      {subView === 'year-promotion' && isPrincipalLevel && (
        <div className="space-y-5 text-xs">
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold">Academic Year Configuration</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {academicYearsList.map((yr) => (
                <div key={yr._id || yr.name} className="rounded-2xl bg-surface-tint p-4 border border-black/5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-sm">{yr.name}</div>
                    <div className="text-[11px] text-brand-dark/60">
                      {yr.startDate ? String(yr.startDate).slice(0, 10) : '—'} to {yr.endDate ? String(yr.endDate).slice(0, 10) : '—'}
                    </div>
                  </div>
                  {yr.isCurrent ? (
                    <span className="rounded-full bg-emerald-500/15 text-emerald-700 px-3 py-1 font-mono text-[10px] font-bold">
                      CURRENT
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSetCurrentYear(yr._id, yr.name)}
                      className="rounded-full bg-brand-dark text-white px-3 py-1 font-bold text-[10.5px]"
                    >
                      Set Active
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateAcademicYear} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-black/10">
              <input
                required
                value={newYearForm.name}
                onChange={(e) => setNewYearForm({ ...newYearForm, name: e.target.value })}
                placeholder="Year (e.g. 2027-2028)"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none"
              />
              <input
                required
                type="date"
                value={newYearForm.startDate}
                onChange={(e) => setNewYearForm({ ...newYearForm, startDate: e.target.value })}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
              />
              <input
                required
                type="date"
                value={newYearForm.endDate}
                onChange={(e) => setNewYearForm({ ...newYearForm, endDate: e.target.value })}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold disabled:opacity-50"
              >
                + Add Academic Year
              </button>
            </form>
          </div>

          <form onSubmit={handleRunClassPromotion} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold">Class-Wide Academic Progression</h3>
              <p className="text-xs text-brand-dark/60">
                Promote an entire active grade section to the next academic grade or transition Class 10 batches to Alumni.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">From Class</label>
                <MinimalSelect
                  value={classPromoForm.fromClass}
                  onChange={(v) => setClassPromoForm({ ...classPromoForm, fromClass: v })}
                  options={CLASS_OPTIONS}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Section Filter</label>
                <MinimalSelect
                  value={classPromoForm.fromSection}
                  onChange={(v) => setClassPromoForm({ ...classPromoForm, fromSection: v })}
                  options={[
                    { value: 'ALL', label: 'All Sections' },
                    { value: 'A', label: 'Section A' },
                    { value: 'B', label: 'Section B' },
                    { value: 'C', label: 'Section C' },
                  ]}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Target Class</label>
                <MinimalSelect
                  value={classPromoForm.toClass}
                  onChange={(v) => setClassPromoForm({ ...classPromoForm, toClass: v })}
                  options={CLASS_OPTIONS}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase text-brand-dark/55 block mb-1">Target Year</label>
                <input
                  value={classPromoForm.academicYear}
                  onChange={(e) => setClassPromoForm({ ...classPromoForm, academicYear: e.target.value })}
                  className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={classPromoForm.graduateToAlumni}
                  onChange={(e) => setClassPromoForm({ ...classPromoForm, graduateToAlumni: e.target.checked })}
                />
                <span>Graduate to Alumni Status</span>
              </label>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-brand-dark text-white px-5 py-2.5 font-bold disabled:opacity-50"
              >
                {saving ? 'Promoting Class...' : 'Execute Class Promotion'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT CLASS SECTION */}
      <BottomSheetModal
        open={classModalOpen}
        onClose={() => setClassModalOpen(false)}
        title={editingClass ? 'Edit Class & Section' : 'Add Class & Section'}
        subtitle={
          editingClass
            ? `${editingClass.gradeLabel} Section ${editingClass.section}`
            : 'Configure Nursery, LKG, UKG, or Class 1–10 section'
        }
      >
        <form onSubmit={handleSaveClass} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Grade / Class *
              </label>
              <MinimalSelect
                value={formatClassLabel(classForm.className)}
                onChange={(v) => setClassForm({ ...classForm, className: normalizeClassForApi(v) })}
                label="Grade"
                options={CLASS_OPTIONS}
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Section *
              </label>
              <MinimalSelect
                value={classForm.section}
                onChange={(v) => setClassForm({ ...classForm, section: v })}
                label="Section"
                options={SECTION_OPTIONS}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Academic Year *
              </label>
              <MinimalSelect
                value={classForm.academicYear}
                onChange={(v) => setClassForm({ ...classForm, academicYear: v })}
                label="Academic Year"
                options={ACADEMIC_YEAR_OPTIONS}
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Section Status
              </label>
              <MinimalSelect
                value={classForm.status}
                onChange={(v) => setClassForm({ ...classForm, status: v })}
                label="Status"
                options={[
                  { value: 'ACTIVE', label: 'ACTIVE (Open)' },
                  { value: 'INACTIVE', label: 'INACTIVE (Paused)' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Room Number
              </label>
              <input
                value={classForm.roomNumber}
                onChange={(e) => setClassForm({ ...classForm, roomNumber: e.target.value })}
                placeholder="e.g. Room 104 / Pre-Primary Wing"
                className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Max Strength (1 – 50) *
              </label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={classForm.capacity}
                onChange={(e) => setClassForm({ ...classForm, capacity: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
              Class Teacher (Optional)
            </label>
            <select
              value={classForm.classTeacher}
              onChange={(e) => setClassForm({ ...classForm, classTeacher: e.target.value })}
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
            >
              <option value="">— Unassigned —</option>
              {safeTeachers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.fullName} ({t.employeeId || 'EMP'}) — {t.department || t.specialization || 'Faculty'}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold hover:bg-navy-hover disabled:opacity-60"
          >
            {saving
              ? 'Saving Class Section...'
              : editingClass
              ? 'Save Class Section Changes'
              : 'Create Class Section'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: ASSIGN CLASS TEACHER */}
      <BottomSheetModal
        open={Boolean(teacherModalTarget)}
        onClose={() => setTeacherModalTarget(null)}
        title="Assign Class Teacher"
        subtitle={
          teacherModalTarget
            ? `${teacherModalTarget.gradeLabel} Section ${teacherModalTarget.section}`
            : ''
        }
      >
        <form onSubmit={handleAssignTeacher} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-brand-dark/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={teacherSearch}
              onChange={(e) => setTeacherSearch(e.target.value)}
              placeholder="Search faculty by name, employee ID, or department..."
              className="w-full rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 outline-none"
            />
          </div>

          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
            <label className="flex items-center gap-2.5 rounded-xl bg-surface-tint border border-black/10 px-3 py-2 cursor-pointer">
              <input
                type="radio"
                name="classTeacherRadio"
                checked={selectedTeacherId === ''}
                onChange={() => setSelectedTeacherId('')}
              />
              <span className="font-semibold text-brand-dark/70">Leave Unassigned (Clear Class Teacher)</span>
            </label>
            {filteredTeachersForModal.map((t) => {
              const checked = selectedTeacherId === t._id;
              return (
                <label
                  key={t._id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 cursor-pointer ${
                    checked ? 'bg-emerald-50 border-emerald-400' : 'bg-surface-card border-black/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="radio"
                      name="classTeacherRadio"
                      checked={checked}
                      onChange={() => setSelectedTeacherId(t._id)}
                    />
                    <div className="min-w-0">
                      <div className="font-bold truncate">{t.fullName}</div>
                      <div className="font-mono text-[10px] text-brand-dark/55 truncate">
                        {t.employeeId || 'ID Pending'} • {t.designation || 'Teacher'} •{' '}
                        {t.department || t.specialization || 'General'}
                      </div>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold hover:bg-navy-hover disabled:opacity-60"
          >
            {saving ? 'Updating Assignment...' : 'Confirm Class Teacher Assignment'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: ALLOCATE STUDENTS TO CLASS & SECTION */}
      <BottomSheetModal
        open={Boolean(allocateTarget)}
        onClose={() => setAllocateTarget(null)}
        title="Allocate Students to Section"
        subtitle={
          allocateTarget
            ? `${allocateTarget.gradeLabel} Section ${allocateTarget.section} • ${allocateTarget.availableSeats} vacant seats of ${allocateTarget.capacity}`
            : ''
        }
      >
        <form onSubmit={handleAllocateStudents} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}

          <div className="rounded-2xl bg-surface-tint border border-black/10 p-3 flex items-center justify-between">
            <div>
              <div className="font-bold">
                Target: {allocateTarget?.gradeLabel} Section {allocateTarget?.section}
              </div>
              <div className="font-mono text-[10.5px] text-brand-dark/60">
                Current Strength: {allocateTarget?.enrolledCount} / {allocateTarget?.capacity} • Selected:{' '}
                {selectedStudentIds.length}
              </div>
            </div>
            {allocateTarget &&
              allocateTarget.enrolledCount + selectedStudentIds.length > allocateTarget.capacity && (
                <span className="rounded-full bg-red-100 text-red-700 px-2.5 py-0.5 font-bold">
                  Over Capacity!
                </span>
              )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-brand-dark/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={allocateSearch}
              onChange={(e) => setAllocateSearch(e.target.value)}
              placeholder="Search student name, admission number, or current class..."
              className="w-full rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 outline-none"
            />
          </div>

          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
            {candidateStudentsForAllocation.length === 0 ? (
              <div className="py-6 text-center text-brand-dark/55">
                No other active students match your search.
              </div>
            ) : (
              candidateStudentsForAllocation.map((s) => {
                const checked = selectedStudentIds.includes(s._id);
                return (
                  <label
                    key={s._id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 cursor-pointer ${
                      checked ? 'bg-emerald-50 border-emerald-400' : 'bg-surface-card border-black/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudentSelection(s._id)}
                      />
                      <div className="min-w-0">
                        <div className="font-bold truncate">{s.fullName}</div>
                        <div className="font-mono text-[10px] text-brand-dark/55">
                          {s.admissionNo} • Currently {formatClassLabel(s.class)}-{s.section || 'A'}
                        </div>
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <input
            value={allocateReason}
            onChange={(e) => setAllocateReason(e.target.value)}
            placeholder="Allocation note / reason (optional)"
            className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
          />

          <button
            type="submit"
            disabled={saving || selectedStudentIds.length === 0}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold hover:bg-navy-hover disabled:opacity-50"
          >
            {saving
              ? 'Allocating Students...'
              : `Allocate ${selectedStudentIds.length || ''} Selected Student(s)`}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: SECTION ROSTER INSPECTOR */}
      <BottomSheetModal
        open={Boolean(rosterTarget)}
        onClose={() => setRosterTarget(null)}
        title={rosterTarget ? `${rosterTarget.gradeLabel} Section ${rosterTarget.section}` : 'Section Roster'}
        subtitle={
          rosterTarget
            ? `AY ${rosterTarget.academicYear} • Strength ${rosterTarget.enrolledCount}/${rosterTarget.capacity} • Status: ${rosterTarget.status}`
            : ''
        }
      >
        {rosterTarget && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-surface-tint border border-black/5 p-3">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Class Teacher</div>
                <div className="font-bold mt-0.5">
                  {rosterTarget.classTeacher?.fullName || 'Unassigned'}
                </div>
              </div>
              <div className="rounded-xl bg-surface-tint border border-black/5 p-3">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Room &amp; Capacity</div>
                <div className="font-bold mt-0.5">
                  {rosterTarget.roomNumber || 'Unassigned'} • {rosterTarget.enrolledCount}/{rosterTarget.capacity}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = rosterTarget;
                  setRosterTarget(null);
                  openEditModal(target);
                }}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-1.5 font-bold"
              >
                Edit Section
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = rosterTarget;
                  setRosterTarget(null);
                  openAssignTeacherModal(target);
                }}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-1.5 font-bold"
              >
                Assign Class Teacher
              </button>
              <button
                type="button"
                disabled={rosterTarget.status === 'INACTIVE'}
                onClick={() => {
                  const target = rosterTarget;
                  setRosterTarget(null);
                  openAllocateStudentsModal(target);
                }}
                className="rounded-full bg-brand-dark text-white px-3.5 py-1.5 font-bold disabled:opacity-40"
              >
                Allocate Students
              </button>
            </div>

            <div className="border-t border-black/10 pt-2">
              <div className="font-mono text-[10px] uppercase text-brand-dark/55 mb-2">
                Enrolled Students Roster
              </div>
              {rosterLoading ? (
                <div className="py-6 text-center text-brand-dark/55">Loading section roster...</div>
              ) : (rosterDetail?.students || []).length === 0 ? (
                <div className="py-6 text-center text-brand-dark/55 rounded-xl bg-surface-tint">
                  No active students enrolled in this section yet.
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-1.5">
                  {(rosterDetail?.students || []).map((st, idx) => (
                    <div
                      key={st._id || idx}
                      className="flex items-center justify-between rounded-xl bg-surface-tint px-3 py-2 border border-black/5"
                    >
                      <div>
                        <div className="font-bold">
                          {st.rollNo ? `#${st.rollNo} • ` : ''}
                          {st.fullName}
                        </div>
                        <div className="font-mono text-[10px] text-brand-dark/55">
                          {st.admissionNo} • {st.phone || 'No Phone'}
                        </div>
                      </div>
                      <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 font-mono text-[9.5px] font-bold">
                        {st.status || 'ACTIVE'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* MODAL: CONFIRM DEACTIVATE SECTION WITH ENROLLED STUDENTS */}
      <BottomSheetModal
        open={Boolean(toggleStatusTarget)}
        onClose={() => setToggleStatusTarget(null)}
        title="Deactivate Section"
        subtitle={
          toggleStatusTarget
            ? `${toggleStatusTarget.gradeLabel} Section ${toggleStatusTarget.section}`
            : ''
        }
      >
        {toggleStatusTarget && (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-amber-900">
              This section currently has <strong>{toggleStatusTarget.enrolledCount}</strong> active student(s).
              Marking it <strong>INACTIVE</strong> prevents new student allocations until reactivated.
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setToggleStatusTarget(null)}
                className="rounded-full bg-surface-tint border border-black/10 py-2.5 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => executeStatusToggle(toggleStatusTarget)}
                className="rounded-full bg-amber-600 text-white py-2.5 font-bold disabled:opacity-60"
              >
                {saving ? 'Updating...' : 'Confirm Deactivate'}
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
}
