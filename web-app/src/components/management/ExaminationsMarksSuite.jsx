import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileCheck2,
  Globe,
  Lock,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import MinimalSelect from '../MinimalSelect';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const EXAM_CATEGORIES = [
  { value: 'FORMATIVE_1', label: 'FA-1 (Formative Assessment 1)', category: 'Formative Assessment' },
  { value: 'FORMATIVE_2', label: 'FA-2 (Formative Assessment 2)', category: 'Formative Assessment' },
  { value: 'FORMATIVE_3', label: 'FA-3 (Formative Assessment 3)', category: 'Formative Assessment' },
  { value: 'FORMATIVE_4', label: 'FA-4 (Formative Assessment 4)', category: 'Formative Assessment' },
  { value: 'SUMMATIVE_1', label: 'SA-1 (Summative Assessment 1)', category: 'Summative Assessment' },
  { value: 'SUMMATIVE_2', label: 'SA-2 (Summative / Annual)', category: 'Summative Assessment' },
  { value: 'UNIT_TEST', label: 'Unit Test', category: 'Unit Assessment' },
  { value: 'MID_TERM', label: 'Mid-Term Exam', category: 'Term Examination' },
  { value: 'HALF_YEARLY', label: 'Half-Yearly Exam', category: 'Term Examination' },
  { value: 'PRE_FINAL', label: 'Pre-Final / Model Board', category: 'Board Prep' },
  { value: 'ANNUAL', label: 'Annual Final Examination', category: 'Final Examination' },
  { value: 'OTHER', label: 'Other Assessment', category: 'Custom' },
];

const ALWAYS_PUBLISH_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
]);

export default function ExaminationsMarksSuite({
  user,
  myPermissions = null,
  exams: propExams = [],
  students = [],
  subjects = [],
  academicYears = [],
  onReload,
}) {
  const [subTab, setSubTab] = useState('cycles'); // 'cycles' | 'schedules' | 'marks' | 'verify' | 'results' | 'previous'
  const [exams, setExams] = useState(Array.isArray(propExams) ? propExams : []);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');

  // Permission check for Result Publication (Vice Principal must be explicitly authorised)
  const userRole = String(user?.role || '').toUpperCase();
  const hasPublishPermission =
    ALWAYS_PUBLISH_ROLES.has(userRole) ||
    Boolean(user?.permissions?.canPublishResults) ||
    Boolean(myPermissions?.modules?.examinations?.publish);

  // Selected Class/Section/Subject across tabs
  const [selClass, setSelClass] = useState('Class 10');
  const [selSection, setSelSection] = useState('A');
  const [selSubject, setSelSubject] = useState('Mathematics');

  // Schedules state
  const [schedules, setSchedules] = useState([]);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    class: 'Class 10',
    section: 'ALL',
    subject: 'Mathematics',
    examDate: new Date().toISOString().slice(0, 10),
    startTime: '09:30 AM',
    endTime: '12:30 PM',
    roomNumber: 'Exam Hall 1',
    maxMarks: 100,
    passMarks: 35,
    syllabus: '',
  });

  // Create / Edit Exam Modal
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [examForm, setExamForm] = useState({
    name: '',
    examType: 'FORMATIVE_1',
    weightage: 100,
    academicYear: '2026-2027',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    timings: '09:30 AM – 12:30 PM',
    description: '',
    classes: ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  });

  // Class-wise Exam Setup Modal
  const [setupTargetExam, setSetupTargetExam] = useState(null);
  const [setupClasses, setSetupClasses] = useState([]);
  const [setupMaxMarks, setSetupMaxMarks] = useState(100);
  const [setupPassMarks, setSetupPassMarks] = useState(35);

  // Subject-wise Marks Entry State
  const [marksSheet, setMarksSheet] = useState({ maxMarks: 100, passMarks: 35, students: [] });
  const [marksInputs, setMarksInputs] = useState({});
  const [absentMap, setAbsentMap] = useState({});
  const [remarksMap, setRemarksMap] = useState({});
  const [loadingSheet, setLoadingSheet] = useState(false);

  // Verification & Results Dossier State
  const [dossier, setDossier] = useState([]);
  const [calcResult, setCalcResult] = useState(null);
  const [verifyRemarks, setVerifyRemarks] = useState('');

  // Report Card Preview Modal State
  const [generatedReportCards, setGeneratedReportCards] = useState([]);
  const [previewReportCard, setPreviewReportCard] = useState(null);

  // Previous Examinations Archive State
  const [archiveExams, setArchiveExams] = useState([]);

  const [banner, setBanner] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    setExams(Array.isArray(propExams) ? propExams : []);
  }, [propExams]);

  useEffect(() => {
    if (!selectedExamId && exams.length > 0) {
      setSelectedExamId(exams[0]._id);
    }
  }, [exams, selectedExamId]);

  const selectedExam = useMemo(
    () => exams.find((e) => e._id === selectedExamId) || exams[0] || null,
    [exams, selectedExamId]
  );

  const safeSubjects = Array.isArray(subjects) ? subjects : [];
  const subjectChoices = useMemo(() => {
    const names = new Set([
      'Mathematics',
      'English',
      'Telugu',
      'Hindi',
      'General Science',
      'Physical Science',
      'Biological Science',
      'Social Studies',
      'Computer Science',
    ]);
    for (const s of safeSubjects) {
      if (s.name) names.add(s.name);
    }
    return Array.from(names);
  }, [safeSubjects]);

  async function refreshExamsList() {
    try {
      const res = await api.getExams();
      const list = res?.data?.exams || res?.exams || [];
      if (Array.isArray(list)) {
        setExams(list);
        if (!selectedExamId && list[0]?._id) setSelectedExamId(list[0]._id);
      }
    } catch {}
  }

  async function loadSchedules() {
    if (!selectedExam?._id) return;
    try {
      const res = await api.getExamSchedule(selectedExam._id, 'ALL');
      const list = res?.data?.schedules || res?.schedules || [];
      setSchedules(Array.isArray(list) ? list : []);
    } catch {}
  }

  async function loadSubjectMarksSheet() {
    if (!selectedExam?._id) return;
    setLoadingSheet(true);
    try {
      const res = await api.getSubjectMarksSheet(
        selectedExam._id,
        normalizeClassForApi(selClass),
        selSection,
        selSubject
      );
      const d = res?.data || res;
      const list = Array.isArray(d?.students) ? d.students : [];
      setMarksSheet({
        maxMarks: d?.maxMarks || 100,
        passMarks: d?.passMarks || 35,
        students: list,
      });
      const nextMarks = {};
      const nextAbs = {};
      const nextRem = {};
      for (const s of list) {
        nextMarks[s.studentId] = s.marksObtained !== '' && s.marksObtained !== undefined ? String(s.marksObtained) : '';
        nextAbs[s.studentId] = Boolean(s.isAbsent);
        nextRem[s.studentId] = s.remarks || '';
      }
      setMarksInputs(nextMarks);
      setAbsentMap(nextAbs);
      setRemarksMap(nextRem);
    } catch {} finally {
      setLoadingSheet(false);
    }
  }

  async function loadClassDossier() {
    if (!selectedExam?._id) return;
    try {
      const res = await api.getExamClassDossier(
        selectedExam._id,
        normalizeClassForApi(selClass),
        selSection
      );
      const list = res?.data?.marks || res?.marks || [];
      setDossier(Array.isArray(list) ? list : []);
    } catch {}
  }

  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [corrForm, setCorrForm] = useState({
    studentId: '',
    subject: 'Mathematics',
    currentValue: '',
    requestedValue: '',
    reason: '',
  });
  const [corrSaving, setCorrSaving] = useState(false);

  async function loadCorrectionRequests() {
    try {
      const res = await api.getExamCorrectionRequests();
      const rows = res?.data?.requests || res?.requests || [];
      setCorrectionRequests(Array.isArray(rows) ? rows : []);
    } catch {
      setCorrectionRequests([]);
    }
  }

  async function handleLogCorrection(e) {
    e.preventDefault();
    if (!corrForm.studentId || !corrForm.requestedValue || !corrForm.reason) return;
    setCorrSaving(true);
    try {
      await api.createExamCorrectionRequest({
        ...corrForm,
        examName: selectedExam?.name || 'Examination Marks',
      });
      setCorrForm({ studentId: '', subject: 'Mathematics', currentValue: '', requestedValue: '', reason: '' });
      await loadCorrectionRequests();
    } finally {
      setCorrSaving(false);
    }
  }

  async function handleDecideCorrection(id, decision) {
    setCorrSaving(true);
    try {
      await api.decideExamCorrectionRequest(id, {
        decision,
        remarks: `${decision} in Examinations & Results`,
      });
      await loadCorrectionRequests();
    } finally {
      setCorrSaving(false);
    }
  }

  async function loadArchiveExams() {
    try {
      const q = new URLSearchParams();
      if (yearFilter !== 'ALL') q.set('academicYear', yearFilter);
      if (categoryFilter !== 'ALL') q.set('examType', categoryFilter);
      const res = await api.getPreviousExamsArchive(q.toString());
      const list = res?.data?.exams || res?.exams || [];
      setArchiveExams(Array.isArray(list) ? list : []);
    } catch {}
  }

  useEffect(() => {
    if (subTab === 'schedules') loadSchedules();
    if (subTab === 'marks') loadSubjectMarksSheet();
    if (subTab === 'verify' || subTab === 'results') loadClassDossier();
    if (subTab === 'previous') loadArchiveExams();
    if (subTab === 'corrections') loadCorrectionRequests();
  }, [subTab, selectedExam?._id, selClass, selSection, selSubject, yearFilter, categoryFilter]);

  const filteredExams = useMemo(() => {
    return exams.filter((ex) => {
      if (categoryFilter !== 'ALL' && ex.examType !== categoryFilter) return false;
      if (yearFilter !== 'ALL' && ex.academicYear !== yearFilter) return false;
      return true;
    });
  }, [exams, categoryFilter, yearFilter]);

  // Handlers
  function openNewExamModal() {
    setModalError('');
    setEditingExam(null);
    const curYr = academicYears.find((y) => y.isCurrent)?.name || '2026-2027';
    setExamForm({
      name: '',
      examType: 'FORMATIVE_1',
      weightage: 100,
      academicYear: curYr,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      timings: '09:30 AM – 12:30 PM',
      description: '',
      classes: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
    });
    setExamModalOpen(true);
  }

  function openEditExamModal(ex) {
    setModalError('');
    setEditingExam(ex);
    setExamForm({
      name: ex.name || '',
      examType: ex.examType || 'UNIT_TEST',
      weightage: Number(ex.weightage) || 100,
      academicYear: ex.academicYear || '2026-2027',
      startDate: ex.startDate ? String(ex.startDate).slice(0, 10) : '',
      endDate: ex.endDate ? String(ex.endDate).slice(0, 10) : '',
      timings: ex.timings || '09:30 AM – 12:30 PM',
      description: ex.description || '',
      classes: Array.isArray(ex.classes) ? ex.classes : [],
    });
    setExamModalOpen(true);
  }

  async function handleSaveExam(e) {
    e.preventDefault();
    setModalError('');
    setSaving(true);
    try {
      const catMeta = EXAM_CATEGORIES.find((c) => c.value === examForm.examType);
      const payload = {
        ...examForm,
        category: catMeta?.category || 'Term Examination',
        weightage: Number(examForm.weightage) || 100,
      };
      if (editingExam?._id) {
        await api.updateExam(editingExam._id, payload);
        setBanner({ type: 'success', text: `Updated examination '${payload.name}'.` });
      } else {
        const res = await api.createExam(payload);
        const created = res?.data?.exam || res?.exam;
        if (created?._id) setSelectedExamId(created._id);
        setBanner({ type: 'success', text: `Created examination '${payload.name}'.` });
      }
      setExamModalOpen(false);
      await refreshExamsList();
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not save examination.');
    } finally {
      setSaving(false);
    }
  }

  function openClassSetupModal(ex) {
    setModalError('');
    setSetupTargetExam(ex);
    setSetupClasses(Array.isArray(ex.classes) ? ex.classes.map((c) => normalizeClassForApi(c)) : []);
    const firstCfg = ex.classConfigs?.[0];
    setSetupMaxMarks(firstCfg?.maxMarks || 100);
    setSetupPassMarks(firstCfg?.passMarks || 35);
  }

  function toggleSetupClass(raw) {
    const k = normalizeClassForApi(raw);
    setSetupClasses((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  }

  async function handleSaveClassSetup(e) {
    e.preventDefault();
    if (!setupTargetExam?._id) return;
    setSaving(true);
    try {
      const classConfigs = setupClasses.map((cls) => ({
        className: cls,
        section: 'ALL',
        maxMarks: Number(setupMaxMarks) || 100,
        passMarks: Number(setupPassMarks) || 35,
      }));
      await api.updateExamClassSetup(setupTargetExam._id, {
        classes: setupClasses,
        classConfigs,
      });
      setBanner({
        type: 'success',
        text: `Updated class-wise setup for ${setupTargetExam.name} (${setupClasses.length} grades).`,
      });
      setSetupTargetExam(null);
      await refreshExamsList();
      onReload?.();
    } catch (err) {
      setModalError(err.message || 'Could not save class-wise setup.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSchedule(e) {
    e.preventDefault();
    if (!selectedExam?._id) return;
    setModalError('');
    setSaving(true);
    try {
      await api.createExamSchedule(selectedExam._id, {
        ...scheduleForm,
        class: normalizeClassForApi(scheduleForm.class),
        maxMarks: Number(scheduleForm.maxMarks) || 100,
        passMarks: Number(scheduleForm.passMarks) || 35,
      });
      setBanner({
        type: 'success',
        text: `Scheduled ${scheduleForm.subject} (${scheduleForm.class}) for ${selectedExam.name}.`,
      });
      setScheduleModalOpen(false);
      await loadSchedules();
    } catch (err) {
      setModalError(err.message || 'Could not save examination schedule.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSubjectMarks(e) {
    e.preventDefault();
    if (!selectedExam?._id || marksSheet.students.length === 0) return;
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const marksPayload = marksSheet.students.map((s) => {
        const isAbs = Boolean(absentMap[s.studentId]);
        const rawNum = marksInputs[s.studentId];
        return {
          studentId: s.studentId,
          marksObtained: isAbs ? 0 : Number(rawNum || 0),
          isAbsent: isAbs,
          remarks: remarksMap[s.studentId] || '',
        };
      });
      await api.enterExamMarks(selectedExam._id, {
        class: normalizeClassForApi(selClass),
        section: selSection,
        subject: selSubject,
        marks: marksPayload,
      });
      setBanner({
        type: 'success',
        text: `Saved ${selSubject} marks for ${selClass} Section ${selSection} (${marksPayload.length} students).`,
      });
      await loadSubjectMarksSheet();
      await loadClassDossier();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save subject marks.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleVerifyClassMarks(decision) {
    if (!selectedExam?._id) return;
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.verifyExamMarks(selectedExam._id, {
        className: normalizeClassForApi(selClass),
        section: selSection,
        decision,
        remarks: verifyRemarks,
      });
      setBanner({
        type: 'success',
        text: res?.message || `Marks marked ${decision}.`,
      });
      await loadClassDossier();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not verify marks.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleCalculateResults() {
    if (!selectedExam?._id) return;
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.calculateExamResults(
        selectedExam._id,
        normalizeClassForApi(selClass),
        selSection
      );
      setCalcResult(res?.data || res);
      setBanner({
        type: 'success',
        text: `Calculated class results and student rankings for ${selClass} Section ${selSection}.`,
      });
      await loadClassDossier();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not calculate results.' });
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishToggle(exam, nextPublish) {
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      await api.publishExam(exam._id, nextPublish);
      setBanner({
        type: 'success',
        text: nextPublish
          ? `Results for '${exam.name}' published cleanly.`
          : `'${exam.name}' results reverted to unpublished Draft.`,
      });
      await refreshExamsList();
      await loadClassDossier();
      onReload?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Result publication denied or failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateReportCards(targetStudentId = null) {
    if (!selectedExam?._id) return;
    setSaving(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.generateExamReportCards(selectedExam._id, {
        className: normalizeClassForApi(selClass),
        section: selSection,
        ...(targetStudentId ? { studentId: targetStudentId } : {}),
      });
      const list = res?.data?.reportCards || res?.reportCards || [];
      setGeneratedReportCards(list);
      if (list[0]) setPreviewReportCard(list[0]);
      setBanner({
        type: 'success',
        text: `Generated ${list.length} Report Card(s) for ${selectedExam.name}.`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not generate report cards.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header + Selector Bar */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                Examinations, Marks &amp; Report Cards
              </h2>
              {hasPublishPermission ? (
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Publish Permitted</span>
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-800 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Publish Requires Permission</span>
                </span>
              )}
            </div>
            <p className="text-xs text-brand-dark/65 mt-0.5">
              Configure exam categories &amp; class setup, build datesheet schedules, enter &amp; verify subject marks, publish permitted results, generate report cards, and browse past exams.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedExam?._id || ''}
              onChange={(e) => setSelectedExamId(e.target.value)}
              aria-label="Active Examination Cycle"
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-semibold outline-none max-w-[260px]"
            >
              {exams.length === 0 ? (
                <option value="">No Exam Cycles Yet</option>
              ) : (
                exams.map((ex) => (
                  <option key={ex._id} value={ex._id}>
                    {ex.name} ({ex.academicYear}) {ex.isPublished ? '• Published' : '• Draft'}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={openNewExamModal}
              className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-navy-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Examination</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'cycles', label: 'Categories & Class Setup', icon: Settings },
            { key: 'schedules', label: 'Exam Schedules', icon: Calendar },
            { key: 'marks', label: 'Subject Marks Entry', icon: Edit3 },
            { key: 'verify', label: 'Marks Verification', icon: ClipboardCheck },
            { key: 'results', label: 'Results, Publication & Report Cards', icon: Award },
            { key: 'corrections', label: 'Result Correction Requests', icon: FileCheck2 },
            { key: 'previous', label: 'Previous Exam Records', icon: Archive },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSubTab(t.key)}
                className={`rounded-full px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 transition ${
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

      {/* TAB 1: CATEGORIES & CLASS-WISE EXAMINATION SETUP */}
      {subTab === 'cycles' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Examination Categories &amp; Class-Wise Setup</h3>
              <p className="text-brand-dark/60">
                Manage FA/SA/Unit/Annual examination cycles and configure eligible grades, max marks, and passing thresholds.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-semibold outline-none"
              >
                <option value="ALL">All Categories</option>
                {EXAM_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 font-semibold outline-none"
              >
                <option value="ALL">All Academic Years</option>
                {(academicYears.length > 0 ? academicYears : [{ name: '2026-2027' }, { name: '2025-2026' }]).map((y) => (
                  <option key={y.name} value={y.name}>
                    AY {y.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredExams.length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              No examination cycles created yet. Click "Create Examination" to begin.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredExams.map((ex) => (
                <div
                  key={ex._id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    ex._id === selectedExam?._id
                      ? 'bg-surface-tint border-brand-dark/40'
                      : 'bg-surface-tint border-black/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-extrabold text-sm">{ex.name}</span>
                        <span className="rounded-full bg-surface-card border border-black/10 px-2 py-0.5 font-mono text-[9.5px] font-bold">
                          {ex.examType}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                            ex.isPublished
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ex.isPublished ? 'PUBLISHED' : ex.status || 'UPCOMING'}
                        </span>
                      </div>
                      <div className="font-mono text-[10.5px] text-brand-dark/60 mt-1">
                        AY {ex.academicYear} •{' '}
                        {ex.startDate ? String(ex.startDate).slice(0, 10) : ''} to{' '}
                        {ex.endDate ? String(ex.endDate).slice(0, 10) : ''} • Weightage: {ex.weightage || 100}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditExamModal(ex)}
                      className="w-7 h-7 rounded-full bg-surface-card border border-black/10 flex items-center justify-center"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="rounded-xl bg-surface-card border border-black/5 px-3 py-2 text-[11px]">
                    <span className="font-mono text-[10px] uppercase text-brand-dark/50">Classes Setup: </span>
                    {ex.classes?.length ? ex.classes.map((c) => formatClassLabel(c)).join(', ') : 'All Classes (Unrestricted)'}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openClassSetupModal(ex)}
                      className="rounded-full bg-surface-card border border-black/10 px-3 py-1.5 font-bold"
                    >
                      Class-Wise Setup
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExamId(ex._id);
                        setSubTab('schedules');
                      }}
                      className="rounded-full bg-surface-card border border-black/10 px-3 py-1.5 font-bold"
                    >
                      Datesheet
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExamId(ex._id);
                        setSubTab('marks');
                      }}
                      className="rounded-full bg-brand-dark text-white px-3.5 py-1.5 font-bold"
                    >
                      Marks Entry
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EXAMINATION SCHEDULES */}
      {subTab === 'schedules' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">
                Examination Schedules {selectedExam ? `— ${selectedExam.name}` : ''}
              </h3>
              <p className="text-brand-dark/60">
                Create and manage subject-wise exam dates, session timings, rooms, and marks limits.
              </p>
            </div>
            <button
              type="button"
              disabled={!selectedExam}
              onClick={() => {
                setModalError('');
                setScheduleForm({
                  class: selClass,
                  section: 'ALL',
                  subject: selSubject,
                  examDate: selectedExam?.startDate ? String(selectedExam.startDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
                  startTime: '09:30 AM',
                  endTime: '12:30 PM',
                  roomNumber: 'Exam Hall 1',
                  maxMarks: 100,
                  passMarks: 35,
                  syllabus: '',
                });
                setScheduleModalOpen(true);
              }}
              className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Exam Datesheet Slot</span>
            </button>
          </div>

          {schedules.length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              No subject exam schedules added for {selectedExam?.name || 'this examination'} yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2 pr-3">Date &amp; Time</th>
                    <th className="py-2 px-3">Class</th>
                    <th className="py-2 px-3">Subject</th>
                    <th className="py-2 px-3">Room / Hall</th>
                    <th className="py-2 px-3">Max / Pass</th>
                    <th className="py-2 pl-3">Syllabus Scope</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((sc) => (
                    <tr key={sc._id} className="border-b border-black/5">
                      <td className="py-2.5 pr-3 font-mono">
                        <div className="font-bold">{sc.examDate ? String(sc.examDate).slice(0, 10) : ''}</div>
                        <div className="text-[10px] text-brand-dark/55">
                          {sc.startTime} – {sc.endTime}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {formatClassLabel(sc.class)} ({sc.section || 'ALL'})
                      </td>
                      <td className="py-2.5 px-3 font-bold">{sc.subject}</td>
                      <td className="py-2.5 px-3">{sc.roomNumber}</td>
                      <td className="py-2.5 px-3 font-mono">
                        {sc.maxMarks} / {sc.passMarks}
                      </td>
                      <td className="py-2.5 pl-3 text-brand-dark/70">{sc.syllabus || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SUBJECT-WISE MARKS ENTRY */}
      {subTab === 'marks' && (
        <form
          onSubmit={handleSaveSubjectMarks}
          className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-40">
                <MinimalSelect value={selClass} onChange={setSelClass} label="Class" options={CLASS_OPTIONS} />
              </div>
              <div className="w-28">
                <MinimalSelect
                  value={selSection}
                  onChange={setSelSection}
                  label="Section"
                  options={['A', 'B', 'C', 'D'].map((s) => ({ value: s, label: `Sec ${s}` }))}
                />
              </div>
              <select
                value={selSubject}
                onChange={(e) => setSelSubject(e.target.value)}
                aria-label="Subject"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 font-semibold outline-none"
              >
                {subjectChoices.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-mono text-[10.5px]">
                Max: {marksSheet.maxMarks} • Pass: {marksSheet.passMarks}
              </span>
            </div>

            <button
              type="submit"
              disabled={saving || marksSheet.students.length === 0}
              className="rounded-full bg-brand-dark text-white px-5 py-2.5 font-bold hover:bg-navy-hover disabled:opacity-50"
            >
              {saving ? 'Saving Subject Marks...' : 'Save Subject Marks'}
            </button>
          </div>

          {loadingSheet ? (
            <div className="py-10 text-center text-brand-dark/55">Loading student marks sheet...</div>
          ) : marksSheet.students.length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              No active students found in {selClass} Section {selSection}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 px-3">Adm No</th>
                    <th className="py-2 px-3">Marks (/{marksSheet.maxMarks})</th>
                    <th className="py-2 px-3">Absent</th>
                    <th className="py-2 px-3">Grade</th>
                    <th className="py-2 pl-3">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {marksSheet.students.map((s) => {
                    const isAbs = Boolean(absentMap[s.studentId]);
                    return (
                      <tr key={s.studentId} className="border-b border-black/5">
                        <td className="py-2 pr-3 font-bold">
                          {s.rollNo && s.rollNo !== '-' ? `#${s.rollNo} • ` : ''}
                          {s.fullName}
                        </td>
                        <td className="py-2 px-3 font-mono">{s.admissionNo}</td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min={0}
                            max={marksSheet.maxMarks}
                            disabled={isAbs}
                            value={isAbs ? 0 : marksInputs[s.studentId] ?? ''}
                            onChange={(e) =>
                              setMarksInputs((prev) => ({ ...prev, [s.studentId]: e.target.value }))
                            }
                            placeholder="0"
                            className="w-24 rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-mono outline-none disabled:opacity-50"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={isAbs}
                            onChange={(e) =>
                              setAbsentMap((prev) => ({ ...prev, [s.studentId]: e.target.checked }))
                            }
                          />
                        </td>
                        <td className="py-2 px-3 font-mono font-bold">{s.grade || '—'}</td>
                        <td className="py-2 pl-3">
                          <input
                            value={remarksMap[s.studentId] || ''}
                            onChange={(e) =>
                              setRemarksMap((prev) => ({ ...prev, [s.studentId]: e.target.value }))
                            }
                            placeholder="Subject remark..."
                            className="w-full rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </form>
      )}

      {/* TAB 4: MARKS VERIFICATION */}
      {subTab === 'verify' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-40">
                <MinimalSelect value={selClass} onChange={setSelClass} label="Class" options={CLASS_OPTIONS} />
              </div>
              <div className="w-28">
                <MinimalSelect
                  value={selSection}
                  onChange={setSelSection}
                  label="Section"
                  options={['A', 'B', 'C', 'D'].map((s) => ({ value: s, label: `Sec ${s}` }))}
                />
              </div>
              <input
                value={verifyRemarks}
                onChange={(e) => setVerifyRemarks(e.target.value)}
                placeholder="Verification remarks / audit note..."
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none min-w-[220px]"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving || dossier.length === 0}
                onClick={() => handleVerifyClassMarks('RETURNED')}
                className="rounded-full bg-amber-600 text-white px-4 py-2 font-bold disabled:opacity-50"
              >
                Return for Correction
              </button>
              <button
                type="button"
                disabled={saving || dossier.length === 0}
                onClick={() => handleVerifyClassMarks('VERIFIED')}
                className="rounded-full bg-emerald-600 text-white px-5 py-2 font-bold disabled:opacity-50"
              >
                Verify &amp; Approve Marks
              </button>
            </div>
          </div>

          {dossier.length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              No entered marks found for {selectedExam?.name || 'this exam'} ({selClass} Sec {selSection}).
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 px-3">Subjects Graded</th>
                    <th className="py-2 px-3">Total / %</th>
                    <th className="py-2 px-3">Grade / Result</th>
                    <th className="py-2 pl-3 text-right">Verification Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dossier.map((m) => (
                    <tr key={m._id} className="border-b border-black/5">
                      <td className="py-2.5 pr-3 font-bold">
                        {m.student?.fullName || 'Student'}{' '}
                        <span className="font-mono text-[10px] text-brand-dark/55">
                          ({m.student?.admissionNo})
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {(m.subjectMarks || []).map((sm) => `${sm.subject}: ${sm.marksObtained}`).join(' • ')}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold">
                        {m.totalMarksObtained}/{m.totalMaxMarks} ({m.percentage}%)
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {m.overallGrade} • {m.resultStatus}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-bold ${
                            m.verificationStatus === 'VERIFIED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : m.verificationStatus === 'RETURNED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {m.verificationStatus || 'SUBMITTED'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: EXAMINATION RESULTS, PERMISSIONED PUBLICATION & REPORT CARDS */}
      {subTab === 'results' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-40">
                <MinimalSelect value={selClass} onChange={setSelClass} label="Class" options={CLASS_OPTIONS} />
              </div>
              <div className="w-28">
                <MinimalSelect
                  value={selSection}
                  onChange={setSelSection}
                  label="Section"
                  options={['A', 'B', 'C', 'D'].map((s) => ({ value: s, label: `Sec ${s}` }))}
                />
              </div>
              <button
                type="button"
                disabled={saving || !selectedExam}
                onClick={handleCalculateResults}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold hover:bg-black/5"
              >
                Calculate Results &amp; Ranks
              </button>
              <button
                type="button"
                disabled={saving || dossier.length === 0}
                onClick={() => handleGenerateReportCards()}
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold hover:bg-black/5 inline-flex items-center gap-1.5"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Generate Report Cards</span>
              </button>
            </div>

            {selectedExam && (
              <div className="flex items-center gap-2">
                {selectedExam.isPublished ? (
                  <button
                    type="button"
                    disabled={saving || !hasPublishPermission}
                    onClick={() => handlePublishToggle(selectedExam, false)}
                    className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold disabled:opacity-45"
                  >
                    Unpublish Results
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving || !hasPublishPermission}
                    onClick={() => handlePublishToggle(selectedExam, true)}
                    title={
                      hasPublishPermission
                        ? 'Publish verified exam results to Students & Parents'
                        : 'Requires Super Admin / Principal authorisation (canPublishResults / examinations.publish)'
                    }
                    className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold hover:bg-navy-hover disabled:opacity-45 inline-flex items-center gap-1.5"
                  >
                    {!hasPublishPermission && <Lock className="w-3.5 h-3.5" />}
                    <span>Publish Exam Results</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {calcResult && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-2xl bg-surface-tint p-3 border border-black/5">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Students Graded</div>
                <div className="text-lg font-extrabold">{calcResult.totalStudents}</div>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-3 border border-emerald-200">
                <div className="font-mono text-[10px] uppercase text-emerald-700">Passed</div>
                <div className="text-lg font-extrabold text-emerald-800">{calcResult.passedStudents}</div>
              </div>
              <div className="rounded-2xl bg-rose-50 p-3 border border-rose-200">
                <div className="font-mono text-[10px] uppercase text-rose-700">Failed</div>
                <div className="text-lg font-extrabold text-rose-800">{calcResult.failedStudents}</div>
              </div>
              <div className="rounded-2xl bg-surface-tint p-3 border border-black/5">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Pass Rate</div>
                <div className="text-lg font-extrabold">{calcResult.passPercentage}%</div>
              </div>
            </div>
          )}

          {dossier.length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              No exam marks recorded for {selClass} Section {selSection}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 px-3">Student</th>
                    <th className="py-2 px-3">Total / Max</th>
                    <th className="py-2 px-3">% / GPA</th>
                    <th className="py-2 px-3">Grade &amp; Result</th>
                    <th className="py-2 px-3">Publication</th>
                    <th className="py-2 pl-3 text-right">Report Card</th>
                  </tr>
                </thead>
                <tbody>
                  {dossier.map((m, idx) => (
                    <tr key={m._id} className="border-b border-black/5">
                      <td className="py-2.5 pr-3 font-mono font-extrabold">
                        #{m.rankInClass || idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {m.student?.fullName || 'Student'}{' '}
                        <span className="font-mono text-[10px] text-brand-dark/55">
                          ({m.student?.admissionNo})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {m.totalMarksObtained} / {m.totalMaxMarks}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold">
                        {m.percentage}% • {m.gpa} GPA
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-bold ${
                            m.resultStatus === 'PASSED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {m.overallGrade} • {m.resultStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[10px]">
                        {m.isPublished ? 'Published' : 'Unpublished Draft'}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleGenerateReportCards(m.student?._id || m.student)}
                          className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold text-[10.5px]"
                        >
                          Report Card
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

      {subTab === 'corrections' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleLogCorrection} className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 sm:p-6 space-y-3">
            <div>
              <h3 className="text-sm font-bold">Log Result Correction Request</h3>
              <p className="text-brand-dark/60">
                Submit audited marks/grade correction requests for Principal review and verification.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <select
                required
                value={corrForm.studentId}
                onChange={(e) => setCorrForm({ ...corrForm, studentId: e.target.value })}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              >
                <option value="">Select Student *</option>
                {(students || []).map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.admissionNo} — {s.fullName} ({formatClassLabel(s.class)})
                  </option>
                ))}
              </select>
              <input
                value={corrForm.subject}
                onChange={(e) => setCorrForm({ ...corrForm, subject: e.target.value })}
                placeholder="Subject / Field *"
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              />
              <input
                value={corrForm.currentValue}
                onChange={(e) => setCorrForm({ ...corrForm, currentValue: e.target.value })}
                placeholder="Current Marks/Grade"
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              />
              <input
                required
                value={corrForm.requestedValue}
                onChange={(e) => setCorrForm({ ...corrForm, requestedValue: e.target.value })}
                placeholder="Requested Corrected Value *"
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              />
              <button
                type="submit"
                disabled={corrSaving}
                className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold disabled:opacity-50"
              >
                {corrSaving ? 'Saving...' : '+ Log Correction'}
              </button>
            </div>
            <input
              required
              value={corrForm.reason}
              onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })}
              placeholder="Justification / Re-totalling Reason *"
              className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
            />
          </form>

          <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 sm:p-6 space-y-3">
            <h3 className="text-sm font-bold">Result Correction Queue ({correctionRequests.length})</h3>
            {correctionRequests.length === 0 ? (
              <div className="py-8 text-center text-brand-dark/55">
                No result correction requests logged yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                      <th className="py-2 pr-3">Ref ID</th>
                      <th className="py-2 px-3">Student</th>
                      <th className="py-2 px-3">Exam &amp; Field</th>
                      <th className="py-2 px-3">Change</th>
                      <th className="py-2 px-3">Reason</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 pl-3 text-right">Principal Decision</th>
                    </tr>
                  </thead>
                  <tbody>
                    {correctionRequests.map((r) => {
                      const isPending = ['SUBMITTED', 'UNDER_REVIEW', 'RETURNED_FOR_CORRECTION'].includes(r.status);
                      return (
                        <tr key={r._id || r.requestId} className="border-b border-black/5">
                          <td className="py-2.5 pr-3 font-mono font-bold">{r.requestId}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-bold">{r.student?.fullName || 'Student'}</div>
                            <div className="font-mono text-[10px] text-brand-dark/55">{r.student?.admissionNo}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold">{r.recordReference || 'Exam'}</div>
                            <div className="text-[10.5px] text-brand-dark/60">{r.fieldToCorrect}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {r.currentValue || '—'} → <strong className="text-brand-dark">{r.requestedValue}</strong>
                          </td>
                          <td className="py-2.5 px-3 max-w-xs">{r.reason}</td>
                          <td className="py-2.5 px-3">
                            <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                              {r.status}
                            </span>
                          </td>
                          <td className="py-2.5 pl-3 text-right space-x-1.5 whitespace-nowrap">
                            {isPending && ALWAYS_PUBLISH_ROLES.has(userRole) ? (
                              <>
                                <button
                                  type="button"
                                  disabled={corrSaving}
                                  onClick={() => handleDecideCorrection(r._id, 'APPROVED')}
                                  className="rounded-full bg-emerald-600 text-white px-3 py-1 font-bold text-[10.5px]"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={corrSaving}
                                  onClick={() => handleDecideCorrection(r._id, 'REJECTED')}
                                  className="rounded-full bg-rose-600 text-white px-3 py-1 font-bold text-[10.5px]"
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span className="font-mono text-[10px] text-brand-dark/50">{r.status}</span>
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
        </div>
      )}

      {/* TAB 6: PREVIOUS EXAMINATION RECORDS */}
      {subTab === 'previous' && (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-xs">
          <div>
            <h3 className="text-sm font-bold">Previous Examination Records Archive</h3>
            <p className="text-brand-dark/60">
              Historical record of completed and published examination cycles across academic years.
            </p>
          </div>

          {archiveExams.length === 0 ? (
            <div className="py-10 text-center text-brand-dark/55">
              No completed or published examination records archived yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                    <th className="py-2 pr-3">Examination</th>
                    <th className="py-2 px-3">Academic Year</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Evaluated</th>
                    <th className="py-2 px-3">Pass % / Mean %</th>
                    <th className="py-2 pl-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {archiveExams.map((ex) => (
                    <tr key={ex._id} className="border-b border-black/5">
                      <td className="py-2.5 pr-3 font-bold">{ex.name}</td>
                      <td className="py-2.5 px-3 font-mono">{ex.academicYear}</td>
                      <td className="py-2.5 px-3 font-mono">{ex.examType}</td>
                      <td className="py-2.5 px-3 font-mono">{ex.studentsEvaluated} students</td>
                      <td className="py-2.5 px-3 font-mono font-bold">
                        {ex.passPercentage}% Pass • {ex.averagePercentage}% Mean
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExamId(ex._id);
                            setSubTab('results');
                          }}
                          className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold text-[10.5px]"
                        >
                          View Results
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

      {/* MODAL: CREATE / EDIT EXAM CYCLE */}
      <BottomSheetModal
        open={examModalOpen}
        onClose={() => setExamModalOpen(false)}
        title={editingExam ? 'Edit Examination Cycle' : 'Create Examination Cycle'}
      >
        <form onSubmit={handleSaveExam} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <input
            required
            value={examForm.name}
            onChange={(e) => setExamForm({ ...examForm, name: e.target.value })}
            placeholder="Examination Name (e.g. Formative Assessment 1) *"
            className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={examForm.examType}
              onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })}
              className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2.5 outline-none"
            >
              {EXAM_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              value={examForm.academicYear}
              onChange={(e) => setExamForm({ ...examForm, academicYear: e.target.value })}
              placeholder="Academic Year (2026-2027)"
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 font-mono outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={examForm.startDate}
                onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                End Date *
              </label>
              <input
                type="date"
                required
                value={examForm.endDate}
                onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={examForm.timings}
              onChange={(e) => setExamForm({ ...examForm, timings: e.target.value })}
              placeholder="Default Timings (09:30 AM – 12:30 PM)"
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            />
            <input
              type="number"
              min={1}
              max={100}
              value={examForm.weightage}
              onChange={(e) => setExamForm({ ...examForm, weightage: e.target.value })}
              placeholder="Weightage %"
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 font-mono outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60"
          >
            {saving ? 'Saving Exam...' : editingExam ? 'Save Changes' : 'Create Examination'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: CLASS-WISE EXAMINATION SETUP */}
      <BottomSheetModal
        open={Boolean(setupTargetExam)}
        onClose={() => setSetupTargetExam(null)}
        title="Class-Wise Examination Setup"
        subtitle={setupTargetExam ? setupTargetExam.name : ''}
      >
        <form onSubmit={handleSaveClassSetup} className="space-y-3 text-xs">
          <div className="font-mono text-[10px] uppercase text-brand-dark/55">
            Select Eligible Classes (Nursery – Class 10)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CLASS_OPTIONS.map((c) => {
              const k = normalizeClassForApi(c.value);
              const active = setupClasses.includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => toggleSetupClass(k)}
                  className={`rounded-full px-3 py-1 font-bold border ${
                    active ? 'bg-brand-dark text-white border-brand-dark' : 'bg-surface-tint border-black/10'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Default Max Marks
              </label>
              <input
                type="number"
                min={10}
                value={setupMaxMarks}
                onChange={(e) => setSetupMaxMarks(e.target.value)}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-brand-dark/55 mb-1">
                Passing Marks Threshold
              </label>
              <input
                type="number"
                min={0}
                value={setupPassMarks}
                onChange={(e) => setSetupPassMarks(e.target.value)}
                className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-mono outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60"
          >
            {saving ? 'Saving Class Setup...' : 'Save Class-Wise Setup'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: ADD EXAM SCHEDULE DATESHEET */}
      <BottomSheetModal
        open={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        title="Schedule Examination Subject"
        subtitle={selectedExam?.name || ''}
      >
        <form onSubmit={handleSaveSchedule} className="space-y-3 text-xs">
          {modalError ? (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 font-semibold text-red-700">
              {modalError}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <MinimalSelect
              value={scheduleForm.class}
              onChange={(v) => setScheduleForm({ ...scheduleForm, class: v })}
              label="Class"
              options={CLASS_OPTIONS}
            />
            <input
              required
              list="svExamSubjList"
              value={scheduleForm.subject}
              onChange={(e) => setScheduleForm({ ...scheduleForm, subject: e.target.value })}
              placeholder="Subject *"
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none"
            />
            <datalist id="svExamSubjList">
              {subjectChoices.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="date"
              required
              value={scheduleForm.examDate}
              onChange={(e) => setScheduleForm({ ...scheduleForm, examDate: e.target.value })}
              className="rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none"
            />
            <input
              required
              value={scheduleForm.startTime}
              onChange={(e) => setScheduleForm({ ...scheduleForm, startTime: e.target.value })}
              placeholder="09:30 AM"
              className="rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none"
            />
            <input
              required
              value={scheduleForm.endTime}
              onChange={(e) => setScheduleForm({ ...scheduleForm, endTime: e.target.value })}
              placeholder="12:30 PM"
              className="rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              value={scheduleForm.roomNumber}
              onChange={(e) => setScheduleForm({ ...scheduleForm, roomNumber: e.target.value })}
              placeholder="Exam Hall 1"
              className="rounded-full bg-surface-tint border border-black/10 px-3 py-2 outline-none"
            />
            <input
              type="number"
              min={1}
              value={scheduleForm.maxMarks}
              onChange={(e) => setScheduleForm({ ...scheduleForm, maxMarks: e.target.value })}
              placeholder="Max Marks"
              className="rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none"
            />
            <input
              type="number"
              min={0}
              value={scheduleForm.passMarks}
              onChange={(e) => setScheduleForm({ ...scheduleForm, passMarks: e.target.value })}
              placeholder="Pass Marks"
              className="rounded-full bg-surface-tint border border-black/10 px-3 py-2 font-mono outline-none"
            />
          </div>
          <input
            value={scheduleForm.syllabus}
            onChange={(e) => setScheduleForm({ ...scheduleForm, syllabus: e.target.value })}
            placeholder="Syllabus coverage / chapters (optional)"
            className="w-full rounded-full bg-surface-tint border border-black/10 px-4 py-2 outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-brand-dark text-white py-3 font-bold disabled:opacity-60"
          >
            {saving ? 'Saving Datesheet...' : 'Save Subject Schedule'}
          </button>
        </form>
      </BottomSheetModal>

      {/* MODAL: GENERATED REPORT CARD PREVIEW */}
      <BottomSheetModal
        open={Boolean(previewReportCard)}
        onClose={() => setPreviewReportCard(null)}
        title="Student Report Card"
        subtitle={
          previewReportCard
            ? `${previewReportCard.reportCardNumber} • ${previewReportCard.examName}`
            : ''
        }
      >
        {previewReportCard && (
          <div className="space-y-3 text-xs">
            <div className="rounded-2xl bg-surface-tint border border-black/10 p-3.5 grid grid-cols-2 gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Student Name</div>
                <div className="font-extrabold text-sm">{previewReportCard.studentName}</div>
                <div className="font-mono text-[10px] text-brand-dark/60">
                  Adm No: {previewReportCard.admissionNo} • Roll #{previewReportCard.rollNo}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Class &amp; Academic Year</div>
                <div className="font-bold">
                  {formatClassLabel(previewReportCard.class)} - {previewReportCard.section}
                </div>
                <div className="font-mono text-[10px] text-brand-dark/60">
                  AY {previewReportCard.academicYear}
                </div>
              </div>
            </div>

            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                  <th className="py-1.5 pr-2">Subject</th>
                  <th className="py-1.5 px-2">Obtained / Max</th>
                  <th className="py-1.5 px-2">Grade</th>
                  <th className="py-1.5 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {(previewReportCard.subjects || []).map((sub, i) => (
                  <tr key={i} className="border-b border-black/5">
                    <td className="py-1.5 pr-2 font-bold">{sub.subjectName}</td>
                    <td className="py-1.5 px-2 font-mono">
                      {sub.totalMarks} / {sub.maxMarks}
                    </td>
                    <td className="py-1.5 px-2 font-mono font-bold">{sub.grade}</td>
                    <td className="py-1.5 pl-2 text-right font-bold">{sub.resultStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold">
                  Total: {previewReportCard.totalMarksObtained}/{previewReportCard.totalMaxMarks} (
                  {previewReportCard.overallPercentage}%)
                </div>
                <div className="font-mono text-[10px] text-emerald-800">
                  Grade: {previewReportCard.overallGrade} • GPA: {previewReportCard.gpa} • Rank: #
                  {previewReportCard.rankInClass || '—'} • Result: {previewReportCard.promotionStatus}
                </div>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-full bg-brand-dark text-white px-4 py-1.5 font-bold inline-flex items-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
}
