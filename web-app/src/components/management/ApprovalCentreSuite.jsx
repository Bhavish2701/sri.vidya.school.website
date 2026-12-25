import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  CheckSquare,
  Clock,
  CornerUpLeft,
  FileCheck2,
  FileText,
  Forward,
  GraduationCap,
  History,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';

const DOMAIN_TABS = [
  { id: 'ALL', label: 'All Pending' },
  { id: 'LEAVE', label: 'Staff Leave' },
  { id: 'STUDENT_ADMIN', label: 'Student Admin' },
  { id: 'FEE', label: 'Fee & Refunds' },
  { id: 'CERTIFICATE', label: 'Certificates' },
  { id: 'ACADEMIC_CHANGE', label: 'Academic Changes' },
  { id: 'TIMETABLE_CHANGE', label: 'Timetable Changes' },
  { id: 'EXAM_REQUEST', label: 'Examinations' },
  { id: 'INVENTORY_PURCHASE', label: 'Inventory Purchases' },
  { id: 'TRANSPORT_REQUEST', label: 'Transport Requests' },
  { id: 'ADMISSION', label: 'Admissions' },
  { id: 'APPOINTMENT', label: 'Appointments' },
  { id: 'OTHER', label: 'Other Requests' },
];

const DOMAIN_BADGE = {
  LEAVE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  STUDENT_ADMIN: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  FEE: 'bg-amber-50 text-amber-800 border-amber-200',
  CERTIFICATE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACADEMIC_CHANGE: 'bg-blue-50 text-blue-700 border-blue-200',
  TIMETABLE_CHANGE: 'bg-teal-50 text-teal-700 border-teal-200',
  EXAM_REQUEST: 'bg-purple-50 text-purple-700 border-purple-200',
  INVENTORY_PURCHASE: 'bg-amber-50 text-amber-900 border-amber-300',
  TRANSPORT_REQUEST: 'bg-sky-50 text-sky-800 border-sky-200',
  ADMISSION: 'bg-sky-50 text-sky-700 border-sky-200',
  APPOINTMENT: 'bg-violet-50 text-violet-700 border-violet-200',
  OTHER: 'bg-slate-100 text-slate-700 border-slate-300',
};

const ACTION_META = {
  APPROVE: { label: 'Approve', tone: 'bg-emerald-600 text-white hover:bg-emerald-700' },
  REJECT: { label: 'Reject', tone: 'bg-rose-600 text-white hover:bg-rose-700' },
  SEND_BACK: { label: 'Send Back for Correction', tone: 'bg-amber-600 text-white hover:bg-amber-700' },
  FORWARD_TO_PRINCIPAL: { label: 'Forward to Principal', tone: 'bg-indigo-700 text-white hover:bg-indigo-800' },
  FORWARD_FOR_REVIEW: { label: 'Forward for Further Review', tone: 'bg-indigo-700 text-white hover:bg-indigo-800' },
  ADD_REMARKS: { label: 'Add Remarks', tone: 'bg-slate-900 text-white hover:bg-slate-800' },
};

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

export default function ApprovalCentreSuite({ user = null, onNavigateTab, onReload }) {
  const isPrincipalLevel = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(
    String(user?.role || '').toUpperCase()
  );
  const [domainFilter, setDomainFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [expandedHistoryId, setExpandedHistoryId] = useState('');

  // Action modal state
  const [actionModal, setActionModal] = useState(null); // { item, action }
  const [actionRemarks, setActionRemarks] = useState('');

  const [summary, setSummary] = useState({
    totalPending: 0,
    leaves: 0,
    fees: 0,
    certificates: 0,
    admissions: 0,
    appointments: 0,
    studentAdmin: 0,
    academicChanges: 0,
    timetableChanges: 0,
    examRequests: 0,
    otherRequests: 0,
  });
  const [items, setItems] = useState([]);

  async function loadCentre() {
    setLoading(true);
    try {
      const res = await api.getApprovalCentre();
      const d = res?.data || res;
      if (d) {
        setSummary(d.summary || {});
        setItems(Array.isArray(d.items) ? d.items : []);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load approval queue' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCentre();
  }, []);

  const filteredItems = useMemo(
    () => (domainFilter === 'ALL' ? items : items.filter((i) => i.domain === domainFilter)),
    [items, domainFilter]
  );

  function openActionModal(item, action) {
    setActionRemarks('');
    setActionModal({ item, action });
  }

  async function submitAction(e) {
    e.preventDefault();
    if (!actionModal) return;
    const { item, action } = actionModal;
    setActing(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.processApprovalCentreAction(item.domain, item.id, {
        action,
        remarks: actionRemarks.trim(),
      });
      setActionModal(null);
      setActionRemarks('');
      setFeedback({
        type: 'success',
        text: res?.message || `${item.domain} request "${item.reference}" updated (${action}).`,
      });
      await loadCentre();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to process approval decision' });
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
              <CheckSquare className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                {isPrincipalLevel ? 'Executive Approval Centre' : 'Approval Centre'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                {isPrincipalLevel
                  ? 'Highest school-level authority workspace to Approve, Reject, Send Back for Correction, Forward for Further Review, or Add Remarks across all institutional decisions.'
                  : 'Unified Sub Super Admin command desk to Approve, Reject, Send Back for Correction, Forward to Principal, or Add Remarks across all institutional requests.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('audit-history')}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Approval History
              </button>
            )}
            <button
              type="button"
              onClick={loadCentre}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Queue
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5">
          {[
            { label: 'Total Pending', value: summary.totalPending || 0, icon: ShieldCheck, color: 'text-slate-900' },
            { label: 'Staff Leave', value: summary.leaves || 0, icon: CalendarCheck, color: 'text-indigo-700' },
            { label: 'Fee & Refunds', value: summary.fees || 0, icon: Wallet, color: 'text-amber-700' },
            { label: 'Certificates', value: summary.certificates || 0, icon: FileCheck2, color: 'text-emerald-700' },
            { label: 'Academic / TT / Exams', value: (summary.academicChanges || 0) + (summary.timetableChanges || 0) + (summary.examRequests || 0), icon: Award, color: 'text-purple-700' },
            { label: 'Ops, Visits & Inv/Trans', value: (summary.studentAdmin || 0) + (summary.admissions || 0) + (summary.appointments || 0) + (summary.inventoryPurchases || 0) + (summary.transportRequests || 0) + (summary.otherRequests || 0), icon: Users, color: 'text-sky-700' },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                  <span>{k.label}</span>
                  <Icon className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <p className={`text-xl font-bold mt-1 ${k.color}`}>{k.value}</p>
              </div>
            );
          })}
        </div>

        {feedback.text && (
          <div
            className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              feedback.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback({ type: '', text: '' })}
              className="text-[11px] underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 mt-4 pt-4 border-t border-slate-100">
          {DOMAIN_TABS.map((t) => {
            const active = domainFilter === t.id;
            const count = t.id === 'ALL' ? items.length : items.filter((i) => i.domain === t.id).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setDomainFilter(t.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {t.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Queue Items */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">No pending approvals in this category.</p>
            <p className="text-xs text-slate-500 mt-1">
              All submitted requests requiring review have been processed or forwarded.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredItems.map((item) => {
              const uid = `${item.domain}-${item.id}`;
              const docs = Array.isArray(item.supportingDocuments) ? item.supportingDocuments : [];
              const hist = Array.isArray(item.approvalHistory) ? item.approvalHistory : [];
              const actions = Array.isArray(item.availableActions)
                ? item.availableActions
                : ['APPROVE', 'REJECT', 'SEND_BACK', 'FORWARD_TO_PRINCIPAL', 'ADD_REMARKS'];
              const isHistOpen = expandedHistoryId === uid;

              return (
                <div key={uid} className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/50">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                            DOMAIN_BADGE[item.domain] || DOMAIN_BADGE.OTHER
                          }`}
                        >
                          {item.categoryLabel || item.domain}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-slate-600">{item.reference}</span>
                        <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-mono text-[10px] font-bold">
                          {item.status}
                        </span>
                        <span className="text-[11px] text-slate-400">{fmtDateTime(item.createdAt)}</span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                      {item.subtitle && <p className="text-xs text-slate-600">{item.subtitle}</p>}
                      <p className="text-[11px] text-slate-500">
                        Submitted by: <span className="font-semibold text-slate-700">{item.requestedBy}</span>
                      </p>

                      {/* Supporting Documents & Approval History toggle */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {docs.length > 0 ? (
                          docs.map((doc, idx) => (
                            <a
                              key={idx}
                              href={doc.url || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                            >
                              <FileText className="w-3 h-3" />
                              {doc.title || `Document ${idx + 1}`}
                            </a>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">No external documents attached</span>
                        )}

                        <button
                          type="button"
                          onClick={() => setExpandedHistoryId(isHistOpen ? '' : uid)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <History className="w-3 h-3" />
                          Approval History ({hist.length})
                        </button>
                      </div>
                    </div>

                    {/* 5 Workflow Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {actions.includes('APPROVE') && (
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => openActionModal(item, 'APPROVE')}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </button>
                      )}
                      {actions.includes('REJECT') && (
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => openActionModal(item, 'REJECT')}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      )}
                      {actions.includes('SEND_BACK') && (
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => openActionModal(item, 'SEND_BACK')}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                        >
                          <CornerUpLeft className="w-3.5 h-3.5" />
                          Send Back
                        </button>
                      )}
                      {actions.includes('FORWARD_FOR_REVIEW') && (
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => openActionModal(item, 'FORWARD_FOR_REVIEW')}
                          className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
                        >
                          <Forward className="w-3.5 h-3.5" />
                          Forward for Further Review
                        </button>
                      )}
                      {actions.includes('FORWARD_TO_PRINCIPAL') && (
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => openActionModal(item, 'FORWARD_TO_PRINCIPAL')}
                          className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
                        >
                          <Forward className="w-3.5 h-3.5" />
                          Forward to Principal
                        </button>
                      )}
                      {actions.includes('ADD_REMARKS') && (
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => openActionModal(item, 'ADD_REMARKS')}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                          Add Remarks
                        </button>
                      )}
                    </div>
                  </div>

                  {isHistOpen && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                      <div className="font-mono text-[10px] uppercase text-slate-500 font-bold">
                        Approval Audit History
                      </div>
                      {hist.length === 0 ? (
                        <div className="text-slate-500">Submitted and awaiting initial executive action.</div>
                      ) : (
                        hist.map((h, i) => (
                          <div key={i} className="flex flex-wrap justify-between gap-2 border-t border-slate-200/70 pt-1.5">
                            <div>
                              <span className="font-bold text-slate-800">{h.action || h.stage}</span>{' '}
                              by {h.actorName || h.performedByName || 'Authority'} ({h.actorRole || 'ADMIN'})
                              {h.remarks ? ` — "${h.remarks}"` : ''}
                            </div>
                            <span className="font-mono text-[10px] text-slate-500">
                              {fmtDateTime(h.timestamp)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Action & Remarks Modal */}
      {actionModal && (
        <BottomSheetModal
          open={Boolean(actionModal)}
          onClose={() => setActionModal(null)}
          title={`${ACTION_META[actionModal.action]?.label || actionModal.action}`}
          subtitle={`${actionModal.item.reference} • ${actionModal.item.title}`}
        >
          <form onSubmit={submitAction} className="space-y-3 text-xs">
            <div>
              <label className="font-mono text-[10px] uppercase text-slate-500 block mb-1">
                Executive Remarks / Instructions {actionModal.action === 'SEND_BACK' || actionModal.action === 'ADD_REMARKS' ? '*' : '(Optional)'}
              </label>
              <textarea
                rows={3}
                required={actionModal.action === 'SEND_BACK' || actionModal.action === 'ADD_REMARKS'}
                value={actionRemarks}
                onChange={(e) => setActionRemarks(e.target.value)}
                placeholder="Record reason, correction needed, or Principal escalation notes..."
                className="w-full rounded-2xl bg-slate-50 border border-slate-200 px-4 py-2.5 outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="flex-1 rounded-full border border-slate-200 py-2.5 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={acting}
                className={`flex-1 rounded-full py-2.5 font-bold disabled:opacity-50 ${
                  ACTION_META[actionModal.action]?.tone || 'bg-slate-900 text-white'
                }`}
              >
                {acting ? 'Processing...' : `Confirm ${ACTION_META[actionModal.action]?.label || actionModal.action}`}
              </button>
            </div>
          </form>
        </BottomSheetModal>
      )}
    </div>
  );
}
