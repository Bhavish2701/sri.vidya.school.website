import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileText,
  GraduationCap,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../../lib/api';

function formatClassLabel(val) {
  const s = String(val || '').trim();
  if (!s) return 'Unassigned';
  if (/^(nursery|lkg|ukg)$/i.test(s)) return s.toUpperCase() === 'NURSERY' ? 'Nursery' : s.toUpperCase();
  if (/^class\s+/i.test(s)) return s;
  return `Class ${s}`;
}

export default function SubSuperAdminDashboard({
  user,
  clock,
  overview,
  pendingCounts,
  onNavigateTab,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadExecutiveDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getSubSuperAdminDashboard();
      setData(res?.data || null);
    } catch (err) {
      setError(err?.message || 'Unable to load Sub Super Admin dashboard summary');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExecutiveDashboard();
  }, [loadExecutiveDashboard]);

  const totalStudents = data?.totalStudents || {
    active: overview?.studentCount?.active ?? 0,
    total: overview?.studentCount?.total ?? 0,
  };
  const totalFaculty = data?.totalFacultyAndStaff || {
    active: overview?.teacherCount?.active ?? 0,
    total: overview?.teacherCount?.totalStaff ?? overview?.teacherCount?.total ?? 0,
  };
  const classSection = data?.classSectionStrength || {
    totalClasses: overview?.academic?.totalClasses ?? 0,
    totalSections: overview?.academic?.totalSections ?? 0,
    breakdown: [],
  };
  const stuAtt = data?.studentAttendanceToday || {
    marked: overview?.attendance?.expectedStudents ?? 0,
    present: overview?.attendance?.todayPresent ?? 0,
    absent: overview?.attendance?.todayAbsent ?? 0,
    onLeave: 0,
    percentage: overview?.attendance?.schoolAttendancePercentage ?? 0,
  };
  const staffAtt = data?.staffAttendanceSummary || {
    totalStaff: totalFaculty.total,
    marked: 0,
    present: overview?.staffAttendance?.presentToday ?? 0,
    late: 0,
    onLeave: overview?.staffAttendance?.onLeaveToday ?? 0,
    absent: 0,
    percentage: overview?.staffAttendance?.attendancePercentage ?? 0,
  };
  const acadPerf = data?.academicPerformance || {
    averagePercentage: 0,
    passRate: overview?.academic?.overallPassRate ?? 0,
    evaluatedEntries: 0,
    totalExams: overview?.academic?.totalExams ?? 0,
    publishedExams: 0,
  };
  const approvals = data?.approvals || {
    totalPending: pendingCounts?.approvalCentreTotal ?? 0,
    pendingLeaves: overview?.approvals?.pendingLeaves ?? 0,
    feeApprovalRequests: pendingCounts?.feeApprovals ?? 0,
    certificateRequests: pendingCounts?.certificates ?? 0,
    pendingAdmissions: overview?.approvals?.pendingAdmissions ?? 0,
    pendingAppointments: 0,
    queue: [],
  };

  const upcomingExams = Array.isArray(data?.upcomingExams) ? data.upcomingExams : [];
  const upcomingEvents = Array.isArray(data?.upcomingEvents) ? data.upcomingEvents : [];
  const recentActivities = Array.isArray(data?.recentAdminActivities) ? data.recentAdminActivities : [];
  const importantNotifications = Array.isArray(data?.importantNotifications) ? data.importantNotifications : [];

  const quickActions = [
    {
      label: 'Review Pending Approvals',
      tab: 'approvals',
      badge: approvals.totalPending,
      primary: true,
      icon: ClipboardCheck,
    },
    {
      label: 'View Academic Reports',
      tab: 'academic-reports',
      icon: Award,
    },
    {
      label: 'Manage Permissions',
      tab: 'permissions',
      icon: ShieldCheck,
    },
    {
      label: 'Review Staff Leave',
      tab: 'leaves',
      badge: approvals.pendingLeaves,
      icon: FileCheck2,
    },
    {
      label: 'View Examination Status',
      tab: 'examinations',
      icon: GraduationCap,
    },
  ];

  const approvalCards = [
    {
      label: 'Pending Approval Requests',
      value: approvals.totalPending,
      sub: `${approvals.pendingAdmissions || 0} admissions • ${approvals.pendingAppointments || 0} appointments`,
      tab: 'approvals',
      tone: 'border-amber-300 bg-amber-50/70',
      icon: ClipboardCheck,
    },
    {
      label: 'Pending Leave Applications',
      value: approvals.pendingLeaves,
      sub: 'Faculty & staff requests awaiting review',
      tab: 'leaves',
      tone: 'border-black/10 bg-surface-card',
      icon: Calendar,
    },
    {
      label: 'Fee Approval Requests',
      value: approvals.feeApprovalRequests,
      sub: 'Concessions, waivers & adjustments',
      tab: 'fee-approvals',
      tone: 'border-black/10 bg-surface-card',
      icon: IndianRupee,
    },
    {
      label: 'Certificate Requests',
      value: approvals.certificateRequests,
      sub: 'Bonafide, Study & TC authorizations',
      tab: 'certificates',
      tone: 'border-black/10 bg-surface-card',
      icon: FileText,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Executive Governance Banner */}
      <div className="bg-surface-obsidian text-white border border-white/15 rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui mb-3">
            <Sparkles className="w-3 h-3" />
            <span>
              Sub Super Admin Governance • {user?.designation || user?.role || 'VICE PRINCIPAL'}
            </span>
          </div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight">
            {user?.fullName || 'Vice Principal'}
          </h1>
          <p className="text-xs sm:text-sm text-white/75 mt-1 max-w-2xl">
            School-wide monitoring, pending approval decisions, academic governance, and audit oversight across Sri Vidya EM High School.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-2xl bg-amber-400/15 border border-amber-300/30 px-4 py-3 text-left">
            <div className="font-mono text-[10px] uppercase text-accent-dark-ui">Awaiting Decision</div>
            <div className="font-mono text-lg font-bold tabular-nums text-white mt-0.5">
              {approvals.totalPending} Pending
            </div>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3">
            <div className="font-mono text-[10px] uppercase text-white/80">Campus Clock (IST)</div>
            <div className="font-mono text-lg font-bold tabular-nums mt-0.5">{clock}</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadExecutiveDashboard}
            className="font-bold underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Priority 1: Executive Quick Actions */}
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">Executive Quick Actions</h2>
            <p className="text-xs text-brand-dark/60">
              Direct governance shortcuts for approvals, academics, leave review, and hierarchy permissions
            </p>
          </div>
          <button
            type="button"
            onClick={loadExecutiveDashboard}
            disabled={loading}
            className="rounded-full bg-surface-tint border border-black/10 px-3 py-1.5 font-mono text-[10px] font-bold inline-flex items-center gap-1.5 hover:border-black/25"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh Overview'}</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                type="button"
                onClick={() => onNavigateTab(act.tab)}
                className={`rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-2 transition ${
                  act.primary
                    ? 'bg-brand-dark text-white hover:opacity-95'
                    : 'bg-surface-tint border border-black/10 text-brand-dark hover:border-black/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{act.label}</span>
                {typeof act.badge === 'number' && act.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      act.primary ? 'bg-amber-400 text-slate-950' : 'bg-brand-dark text-white'
                    }`}
                  >
                    {act.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Priority 2: Pending Approvals Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {approvalCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.tab)}
              className={`text-left border rounded-[1.5rem] p-5 transition hover:border-black/25 ${card.tone}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/60">
                  {card.label}
                </span>
                <Icon className="w-4 h-4 text-brand-accent shrink-0" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-2">{card.value}</div>
              <div className="text-[11px] text-brand-dark/65 mt-1">{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Priority 3: School-Wide Monitoring KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/55">
              Total Students
            </span>
            <Users className="w-4 h-4 text-brand-accent" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">
            {totalStudents.active}
          </div>
          <div className="text-[11px] text-brand-dark/60 mt-1">
            {totalStudents.total} total records
          </div>
        </div>

        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/55">
              Faculty &amp; Staff
            </span>
            <UserCheck className="w-4 h-4 text-brand-accent" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">
            {totalFaculty.active}
          </div>
          <div className="text-[11px] text-brand-dark/60 mt-1">
            {totalFaculty.total} total employees
          </div>
        </div>

        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/55">
              Today&apos;s Student Attendance
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">
            {stuAtt.percentage}%
          </div>
          <div className="text-[11px] text-brand-dark/60 mt-1">
            {stuAtt.present} present / {stuAtt.marked} marked
          </div>
        </div>

        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/55">
              Staff Attendance Summary
            </span>
            <Clock className="w-4 h-4 text-brand-accent" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">
            {staffAtt.percentage}%
          </div>
          <div className="text-[11px] text-brand-dark/60 mt-1">
            {staffAtt.present} present • {staffAtt.late} late • {staffAtt.onLeave} leave
          </div>
        </div>

        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/55">
              Academic Performance
            </span>
            <Award className="w-4 h-4 text-brand-accent" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-2">
            {acadPerf.passRate}%
          </div>
          <div className="text-[11px] text-brand-dark/60 mt-1">
            Avg {acadPerf.averagePercentage}% • {acadPerf.publishedExams}/{acadPerf.totalExams} published
          </div>
        </div>
      </div>

      {/* Pending Approvals Queue + Class & Section Strength */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
        <div className="lg:col-span-7 bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold">Priority Approval Queue</h3>
              <p className="text-[11px] text-brand-dark/60">
                Unified pending decisions across Leave, Fees, Certificates, Admissions &amp; Appointments
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('approvals')}
              className="font-bold text-brand-accent shrink-0"
            >
              Open Approval Centre ({approvals.totalPending})
            </button>
          </div>
          {approvals.queue.length === 0 ? (
            <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
              No pending approval items waiting right now.
            </div>
          ) : (
            <div className="space-y-2">
              {approvals.queue.slice(0, 6).map((item, idx) => (
                <button
                  key={`${item.domain}-${item.id || idx}`}
                  type="button"
                  onClick={() => onNavigateTab(item.targetTab || 'approvals')}
                  className="w-full text-left rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-black/5 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-brand-dark text-white px-2 py-0.5 font-mono text-[9px] font-bold">
                        {item.domain}
                      </span>
                      <span className="font-bold truncate">{item.title}</span>
                    </div>
                    {item.subtitle && (
                      <div className="text-[11px] text-brand-dark/65 mt-0.5 truncate">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  <span className="rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 font-mono text-[10px] font-bold shrink-0">
                    {item.status || 'PENDING'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold">Class &amp; Section Strength</h3>
              <p className="text-[11px] text-brand-dark/60">
                {classSection.totalClasses} classes • {classSection.totalSections} active sections
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('academics')}
              className="font-bold text-brand-accent shrink-0"
            >
              View Classes
            </button>
          </div>
          {classSection.breakdown.length === 0 ? (
            <div className="rounded-2xl bg-surface-tint px-4 py-6 text-center text-brand-dark/55">
              No class or section strength records found yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {classSection.breakdown.map((row) => (
                <div
                  key={row.className}
                  className="rounded-2xl bg-surface-tint px-4 py-2.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold">{formatClassLabel(row.className)}</div>
                    <div className="font-mono text-[10px] text-brand-dark/55">
                      {row.sectionCount} {row.sectionCount === 1 ? 'section' : 'sections'} • Cap {row.capacity}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="font-bold text-brand-accent">{row.studentCount} students</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Examinations & Upcoming School Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Upcoming Examinations</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('examinations')}
              className="font-bold text-brand-accent"
            >
              Manage ({upcomingExams.length})
            </button>
          </div>
          {upcomingExams.length === 0 ? (
            <div className="rounded-2xl bg-surface-tint px-4 py-5 text-brand-dark/55">
              No upcoming examinations scheduled yet.
            </div>
          ) : (
            <div className="space-y-2">
              {upcomingExams.slice(0, 5).map((ex, idx) => (
                <div
                  key={ex._id || idx}
                  className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between gap-2"
                >
                  <div>
                    <div className="font-bold">{ex.name}</div>
                    <div className="font-mono text-[10px] text-brand-dark/55">
                      {ex.startDate ? String(ex.startDate).slice(0, 10) : 'Scheduled'} •{' '}
                      {Array.isArray(ex.classes) && ex.classes.length > 0
                        ? ex.classes.join(', ')
                        : 'All Classes'}
                    </div>
                  </div>
                  <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold self-center">
                    {ex.status || 'UPCOMING'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Upcoming School Events</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('events')}
              className="font-bold text-brand-accent"
            >
              Events Calendar ({upcomingEvents.length})
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <div className="rounded-2xl bg-surface-tint px-4 py-5 text-brand-dark/55">
              No upcoming school events scheduled yet.
            </div>
          ) : (
            <div className="space-y-2">
              {upcomingEvents.slice(0, 5).map((ev, idx) => (
                <div
                  key={ev._id || idx}
                  className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap justify-between gap-2"
                >
                  <div>
                    <div className="font-bold">{ev.title}</div>
                    <div className="font-mono text-[10px] text-brand-dark/55">
                      {ev.startDate ? String(ev.startDate).slice(0, 10) : 'Scheduled'} •{' '}
                      {ev.venue || 'Main Campus'}
                    </div>
                  </div>
                  <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold self-center">
                    {ev.category || 'EVENT'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Administrative Activities & Important Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-accent" />
              <h3 className="text-sm font-bold">Recent Administrative Activities</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('activity')}
              className="font-bold text-brand-accent"
            >
              Audit Trail
            </button>
          </div>
          {recentActivities.length === 0 ? (
            <div className="rounded-2xl bg-surface-tint px-4 py-5 text-brand-dark/55">
              No administrative audit events logged recently.
            </div>
          ) : (
            <div className="space-y-2">
              {recentActivities.slice(0, 6).map((log, idx) => (
                <div
                  key={log._id || idx}
                  className="rounded-2xl bg-surface-tint px-4 py-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">
                      {log.action} • <span className="text-brand-accent">{log.module}</span>
                    </div>
                    <div className="text-[11px] text-brand-dark/65 truncate">
                      By {log.user} ({log.role}) • Ref: {log.recordReference || 'N/A'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold ${
                        log.result === 'DENIED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {log.result || 'SUCCESS'}
                    </span>
                    <div className="font-mono text-[9px] text-brand-dark/50 mt-1">
                      {log.createdAt || log.timestamp
                        ? String(log.createdAt || log.timestamp).slice(0, 10)
                        : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-brand-accent" />
              <h3 className="text-sm font-bold">Important Notifications</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('notices')}
              className="font-bold text-brand-accent"
            >
              Notices &amp; Circulars
            </button>
          </div>
          {importantNotifications.length === 0 ? (
            <div className="rounded-2xl bg-surface-tint px-4 py-5 text-brand-dark/55">
              No important administrative notifications recorded right now.
            </div>
          ) : (
            <div className="space-y-2">
              {importantNotifications.slice(0, 6).map((n, idx) => (
                <div key={n.id || n._id || idx} className="rounded-2xl bg-surface-tint px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{n.title}</span>
                    <span className="font-mono text-[10px] text-brand-dark/55 shrink-0">
                      {n.priority || 'INFO'} • {n.createdAt ? String(n.createdAt).slice(0, 10) : ''}
                    </span>
                  </div>
                  {n.message && (
                    <div className="text-[11px] text-brand-dark/70 mt-0.5">{n.message}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
