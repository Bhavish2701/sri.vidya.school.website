import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileText,
  GraduationCap,
  IndianRupee,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatClassLabel, formatCurrencyInr } from '../../lib/format';

function formatShortDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function SuperAdminExecutiveDashboard({
  user,
  clock,
  overview,
  pendingCounts,
  onNavigateTab,
  onOpenAddStudent,
  onOpenAddEmployee,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadExecutiveDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getSuperAdminExecutiveDashboard();
      setData(res?.data || null);
    } catch (err) {
      setError(err?.message || 'Unable to load Super Admin Executive Dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExecutiveDashboard();
  }, [loadExecutiveDashboard]);

  const inst = data?.institutional || {};
  const acad = data?.academic || {};
  const fin = data?.financial || {};
  const admin = data?.administrative || {};
  const act = data?.activity || {};

  // Safe real values from API (zero fabricated numbers; fallback to already-loaded real overview state while loading)
  const totalStudents = inst.totalStudents ?? overview?.studentCount?.total ?? 0;
  const totalEnrolled = inst.totalEnrolledStudents ?? overview?.studentCount?.active ?? 0;
  const exitedOrInactive = inst.inactiveOrExitedStudents ?? Math.max(0, totalStudents - totalEnrolled);
  const activeFaculty = inst.totalActiveFacultyAndStaff ?? overview?.teacherCount?.active ?? 0;
  const totalFaculty = inst.totalFacultyAndStaff ?? overview?.teacherCount?.totalStaff ?? 0;
  const totalClasses = inst.totalClasses ?? overview?.academic?.totalClasses ?? 0;
  const totalSections = inst.totalSections ?? overview?.academic?.totalSections ?? 0;
  const seatCapacity = inst.totalSeatCapacity ?? 0;
  const newAdmissions = inst.newAdmissionApplications ?? overview?.approvals?.pendingAdmissions ?? 0;
  const totalAdmissions = inst.totalAdmissions ?? 0;

  const stuAtt = inst.studentAttendanceToday || {
    isMarkedToday: Boolean(overview?.attendance?.isMarkedToday),
    marked: overview?.attendance?.expectedStudents ?? 0,
    present: overview?.attendance?.todayPresent ?? 0,
    absent: overview?.attendance?.todayAbsent ?? 0,
    onLeave: 0,
    percentage: overview?.attendance?.schoolAttendancePercentage ?? 0,
  };

  const stfAtt = inst.staffAttendanceToday || {
    isMarkedToday: false,
    totalStaff: totalFaculty,
    marked: 0,
    present: overview?.staffAttendance?.presentToday ?? 0,
    late: 0,
    onLeave: overview?.staffAttendance?.onLeaveToday ?? 0,
    absent: 0,
    percentage: overview?.staffAttendance?.attendancePercentage ?? 0,
  };

  const pendingApprovalsTotal = admin.pendingApprovalsTotal ?? pendingCounts?.approvalCentreTotal ?? 0;
  const dailySeries = Array.isArray(fin.dailyCollectionSeries) ? fin.dailyCollectionSeries : [];
  const maxDailyVal = Math.max(1, ...dailySeries.map((d) => Number(d.amount || 0)));

  const quickActions = [
    {
      label: 'Add Student',
      icon: UserPlus,
      primary: true,
      onClick: () => (onOpenAddStudent ? onOpenAddStudent() : onNavigateTab('students')),
    },
    {
      label: 'Add Employee',
      icon: Plus,
      onClick: () => (onOpenAddEmployee ? onOpenAddEmployee() : onNavigateTab('teachers')),
    },
    {
      label: 'Create Announcement',
      icon: Megaphone,
      onClick: () => onNavigateTab('notices'),
    },
    {
      label: 'Approve Request',
      icon: ClipboardCheck,
      badge: pendingApprovalsTotal,
      onClick: () => onNavigateTab('approvals'),
    },
    {
      label: 'Publish Results',
      icon: Award,
      onClick: () => onNavigateTab('examinations'),
    },
    {
      label: 'Review Financial Reports',
      icon: Wallet,
      onClick: () => onNavigateTab('financial-reports'),
    },
    {
      label: 'Manage Permissions',
      icon: ShieldCheck,
      onClick: () => onNavigateTab('permissions'),
    },
  ];

  const institutionalCards = [
    {
      label: 'Total Students',
      value: totalStudents,
      sub: `${exitedOrInactive} inactive / alumni / exited`,
      icon: Users,
      tab: 'students',
    },
    {
      label: 'Total Enrolled Students',
      value: totalEnrolled,
      sub: seatCapacity > 0 ? `Across ${seatCapacity} sanctioned seats` : 'Active campus roll',
      icon: GraduationCap,
      tab: 'students',
    },
    {
      label: 'Active Faculty & Staff',
      value: activeFaculty,
      sub: `${totalFaculty} total staff on register`,
      icon: UserCheck,
      tab: 'teachers',
    },
    {
      label: 'Classes & Sections',
      value: `${totalClasses} / ${totalSections}`,
      sub: `${totalClasses} grades • ${totalSections} active sections`,
      icon: Building2,
      tab: 'academics',
    },
    {
      label: 'New Admission Applications',
      value: newAdmissions,
      sub: `${totalAdmissions} total applications received`,
      icon: FileCheck2,
      tab: 'students',
    },
    {
      label: 'Student Attendance Today',
      value: stuAtt.isMarkedToday ? `${stuAtt.percentage}%` : 'Not Marked',
      sub: stuAtt.isMarkedToday
        ? `${stuAtt.present} present • ${stuAtt.absent} absent • ${stuAtt.onLeave} leave`
        : '0 registers submitted today',
      icon: CheckCircle2,
      tab: 'attendance',
    },
    {
      label: 'Staff Attendance Today',
      value: stfAtt.isMarkedToday ? `${stfAtt.percentage}%` : 'Not Marked',
      sub: stfAtt.isMarkedToday
        ? `${stfAtt.present} present • ${stfAtt.late} late • ${stfAtt.onLeave} leave`
        : `${stfAtt.totalStaff} total staff registered`,
      icon: Clock,
      tab: 'attendance',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Principal Banner */}
      <div className="bg-surface-obsidian text-white border border-brand-accent/40 rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui mb-3">
            <Sparkles className="w-3 h-3 text-brand-accent" />
            <span>
              Super Admin Portal • {user?.designation || user?.role || 'PRINCIPAL'}
            </span>
          </div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight">
            {user?.fullName || 'Principal — Executive Command'}
          </h1>
          <p className="text-xs sm:text-sm text-white/75 mt-1 max-w-2xl">
            Live institutional governance across admissions, academics, finance, approvals, and school-wide security at Sri Vidya EM High School.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-2xl bg-accent-soft/15 border border-brand-accent/40 px-4 py-3 text-left">
            <div className="font-mono text-[10px] uppercase text-accent-dark-ui">Executive Approvals</div>
            <div className="font-mono text-lg font-bold tabular-nums text-white mt-0.5">
              {pendingApprovalsTotal} Pending
            </div>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/15 px-4 py-3">
            <div className="font-mono text-[10px] uppercase text-white/60">Campus Clock (IST)</div>
            <div className="font-mono text-lg font-bold tabular-nums mt-0.5">{clock}</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-accent-soft border border-brand-accent/40 px-4 py-3 text-xs text-brand-dark flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadExecutiveDashboard}
            className="font-bold underline shrink-0"
          >
            Retry Sync
          </button>
        </div>
      )}

      {/* Executive Quick Actions */}
      <div className="bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-brand-dark">Principal Quick Actions</h2>
            <p className="text-xs text-ink-muted">
              Direct execution shortcuts to admissions, staff provisioning, notices, approvals, results, finance &amp; access control
            </p>
          </div>
          <div className="flex items-center gap-2">
            {data?.refreshedAt && (
              <span className="font-mono text-[10px] text-ink-muted hidden sm:inline">
                Synced {new Date(data.refreshedAt).toLocaleTimeString('en-IN')}
              </span>
            )}
            <button
              type="button"
              onClick={loadExecutiveDashboard}
              disabled={loading}
              className="rounded-full bg-surface-tint border border-border-sand px-3.5 py-1.5 font-mono text-[10px] font-bold text-brand-dark inline-flex items-center gap-1.5 hover:bg-border-sand/40 transition"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Refreshing...' : 'Refresh Live Data'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.label}
                type="button"
                onClick={qa.onClick}
                className={`rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-2 transition ${
                  qa.primary
                    ? 'bg-brand-dark text-white hover:bg-navy-hover'
                    : 'bg-surface-card text-brand-dark border border-brand-dark/30 hover:bg-surface-tint'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{qa.label}</span>
                {typeof qa.badge === 'number' && qa.badge > 0 && (
                  <span className="rounded-full bg-accent-soft text-accent-gold-ink border border-brand-accent/40 px-1.5 py-0.5 font-mono text-[10px]">
                    {qa.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION A: Institutional Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-bold">
              A • Institutional Overview
            </span>
            <h2 className="text-base font-bold text-brand-dark">Campus Enrollment, Staffing &amp; Daily Attendance</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('analytics')}
            className="text-xs font-bold text-brand-accent hover:underline"
          >
            Full Analytics
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {institutionalCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => onNavigateTab(card.tab)}
                className="text-left bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.25rem] p-4 sm:p-5 hover:bg-surface-tint/35 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted font-semibold">
                    {card.label}
                  </span>
                  <Icon className="w-4 h-4 text-brand-accent shrink-0" />
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-brand-dark mt-2">
                  {card.value}
                </div>
                <div className="text-[11px] text-ink-muted mt-1">{card.sub}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION B: Academic Overview */}
      <section className="bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-bold">
              B • Academic Overview
            </span>
            <h2 className="text-base font-bold text-brand-dark">
              Examinations, Subject &amp; Class Performance, Syllabus &amp; Student Support
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <button
              type="button"
              onClick={() => onNavigateTab('examinations')}
              className="text-brand-accent hover:underline"
            >
              Examinations
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('academic-reports')}
              className="text-brand-dark hover:underline"
            >
              Academic Reports
            </button>
          </div>
        </div>

        {/* Academic Summary KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-2xl bg-surface-tint p-4 border border-border-sand/70">
            <div className="font-mono text-[10px] uppercase text-ink-muted">Examination Schedules</div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1">
              {acad.upcomingExamsCount ?? 0} Cycles
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              {acad.upcomingSchedulesCount ?? 0} scheduled exam papers ahead
            </div>
          </div>

          <div className="rounded-2xl bg-surface-tint p-4 border border-border-sand/70">
            <div className="font-mono text-[10px] uppercase text-ink-muted">Published Exam Results</div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1">
              {acad.publishedExamsCount ?? 0} / {acad.totalExams ?? 0}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              Pass Rate {acad.overallPassRate ?? 0}% • Avg {acad.overallAveragePercentage ?? 0}%
            </div>
          </div>

          <div className="rounded-2xl bg-surface-tint p-4 border border-border-sand/70">
            <div className="font-mono text-[10px] uppercase text-ink-muted">Syllabus Completion</div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1">
              {acad.syllabusCompletion?.averagePercentage ?? 0}%
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              {acad.syllabusCompletion?.completedChapters ?? 0}/{acad.syllabusCompletion?.totalChapters ?? 0} chapters ({acad.syllabusCompletion?.totalPlans ?? 0} plans)
            </div>
          </div>

          <div className="rounded-2xl bg-accent-soft p-4 border border-brand-accent/40">
            <div className="font-mono text-[10px] uppercase text-accent-gold-ink font-bold">
              Academic Attention Needed
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1">
              {acad.studentsRequiringAttentionCount ?? 0} Students
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              Scored below 45% or FAILED status in marksheets
            </div>
          </div>
        </div>

        {/* Academic Detail Grids */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Class-wise Performance */}
          <div className="rounded-2xl border border-border-sand p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-brand-dark">Class-wise Academic Performance</h3>
              <span className="font-mono text-[10px] text-ink-muted">
                {(acad.classWisePerformance || []).length} Classes Evaluated
              </span>
            </div>
            {(acad.classWisePerformance || []).length === 0 ? (
              <div className="py-4 text-ink-muted">No evaluated marksheets recorded yet.</div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {acad.classWisePerformance.map((row) => (
                  <div
                    key={row.className}
                    className="rounded-xl bg-brand-cream px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-bold text-brand-dark">{formatClassLabel(row.className)}</span>
                      <span className="ml-2 font-mono text-[10px] text-ink-muted">
                        ({row.evaluated} evaluated)
                      </span>
                    </div>
                    <div className="font-mono text-[11px] font-bold text-brand-dark">
                      Avg {row.averagePercentage}% • <span className="text-accent-gold-ink">Pass {row.passRate}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Subject-wise Performance */}
          <div className="rounded-2xl border border-border-sand p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-brand-dark">Subject-wise Performance</h3>
              <span className="font-mono text-[10px] text-ink-muted">
                {(acad.subjectWisePerformance || []).length} Subjects
              </span>
            </div>
            {(acad.subjectWisePerformance || []).length === 0 ? (
              <div className="py-4 text-ink-muted">No subject mark breakdowns recorded yet.</div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {acad.subjectWisePerformance.map((sub) => (
                  <div
                    key={sub.subject}
                    className="rounded-xl bg-brand-cream px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-brand-dark truncate">{sub.subject}</span>
                      <span className="ml-2 font-mono text-[10px] text-ink-muted">
                        ({sub.evaluated} entries)
                      </span>
                    </div>
                    <div className="font-mono text-[11px] font-bold text-brand-dark shrink-0">
                      Avg {sub.averagePercentage}% • <span className="text-accent-gold-ink">Pass {sub.passRate}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Examination Schedules & Published Results */}
          <div className="rounded-2xl border border-border-sand p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-brand-dark">Examination Schedules &amp; Published Results</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('examinations')}
                className="font-bold text-brand-accent"
              >
                Open Exams
              </button>
            </div>
            {(acad.upcomingExams || []).length === 0 && (acad.publishedExams || []).length === 0 ? (
              <div className="py-4 text-ink-muted">No examination cycles or published results in database.</div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(acad.upcomingExams || []).slice(0, 4).map((ex) => (
                  <div
                    key={ex._id}
                    className="rounded-xl bg-brand-cream px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-brand-dark truncate">{ex.name}</div>
                      <div className="font-mono text-[10px] text-ink-muted">
                        {formatShortDate(ex.startDate)} • {Array.isArray(ex.classes) && ex.classes.length ? ex.classes.join(', ') : 'All Classes'}
                      </div>
                    </div>
                    <span className="rounded-full bg-surface-card border border-border-sand px-2.5 py-0.5 font-mono text-[10px] font-bold text-brand-dark shrink-0">
                      {ex.status || 'UPCOMING'}
                    </span>
                  </div>
                ))}
                {(acad.publishedExams || []).slice(0, 3).map((ex) => (
                  <div
                    key={`pub-${ex._id}`}
                    className="rounded-xl bg-accent-soft px-3 py-2 flex items-center justify-between gap-2 border border-brand-accent/30"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-brand-dark truncate">{ex.name}</div>
                      <div className="font-mono text-[10px] text-accent-gold-ink">
                        Published {formatShortDate(ex.publishedAt || ex.endDate)}
                      </div>
                    </div>
                    <span className="rounded-full bg-brand-dark text-white px-2.5 py-0.5 font-mono text-[10px] font-bold shrink-0">
                      PUBLISHED
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Students Requiring Academic Attention */}
          <div className="rounded-2xl border border-border-sand p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-brand-dark">Students Requiring Academic Attention</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('academic-reports')}
                className="font-bold text-brand-accent"
              >
                Intervention View
              </button>
            </div>
            {(acad.studentsRequiringAttention || []).length === 0 ? (
              <div className="py-4 text-ink-muted">No at-risk student marksheets (&lt;45% or FAILED) recorded.</div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {acad.studentsRequiringAttention.map((st, idx) => (
                  <div
                    key={st.studentId || idx}
                    className="rounded-xl bg-accent-soft/60 border border-brand-accent/30 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-brand-dark truncate">{st.fullName}</div>
                      <div className="font-mono text-[10px] text-ink-muted">
                        {st.admissionNo} • {formatClassLabel(st.className)} {st.section}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <span className="font-bold text-accent-gold-ink">{st.percentage}% ({st.overallGrade})</span>
                      <div className="text-[9px] text-brand-dark font-bold">{st.resultStatus}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION C: Financial Overview */}
      <section className="bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-bold">
              C • Financial Overview
            </span>
            <h2 className="text-base font-bold text-brand-dark">
              Fee Billing, Collections, Concessions, Refunds &amp; Daily/Monthly Cashflow
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <button
              type="button"
              onClick={() => onNavigateTab('financial-approvals')}
              className="text-brand-accent hover:underline"
            >
              Financial Approvals
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('financial-reports')}
              className="text-brand-dark hover:underline"
            >
              Financial Reports
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 text-xs">
          <div className="rounded-2xl bg-brand-cream border border-border-sand p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-ink-muted">Total Fees Billed</span>
              <IndianRupee className="w-4 h-4 text-brand-accent" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1.5">
              {formatCurrencyInr(fin.totalFeesBilled ?? 0)}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">Gross invoiced across student ledgers</div>
          </div>

          <div className="rounded-2xl bg-brand-cream border border-border-sand p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-ink-muted">Total Fees Collected</span>
              <TrendingUp className="w-4 h-4 text-brand-dark" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1.5">
              {formatCurrencyInr(fin.totalFeesCollected ?? 0)}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">Verified &amp; reconciled receipts</div>
          </div>

          <div className="rounded-2xl bg-accent-soft border border-brand-accent/40 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase text-accent-gold-ink font-bold">
                Outstanding Fee Balance
              </span>
              <Wallet className="w-4 h-4 text-accent-gold-ink" />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1.5">
              {formatCurrencyInr(fin.outstandingFeeBalance ?? 0)}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              {fin.overdueLedgersCount ?? 0} overdue fee ledgers
            </div>
          </div>

          <div className="rounded-2xl bg-brand-cream border border-border-sand p-4">
            <div className="font-mono text-[10px] uppercase text-ink-muted">Fee Concessions</div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1.5">
              {formatCurrencyInr(fin.feeConcessionsTotal ?? 0)}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              {fin.concessionLedgersCount ?? 0} granted • {fin.pendingConcessionRequestsCount ?? 0} requests pending
            </div>
          </div>

          <div className="rounded-2xl bg-brand-cream border border-border-sand p-4">
            <div className="font-mono text-[10px] uppercase text-ink-muted">Refund Requests</div>
            <div className="text-xl font-bold font-mono tabular-nums text-brand-dark mt-1.5">
              {fin.refundRequestsPendingCount ?? 0} Pending
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              {formatCurrencyInr(fin.refundRequestsPendingAmount ?? 0)} pending • {fin.refundRequestsTotalCount ?? 0} total
            </div>
          </div>

          <div className="rounded-2xl bg-surface-obsidian text-white p-4 border border-brand-accent/40">
            <div className="font-mono text-[10px] uppercase text-accent-dark-ui">
              Daily &amp; Monthly Collections
            </div>
            <div className="text-lg font-bold font-mono tabular-nums mt-1">
              Today: {formatCurrencyInr(fin.dailyCollectionAmount ?? 0)}
            </div>
            <div className="text-xs font-mono text-white/85 mt-0.5">
              Month ({fin.monthLabel || 'Current'}): {formatCurrencyInr(fin.monthlyCollectionAmount ?? 0)} ({fin.monthlyCollectionCount ?? 0} txns)
            </div>
          </div>
        </div>

        {/* 7-Day Real Collection Strip */}
        {dailySeries.length > 0 && (
          <div className="rounded-2xl bg-brand-cream border border-border-sand p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-brand-dark">7-Day Realized Collection Pulse</span>
              <span className="font-mono text-[10px] text-ink-muted">
                {fin.dailyCollectionCount ?? 0} payments recorded today
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end pt-2">
              {dailySeries.map((day) => {
                const pct = day.amount > 0 ? Math.max(14, Math.round((day.amount / maxDailyVal) * 100)) : 6;
                return (
                  <div key={day.date} className="flex flex-col items-center gap-1">
                    <div className="w-full h-14 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[36px] rounded-t-md ${
                          day.amount > 0 ? 'bg-brand-dark' : 'bg-border-sand/50'
                        }`}
                        style={{ height: `${pct}%` }}
                        title={`${day.date}: ${formatCurrencyInr(day.amount)} (${day.count} txns)`}
                      />
                    </div>
                    <span className="font-mono text-[9px] text-ink-muted">{day.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* SECTION D: Administrative Overview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-bold">
              D • Administrative Overview
            </span>
            <h2 className="text-base font-bold text-brand-dark">
              Approvals, Leaves, Certificates, Enquiries, Appointments &amp; Tasks
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('approvals')}
            className="text-xs font-bold text-brand-accent hover:underline"
          >
            Open Approval Centre
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
          {[
            { label: 'Pending Approvals', value: pendingApprovalsTotal, sub: 'All queues', tab: 'approvals', highlight: true },
            { label: 'Staff Leaves', value: admin.staffLeaveRequestsPending ?? 0, sub: `${admin.staffLeaveRequestsTotal ?? 0} total`, tab: 'leaves' },
            { label: 'Certificates', value: admin.certificateRequestsPending ?? 0, sub: `${admin.certificateRequestsTotal ?? 0} total`, tab: 'certificates' },
            { label: 'Admission Enquiries', value: admin.admissionEnquiriesOpen ?? 0, sub: `${admin.admissionEnquiriesTotal ?? 0} total`, tab: 'appointments' },
            { label: 'Parent Enquiries', value: admin.parentEnquiriesOpen ?? 0, sub: `${admin.parentEnquiriesTotal ?? 0} total`, tab: 'communication' },
            { label: 'Appointments', value: admin.upcomingAppointmentsCount ?? 0, sub: `${admin.pendingAppointmentsCount ?? 0} awaiting`, tab: 'appointments' },
            { label: 'Pending Tasks', value: admin.pendingTasksCount ?? 0, sub: `${admin.overdueTasksCount ?? 0} overdue`, tab: 'tasks' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className={`text-left rounded-[1.25rem] p-4 border border-t-[3px] border-t-brand-accent transition ${
                item.highlight
                  ? 'bg-accent-soft border-brand-accent/50'
                  : 'bg-surface-card border-border-sand hover:bg-surface-tint/40'
              }`}
            >
              <div className="font-mono text-[10px] uppercase text-ink-muted">{item.label}</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-brand-dark mt-1.5">
                {item.value}
              </div>
              <div className="text-[10px] text-ink-muted mt-0.5">{item.sub}</div>
            </button>
          ))}
        </div>

        {/* Priority Queue + Upcoming Appointments & Pending Tasks */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-brand-dark">Executive Approval Queue</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('approvals')}
                className="font-bold text-brand-accent"
              >
                Review All ({pendingApprovalsTotal})
              </button>
            </div>
            {(admin.approvalQueue || []).length === 0 ? (
              <div className="rounded-2xl bg-brand-cream px-4 py-6 text-center text-ink-muted">
                No pending approvals requiring Principal action right now.
              </div>
            ) : (
              <div className="space-y-2">
                {admin.approvalQueue.slice(0, 6).map((item, idx) => (
                  <button
                    key={`${item.domain}-${item.id || idx}`}
                    type="button"
                    onClick={() => onNavigateTab(item.targetTab || 'approvals')}
                    className="w-full text-left rounded-2xl bg-brand-cream px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-surface-tint transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-brand-dark text-white px-2 py-0.5 font-mono text-[9px] font-bold">
                          {item.domain}
                        </span>
                        <span className="font-bold text-brand-dark truncate">{item.title}</span>
                      </div>
                      {item.subtitle && (
                        <div className="text-[11px] text-ink-muted mt-0.5 truncate">{item.subtitle}</div>
                      )}
                    </div>
                    <span className="rounded-full bg-accent-soft text-accent-gold-ink border border-brand-accent/40 px-2.5 py-0.5 font-mono text-[10px] font-bold shrink-0">
                      {item.status || 'PENDING'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-brand-dark">Upcoming Appointments</h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('appointments')}
                  className="font-bold text-brand-accent"
                >
                  Schedule
                </button>
              </div>
              {(admin.upcomingAppointments || []).length === 0 ? (
                <div className="rounded-xl bg-brand-cream px-3 py-3 text-ink-muted">
                  No upcoming campus or Principal appointments scheduled.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {admin.upcomingAppointments.slice(0, 3).map((ap) => (
                    <div key={ap._id} className="rounded-xl bg-brand-cream px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-brand-dark truncate">{ap.parentName} — {ap.appointmentCategory}</div>
                        <div className="font-mono text-[10px] text-ink-muted">{formatShortDate(ap.date)} • {ap.time}</div>
                      </div>
                      <span className="font-mono text-[9px] font-bold px-2 py-0.5 rounded-full bg-surface-card border border-border-sand">
                        {ap.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-brand-dark">Pending Tasks</h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('tasks')}
                  className="font-bold text-brand-accent"
                >
                  All Tasks ({admin.pendingTasksCount ?? 0})
                </button>
              </div>
              {(admin.pendingTasks || []).length === 0 ? (
                <div className="rounded-xl bg-brand-cream px-3 py-3 text-ink-muted">
                  No pending staff tasks in database.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {admin.pendingTasks.slice(0, 3).map((t) => (
                    <div key={t._id} className="rounded-xl bg-brand-cream px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-brand-dark truncate">{t.title}</div>
                        <div className="font-mono text-[10px] text-ink-muted">
                          {t.assignedToName || 'Unassigned'} • Due {formatShortDate(t.deadline)}
                        </div>
                      </div>
                      <span className="font-mono text-[9px] font-bold px-2 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink border border-brand-accent/40">
                        {t.priority}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION E: School Activity */}
      <section className="space-y-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-bold">
            E • School Activity
          </span>
          <h2 className="text-base font-bold text-brand-dark">
            Latest Notices, Upcoming Events, Administrative Actions &amp; Security Alerts
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Latest Notices */}
          <div className="bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-brand-accent" />
                <h3 className="text-sm font-bold text-brand-dark">Latest Notices</h3>
              </div>
              <button type="button" onClick={() => onNavigateTab('notices')} className="font-bold text-brand-accent">
                Notices &amp; Circulars
              </button>
            </div>
            {(act.latestNotices || []).length === 0 ? (
              <div className="rounded-xl bg-brand-cream px-4 py-5 text-ink-muted">No published school notices yet.</div>
            ) : (
              <div className="space-y-2">
                {act.latestNotices.slice(0, 5).map((n) => (
                  <div key={n._id} className="rounded-xl bg-brand-cream px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-brand-dark truncate">{n.title}</span>
                      <span className="font-mono text-[10px] text-accent-gold-ink shrink-0">
                        {n.priority || 'NORMAL'} • {formatShortDate(n.publishedAt || n.createdAt)}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-muted mt-0.5 line-clamp-1">{n.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Events */}
          <div className="bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-brand-accent" />
                <h3 className="text-sm font-bold text-brand-dark">Upcoming Events</h3>
              </div>
              <button type="button" onClick={() => onNavigateTab('events')} className="font-bold text-brand-accent">
                Events Calendar
              </button>
            </div>
            {(act.upcomingEvents || []).length === 0 ? (
              <div className="rounded-xl bg-brand-cream px-4 py-5 text-ink-muted">No upcoming school events scheduled.</div>
            ) : (
              <div className="space-y-2">
                {act.upcomingEvents.slice(0, 5).map((ev) => (
                  <div key={ev._id} className="rounded-xl bg-brand-cream px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-brand-dark truncate">{ev.title}</div>
                      <div className="font-mono text-[10px] text-ink-muted">
                        {formatShortDate(ev.startDate)} • {ev.venue || 'Main Campus'}
                      </div>
                    </div>
                    <span className="rounded-full bg-surface-card border border-border-sand px-2.5 py-0.5 font-mono text-[10px] font-bold text-brand-dark shrink-0">
                      {ev.category || 'EVENT'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Administrative Actions */}
          <div className="bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-brand-accent" />
                <h3 className="text-sm font-bold text-brand-dark">Recent Administrative Actions</h3>
              </div>
              <button type="button" onClick={() => onNavigateTab('activity')} className="font-bold text-brand-accent">
                Full Audit Log
              </button>
            </div>
            {(act.recentAdminActions || []).length === 0 ? (
              <div className="rounded-xl bg-brand-cream px-4 py-5 text-ink-muted">No recent audit actions logged.</div>
            ) : (
              <div className="space-y-2">
                {act.recentAdminActions.slice(0, 6).map((log, idx) => (
                  <div key={log._id || idx} className="rounded-xl bg-brand-cream px-3.5 py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-brand-dark truncate">
                        {log.action} • <span className="text-accent-gold-ink">{log.module}</span>
                      </div>
                      <div className="text-[11px] text-ink-muted truncate">
                        By {log.user} ({log.role}) • Ref: {log.recordReference || 'N/A'}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold shrink-0 ${
                        log.result === 'DENIED'
                          ? 'bg-accent-soft text-accent-gold-ink border border-brand-accent/40'
                          : 'bg-brand-dark text-white'
                      }`}
                    >
                      {log.result || 'SUCCESS'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Important Security Alerts */}
          <div className="bg-surface-card border border-border-sand border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-accent-gold-ink" />
                <h3 className="text-sm font-bold text-brand-dark">Important Security Alerts</h3>
              </div>
              <button type="button" onClick={() => onNavigateTab('platform-admin')} className="font-bold text-brand-accent">
                Security Center ({act.securityAlertCount ?? 0})
              </button>
            </div>
            {(act.importantSecurityAlerts || []).length === 0 ? (
              <div className="rounded-xl bg-brand-cream px-4 py-5 text-ink-muted flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-brand-dark shrink-0" />
                <span>No open security alerts, denied accesses, or breach incidents recorded.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {act.importantSecurityAlerts.slice(0, 6).map((al, idx) => (
                  <div
                    key={al.id || idx}
                    className="rounded-xl bg-accent-soft/75 border border-brand-accent/40 px-3.5 py-2.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-brand-dark flex items-center gap-1.5 truncate">
                        <AlertTriangle className="w-3.5 h-3.5 text-accent-gold-ink shrink-0" />
                        <span className="truncate">{al.title}</span>
                      </div>
                      <div className="text-[11px] text-ink-muted mt-0.5 truncate">{al.detail}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="rounded-full bg-brand-dark text-white px-2 py-0.5 font-mono text-[9px] font-bold">
                        {al.severity}
                      </span>
                      <div className="font-mono text-[9px] text-ink-muted mt-1">{formatShortDate(al.timestamp)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
