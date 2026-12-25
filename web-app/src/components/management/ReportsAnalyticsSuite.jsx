import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  BarChart3,
  Bus,
  CalendarOff,
  CheckCircle2,
  ClipboardCheck,
  Download,
  GraduationCap,
  Printer,
  RefreshCw,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatClassLabel } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

function fmtInr(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN')}`;
}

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

function ProgressBar({ value = 0, colorClass = 'bg-indigo-600' }) {
  const pct = Math.min(100, Math.max(0, Number(value || 0)));
  return (
    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
      <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function ReportsAnalyticsSuite({ academicYears = [] }) {
  const [subTab, setSubTab] = useState('overview');
  // 'overview' | 'strength_admissions' | 'attendance_leave' | 'academics_fees' | 'transport_activity'

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Filters
  const [academicYear, setAcademicYear] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [examPeriodFilter, setExamPeriodFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [days, setDays] = useState('30');

  const [report, setReport] = useState(null);

  const yearOptions = useMemo(() => {
    const set = new Set(['2026-2027', '2025-2026']);
    (academicYears || []).forEach((y) => {
      const val = typeof y === 'string' ? y : y?.name || y?.year || '';
      if (val) set.add(val);
    });
    return Array.from(set);
  }, [academicYears]);

  async function loadReport() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getReportsAnalytics({
        academicYear,
        class: classFilter,
        section: sectionFilter,
        department: departmentFilter,
        examPeriod: examPeriodFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        days,
      });
      setReport(res || null);
    } catch (err) {
      setError(err.message || 'Failed to load institutional analytics');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYear, classFilter, sectionFilter, departmentFilter, examPeriodFilter, fromDate, toDate, days]);

  const departmentOptions = useMemo(() => {
    const set = new Set(report?.departments || []);
    (report?.staffAttendanceAnalytics?.byDepartment || []).forEach((d) => {
      if (d?.department) set.add(d.department);
    });
    return Array.from(set).sort();
  }, [report]);

  function handleExportCsv() {
    if (!report) return;
    const rows = [
      ['Section', 'Metric', 'Value'],
      ['Student Strength', 'Active Students', report.studentStrength?.activeTotal ?? 0],
      ['Student Strength', 'Male / Female / Other', `${report.studentStrength?.gender?.male ?? 0} / ${report.studentStrength?.gender?.female ?? 0} / ${report.studentStrength?.gender?.other ?? 0}`],
      ['Admission Statistics', 'Total Applications', report.admissionStats?.total ?? 0],
      ['Admission Statistics', 'Approved Applications', report.admissionStats?.approved ?? 0],
      ['Admission Statistics', 'Conversion Rate (%)', report.admissionStats?.conversionRate ?? 0],
      ['Attendance Analytics', 'Student Attendance Rate (%)', report.attendanceAnalytics?.attendanceRate ?? 0],
      ['Attendance Analytics', 'Student Attendance Records', report.attendanceAnalytics?.totalRecords ?? 0],
      ['Staff Attendance', 'Active Staff Count', report.staffAttendanceAnalytics?.activeStaffCount ?? 0],
      ['Staff Attendance', 'Staff Attendance Rate (%)', report.staffAttendanceAnalytics?.attendanceRate ?? 0],
      ['Staff Attendance', 'Late Arrivals', report.staffAttendanceAnalytics?.lateArrivals ?? 0],
      ['Academic Performance', 'Average Score (%)', report.academicPerformance?.averagePercentage ?? 0],
      ['Academic Performance', 'Overall Pass Rate (%)', report.academicPerformance?.passRate ?? 0],
      ['Fee Collection', 'Net Collectible (INR)', report.feeCollection?.netCollectible ?? 0],
      ['Fee Collection', 'Total Collected (INR)', report.feeCollection?.totalCollected ?? 0],
      ['Fee Collection', 'Pending Balance (INR)', report.feeCollection?.totalPending ?? 0],
      ['Fee Collection', 'Collection Rate (%)', report.feeCollection?.collectionRate ?? 0],
      ['Leave Statistics', 'Total Requests', report.leaveStats?.totalRequests ?? 0],
      ['Leave Statistics', 'Approved Leave Days', report.leaveStats?.approvedDays ?? 0],
      ['Transport Allocation', 'Allocated Students', report.transportAllocation?.allocatedStudents ?? 0],
      ['Transport Allocation', 'Fleet Capacity Utilization (%)', report.transportAllocation?.utilizationRate ?? 0],
      ['Admin Activity', 'Audit Logs in Window', report.adminActivity?.auditEventsCount ?? 0],
      ['Admin Activity', 'Published Notices', report.adminActivity?.publishedNoticesCount ?? 0],
      ['Admin Activity', 'Issued Certificates', report.adminActivity?.issuedCertificatesCount ?? 0],
    ];

    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `school-analytics-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const strength = report?.studentStrength || {};
  const admissions = report?.admissionStats || {};
  const attendance = report?.attendanceAnalytics || {};
  const staffAtt = report?.staffAttendanceAnalytics || {};
  const academics = report?.academicPerformance || {};
  const fees = report?.feeCollection || {};
  const leaves = report?.leaveStats || {};
  const transport = report?.transportAllocation || {};
  const activity = report?.adminActivity || {};

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
              <BarChart3 className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">Reports &amp; Analytics</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Real-time institutional insights across student strength, admissions, attendance, staff presence, academic outcomes, fee collection, leaves, transport, and administrative activity.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadReport}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!report}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 mt-5 pt-4 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Academic Year
            </label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Academic Years</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Class
            </label>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Classes (Nursery - Class 10)</option>
              {CLASS_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Section
            </label>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Sections</option>
              {['A', 'B', 'C', 'D'].map((s) => (
                <option key={s} value={s}>
                  Section {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Department
            </label>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Exam Period
            </label>
            <select
              value={examPeriodFilter}
              onChange={(e) => setExamPeriodFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Exam Periods</option>
              <option value="FORMATIVE_1">FA-1 (Formative 1)</option>
              <option value="FORMATIVE_2">FA-2 (Formative 2)</option>
              <option value="SUMMATIVE_1">SA-1 (Summative 1)</option>
              <option value="MID_TERM">Mid-Term</option>
              <option value="HALF_YEARLY">Half-Yearly</option>
              <option value="PRE_FINAL">Pre-Final</option>
              <option value="ANNUAL">Annual Final</option>
              {(report?.examPeriods || []).map((ex) => (
                <option key={ex._id} value={ex._id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              From / Window
            </label>
            {fromDate || toDate ? (
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              />
            ) : (
              <select
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="7">Last 7 Days</option>
                <option value="30">Last 30 Days</option>
                <option value="90">Last 90 Days</option>
                <option value="365">Last 12 Months</option>
              </select>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Custom Date Range
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="From date"
                title="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-1/2 rounded-xl border border-slate-200 px-2 py-2 text-[11px] bg-white focus:border-slate-400 focus:outline-none"
              />
              <input
                type="date"
                aria-label="To date"
                title="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-1/2 rounded-xl border border-slate-200 px-2 py-2 text-[11px] bg-white focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-slate-100">
          {[
            { id: 'overview', label: 'All 9 Pillars Overview', icon: BarChart3 },
            { id: 'strength_admissions', label: 'Strength & Admissions', icon: Users },
            { id: 'attendance_leave', label: 'Attendance & Leaves', icon: ClipboardCheck },
            { id: 'academics_fees', label: 'Academics & Fees', icon: Wallet },
            { id: 'transport_activity', label: 'Transport & Admin Activity', icon: Bus },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: OVERVIEW (ALL 9 PILLARS) */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. Student Strength */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">1. Student Strength</span>
              <Users className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900">{strength.activeTotal || 0}</p>
            <p className="text-xs text-slate-500">
              Active students across {(strength.classBreakdown || []).length} classes ·{' '}
              {strength.inactiveTotal || 0} inactive/transferred
            </p>
            <div className="flex items-center gap-3 text-[11px] font-semibold pt-1">
              <span className="rounded-lg bg-blue-50 text-blue-700 px-2 py-1">
                Boys: {strength.gender?.male || 0}
              </span>
              <span className="rounded-lg bg-fuchsia-50 text-fuchsia-700 px-2 py-1">
                Girls: {strength.gender?.female || 0}
              </span>
            </div>
          </div>

          {/* 2. Admission Statistics */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">2. Admission Statistics</span>
              <GraduationCap className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900">{admissions.total || 0}</p>
            <ProgressBar value={admissions.conversionRate || 0} colorClass="bg-emerald-600" />
            <p className="text-xs text-slate-500">
              {admissions.approved || 0} approved · <span className="font-semibold text-emerald-700">{admissions.conversionRate || 0}%</span> conversion
            </p>
          </div>

          {/* 3. Student Attendance Analytics */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">3. Attendance Analytics</span>
              <ClipboardCheck className="w-4 h-4 text-sky-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900">{attendance.attendanceRate || 0}%</p>
            <ProgressBar value={attendance.attendanceRate || 0} colorClass="bg-sky-600" />
            <p className="text-xs text-slate-500">
              {attendance.totalRecords || 0} daily records in last {days}d ·{' '}
              {attendance.byStatus?.ABSENT || 0} absent entries
            </p>
          </div>

          {/* 4. Staff Attendance */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">4. Staff Attendance</span>
              <UserCheck className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900">{staffAtt.attendanceRate || 0}%</p>
            <ProgressBar value={staffAtt.attendanceRate || 0} colorClass="bg-teal-600" />
            <p className="text-xs text-slate-500">
              {staffAtt.activeStaffCount || 0} active staff · {staffAtt.lateArrivals || 0} late arrivals logged
            </p>
          </div>

          {/* 5. Academic Performance */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">5. Academic Performance</span>
              <Award className="w-4 h-4 text-violet-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900">{academics.passRate || 0}% Pass</p>
            <ProgressBar value={academics.averagePercentage || 0} colorClass="bg-violet-600" />
            <p className="text-xs text-slate-500">
              Avg Score: <span className="font-semibold text-slate-800">{academics.averagePercentage || 0}%</span> ·{' '}
              {academics.publishedExams || 0}/{academics.totalExams || 0} exams published
            </p>
          </div>

          {/* 6. Fee Collection */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">6. Fee Collection</span>
              <Wallet className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900">{fmtInr(fees.totalCollected)}</p>
            <ProgressBar value={fees.collectionRate || 0} colorClass="bg-amber-500" />
            <p className="text-xs text-slate-500">
              {fees.collectionRate || 0}% of {fmtInr(fees.netCollectible)} collected · Pending: {fmtInr(fees.totalPending)}
            </p>
          </div>

          {/* 7. Leave Statistics */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">7. Leave Statistics</span>
              <CalendarOff className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900">{leaves.totalRequests || 0}</p>
            <p className="text-xs text-slate-500">
              {leaves.approvedDays || 0} total approved leave days ·{' '}
              {leaves.byStatus?.PENDING || 0} awaiting review
            </p>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-lg bg-emerald-50 text-emerald-700 px-2 py-0.5">
                Approved: {leaves.byStatus?.APPROVED || 0}
              </span>
              <span className="rounded-lg bg-rose-50 text-rose-700 px-2 py-0.5">
                Rejected: {leaves.byStatus?.REJECTED || 0}
              </span>
            </div>
          </div>

          {/* 8. Transport Allocation */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">8. Transport Allocation</span>
              <Bus className="w-4 h-4 text-cyan-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900">{transport.allocatedStudents || 0} Students</p>
            <ProgressBar value={transport.utilizationRate || 0} colorClass="bg-cyan-600" />
            <p className="text-xs text-slate-500">
              {transport.activeRoutes || 0} active routes · {transport.activeVehicles || 0} vehicles ({transport.totalCapacity || 0} seats)
            </p>
          </div>

          {/* 9. Administrative Activity Reports */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">9. Admin Activity Reports</span>
              <Activity className="w-4 h-4 text-slate-700" />
            </div>
            <p className="text-3xl font-bold text-slate-900">{activity.auditEventsCount || 0}</p>
            <p className="text-xs text-slate-500">
              Audit events in last {days}d · {activity.publishedNoticesCount || 0} notices ·{' '}
              {activity.issuedCertificatesCount || 0} certificates
            </p>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-lg bg-slate-100 text-slate-700 px-2 py-0.5">
                Tasks Done: {activity.tasksSummary?.COMPLETED || 0}/{activity.tasksTotal || 0}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STRENGTH & ADMISSIONS */}
      {subTab === 'strength_admissions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Class-wise Student Strength</h3>
                <p className="text-xs text-slate-500">Active enrolment &amp; gender distribution</p>
              </div>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                Total: {strength.activeTotal || 0}
              </span>
            </div>

            {(strength.classBreakdown || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No active students in selected scope.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-2 pr-3">Class</th>
                      <th className="py-2 pr-3">Sections</th>
                      <th className="py-2 pr-3">Boys</th>
                      <th className="py-2 pr-3">Girls</th>
                      <th className="py-2 text-right">Strength</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {strength.classBreakdown.map((row) => (
                      <tr key={row.class}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">
                          {formatClassLabel(row.class)}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {Object.entries(row.sections || {})
                            .map(([sec, cnt]) => `${sec}: ${cnt}`)
                            .join(', ')}
                        </td>
                        <td className="py-2.5 pr-3 text-blue-700">{row.male}</td>
                        <td className="py-2.5 pr-3 text-fuchsia-700">{row.female}</td>
                        <td className="py-2.5 text-right font-bold text-slate-900">{row.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Admission Pipeline &amp; Sources</h3>
                <p className="text-xs text-slate-500">Application funnel and class demand</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                {admissions.conversionRate || 0}% Approved
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {Object.entries(admissions.byStatus || {}).map(([st, cnt]) => (
                <div key={st} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">{st}</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">{cnt}</p>
                </div>
              ))}
            </div>

            <div className="pt-2 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Applications by Class
              </p>
              {(admissions.byClass || []).length === 0 ? (
                <p className="text-xs text-slate-500">No admissions data in current scope.</p>
              ) : (
                <div className="space-y-2">
                  {admissions.byClass.map((item) => (
                    <div key={item.class} className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{formatClassLabel(item.class)}</span>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 font-bold text-slate-800">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ATTENDANCE & LEAVE */}
      {subTab === 'attendance_leave' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Student Attendance Breakdown
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {Object.entries(attendance.byStatus || {}).map(([st, cnt]) => (
                <div key={st} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">{st}</p>
                  <p className="text-base font-bold text-slate-900">{cnt}</p>
                </div>
              ))}
            </div>
            {(attendance.byClass || []).length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-[11px] font-bold uppercase text-slate-500">Class Attendance Rates</p>
                {attendance.byClass.map((c) => (
                  <div key={c.class} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-semibold">{formatClassLabel(c.class)}</span>
                      <span className="font-bold text-sky-700">{c.rate}%</span>
                    </div>
                    <ProgressBar value={c.rate} colorClass="bg-sky-600" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Staff Attendance &amp; Late Arrivals
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {Object.entries(staffAtt.byStatus || {}).map(([st, cnt]) => (
                <div key={st} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">{st}</p>
                  <p className="text-base font-bold text-slate-900">{cnt}</p>
                </div>
              ))}
            </div>
            {(staffAtt.byDepartment || []).length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-[11px] font-bold uppercase text-slate-500">By Department</p>
                {staffAtt.byDepartment.map((d) => (
                  <div key={d.department} className="flex items-center justify-between text-xs border-b border-slate-100 pb-1.5">
                    <span className="font-semibold text-slate-700">{d.department}</span>
                    <span className="text-slate-600">
                      Present: {d.present} · Late: {d.late} · Absent: {d.absent}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
              Employee Leave Statistics
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {Object.entries(leaves.byStatus || {}).map(([st, cnt]) => (
                <div key={st} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">{st}</p>
                  <p className="text-base font-bold text-slate-900">{cnt}</p>
                </div>
              ))}
            </div>
            <div className="space-y-2 pt-2">
              <p className="text-[11px] font-bold uppercase text-slate-500">Leave Categories</p>
              {(leaves.byType || []).length === 0 ? (
                <p className="text-xs text-slate-500">No leave requests logged.</p>
              ) : (
                leaves.byType.map((lt) => (
                  <div key={lt.type} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{lt.type}</span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 font-bold">{lt.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ACADEMICS & FEES */}
      {subTab === 'academics_fees' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Academic Performance Summary</h3>
                <p className="text-xs text-slate-500">
                  {academics.evaluatedEntries || 0} evaluated entries across {academics.totalExams || 0} exams
                </p>
              </div>
              <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">
                Pass Rate: {academics.passRate || 0}%
              </span>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {Object.entries(academics.gradeDistribution || {}).map(([grade, cnt]) => (
                <span key={grade} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold">
                  Grade {grade}: {cnt}
                </span>
              ))}
            </div>

            {(academics.classPerformance || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No marks records available yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2">Class</th>
                    <th className="py-2">Evaluated</th>
                    <th className="py-2">Avg %</th>
                    <th className="py-2 text-right">Pass Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {academics.classPerformance.map((cp) => (
                    <tr key={cp.class}>
                      <td className="py-2 font-semibold">{formatClassLabel(cp.class)}</td>
                      <td className="py-2">{cp.evaluated}</td>
                      <td className="py-2 font-semibold text-indigo-700">{cp.averagePercentage}%</td>
                      <td className="py-2 text-right font-bold text-emerald-700">{cp.passRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Fee Collection Ledger Analytics</h3>
                <p className="text-xs text-slate-500">{fees.recordsCount || 0} student fee accounts tracked</p>
              </div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                {fees.collectionRate || 0}% Collected
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[10px] font-semibold uppercase text-slate-500">Total Billed</p>
                <p className="text-base font-bold text-slate-900 mt-0.5">{fmtInr(fees.totalBilled)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <p className="text-[10px] font-semibold uppercase text-emerald-700">Collected</p>
                <p className="text-base font-bold text-emerald-800 mt-0.5">{fmtInr(fees.totalCollected)}</p>
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3">
                <p className="text-[10px] font-semibold uppercase text-rose-700">Pending Dues</p>
                <p className="text-base font-bold text-rose-800 mt-0.5">{fmtInr(fees.totalPending)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[10px] font-semibold uppercase text-slate-500">Concessions</p>
                <p className="text-base font-bold text-slate-900 mt-0.5">{fmtInr(fees.totalConcession)}</p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-bold uppercase text-slate-500">Collections by Payment Mode</p>
              {(fees.byMethod || []).length === 0 ? (
                <p className="text-xs text-slate-500">No fee payment transactions recorded yet.</p>
              ) : (
                fees.byMethod.map((pm) => (
                  <div key={pm.method} className="flex items-center justify-between text-xs border-b border-slate-100 pb-1.5">
                    <span className="font-semibold text-slate-700">{pm.method}</span>
                    <span className="font-bold text-slate-900">{fmtInr(pm.amount)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: TRANSPORT & ADMIN ACTIVITY */}
      {subTab === 'transport_activity' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Transport Route Allocation &amp; Fleet Utilization</h3>
                <p className="text-xs text-slate-500">
                  {transport.allocatedStudents || 0} allocated students · {transport.totalCapacity || 0} total seats ({transport.utilizationRate || 0}% utilized)
                </p>
              </div>
              <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-800">
                {transport.activeRoutes || 0} Active Routes
              </span>
            </div>

            {(transport.routeBreakdown || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No transport routes configured yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                      <th className="py-2 pr-3">Route Code</th>
                      <th className="py-2 pr-3">Route Name</th>
                      <th className="py-2 pr-3">Bus No</th>
                      <th className="py-2 pr-3">Stops</th>
                      <th className="py-2 pr-3">Annual Fee</th>
                      <th className="py-2 text-right">Students Allocated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transport.routeBreakdown.map((r) => (
                      <tr key={r.routeCode + r.routeName}>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">{r.routeCode}</td>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">{r.routeName}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{r.busNumber}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{r.stopsCount}</td>
                        <td className="py-2.5 pr-3 text-slate-700">{fmtInr(r.annualFee)}</td>
                        <td className="py-2.5 text-right font-bold text-cyan-800">{r.allocatedStudents}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Administrative Activity &amp; Audit Reports</h3>
                <p className="text-xs text-slate-500">
                  Module breakdown &amp; recent logged staff actions over the last {days} days
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                  Notices: {activity.publishedNoticesCount || 0}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                  Certificates: {activity.issuedCertificatesCount || 0}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {(activity.auditByModule || []).map((m) => (
                <span
                  key={m.module}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  {m.module}: {m.count}
                </span>
              ))}
            </div>

            {(activity.recentAuditLogs || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No administrative audit entries in this window.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                      <th className="py-2 pr-3">Timestamp</th>
                      <th className="py-2 pr-3">User</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Module</th>
                      <th className="py-2 pr-3">Action</th>
                      <th className="py-2 text-right">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activity.recentAuditLogs.map((log) => (
                      <tr key={log._id}>
                        <td className="py-2 pr-3 text-[11px] text-slate-500">{fmtDateTime(log.createdAt)}</td>
                        <td className="py-2 pr-3 font-semibold text-slate-900">{log.user}</td>
                        <td className="py-2 pr-3 text-slate-600">{log.role}</td>
                        <td className="py-2 pr-3 text-slate-700">{log.module}</td>
                        <td className="py-2 pr-3 text-slate-700">{log.action}</td>
                        <td className="py-2 text-right">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              log.result === 'DENIED'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {log.result || 'SUCCESS'}
                          </span>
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
    </div>
  );
}
