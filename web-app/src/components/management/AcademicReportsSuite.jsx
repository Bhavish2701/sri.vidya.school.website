import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Download,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  Printer,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

export default function AcademicReportsSuite({ exams = [], academicYears = [] }) {
  const [subTab, setSubTab] = useState('students'); // 'students' | 'subjects' | 'classes' | 'exams' | 'syllabus' | 'progress' | 'teachers'

  const [yearFilter, setYearFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [examFilter, setExamFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [selectedStudentReport, setSelectedStudentReport] = useState(null);

  async function loadReports() {
    setLoading(true);
    try {
      const res = await api.getAcademicReports({
        academicYear: yearFilter,
        className: classFilter !== 'ALL' ? normalizeClassForApi(classFilter) : '',
        section: sectionFilter,
        examId: examFilter,
        search,
      });
      setReportData(res?.data || res);
    } catch {} finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, [yearFilter, classFilter, sectionFilter, examFilter]);

  const summary = reportData?.summary || {
    totalStudents: 0,
    examsEvaluatedCount: 0,
    overallMeanPercentage: 0,
    overallPassRate: 0,
    meanAttendancePercentage: 0,
    meanSyllabusCompletion: 0,
    totalTeachersEvaluated: 0,
  };

  const studentReports = reportData?.studentReports || [];
  const subjectPerformance = reportData?.subjectPerformance || [];
  const classPerformance = reportData?.classPerformance || [];
  const examinationAnalysis = reportData?.examinationAnalysis || [];
  const syllabusBreakdown = reportData?.syllabusCompletion?.subjectBreakdown || [];
  const syllabusRows = reportData?.syllabusCompletion?.rows || [];
  const studentProgressSummaries = reportData?.studentProgressSummaries || [];
  const teacherReports = reportData?.teacherReports || [];
  const academicProgressTrends = reportData?.academicProgressTrends || [];
  const underperformingStudents = reportData?.underperformingStudents || [];
  const academicYearComparisons = reportData?.academicYearComparisons || [];

  function exportActiveCsv() {
    let header = [];
    let rows = [];
    let filename = `academic-report-${subTab}.csv`;

    if (subTab === 'students') {
      header = ['Adm No', 'Student Name', 'Class', 'Section', 'Attendance %', 'Exams Taken', 'Mean %', 'Latest %', 'Grade', 'Result'];
      rows = studentReports.map((r) => [
        r.admissionNo,
        r.fullName,
        r.gradeLabel,
        r.section,
        r.attendancePercentage ?? 'N/A',
        r.examsTaken,
        r.averagePercentage ?? 'N/A',
        r.latestPercentage ?? 'N/A',
        r.latestGrade,
        r.latestResultStatus,
      ]);
    } else if (subTab === 'subjects') {
      header = ['Subject', 'Entries Graded', 'Passed', 'Pass Rate %', 'Mean %', 'Highest %', 'Lowest %'];
      rows = subjectPerformance.map((s) => [
        s.subject,
        s.entriesCount,
        s.passedCount,
        s.passRate,
        s.averagePercentage,
        s.highestPercentage,
        s.lowestPercentage,
      ]);
    } else if (subTab === 'classes') {
      header = ['Class', 'Section', 'Class Teacher', 'Students', 'Evaluated', 'Mean %', 'Pass Rate %', 'Attendance %', 'Syllabus %'];
      rows = classPerformance.map((c) => [
        c.gradeLabel,
        c.section,
        c.classTeacher,
        c.activeStudents,
        c.evaluatedEntries,
        c.averagePercentage ?? 'N/A',
        c.passRate ?? 'N/A',
        c.averageAttendance ?? 'N/A',
        c.syllabusCompletion,
      ]);
    } else if (subTab === 'exams') {
      header = ['Exam', 'Category', 'Academic Year', 'Published', 'Evaluated', 'Passed', 'Failed', 'Pass Rate %', 'Mean %'];
      rows = examinationAnalysis.map((e) => [
        e.name,
        e.examType,
        e.academicYear,
        e.isPublished ? 'Published' : 'Draft',
        e.studentsEvaluated,
        e.passedCount,
        e.failedCount,
        e.passRate,
        e.averagePercentage,
      ]);
    } else if (subTab === 'syllabus') {
      header = ['Code', 'Subject', 'Classes Covered', 'Completed Chapters', 'Total Chapters', 'Completion %', 'Status'];
      rows = syllabusBreakdown.map((b) => [
        b.subjectCode,
        b.subjectName,
        b.classesCovered,
        b.completedChapters,
        b.totalChapters,
        b.averageCompletion,
        b.status,
      ]);
    } else if (subTab === 'progress') {
      header = ['Adm No', 'Student', 'Class', 'Exams', 'Baseline %', 'Latest %', 'Delta', 'Trend', 'Standing'];
      rows = studentProgressSummaries.map((p) => [
        p.admissionNo,
        p.fullName,
        `${p.gradeLabel} - ${p.section}`,
        p.examsCount,
        p.baselinePercentage ?? 'N/A',
        p.latestPercentage ?? 'N/A',
        p.delta,
        p.trend,
        p.standing,
      ]);
    } else if (subTab === 'teachers') {
      header = ['EMP ID', 'Teacher', 'Department', 'Classes Assigned', 'Syllabus Plans', 'Syllabus %', 'Students Evaluated', 'Mean Score %', 'Pass Rate %'];
      rows = teacherReports.map((t) => [
        t.employeeId,
        t.fullName,
        t.department,
        t.classesAssignedCount,
        t.syllabusPlansCount,
        t.meanSyllabusCompletion,
        t.studentsEvaluated,
        t.subjectMeanScore ?? 'N/A',
        t.subjectPassRate ?? 'N/A',
      ]);
    } else if (subTab === 'year-comparison') {
      header = ['Academic Year', 'Current', 'Exams', 'Published', 'Evaluated', 'Passed', 'Pass Rate %', 'Mean %', 'Syllabus %'];
      rows = academicYearComparisons.map((y) => [
        y.academicYear,
        y.isCurrent ? 'Yes' : 'No',
        y.examsCount,
        y.publishedExamsCount,
        y.studentsEvaluated,
        y.passedCount,
        `${y.passRate}%`,
        `${y.meanPercentage}%`,
        `${y.syllabusCompletion}%`,
      ]);
    }

    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Header & Global Filters */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight">
              Academic Reports &amp; Institutional Analytics
            </h2>
            <p className="text-xs text-brand-dark/65 mt-0.5">
              Student dossiers, subject &amp; class performance, examination analysis, syllabus completion, student progress trends, and teacher academic scorecards.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportActiveCsv}
              className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-full bg-brand-dark text-white px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Report</span>
            </button>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Students Tracked</div>
            <div className="text-lg font-extrabold">{summary.totalStudents}</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Mean Score</div>
            <div className="text-lg font-extrabold text-emerald-700">{summary.overallMeanPercentage}%</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Exam Pass Rate</div>
            <div className="text-lg font-extrabold">{summary.overallPassRate}%</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Syllabus Completion</div>
            <div className="text-lg font-extrabold">{summary.meanSyllabusCompletion}%</div>
          </div>
          <div className="rounded-2xl bg-surface-tint border border-black/5 p-3">
            <div className="font-mono text-[10px] uppercase text-brand-dark/55">Mean Attendance</div>
            <div className="text-lg font-extrabold">{summary.meanAttendancePercentage}%</div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
          >
            <option value="ALL">All Academic Years</option>
            {(academicYears.length > 0 ? academicYears : [{ name: '2026-2027' }, { name: '2025-2026' }]).map((y) => (
              <option key={y.name} value={y.name}>
                AY {y.name}
              </option>
            ))}
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
          >
            <option value="ALL">All Classes (Nursery – 10)</option>
            {CLASS_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none"
          >
            <option value="ALL">All Sections</option>
            {['A', 'B', 'C', 'D'].map((s) => (
              <option key={s} value={s}>
                Section {s}
              </option>
            ))}
          </select>
          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-xs font-semibold outline-none max-w-[220px]"
          >
            <option value="ALL">All Examinations</option>
            {exams.map((ex) => (
              <option key={ex._id} value={ex._id}>
                {ex.name}
              </option>
            ))}
          </select>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadReports();
            }}
            className="flex-1 min-w-[200px] flex gap-1.5"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-brand-dark/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student name or admission no..."
                className="w-full rounded-full bg-surface-tint border border-black/10 pl-9 pr-4 py-2 text-xs outline-none"
              />
            </div>
            <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold">
              Apply
            </button>
          </form>
        </div>

        {/* 7 Report Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'students', label: 'Student Academic Reports', icon: Users },
            { key: 'subjects', label: 'Subject-Wise Performance', icon: BookOpen },
            { key: 'classes', label: 'Class-Wise Performance', icon: Building2 },
            { key: 'exams', label: 'Examination Analysis', icon: Award },
            { key: 'syllabus', label: 'Syllabus Completion', icon: Layers },
            { key: 'progress', label: 'Student Progress Summaries', icon: TrendingUp },
            { key: 'teachers', label: 'Teacher Academic Reports', icon: GraduationCap },
            { key: 'trends', label: `Trends & At-Risk (${underperformingStudents.length})`, icon: BarChart3 },
            { key: 'year-comparison', label: `Academic Year Comparisons (${academicYearComparisons.length})`, icon: Layers },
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
      </div>

      {/* REPORT CONTENT PANEL */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 text-xs">
        {loading ? (
          <div className="py-12 text-center text-brand-dark/55">Aggregating live academic reports...</div>
        ) : (
          <>
            {/* 1. STUDENT ACADEMIC REPORTS */}
            {subTab === 'students' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                      <th className="py-2.5 pr-3">Student</th>
                      <th className="py-2.5 px-3">Class &amp; Sec</th>
                      <th className="py-2.5 px-3">Attendance</th>
                      <th className="py-2.5 px-3">Exams</th>
                      <th className="py-2.5 px-3">Mean %</th>
                      <th className="py-2.5 px-3">Latest Result</th>
                      <th className="py-2.5 pl-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentReports.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-brand-dark/55">
                          No student academic records match your filters.
                        </td>
                      </tr>
                    ) : (
                      studentReports.map((r) => (
                        <tr key={r.studentId} className="border-b border-black/5 hover:bg-surface-tint/60">
                          <td className="py-2.5 pr-3">
                            <div className="font-bold">{r.fullName}</div>
                            <div className="font-mono text-[10px] text-brand-dark/55">{r.admissionNo}</div>
                          </td>
                          <td className="py-2.5 px-3 font-semibold">
                            {r.gradeLabel} - {r.section}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {r.attendancePercentage !== null ? `${r.attendancePercentage}%` : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono">{r.examsTaken}</td>
                          <td className="py-2.5 px-3 font-mono font-bold">
                            {r.averagePercentage !== null ? `${r.averagePercentage}%` : '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            {r.latestPercentage !== null ? (
                              <span className="font-bold">
                                {r.latestPercentage}% ({r.latestGrade}) • {r.latestResultStatus}
                              </span>
                            ) : (
                              'Pending'
                            )}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedStudentReport(r)}
                              className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold text-[10.5px] inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Breakdown</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 2. SUBJECT-WISE PERFORMANCE */}
            {subTab === 'subjects' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                      <th className="py-2.5 pr-3">Subject</th>
                      <th className="py-2.5 px-3">Students Graded</th>
                      <th className="py-2.5 px-3">Passed</th>
                      <th className="py-2.5 px-3">Pass Rate</th>
                      <th className="py-2.5 px-3">Mean Score %</th>
                      <th className="py-2.5 px-3">Highest %</th>
                      <th className="py-2.5 pl-3">Lowest %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subjectPerformance.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-brand-dark/55">
                          No subject examination marks entered yet.
                        </td>
                      </tr>
                    ) : (
                      subjectPerformance.map((s) => (
                        <tr key={s.subject} className="border-b border-black/5">
                          <td className="py-2.5 pr-3 font-bold">{s.subject}</td>
                          <td className="py-2.5 px-3 font-mono">{s.entriesCount}</td>
                          <td className="py-2.5 px-3 font-mono">{s.passedCount}</td>
                          <td className="py-2.5 px-3 font-bold text-emerald-700">{s.passRate}%</td>
                          <td className="py-2.5 px-3 font-bold">{s.averagePercentage}%</td>
                          <td className="py-2.5 px-3 font-mono">{s.highestPercentage}%</td>
                          <td className="py-2.5 pl-3 font-mono">{s.lowestPercentage}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 3. CLASS-WISE PERFORMANCE */}
            {subTab === 'classes' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                      <th className="py-2.5 pr-3">Class &amp; Section</th>
                      <th className="py-2.5 px-3">Class Teacher</th>
                      <th className="py-2.5 px-3">Strength</th>
                      <th className="py-2.5 px-3">Mean Exam %</th>
                      <th className="py-2.5 px-3">Pass Rate</th>
                      <th className="py-2.5 px-3">Attendance %</th>
                      <th className="py-2.5 pl-3">Syllabus %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classPerformance.map((c) => (
                      <tr key={`${c.className}-${c.section}`} className="border-b border-black/5">
                        <td className="py-2.5 pr-3 font-bold">
                          {c.gradeLabel} - {c.section}
                        </td>
                        <td className="py-2.5 px-3">{c.classTeacher}</td>
                        <td className="py-2.5 px-3 font-mono">{c.activeStudents}</td>
                        <td className="py-2.5 px-3 font-bold">
                          {c.averagePercentage !== null ? `${c.averagePercentage}%` : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-emerald-700">
                          {c.passRate !== null ? `${c.passRate}%` : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {c.averageAttendance !== null ? `${c.averageAttendance}%` : '—'}
                        </td>
                        <td className="py-2.5 pl-3 font-mono font-bold">{c.syllabusCompletion}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* 4. EXAMINATION ANALYSIS */}
            {subTab === 'exams' && (
              <div className="space-y-3">
                {examinationAnalysis.length === 0 ? (
                  <div className="py-8 text-center text-brand-dark/55">
                    No examinations found for the selected filter.
                  </div>
                ) : (
                  examinationAnalysis.map((ex) => (
                    <div key={ex.examId} className="rounded-2xl bg-surface-tint border border-black/10 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-sm">{ex.name}</div>
                          <div className="font-mono text-[10px] text-brand-dark/55">
                            {ex.examType} • AY {ex.academicYear} •{' '}
                            {ex.isPublished ? 'Published' : ex.status}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 font-mono text-[10.5px]">
                          <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-bold">
                            Evaluated: {ex.studentsEvaluated}
                          </span>
                          <span className="rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 font-bold">
                            Pass Rate: {ex.passRate}%
                          </span>
                          <span className="rounded-full bg-surface-card border border-black/10 px-3 py-1 font-bold">
                            Mean: {ex.averagePercentage}%
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10">
                        <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                          {Object.entries(ex.gradeDistribution || {}).map(([g, cnt]) => (
                            <span
                              key={g}
                              className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-bold"
                            >
                              {g}: {cnt}
                            </span>
                          ))}
                        </div>
                        {ex.topper && (
                          <div className="font-mono text-[10.5px] font-bold text-emerald-700">
                            Topper: {ex.topper.studentName} ({ex.topper.className}) — {ex.topper.percentage}%
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 5. SYLLABUS COMPLETION */}
            {subTab === 'syllabus' && (
              <div className="space-y-4">
                {syllabusBreakdown.length === 0 && syllabusRows.length === 0 ? (
                  <div className="py-8 text-center text-brand-dark/55">
                    No syllabus plans configured yet for the selected filters.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                          <th className="py-2.5 pr-3">Subject</th>
                          <th className="py-2.5 px-3">Class &amp; Sec</th>
                          <th className="py-2.5 px-3">Teacher</th>
                          <th className="py-2.5 px-3">Chapters</th>
                          <th className="py-2.5 pl-3 text-right">Completion %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {syllabusRows.map((p) => (
                          <tr key={p._id} className="border-b border-black/5">
                            <td className="py-2.5 pr-3 font-bold">
                              {p.subject?.code || p.subjectCode} • {p.subject?.name || p.subjectName}
                            </td>
                            <td className="py-2.5 px-3">
                              {formatClassLabel(p.className)} - {p.section}
                            </td>
                            <td className="py-2.5 px-3">{p.teacher?.fullName || 'Unassigned'}</td>
                            <td className="py-2.5 px-3 font-mono">
                              {p.completedChapters || 0} / {p.totalChapters || 0}
                            </td>
                            <td className="py-2.5 pl-3 text-right font-extrabold">
                              {p.completionPercentage || 0}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 6. STUDENT PROGRESS SUMMARIES */}
            {subTab === 'progress' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                      <th className="py-2.5 pr-3">Student</th>
                      <th className="py-2.5 px-3">Class</th>
                      <th className="py-2.5 px-3">Exams</th>
                      <th className="py-2.5 px-3">Baseline %</th>
                      <th className="py-2.5 px-3">Latest %</th>
                      <th className="py-2.5 px-3">Delta</th>
                      <th className="py-2.5 px-3">Trend</th>
                      <th className="py-2.5 pl-3 text-right">Standing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentProgressSummaries.map((p) => (
                      <tr key={p.studentId} className="border-b border-black/5">
                        <td className="py-2.5 pr-3 font-bold">
                          {p.fullName}{' '}
                          <span className="font-mono text-[10px] text-brand-dark/55">({p.admissionNo})</span>
                        </td>
                        <td className="py-2.5 px-3">
                          {p.gradeLabel} - {p.section}
                        </td>
                        <td className="py-2.5 px-3 font-mono">{p.examsCount}</td>
                        <td className="py-2.5 px-3 font-mono">
                          {p.baselinePercentage !== null ? `${p.baselinePercentage}%` : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold">
                          {p.latestPercentage !== null ? `${p.latestPercentage}%` : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold">
                          {p.delta > 0 ? `+${p.delta}%` : `${p.delta}%`}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                              p.trend === 'IMPROVING'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.trend === 'DECLINING'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-neutral-200 text-neutral-700'
                            }`}
                          >
                            {p.trend}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-bold">{p.standing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* 7. TEACHER ACADEMIC REPORTS */}
            {subTab === 'teachers' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                      <th className="py-2.5 pr-3">Faculty</th>
                      <th className="py-2.5 px-3">Department</th>
                      <th className="py-2.5 px-3">Assigned Slots</th>
                      <th className="py-2.5 px-3">Syllabus Plans</th>
                      <th className="py-2.5 px-3">Syllabus %</th>
                      <th className="py-2.5 px-3">Students Graded</th>
                      <th className="py-2.5 px-3">Mean Score %</th>
                      <th className="py-2.5 pl-3 text-right">Pass Rate %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teacherReports.map((t) => (
                      <tr key={t.teacherId} className="border-b border-black/5">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold">{t.fullName}</div>
                          <div className="font-mono text-[10px] text-brand-dark/55">
                            {t.employeeId} • {t.designation}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">{t.department}</td>
                        <td className="py-2.5 px-3 font-mono">{t.classesAssignedCount}</td>
                        <td className="py-2.5 px-3 font-mono">{t.syllabusPlansCount}</td>
                        <td className="py-2.5 px-3 font-bold">{t.meanSyllabusCompletion}%</td>
                        <td className="py-2.5 px-3 font-mono">{t.studentsEvaluated}</td>
                        <td className="py-2.5 px-3 font-bold">
                          {t.subjectMeanScore !== null ? `${t.subjectMeanScore}%` : '—'}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-bold text-emerald-700">
                          {t.subjectPassRate !== null ? `${t.subjectPassRate}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {subTab === 'trends' && (
          <div className="space-y-5 text-xs">
            <div>
              <h3 className="text-sm font-bold mb-2">Academic Progress Trends (Examination-by-Examination)</h3>
              {academicProgressTrends.length === 0 ? (
                <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
                  No multi-examination trend data recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                        <th className="py-2 pr-3">Examination</th>
                        <th className="py-2 px-3">Type</th>
                        <th className="py-2 px-3">Evaluated</th>
                        <th className="py-2 px-3">Mean %</th>
                        <th className="py-2 px-3">Pass Rate</th>
                        <th className="py-2 px-3">Highest</th>
                        <th className="py-2 pl-3 text-right">Term Delta</th>
                      </tr>
                    </thead>
                    <tbody>
                      {academicProgressTrends.map((tr) => (
                        <tr key={tr.examId} className="border-b border-black/5">
                          <td className="py-2.5 pr-3 font-bold">{tr.examName}</td>
                          <td className="py-2.5 px-3 font-mono text-[10.5px]">{tr.examType}</td>
                          <td className="py-2.5 px-3 font-mono">{tr.studentsEvaluated}</td>
                          <td className="py-2.5 px-3 font-bold">{tr.meanPercentage}%</td>
                          <td className="py-2.5 px-3 font-bold text-emerald-700">{tr.passRate}%</td>
                          <td className="py-2.5 px-3 font-mono">{tr.highestPercentage}%</td>
                          <td className={`py-2.5 pl-3 text-right font-mono font-bold ${tr.deltaFromPrevious < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                            {tr.deltaFromPrevious > 0 ? `+${tr.deltaFromPrevious}%` : `${tr.deltaFromPrevious}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-bold mb-2">Underperforming &amp; At-Risk Student Monitoring</h3>
              {underperformingStudents.length === 0 ? (
                <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
                  No underperforming students flagged under current filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                        <th className="py-2 pr-3">Adm No</th>
                        <th className="py-2 px-3">Student</th>
                        <th className="py-2 px-3">Class</th>
                        <th className="py-2 px-3">Mean %</th>
                        <th className="py-2 px-3">Attendance %</th>
                        <th className="py-2 px-3">Risk Factors</th>
                        <th className="py-2 pl-3 text-right">Dossier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {underperformingStudents.map((stu) => (
                        <tr key={stu.studentId} className="border-b border-black/5">
                          <td className="py-2.5 pr-3 font-mono font-bold">{stu.admissionNo}</td>
                          <td className="py-2.5 px-3 font-bold">{stu.fullName}</td>
                          <td className="py-2.5 px-3">{stu.gradeLabel}-{stu.section}</td>
                          <td className="py-2.5 px-3 font-bold text-rose-700">{stu.averagePercentage ?? 0}%</td>
                          <td className="py-2.5 px-3 font-mono">{stu.attendancePercentage ?? '—'}%</td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap gap-1">
                              {(stu.riskReasons || []).map((r) => (
                                <span key={r} className="rounded-full bg-rose-100 text-rose-800 px-2 py-0.5 font-mono text-[9.5px] font-bold">
                                  {r}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedStudentReport(stu)}
                              className="rounded-full bg-surface-tint border border-black/10 px-3 py-1 font-bold"
                            >
                              Inspect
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

        {subTab === 'year-comparison' && (
          <div className="space-y-4 text-xs">
            <div>
              <h3 className="text-sm font-bold">Multi-Year Academic Comparison</h3>
              <p className="text-brand-dark/60">
                Side-by-side institutional comparison of examination evaluation, pass percentages, mean scores, and syllabus progress across academic years.
              </p>
            </div>
            {academicYearComparisons.length === 0 ? (
              <div className="rounded-2xl bg-surface-tint px-4 py-8 text-center text-brand-dark/55">
                No multi-year academic records found yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/55">
                      <th className="py-2.5 pr-3">Academic Year</th>
                      <th className="py-2.5 px-3">Exams (Published / Total)</th>
                      <th className="py-2.5 px-3">Evaluated Marksheets</th>
                      <th className="py-2.5 px-3">Passed</th>
                      <th className="py-2.5 px-3">Pass Rate</th>
                      <th className="py-2.5 px-3">Mean %</th>
                      <th className="py-2.5 pl-3 text-right">Syllabus Completion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {academicYearComparisons.map((yr) => (
                      <tr key={yr.academicYear} className="border-b border-black/5">
                        <td className="py-3 pr-3 font-mono font-bold">
                          {yr.academicYear}{' '}
                          {yr.isCurrent && (
                            <span className="ml-1.5 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[9.5px]">
                              CURRENT
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono">
                          {yr.publishedExamsCount} / {yr.examsCount}
                        </td>
                        <td className="py-3 px-3 font-mono">{yr.studentsEvaluated}</td>
                        <td className="py-3 px-3 font-mono">{yr.passedCount}</td>
                        <td className="py-3 px-3 font-bold text-emerald-700">{yr.passRate}%</td>
                        <td className="py-3 px-3 font-bold">{yr.meanPercentage}%</td>
                        <td className="py-3 pl-3 text-right font-mono font-bold">{yr.syllabusCompletion}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL: STUDENT EXAM-BY-EXAM ACADEMIC BREAKDOWN */}
      <BottomSheetModal
        open={Boolean(selectedStudentReport)}
        onClose={() => setSelectedStudentReport(null)}
        title={selectedStudentReport ? selectedStudentReport.fullName : 'Student Report'}
        subtitle={
          selectedStudentReport
            ? `${selectedStudentReport.admissionNo} • ${selectedStudentReport.gradeLabel} Sec ${selectedStudentReport.section}`
            : ''
        }
      >
        {selectedStudentReport && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-surface-tint p-3">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Mean Score</div>
                <div className="font-extrabold text-sm">
                  {selectedStudentReport.averagePercentage ?? 0}%
                </div>
              </div>
              <div className="rounded-xl bg-surface-tint p-3">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Latest Grade</div>
                <div className="font-extrabold text-sm">{selectedStudentReport.latestGrade}</div>
              </div>
              <div className="rounded-xl bg-surface-tint p-3">
                <div className="font-mono text-[10px] uppercase text-brand-dark/55">Attendance</div>
                <div className="font-extrabold text-sm">
                  {selectedStudentReport.attendancePercentage ?? '—'}%
                </div>
              </div>
            </div>

            {(selectedStudentReport.examBreakdown || []).length === 0 ? (
              <div className="py-6 text-center text-brand-dark/55">
                No examination results recorded for this student yet.
              </div>
            ) : (
              <div className="space-y-1.5">
                {selectedStudentReport.examBreakdown.map((eb, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl bg-surface-tint border border-black/5 px-3 py-2"
                  >
                    <div>
                      <div className="font-bold">{eb.examName}</div>
                      <div className="font-mono text-[10px] text-brand-dark/55">
                        {eb.totalMarksObtained}/{eb.totalMaxMarks} • Rank #{eb.rankInClass || '—'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold">{eb.percentage}%</div>
                      <div className="font-mono text-[10px] text-emerald-700">
                        {eb.overallGrade} • {eb.resultStatus}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
}
