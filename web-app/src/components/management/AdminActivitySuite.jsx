import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Lock, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { api } from '../../lib/api';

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

export default function AdminActivitySuite() {
  const [loading, setLoading] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [resultFilter, setResultFilter] = useState('ALL');
  const [days, setDays] = useState('30');
  const [search, setSearch] = useState('');

  const [summary, setSummary] = useState({});
  const [oversightAlerts, setOversightAlerts] = useState({});
  const [byModule, setByModule] = useState([]);
  const [logs, setLogs] = useState([]);

  async function loadActivity() {
    setLoading(true);
    try {
      const res = await api.getAdminActivity({
        module: moduleFilter,
        result: resultFilter,
        days,
        search: search.trim(),
      });
      if (res) {
        setSummary(res.summary || {});
        setOversightAlerts(res.oversightAlerts || {});
        setByModule(Array.isArray(res.byModule) ? res.byModule : []);
        setLogs(Array.isArray(res.logs) ? res.logs : []);
      }
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadActivity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleFilter, resultFilter, days]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
              <Activity className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">Administrative Activity</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Read-only operational oversight of Sub Admin, Faculty, and Leadership actions, access denials, and incomplete work indicators.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              Immutable Oversight View
            </span>
            <button
              type="button"
              onClick={loadActivity}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Logged Actions ({days}d)</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{summary.totalEvents || 0}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Denied / Security Alerts</p>
            <p className="text-2xl font-bold text-rose-700 mt-1 flex items-center gap-1.5">
              {summary.deniedEvents || 0}
              {(summary.deniedEvents || 0) > 0 && <ShieldAlert className="w-4 h-4" />}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Notices Created</p>
            <p className="text-2xl font-bold text-indigo-700 mt-1">{summary.noticesPublished || 0}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Tasks Completed</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{summary.tasksCompleted || 0}</p>
          </div>
        </div>

        {((oversightAlerts.overdueTasksCount || 0) > 0 ||
          (oversightAlerts.stalePendingLeavesCount || 0) > 0 ||
          (oversightAlerts.flaggedUsers || []).length > 0) && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="font-semibold">Unusual / Incomplete Work Indicators:</span>
            {(oversightAlerts.overdueTasksCount || 0) > 0 && (
              <span className="rounded-lg bg-white border border-amber-200 px-2.5 py-1 font-medium">
                {oversightAlerts.overdueTasksCount} overdue staff tasks
              </span>
            )}
            {(oversightAlerts.stalePendingLeavesCount || 0) > 0 && (
              <span className="rounded-lg bg-white border border-amber-200 px-2.5 py-1 font-medium">
                {oversightAlerts.stalePendingLeavesCount} stale leave requests (&gt;3d)
              </span>
            )}
            {(oversightAlerts.flaggedUsers || []).map((f) => (
              <span key={f.user} className="rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-2.5 py-1 font-semibold">
                {f.user}: {f.deniedCount} denied attempts
              </span>
            ))}
          </div>
        )}

        {byModule.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {byModule.map((m) => (
              <span
                key={m.module}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
              >
                {m.module}: {m.count}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 mt-4">
          {[
            { label: 'All Activity', mod: 'ALL', res: 'ALL' },
            { label: 'Exports History', mod: 'REPORTS', res: 'ALL' },
            { label: 'Login & Access Events', mod: 'AUTH', res: 'ALL' },
            { label: 'Permission Changes', mod: 'PERMISSIONS', res: 'ALL' },
            { label: 'Failed Access Attempts', mod: 'ALL', res: 'DENIED' },
          ].map((preset) => {
            const active = moduleFilter === preset.mod && resultFilter === preset.res;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setModuleFilter(preset.mod);
                  setResultFilter(preset.res);
                }}
                className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold border transition ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100">
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadActivity()}
              placeholder="Search user, action, reference, reason..."
              className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs"
            />
          </div>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
          >
            <option value="ALL">All Modules</option>
            {[
              'AUTH',
              'STUDENTS',
              'ADMISSIONS',
              'ATTENDANCE',
              'MARKS',
              'FEES',
              'STAFF',
              'PERMISSIONS',
              'SETTINGS',
              'COMMUNICATION',
              'TRANSFERS',
              'REPORTS',
              'SYSTEM',
            ].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
            >
              <option value="ALL">All Outcomes</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="DENIED">DENIED</option>
              <option value="REVERSED">REVERSED</option>
            </select>
            <select
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
            >
              <option value="7">7d</option>
              <option value="30">30d</option>
              <option value="90">90d</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {logs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No audit entries found for the selected filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">User Name</th>
                  <th className="py-3 px-4">Employee ID</th>
                  <th className="py-3 px-4">Module Accessed</th>
                  <th className="py-3 px-4">Action Performed</th>
                  <th className="py-3 px-4">Record Reference</th>
                  <th className="py-3 px-4 text-right">Action Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l._id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap">
                      {fmtDateTime(l.createdAt || l.timestamp)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{l.user}</p>
                      <p className="text-[10px] text-slate-500">{l.role}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      {l.employeeId || '—'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700">{l.module}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-700">{l.action}</td>
                    <td className="py-3 px-4">
                      <p className="font-mono text-[10px] text-slate-600">{l.recordReference}</p>
                      {l.reason && <p className="text-[11px] text-slate-500">{l.reason}</p>}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          l.result === 'DENIED'
                            ? 'bg-rose-50 text-rose-700'
                            : l.result === 'REVERSED'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {l.result || 'SUCCESS'}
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
  );
}
