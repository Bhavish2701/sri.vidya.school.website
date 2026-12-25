import React, { useEffect, useState } from 'react';
import { History, RefreshCw, Search } from 'lucide-react';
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

const DECISION_BADGE = {
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ISSUED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  REVOKED: 'bg-rose-100 text-rose-800 border-rose-300',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-300',
  FORWARDED_TO_PRINCIPAL: 'bg-violet-50 text-violet-700 border-violet-200',
  RETURNED_FOR_CORRECTION: 'bg-amber-50 text-amber-800 border-amber-200',
  PENDING: 'bg-sky-50 text-sky-700 border-sky-200',
  PENDING_APPROVAL: 'bg-sky-50 text-sky-700 border-sky-200',
  UNDER_REVIEW: 'bg-sky-50 text-sky-700 border-sky-200',
  SUBMITTED: 'bg-sky-50 text-sky-700 border-sky-200',
  WAITLISTED: 'bg-amber-50 text-amber-800 border-amber-200',
};

export default function ApprovalHistorySuite() {
  const [loading, setLoading] = useState(false);
  const [domain, setDomain] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [summary, setSummary] = useState({
    total: 0,
    approved: 0,
    rejected: 0,
    forwarded: 0,
    returned: 0,
    pending: 0,
  });
  const [history, setHistory] = useState([]);

  async function loadHistory() {
    setLoading(true);
    try {
      const res = await api.getApprovalHistory({
        domain,
        status,
        search: search.trim(),
      });
      setSummary(res?.summary || { total: 0, approved: 0, rejected: 0, forwarded: 0, returned: 0, pending: 0 });
      setHistory(Array.isArray(res?.history) ? res.history : []);
    } catch {
      setHistory([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain, status]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
              <History className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">Approval History</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Review Approved, Rejected, Forwarded, Returned, and Pending requests across school workflows with remarks, decision dates, references, and approving authorities.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadHistory}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Status Summary & Quick Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4">
          {[
            { key: 'ALL', label: 'All Requests', count: summary.total || 0, tone: 'bg-slate-50 text-slate-900 border-slate-200' },
            { key: 'APPROVED', label: 'Approved', count: summary.approved || 0, tone: 'bg-emerald-50/70 text-emerald-800 border-emerald-200' },
            { key: 'REJECTED', label: 'Rejected', count: summary.rejected || 0, tone: 'bg-rose-50/70 text-rose-800 border-rose-200' },
            { key: 'FORWARDED', label: 'Forwarded', count: summary.forwarded || 0, tone: 'bg-violet-50/70 text-violet-800 border-violet-200' },
            { key: 'RETURNED', label: 'Returned', count: summary.returned || 0, tone: 'bg-amber-50/70 text-amber-800 border-amber-200' },
            { key: 'PENDING', label: 'Pending / Unresolved', count: summary.pending || 0, tone: 'bg-sky-50/70 text-sky-800 border-sky-200' },
          ].map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setStatus(pill.key)}
              className={`rounded-xl border p-3 text-left transition ${pill.tone} ${
                status === pill.key ? 'ring-2 ring-indigo-500/40 shadow-xs' : 'opacity-85 hover:opacity-100'
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">{pill.label}</p>
              <p className="text-xl font-bold mt-0.5">{pill.count}</p>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadHistory()}
              placeholder="Search reference, subject, authority, remarks..."
              className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs"
            />
          </div>

          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
          >
            <option value="ALL">All Approval Domains</option>
            <option value="LEAVE">Leave Approvals</option>
            <option value="FEE">Fee Approvals</option>
            <option value="CERTIFICATE">Certificate Approvals</option>
            <option value="ADMISSION">Admissions</option>
            <option value="APPOINTMENT">Appointments</option>
            <option value="ACADEMIC_CHANGE">Academic Structure Changes</option>
            <option value="ATTENDANCE">Attendance Corrections</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="APPROVED">Approved Requests</option>
              <option value="REJECTED">Rejected Requests</option>
              <option value="FORWARDED">Forwarded to Principal</option>
              <option value="RETURNED">Returned for Correction</option>
              <option value="PENDING">Pending / Unresolved</option>
            </select>
            <button
              type="button"
              onClick={loadHistory}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {history.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No approval records match these filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Request Reference No.</th>
                  <th className="py-3 px-4">Domain &amp; Request</th>
                  <th className="py-3 px-4">Status / Decision</th>
                  <th className="py-3 px-4">Approval Remarks</th>
                  <th className="py-3 px-4">Approving Authority</th>
                  <th className="py-3 px-4">Decision Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={`${h.domain}-${h.id}`} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-mono text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                      {h.reference}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 mb-0.5">
                        {h.domain}
                      </span>
                      <p className="font-semibold text-slate-900">{h.title}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          DECISION_BADGE[h.decision] || DECISION_BADGE.APPROVED
                        }`}
                      >
                        {h.decision}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs">
                      {h.remarks || '—'}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700">{h.reviewedBy}</td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap">
                      {h.decidedAt ? fmtDateTime(h.decidedAt) : `Pending (${fmtDateTime(h.submittedAt)})`}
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
