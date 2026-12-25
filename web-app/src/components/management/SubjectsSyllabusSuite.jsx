import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileText,
  Layers,
  ListChecks,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import MinimalSelect from '../MinimalSelect';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const SUBJECT_TYPES = ['CORE', 'LANGUAGE', 'ELECTIVE', 'LAB', 'ACTIVITY'];
const SECTION_CHOICES = ['A', 'B', 'C', 'D', 'ALL'];

export default function SubjectsSyllabusSuite({
  user = null,
  subjects: propSubjects = [],
  classes = [],
  teachers = [],
  academicYears: propAcademicYears = [],
  onReload,
}) {
  const [subTab, setSubTab] = useState('directory'); // 'directory' | 'allocations' | 'reports' | 'years'

  const [subjects, setSubjects] = useState(propSubjects);
  const [academicYears, setAcademicYears] = useState(propAcademicYears);
  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(false);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');

  const [banner, setBanner] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  // Add / Edit Subject Modal
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [subjectForm, setSubjectForm] = useState({
    code: '',
    name: '',
    type: 'CORE',
    department: 'General',
    weeklyPeriods: 5,
    maxMarks: 100,
    passingMarks: 35,
    textbook: '',
    description: '',
    applicableClasses: [],
    status: 'ACTIVE',
  });

  // Allocate Subject & Teacher to Class Modal
  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [allocForm, setAllocForm] = useState({
    subjectId: '',
    className: '10',
    section: 'A',
    academicYear: '2026-2027',
    teacherId: '',
    weeklyPeriods: 5,
    syllabusVersion: 'v1.0',
  });

  // Chapters & Syllabus Upload Modal (for an active SyllabusPlan)
  const [activePlan, setActivePlan] = useState(null);
  const [planTab, setPlanTab] = useState('chapters'); // 'chapters' | 'uploads' | 'settings'
  const [chapterForm, setChapterForm] = useState({
    chapterNumber: '',
    title: '',
    topics: '',
    plannedPeriods: 8,
    targetDate: '',
    status: 'NOT_STARTED',
    remarks: '',
  });
  const [editingChapterId, setEditingChapterId] = useState(null);

  const [docForm, setDocForm] = useState({
    title: '',
    version: 'v1.0',
    fileUrl: '',
    fileName: '',
    mimeType: 'application/pdf',
    fileSize: 0,
    dataUrl: '',
    notes: '',
  });

  // Academic Year Modal
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [editingYear, setEditingYear] = useState(null);
  const [yearForm, setYearForm] = useState({
    name: '2027-2028',
    startDate: '2027-06-01',
    endDate: '2028-04-30',
    status: 'UPCOMING',
    isCurrent: false,
  });
  const [oversight, setOversight] = useState(null);
  const [oversightLoading, setOversightLoading] = useState(false);

  const isExecutiveSupervisor = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(
    String(user?.role || '').toUpperCase()
  );

  async function loadSyllabusOversight() {
    if (!isExecutiveSupervisor) return;
    setOversightLoading(true);
    try {
      const res = await api.getSubSuperAdminSyllabusOversight(yearFilter);
      setOversight(res?.data || null);
    } catch {
      setOversight(null);
    } finally {
      setOversightLoading(false);
    }
  }

  useEffect(() => {
    setSubjects(Array.isArray(propSubjects) ? propSubjects : []);
  }, [propSubjects]);

  useEffect(() => {
    setAcademicYears(Array.isArray(propAcademicYears) ? propAcademicYears : []);
  }, [propAcademicYears]);

  async function refreshAllAcademicData() {
    setLoadingPlans(true);
    try {
      const [subRes, yrRes, planRes] = await Promise.allSettled([
        api.getSubjects(),
        api.getAcademicYears(),
        api.getSyllabusPlans(yearFilter !== 'ALL' ? `academicYear=${encodeURIComponent(yearFilter)}` : ''),
      ]);

      if (subRes.status === 'fulfilled') {
        const list = subRes.value?.data?.subjects || subRes.value?.subjects || [];
        setSubjects(Array.isArray(list) ? list : []);
      }
      if (yrRes.status === 'fulfilled') {
        const list = yrRes.value?.data?.years || yrRes.value?.years || [];
        setAcademicYears(Array.isArray(list) ? list : []);
      }
      if (planRes.status === 'fulfilled') {
        const list = planRes.value?.data?.plans || planRes.value?.plans || [];
        setPlans(Array.isArray(list) ? list : []);
      }
    } finally {
      setLoadingPlans(false);
    }
  }

  useEffect(() => {
    refreshAllAcademicData();
    if (isExecutiveSupervisor) {
      loadSyllabusOversight();
    }
  }, [yearFilter, isExecutiveSupervisor]);

  const safeTeachers = Array.isArray(teachers) ? teachers : [];
  const safeClasses = Array.isArray(classes) ? classes : [];

  const currentAcademicYear = useMemo(() => {
    const found = academicYears.find((y) => y.isCurrent);
    return found?.name || academicYears[0]?.name || '2026-2027';
  }, [academicYears]);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (subjects || []).filter((s) => {
      if (typeFilter !== 'ALL' && s.type !== typeFilter) return false;
      if (classFilter !== 'ALL') {
        const app = (s.applicableClasses || []).map((c) => normalizeClassForApi(c));
        if (app.length > 0 && !app.includes(normalizeClassForApi(classFilter))) return false;
      }
      if (q) {
        const hay = `${s.code || ''} ${s.name || ''} ${s.department || ''} ${s.textbook || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subjects, typeFilter, classFilter, search]);

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (plans || []).filter((p) => {
      if (yearFilter !== 'ALL' && p.academicYear !== yearFilter) return false;
      if (classFilter !== 'ALL' && normalizeClassForApi(p.className) !== normalizeClassForApi(classFilter)) {
        return false;
      }
      if (typeFilter !== 'ALL' && p.subject?.type && p.subject.type !== typeFilter) return false;
      if (q) {
        const hay = `${p.subjectCode || ''} ${p.subjectName || ''} ${formatClassLabel(p.className)} ${p.section || ''} ${p.teacher?.fullName || ''} ${p.teacher?.employeeId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [plans, yearFilter, classFilter, typeFilter, search]);

  // Subject-wise Progress Report Aggregation
  const reportSummary = useMemo(() => {
    const list = filteredPlans;
    const totalPlans = list.length;
    const totalChapters = list.reduce((acc, p) => acc + (p.totalChapters || 0), 0);
    const completedChapters = list.reduce((acc, p) => acc + (p.completedChapters || 0), 0);
    const avgCompletion = totalPlans
      ? Math.round(list.reduce((acc, p) => acc + (Number(p.completionPercentage) || 0), 0) / totalPlans)
      : 0;
    const uploadsCount = list.reduce((acc, p) => acc + (p.documents?.length || 0), 0);

    const bySubject = new Map();
    for (const p of list) {
      const k = p.subject?._id || p.subjectCode || p.subjectName;
      if (!bySubject.has(k)) {
        bySubject.set(k, {
          key: k,
          code: p.subject?.code || p.subjectCode || '',
          name: p.subject?.name || p.subjectName || '',
          department: p.subject?.department || 'General',
          classesCount: 0,
          totalChapters: 0,
          completedChapters: 0,
          pctSum: 0,
          uploadsCount: 0,
        });
      }
      const row = bySubject.get(k);
      row.classesCount += 1;
      row.totalChapters += p.totalChapters || 0;
      row.completedChapters += p.completedChapters || 0;
      row.pctSum += Number(p.completionPercentage) || 0;
      row.uploadsCount += p.documents?.length || 0;
    }

    const breakdown = Array.from(bySubject.values()).map((r) => {
      const avg = r.classesCount ? Math.round(r.pctSum / r.classesCount) : 0;
      return {
        ...r,
        averageCompletion: avg,
        status: avg >= 75 ? 'On Track' : avg >= 40 ? 'In Progress' : 'Attention Needed',
      };
    });

    return {
      totalPlans,
      totalChapters,
      completedChapters,
      avgCompletion,
      uploadsCount,
      breakdown,
    };
  }, [filteredPlans]);

  // Handlers
  async function handleSeedDefaultSubjects() {
    setBanner({ type: '', text: '' });
    setSaving(true);
    try {
      const res = await api.seedDefaultSubjects();
      const createdCount = res?.data?.createdCount ?? 0;
      setBanner({
        type: 'success',
        text:
          createdCount > 0
            ? `Initialized ${createdCount} standard core subjects cleanly.`
            : 'All standard core subjects are already configured in the directory.',
      });
      await refreshAllAcademicData();
      onReload?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not seed core subjects.' });
    } finally {
      setSaving(false);
    }
  }

  function openNewSubjectModal() {
    setModalError('');
    setEditingSubject(null);
    setSubjectForm({
      code: '',
      name: '',
      type: 'CORE',
      department: 'General',
      weeklyPeriods: 5,
      maxMarks: 100,
      passingMarks: 35,
      textbook: '',
      description: '',
      applicableClasses: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      status: 'ACTIVE',
    });
    setSubjectModalOpen(true);
  }

  function openEditSubjectModal(sub) {
    setModalError('');
    setEditingSubject(sub);
    setSubjectForm({
      code: sub.code || '',
      name: sub.name || '',
      type: sub.type || 'CORE',
      department: sub.department || 'General',
      weeklyPeriods: Number(sub.weeklyPeriods) || 5,
      maxMarks: Number(sub.maxMarks) || 100,
      passingMarks: Number(sub.passingMarks) || 35,
      textbook: sub.textbook || '',
      description: sub.description || '',
      applicableClasses: Array.isArray(sub.applicableClasses) ? sub.applicableClasses : [],
      status: sub.status || 'ACTIVE',
    });
    setSubjectModalOpen(true);
  }

  function toggleApplicableClass(rawClass) {
    const key = normalizeClassForApi(rawClass);
    setSubjectForm((prev) => {
      const exists = prev.applicableClasses.includes(key);
      return {
        ...prev,
        applicableClasses: exists
          ? prev.applicableClasses.filter((c) => c !== key)
          : [...prev.applicableClasses, key],
      };
    });
  }

  async function handleSaveSubject(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const payload = {
        ...subjectForm,
        code: String(subjectForm.code || '').trim().toUpperCase(),
        weeklyPeriods: Number(subjectForm.weeklyPeriods) || 5,
        maxMarks: Number(subjectForm.maxMarks) || 100,
        passingMarks: Number(subjectForm.passingMarks) || 35,
      };
      if (editingSubject?._id) {
        await api.updateSubject(editingSubject._id, payload);
        setBanner({ type: 'success', text: `Updated subject ${payload.code} - ${payload.name}.` });
      } else {
        await api.createSubject(payload);
        setBanner({ type: 'success', text: `Added subject ${payload.code} - ${payload.name} to directory.` });
      }
      setSubjectModalOpen(false);
      await refreshAllAcademicData();
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not save subject.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSubject(sub) {
    if (!sub?._id) return;
    if (!window.confirm(`Delete subject ${sub.code || ''} - ${sub.name || ''}?`)) return;
    setSaving(true);
    try {
      await api.deleteSubject(sub._id);
      setBanner({ type: 'success', text: `Deleted subject ${sub.code} - ${sub.name}.` });
      await refreshAllAcademicData();
      onReload?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not delete subject.' });
    } finally {
      setSaving(false);
    }
  }

  function openAllocateModal(preset = {}) {
    setModalError('');
    const defaultSubjectId = preset.subjectId || subjects[0]?._id || '';
    setAllocForm({
      subjectId: defaultSubjectId,
      className: preset.className ? normalizeClassForApi(preset.className) : '10',
      section: preset.section || 'A',
      academicYear: preset.academicYear || (yearFilter !== 'ALL' ? yearFilter : currentAcademicYear),
      teacherId: preset.teacherId || '',
      weeklyPeriods: Number(preset.weeklyPeriods) || 5,
      syllabusVersion: preset.syllabusVersion || 'v1.0',
    });
    setAllocModalOpen(true);
  }

  async function handleSaveAllocation(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      await api.allocateSubjectToClass({
        ...allocForm,
        className: normalizeClassForApi(allocForm.className),
        weeklyPeriods: Number(allocForm.weeklyPeriods) || 5,
      });
      setBanner({
        type: 'success',
        text: `Allocated subject to ${formatClassLabel(allocForm.className)} Section ${allocForm.section} (AY ${allocForm.academicYear}).`,
      });
      setAllocModalOpen(false);
      await refreshAllAcademicData();
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not allocate subject.');
    } finally {
      setSaving(false);
    }
  }

  async function openPlanManager(plan, initialTab = 'chapters') {
    setModalError('');
    setEditingChapterId(null);
    setPlanTab(initialTab);
    setChapterForm({
      chapterNumber: (plan.chapters?.length || 0) + 1,
      title: '',
      topics: '',
      plannedPeriods: 8,
      targetDate: '',
      status: 'NOT_STARTED',
      remarks: '',
    });
    setDocForm({
      title: '',
      version: plan.syllabusVersion || 'v1.0',
      fileUrl: '',
      fileName: '',
      mimeType: 'application/pdf',
      fileSize: 0,
      dataUrl: '',
      notes: '',
    });
    setActivePlan(plan);
    try {
      const res = await api.getSyllabusPlanById(plan._id);
      const fresh = res?.data?.plan || res?.plan;
      if (fresh) setActivePlan(fresh);
    } catch {}
  }

  function startEditChapter(ch) {
    setEditingChapterId(ch._id);
    setChapterForm({
      chapterNumber: ch.chapterNumber || 1,
      title: ch.title || '',
      topics: Array.isArray(ch.topics) ? ch.topics.join(', ') : '',
      plannedPeriods: ch.plannedPeriods || 8,
      targetDate: ch.targetDate ? String(ch.targetDate).slice(0, 10) : '',
      status: ch.status || 'NOT_STARTED',
      remarks: ch.remarks || '',
    });
  }

  async function handleSaveChapter(e) {
    e.preventDefault();
    if (!activePlan?._id) return;
    setModalError('');
    setSaving(true);
    try {
      const payload = {
        chapterNumber: Number(chapterForm.chapterNumber) || undefined,
        title: chapterForm.title,
        topics: chapterForm.topics,
        plannedPeriods: Number(chapterForm.plannedPeriods) || 8,
        targetDate: chapterForm.targetDate || undefined,
        status: chapterForm.status,
        remarks: chapterForm.remarks,
      };
      let res;
      if (editingChapterId) {
        res = await api.updateSyllabusChapter(activePlan._id, editingChapterId, payload);
      } else {
        res = await api.addSyllabusChapter(activePlan._id, payload);
      }
      const updatedPlan = res?.data?.plan || res?.plan;
      if (updatedPlan) setActivePlan(updatedPlan);
      setEditingChapterId(null);
      setChapterForm({
        chapterNumber: (updatedPlan?.chapters?.length || 0) + 1,
        title: '',
        topics: '',
        plannedPeriods: 8,
        targetDate: '',
        status: 'NOT_STARTED',
        remarks: '',
      });
      await refreshAllAcademicData();
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not save chapter.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCycleChapterStatus(ch) {
    if (!activePlan?._id) return;
    const nextStatus =
      ch.status === 'NOT_STARTED'
        ? 'IN_PROGRESS'
        : ch.status === 'IN_PROGRESS'
        ? 'COMPLETED'
        : 'NOT_STARTED';
    setSaving(true);
    try {
      const res = await api.updateSyllabusChapter(activePlan._id, ch._id, { status: nextStatus });
      const updatedPlan = res?.data?.plan || res?.plan;
      if (updatedPlan) setActivePlan(updatedPlan);
      await refreshAllAcademicData();
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not update chapter status.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteChapter(chId) {
    if (!activePlan?._id) return;
    if (!window.confirm('Remove this syllabus chapter?')) return;
    setSaving(true);
    try {
      const res = await api.deleteSyllabusChapter(activePlan._id, chId);
      const updatedPlan = res?.data?.plan || res?.plan;
      if (updatedPlan) setActivePlan(updatedPlan);
      await refreshAllAcademicData();
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not remove chapter.');
    } finally {
      setSaving(false);
    }
  }

  function handleSyllabusFilePick(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setModalError('File exceeds 10 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocForm((prev) => ({
        ...prev,
        title: prev.title || file.name.replace(/\.[^.]+$/, ''),
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        fileSize: file.size,
        dataUrl: String(reader.result || ''),
      }));
    };
    reader.readAsDataURL(file);
  }

  async function handleUploadSyllabusDoc(e) {
    e.preventDefault();
    if (!activePlan?._id) return;
    setModalError('');
    setSaving(true);
    try {
      const res = await api.uploadSyllabusDocument(activePlan._id, docForm);
      const updatedPlan = res?.data?.plan || res?.plan;
      if (updatedPlan) setActivePlan(updatedPlan);
      setDocForm({
        title: '',
        version: updatedPlan?.syllabusVersion || 'v1.0',
        fileUrl: '',
        fileName: '',
        mimeType: 'application/pdf',
        fileSize: 0,
        dataUrl: '',
        notes: '',
      });
      setBanner({ type: 'success', text: 'Syllabus document uploaded cleanly.' });
      await refreshAllAcademicData();
    } catch (err) {
      setModalError(err.message || 'Could not upload syllabus document.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteDoc(docId) {
    if (!activePlan?._id) return;
    if (!window.confirm('Delete this syllabus document?')) return;
    setSaving(true);
    try {
      const res = await api.deleteSyllabusDocument(activePlan._id, docId);
      const updatedPlan = res?.data?.plan || res?.plan;
      if (updatedPlan) setActivePlan(updatedPlan);
      await refreshAllAcademicData();
    } catch (err) {
      setModalError(err.message || 'Could not delete document.');
    } finally {
      setSaving(false);
    }
  }

  // Academic Year Handlers
  function openNewYearModal() {
    setModalError('');
    setEditingYear(null);
    setYearForm({
      name: '',
      startDate: '2027-06-01',
      endDate: '2028-04-30',
      status: 'UPCOMING',
      isCurrent: false,
    });
    setYearModalOpen(true);
  }

  function openEditYearModal(yr) {
    setModalError('');
    setEditingYear(yr);
    setYearForm({
      name: yr.name || '',
      startDate: yr.startDate ? String(yr.startDate).slice(0, 10) : '',
      endDate: yr.endDate ? String(yr.endDate).slice(0, 10) : '',
      status: yr.status || 'ACTIVE',
      isCurrent: Boolean(yr.isCurrent),
    });
    setYearModalOpen(true);
  }

  async function handleSaveYear(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      if (editingYear?._id) {
        await api.updateAcademicYear(editingYear._id, yearForm);
        setBanner({ type: 'success', text: `Updated Academic Year ${yearForm.name}.` });
      } else {
        await api.createAcademicYear(yearForm);
        setBanner({ type: 'success', text: `Created Academic Year ${yearForm.name}.` });
      }
      setYearModalOpen(false);
      await refreshAllAcademicData();
    } catch (err) {
      setModalError(err.message || 'Could not save academic year.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSetCurrentYear(yr) {
    if (!yr?._id) return;
    setSaving(true);
    try {
      await api.setCurrentAcademicYear(yr._id);
      setBanner({ type: 'success', text: `${yr.name} is now set as the Current Academic Year.` });
      await refreshAllAcademicData();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not activate academic year.' });
    } finally {
      setSaving(false);
    }
  }

  function exportProgressCsv() {
    const header = [
      'Academic Year',
      'Subject Code',
      'Subject Name',
      'Class',
      'Section',
      'Teacher',
      'Weekly Periods',
      'Completed Chapters',
      'Total Chapters',
      'Completion %',
      'Uploads',
    ];
    const rows = filteredPlans.map((p) => [
      p.academicYear || '',
      p.subject?.code || p.subjectCode || '',
      p.subject?.name || p.subjectName || '',
      formatClassLabel(p.className),
      p.section || 'A',
      p.teacher?.fullName || 'Unassigned',
      p.weeklyPeriods || 5,
      p.completedChapters || 0,
      p.totalChapters || 0,
      `${p.completionPercentage || 0}%`,
      p.documents?.length || 0,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `syllabus-progress-report-${yearFilter === 'ALL' ? currentAcademicYear : yearFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Header & Summary Card */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                Subjects &amp; Syllabus Governance
              </h2>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700">
                Active AY {currentAcademicYear}
              </span>
            </div>
            <p className="text-xs text-brand-dark/65 mt-0.5">
              Subject directory, class &amp; teacher allocations, chapter plans, syllabus document uploads, completion tracking, academic years, and subject-wise progress reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSeedDefaultSubjects}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-black/5 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-accent" />
              <span>Initialize Core Subjects</span>
            </button>
            <button
              type="button"
              onClick={() => openAllocateModal()}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-black/5"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Allocate Subject</span>
            </button>
            <button
              type="button"
              onClick={openNewSubjectModal}
              className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-navy-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Subject</span>
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Subjects Catalog</div>
            <div className="text-lg font-extrabold mt-0.5">{subjects.length}</div>
            <div className="text-[11px] text-brand-dark/55">Registered courses</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Class Allocations</div>
            <div className="text-lg font-extrabold mt-0.5">{reportSummary.totalPlans}</div>
            <div className="text-[11px] text-brand-dark/55">Active syllabus plans</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Chapters Completed</div>
            <div className="text-lg font-extrabold mt-0.5">
              {reportSummary.completedChapters}{' '}
              <span className="text-xs font-semibold text-brand-dark/55">/ {reportSummary.totalChapters}</span>
            </div>
            <div className="text-[11px] text-brand-dark/55">Tracked syllabus units</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Mean Completion</div>
            <div className="text-lg font-extrabold mt-0.5 text-emerald-700">{reportSummary.avgCompletion}%</div>
            <div className="text-[11px] text-brand-dark/55">Across filtered classes</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Syllabus Uploads</div>
            <div className="text-lg font-extrabold mt-0.5">{reportSummary.uploadsCount}</div>
            <div className="text-[11px] text-brand-dark/55">Attached documents</div>
          </div>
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

        {/* Sub-Tabs + Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'directory', label: 'Subject Directory', icon: BookOpen },
              { key: 'allocations', label: 'Class Allocations & Chapters', icon: ListChecks },
              { key: 'reports', label: 'Subject-Wise Progress Reports', icon: BarChart3 },
              { key: 'years', label: 'Academic Year Configuration', icon: Calendar },
              ...(isExecutiveSupervisor
                ? [{ key: 'delays', label: 'Delays & Class Progress', icon: AlertTriangle }]
                : []),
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

          {subTab !== 'years' && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                aria-label="Academic Year"
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
              >
                <option value="ALL">All Academic Years</option>
                {academicYears.map((y) => (
                  <option key={y._id || y.name} value={y.name}>
                    AY {y.name} {y.isCurrent ? '(Current)' : ''}
                  </option>
                ))}
              </select>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter by Class"
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
              >
                <option value="ALL">All Classes (Nursery – 10)</option>
                {CLASS_OPTIONS.map((c) => (
                  <option key={c.value} value={normalizeClassForApi(c.value)}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label="Filter by Type"
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
              >
                <option value="ALL">All Subject Types</option>
                {SUBJECT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {subTab !== 'years' && (
          <div className="relative">
            <Search className="w-4 h-4 text-brand-dark/40 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by subject code, subject name, department, class, or assigned faculty..."
              className="w-full rounded-full bg-surface-tint border border-black/10 pl-10 pr-4 py-2.5 text-xs outline-none"
            />
          </div>
        )}
      </div>

      {/* TAB 1: SUBJECT DIRECTORY */}
      {subTab === 'directory' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6">
          {filteredSubjects.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="text-sm font-bold text-brand-dark/70">No subjects found in the directory.</div>
              <p className="text-xs text-brand-dark/55">
                Click "Add Subject" or "Initialize Core Subjects" to configure the school curriculum.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredSubjects.map((sub) => (
                <div
                  key={sub._id}
                  className="rounded-2xl bg-surface-tint border border-black/10 p-4 text-xs flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10.5px] font-bold text-brand-accent">
                            {sub.code}
                          </span>
                          <span className="rounded-full bg-surface-card border border-black/10 px-2 py-0.5 font-mono text-[9.5px] font-bold">
                            {sub.type}
                          </span>
                        </div>
                        <div className="font-extrabold text-sm mt-0.5">{sub.name}</div>
                        <div className="font-mono text-[10.5px] text-brand-dark/60">
                          {sub.department || 'General'} • {sub.weeklyPeriods || 5} Periods/wk • Max {sub.maxMarks || 100}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditSubjectModal(sub)}
                          title="Edit Subject"
                          className="w-7 h-7 rounded-full bg-surface-card border border-black/10 flex items-center justify-center hover:bg-black/5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubject(sub)}
                          title="Delete Subject"
                          className="w-7 h-7 rounded-full bg-surface-card border border-red-200 text-red-600 flex items-center justify-center hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {sub.textbook && (
                      <div className="text-[11px] text-brand-dark/65">Textbook: {sub.textbook}</div>
                    )}

                    <div className="rounded-xl bg-surface-card border border-black/5 p-2.5 space-y-1">
                      <div className="flex items-center justify-between font-mono text-[10.5px]">
                        <span className="text-brand-dark/55">
                          Allocated Plans: {sub.allocatedCount || 0}
                        </span>
                        <span className="font-bold">{sub.averageCompletion || 0}% Syllabus</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${sub.averageCompletion || 0}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAllocateModal({ subjectId: sub._id, weeklyPeriods: sub.weeklyPeriods || 5 })}
                    className="w-full rounded-full bg-brand-dark text-white py-2 font-bold inline-flex items-center justify-center gap-1.5 hover:bg-navy-hover"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Allocate to Class &amp; Teacher</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CLASS ALLOCATIONS, CHAPTERS & SYLLABUS UPLOADS */}
      {subTab === 'allocations' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          {loadingPlans ? (
            <div className="py-10 text-center text-xs text-brand-dark/55">Loading class syllabus plans...</div>
          ) : filteredPlans.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="text-sm font-bold text-brand-dark/70">
                No class subject allocations or syllabus plans configured for this filter.
              </div>
              <button
                type="button"
                onClick={() => openAllocateModal()}
                className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Allocate Subject to Class</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredPlans.map((p) => {
                const pct = Number(p.completionPercentage) || 0;
                const tone = pct >= 75 ? 'bg-emerald-600' : pct >= 40 ? 'bg-amber-500' : 'bg-rose-500';
                return (
                  <div
                    key={p._id}
                    className="rounded-2xl bg-surface-tint border border-black/10 p-4 text-xs flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-[10px] font-bold text-brand-accent">
                            {p.subject?.code || p.subjectCode} • {formatClassLabel(p.className)} ({p.section}) • AY {p.academicYear}
                          </div>
                          <div className="font-extrabold text-sm mt-0.5">{p.subject?.name || p.subjectName}</div>
                          <div className="text-brand-dark/65 mt-0.5">
                            Teacher: {p.teacher?.fullName || <span className="text-amber-700 font-semibold">Unassigned</span>}{' '}
                            {p.teacher?.employeeId ? `(${p.teacher.employeeId})` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            openAllocateModal({
                              subjectId: p.subject?._id,
                              className: p.className,
                              section: p.section,
                              academicYear: p.academicYear,
                              teacherId: p.teacher?._id || '',
                              weeklyPeriods: p.weeklyPeriods || 5,
                              syllabusVersion: p.syllabusVersion || 'v1.0',
                            })
                          }
                          title="Reassign Teacher / Periods"
                          className="w-7 h-7 rounded-full bg-surface-card border border-black/10 flex items-center justify-center hover:bg-black/5"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="rounded-xl bg-surface-card border border-black/5 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between font-mono text-[10.5px]">
                          <span className="text-brand-dark/60">
                            {p.completedChapters || 0}/{p.totalChapters || 0} Chapters
                          </span>
                          <span className="font-bold">{pct}% Complete</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                          <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div className="flex items-center justify-between font-mono text-[10px] text-brand-dark/55">
                          <span>{p.weeklyPeriods || 5} Periods/wk</span>
                          <span>{p.documents?.length || 0} Upload(s) • {p.syllabusVersion || 'v1.0'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openPlanManager(p, 'chapters')}
                        className="rounded-full bg-surface-card border border-black/10 py-2 font-bold inline-flex items-center justify-center gap-1.5 hover:bg-black/5"
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                        <span>Chapters ({p.totalChapters || 0})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openPlanManager(p, 'uploads')}
                        className="rounded-full bg-brand-dark text-white py-2 font-bold inline-flex items-center justify-center gap-1.5 hover:bg-navy-hover"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Syllabus ({p.documents?.length || 0})</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SUBJECT-WISE PROGRESS REPORTS */}
      {subTab === 'reports' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Subject-Wise Syllabus Progress Reports</h3>
              <p className="text-brand-dark/60">
                Aggregated subject delivery rate, chapter counts, and class-section breakdown.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={exportProgressCsv}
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

          {reportSummary.breakdown.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {reportSummary.breakdown.map((b) => (
                <div key={b.key} className="rounded-2xl bg-surface-tint border border-black/10 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-brand-accent">{b.code}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                        b.averageCompletion >= 75
                          ? 'bg-emerald-100 text-emerald-800'
                          : b.averageCompletion >= 40
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <div className="font-bold text-sm">{b.name}</div>
                  <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                    <div className="h-full rounded-full bg-brand-dark" style={{ width: `${b.averageCompletion}%` }} />
                  </div>
                  <div className="flex justify-between font-mono text-[10px] text-brand-dark/60">
                    <span>{b.completedChapters}/{b.totalChapters} Chapters • {b.classesCount} Class(es)</span>
                    <span className="font-bold">{b.averageCompletion}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                  <th className="py-2.5 pr-3">Subject</th>
                  <th className="py-2.5 px-3">Class &amp; Sec</th>
                  <th className="py-2.5 px-3">Academic Year</th>
                  <th className="py-2.5 px-3">Assigned Teacher</th>
                  <th className="py-2.5 px-3">Chapters</th>
                  <th className="py-2.5 px-3">Completion</th>
                  <th className="py-2.5 pl-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody>
                {filteredPlans.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-brand-dark/55">
                      No syllabus progress records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredPlans.map((p) => (
                    <tr key={p._id} className="border-b border-black/5 hover:bg-surface-tint/60">
                      <td className="py-2.5 pr-3 font-bold">
                        {p.subject?.code || p.subjectCode} • {p.subject?.name || p.subjectName}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">
                        {formatClassLabel(p.className)} - {p.section}
                      </td>
                      <td className="py-2.5 px-3 font-mono">{p.academicYear}</td>
                      <td className="py-2.5 px-3">{p.teacher?.fullName || 'Unassigned'}</td>
                      <td className="py-2.5 px-3 font-mono">
                        {p.completedChapters || 0} / {p.totalChapters || 0}
                      </td>
                      <td className="py-2.5 px-3 font-bold">{p.completionPercentage || 0}%</td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => openPlanManager(p, 'chapters')}
                          className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 text-[10.5px] font-bold"
                        >
                          Open Tracker
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ACADEMIC YEAR CONFIGURATION */}
      {subTab === 'years' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Academic Year Configuration</h3>
              <p className="text-brand-dark/60">
                Create academic sessions, configure start/end dates, and designate the current school academic year.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewYearModal}
              className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Academic Year</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {academicYears.map((yr) => (
              <div
                key={yr._id}
                className={`rounded-2xl border p-4 space-y-3 ${
                  yr.isCurrent
                    ? 'bg-emerald-50/70 border-emerald-300'
                    : 'bg-surface-tint border-black/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-base">{yr.name}</div>
                    <div className="font-mono text-[10.5px] text-brand-dark/60 mt-0.5">
                      {yr.startDate ? String(yr.startDate).slice(0, 10) : '—'} to{' '}
                      {yr.endDate ? String(yr.endDate).slice(0, 10) : '—'}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-bold ${
                      yr.isCurrent
                        ? 'bg-emerald-600 text-white'
                        : yr.status === 'COMPLETED'
                        ? 'bg-neutral-200 text-neutral-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {yr.isCurrent ? 'CURRENT' : yr.status}
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEditYearModal(yr)}
                    className="flex-1 rounded-full bg-surface-card border border-black/10 py-1.5 font-bold"
                  >
                    Edit Dates
                  </button>
                  {!yr.isCurrent && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSetCurrentYear(yr)}
                      className="flex-1 rounded-full bg-brand-dark text-white py-1.5 font-bold disabled:opacity-60"
                    >
                      Set as Current
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: SUB SUPER ADMIN SYLLABUS DELAYS & CLASS PROGRESS SUPERVISION */}
      {subTab === 'delays' && isExecutiveSupervisor && (
        <div className="space-y-4 text-xs">
          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">Syllabus Delays &amp; Class-Wise Academic Progress</h3>
                <p className="text-xs text-brand-dark/60">
                  Executive monitoring of overdue chapters, class-wise completion progress, and academic-year schedule alignment
                </p>
              </div>
              <button
                type="button"
                onClick={loadSyllabusOversight}
                disabled={oversightLoading}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${oversightLoading ? 'animate-spin' : ''}`} />
                <span>{oversightLoading ? 'Refreshing...' : 'Refresh Delays'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { label: 'ACTIVE SUBJECTS', val: oversight?.overallSummary?.activeSubjects ?? subjects.length },
                { label: 'SYLLABUS PLANS', val: oversight?.overallSummary?.totalPlans ?? plans.length },
                { label: 'AVG COMPLETION', val: `${oversight?.overallSummary?.averageCompletion ?? 0}%` },
                { label: 'CHAPTERS DONE', val: `${oversight?.overallSummary?.completedChapters ?? 0}/${oversight?.overallSummary?.totalChapters ?? 0}` },
                { label: 'DELAYED CHAPTERS', val: oversight?.overallSummary?.delayedChaptersCount ?? 0 },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl bg-surface-tint border border-black/5 p-4">
                  <div className="font-mono text-[10px] uppercase text-brand-dark/55">{k.label}</div>
                  <div className="text-xl font-bold font-mono mt-1">{k.val}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-700" />
                  <span>Overdue / Delayed Syllabus Chapters</span>
                </h4>
                <span className="font-mono text-[10px] text-brand-dark/55">
                  Target date passed &amp; incomplete
                </span>
              </div>
              {(!oversight?.delayedChapters || oversight.delayedChapters.length === 0) ? (
                <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
                  No delayed syllabus chapters detected for the selected academic year.
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {oversight.delayedChapters.map((d, idx) => (
                    <div
                      key={`${d.planId}-${d.chapterNumber}-${idx}`}
                      className="rounded-2xl bg-amber-50/70 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold">
                          Ch {d.chapterNumber}: {d.chapterTitle} • {d.subjectName}
                        </div>
                        <div className="text-[11px] text-brand-dark/65">
                          {formatClassLabel(d.className)}-{d.section} • Teacher: {d.teacherName} • Target:{' '}
                          {d.targetDate ? String(d.targetDate).slice(0, 10) : '—'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                          {d.daysDelayed}d overdue
                        </span>
                        <div className="font-mono text-[10px] text-brand-dark/55 mt-0.5">
                          {d.completionPercentage}% complete
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-3">
              <h4 className="text-sm font-bold">Class-Wise Academic Progress</h4>
              {(!oversight?.classWiseProgress || oversight.classWiseProgress.length === 0) ? (
                <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
                  No class-wise syllabus plans found yet.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {oversight.classWiseProgress.map((row) => (
                    <div key={row.className} className="rounded-2xl bg-surface-tint p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{formatClassLabel(row.className)}</span>
                        <span className="font-mono text-[10.5px] font-bold text-brand-accent">
                          {row.averageCompletion}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-black/10 overflow-hidden">
                        <div
                          className="h-full bg-brand-dark rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, row.averageCompletion))}%` }}
                        />
                      </div>
                      <div className="font-mono text-[10px] text-brand-dark/60 flex justify-between">
                        <span>{row.completedChapters}/{row.totalChapters} chapters • {row.plansCount} plans</span>
                        <span>{row.delayedChapters > 0 ? `${row.delayedChapters} delayed` : 'On track'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT SUBJECT */}
      <BottomSheetModal
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        title={editingSubject ? 'Edit Academic Subject' : 'Add New Subject'}
      >
        <form onSubmit={handleSaveSubject} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              value={subjectForm.code}
              onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value.toUpperCase() })}
              placeholder="Subject Code (e.g. MAT-104) *"
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 font-mono outline-none"
            />
            <MinimalSelect
              value={subjectForm.type}
              onChange={(v) => setSubjectForm({ ...subjectForm, type: v })}
              label="Type"
              options={SUBJECT_TYPES.map((t) => ({ value: t, label: t }))}
            />
          </div>
          <input
            required
            value={subjectForm.name}
            onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
            placeholder="Subject Name (e.g. Mathematics) *"
            className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              value={subjectForm.department}
              onChange={(e) => setSubjectForm({ ...subjectForm, department: e.target.value })}
              placeholder="Department"
              className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={subjectForm.weeklyPeriods}
              onChange={(e) => setSubjectForm({ ...subjectForm, weeklyPeriods: e.target.value })}
              placeholder="Periods/Wk"
              className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-mono outline-none"
            />
            <input
              type="number"
              min={10}
              max={200}
              value={subjectForm.maxMarks}
              onChange={(e) => setSubjectForm({ ...subjectForm, maxMarks: e.target.value })}
              placeholder="Max Marks"
              className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-mono outline-none"
            />
          </div>
          <input
            value={subjectForm.textbook}
            onChange={(e) => setSubjectForm({ ...subjectForm, textbook: e.target.value })}
            placeholder="Prescribed Textbook / Edition (optional)"
            className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
          />
          <div>
            <div className="font-mono text-[10px] uppercase text-brand-dark/55 mb-1.5">
              Applicable Classes
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CLASS_OPTIONS.map((c) => {
                const k = normalizeClassForApi(c.value);
                const selected = subjectForm.applicableClasses.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleApplicableClass(k)}
                    className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold border ${
                      selected
                        ? 'bg-brand-dark text-white border-brand-dark'
                        : 'bg-surface-tint border-black/10 text-brand-dark/70'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold hover:bg-navy-hover disabled:opacity-60"
          >
            {saving ? 'Saving Subject...' : editingSubject ? 'Save Subject Updates' : 'Create Subject'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: ALLOCATE SUBJECT & TEACHER TO CLASS */}
      <BottomSheetModal
        open={allocModalOpen}
        onClose={() => setAllocModalOpen(false)}
        title="Allocate Subject & Teacher by Class"
      >
        <form onSubmit={handleSaveAllocation} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <div>
            <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
              Subject *
            </label>
            <select
              required
              value={allocForm.subjectId}
              onChange={(e) => setAllocForm({ ...allocForm, subjectId: e.target.value })}
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            >
              <option value="">— Select Subject —</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.code} — {s.name} ({s.type})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Class *
              </label>
              <MinimalSelect
                value={formatClassLabel(allocForm.className)}
                onChange={(v) => setAllocForm({ ...allocForm, className: normalizeClassForApi(v) })}
                label="Class"
                options={CLASS_OPTIONS}
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Section *
              </label>
              <MinimalSelect
                value={allocForm.section}
                onChange={(v) => setAllocForm({ ...allocForm, section: v })}
                label="Section"
                options={SECTION_CHOICES.map((s) => ({
                  value: s,
                  label: s === 'ALL' ? 'All Sections' : `Section ${s}`,
                }))}
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Periods / Wk
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={allocForm.weeklyPeriods}
                onChange={(e) => setAllocForm({ ...allocForm, weeklyPeriods: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2.5 font-mono outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Academic Year
              </label>
              <select
                value={allocForm.academicYear}
                onChange={(e) => setAllocForm({ ...allocForm, academicYear: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2.5 outline-none"
              >
                {academicYears.map((y) => (
                  <option key={y._id || y.name} value={y.name}>
                    {y.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Syllabus Version
              </label>
              <input
                value={allocForm.syllabusVersion}
                onChange={(e) => setAllocForm({ ...allocForm, syllabusVersion: e.target.value })}
                placeholder="v1.0"
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2.5 font-mono outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
              Assign Subject Teacher
            </label>
            <select
              value={allocForm.teacherId}
              onChange={(e) => setAllocForm({ ...allocForm, teacherId: e.target.value })}
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            >
              <option value="">— Unassigned (Assign Later) —</option>
              {safeTeachers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.fullName} ({t.employeeId || 'EMP'}) — {t.specialization || t.department || 'Faculty'}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold hover:bg-navy-hover disabled:opacity-60"
          >
            {saving ? 'Saving Allocation...' : 'Save Subject Allocation & Plan'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: CHAPTERS & SYLLABUS UPLOADS MANAGER */}
      <BottomSheetModal
        open={Boolean(activePlan)}
        onClose={() => setActivePlan(null)}
        title={
          activePlan
            ? `${activePlan.subject?.code || activePlan.subjectCode} • ${activePlan.subject?.name || activePlan.subjectName}`
            : 'Syllabus Manager'
        }
        subtitle={
          activePlan
            ? `${formatClassLabel(activePlan.className)} Section ${activePlan.section} • AY ${activePlan.academicYear} • ${activePlan.completionPercentage || 0}% Complete`
            : ''
        }
      >
        {activePlan && (
          <div className="space-y-3 text-xs">
            {modalError ? (
              <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
                {modalError}
              </div>
            ) : null}

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setPlanTab('chapters')}
                className={`rounded-full px-3.5 py-1.5 font-bold ${
                  planTab === 'chapters' ? 'bg-brand-dark text-white' : 'bg-surface-tint border border-black/10'
                }`}
              >
                Chapters ({activePlan.chapters?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setPlanTab('uploads')}
                className={`rounded-full px-3.5 py-1.5 font-bold ${
                  planTab === 'uploads' ? 'bg-brand-dark text-white' : 'bg-surface-tint border border-black/10'
                }`}
              >
                Syllabus Uploads ({activePlan.documents?.length || 0})
              </button>
            </div>

            {planTab === 'chapters' && (
              <div className="space-y-3">
                <form onSubmit={handleSaveChapter} className="rounded-2xl bg-surface-tint border border-black/10 p-3 space-y-2">
                  <div className="font-bold">
                    {editingChapterId ? 'Edit Chapter' : 'Add New Chapter / Unit'}
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <input
                      type="number"
                      min={1}
                      value={chapterForm.chapterNumber}
                      onChange={(e) => setChapterForm({ ...chapterForm, chapterNumber: e.target.value })}
                      placeholder="Ch #"
                      className="rounded-full bg-surface-card border border-black/10 px-3 py-2 font-mono outline-none"
                    />
                    <input
                      required
                      value={chapterForm.title}
                      onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })}
                      placeholder="Chapter Title *"
                      className="col-span-3 rounded-full bg-surface-card border border-black/10 px-3 py-2 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      min={1}
                      value={chapterForm.plannedPeriods}
                      onChange={(e) => setChapterForm({ ...chapterForm, plannedPeriods: e.target.value })}
                      placeholder="Periods"
                      className="rounded-full bg-surface-card border border-black/10 px-3 py-2 font-mono outline-none"
                    />
                    <input
                      type="date"
                      value={chapterForm.targetDate}
                      onChange={(e) => setChapterForm({ ...chapterForm, targetDate: e.target.value })}
                      className="rounded-full bg-surface-card border border-black/10 px-3 py-2 outline-none"
                    />
                    <select
                      value={chapterForm.status}
                      onChange={(e) => setChapterForm({ ...chapterForm, status: e.target.value })}
                      className="rounded-full bg-surface-card border border-black/10 px-3 py-2 outline-none"
                    >
                      <option value="NOT_STARTED">Not Started</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </div>
                  <input
                    value={chapterForm.topics}
                    onChange={(e) => setChapterForm({ ...chapterForm, topics: e.target.value })}
                    placeholder="Key Topics (comma-separated)"
                    className="w-full rounded-full bg-surface-card border border-black/10 px-3 py-2 outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 rounded-full bg-brand-dark text-white py-2 font-bold disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : editingChapterId ? 'Update Chapter' : 'Add Chapter'}
                    </button>
                    {editingChapterId && (
                      <button
                        type="button"
                        onClick={() => setEditingChapterId(null)}
                        className="rounded-full bg-surface-card border border-black/10 px-4 py-2 font-bold"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="max-h-60 overflow-y-auto space-y-1.5">
                  {(activePlan.chapters || []).length === 0 ? (
                    <div className="py-6 text-center text-brand-dark/55">
                      No chapters added yet. Add units above to track completion.
                    </div>
                  ) : (
                    (activePlan.chapters || []).map((ch) => (
                      <div
                        key={ch._id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-surface-tint border border-black/5 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">
                            Ch {ch.chapterNumber}: {ch.title}
                          </div>
                          <div className="font-mono text-[10px] text-brand-dark/55">
                            {ch.plannedPeriods} Periods • {ch.completionPercentage || 0}%
                            {ch.topics?.length ? ` • ${ch.topics.join(', ')}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCycleChapterStatus(ch)}
                            className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold ${
                              ch.status === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ch.status === 'IN_PROGRESS'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-neutral-200 text-neutral-700'
                            }`}
                          >
                            {ch.status === 'COMPLETED'
                              ? 'Completed'
                              : ch.status === 'IN_PROGRESS'
                              ? 'In Progress'
                              : 'Not Started'}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditChapter(ch)}
                            className="w-7 h-7 rounded-full bg-surface-card border border-black/10 flex items-center justify-center"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteChapter(ch._id)}
                            className="w-7 h-7 rounded-full bg-surface-card border border-red-200 text-red-600 flex items-center justify-center"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {planTab === 'uploads' && (
              <div className="space-y-3">
                <form onSubmit={handleUploadSyllabusDoc} className="rounded-2xl bg-surface-tint border border-black/10 p-3 space-y-2">
                  <div className="font-bold">Upload Syllabus Document (PDF / Doc / URL)</div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      required
                      value={docForm.title}
                      onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                      placeholder="Document Title *"
                      className="col-span-2 rounded-full bg-surface-card border border-black/10 px-3 py-2 outline-none"
                    />
                    <input
                      value={docForm.version}
                      onChange={(e) => setDocForm({ ...docForm, version: e.target.value })}
                      placeholder="Version (v1.0)"
                      className="rounded-full bg-surface-card border border-black/10 px-3 py-2 font-mono outline-none"
                    />
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.csv,.txt,.png,.jpg"
                    onChange={handleSyllabusFilePick}
                    className="w-full text-[11px]"
                  />
                  <input
                    value={docForm.fileUrl}
                    onChange={(e) => setDocForm({ ...docForm, fileUrl: e.target.value })}
                    placeholder="Or paste Syllabus PDF / Document URL (optional if file picked)"
                    className="w-full rounded-full bg-surface-card border border-black/10 px-3 py-2 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-full bg-brand-dark text-white py-2 font-bold disabled:opacity-60"
                  >
                    {saving ? 'Uploading...' : 'Attach Syllabus Document'}
                  </button>
                </form>

                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {(activePlan.documents || []).length === 0 ? (
                    <div className="py-6 text-center text-brand-dark/55">
                      No syllabus documents uploaded yet.
                    </div>
                  ) : (
                    (activePlan.documents || []).map((d) => (
                      <div
                        key={d._id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-surface-tint border border-black/5 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">
                            {d.title}{' '}
                            <span className="font-mono text-[10px] text-brand-accent">({d.version || 'v1.0'})</span>
                          </div>
                          <div className="font-mono text-[10px] text-brand-dark/55 truncate">
                            {d.fileName || d.fileUrl}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {d.fileUrl && (
                            <a
                              href={d.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-full bg-surface-card border border-black/10 px-2.5 py-1 font-bold"
                            >
                              Open
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(d._id)}
                            className="w-7 h-7 rounded-full bg-surface-card border border-red-200 text-red-600 flex items-center justify-center"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </BottomSheetModal>

      {/* MODAL: ADD / EDIT ACADEMIC YEAR */}
      <BottomSheetModal
        open={yearModalOpen}
        onClose={() => setYearModalOpen(false)}
        title={editingYear ? 'Edit Academic Year' : 'Add Academic Year'}
      >
        <form onSubmit={handleSaveYear} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <input
            required
            value={yearForm.name}
            onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
            placeholder="Academic Year Name (e.g. 2027-2028) *"
            className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 font-mono outline-none"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Start Date *
              </label>
              <input
                required
                type="date"
                value={yearForm.startDate}
                onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                End Date *
              </label>
              <input
                required
                type="date"
                value={yearForm.endDate}
                onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              />
            </div>
          </div>
          <select
            value={yearForm.status}
            onChange={(e) => setYearForm({ ...yearForm, status: e.target.value })}
            className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
          >
            <option value="ACTIVE">ACTIVE</option>
            <option value="UPCOMING">UPCOMING</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60"
          >
            {saving ? 'Saving Academic Year...' : editingYear ? 'Save Changes' : 'Create Academic Year'}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
}
