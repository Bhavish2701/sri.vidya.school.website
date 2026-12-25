import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileSpreadsheet,
  History,
  KeyRound,
  Layers,
  Lock,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';

const SENIOR_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
]);

const STATUS_BADGE = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  UNDER_REVIEW: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  FORWARDED_TO_PRINCIPAL: 'bg-purple-50 text-purple-700 border-purple-200',
  RETURNED_FOR_CORRECTION: 'bg-orange-50 text-orange-800 border-orange-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
};

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function LeaveManagementSuite({ user, teachers = [], onReload }) {
  const isSenior = SENIOR_ROLES.has(user?.role);
  const isPrincipalLevel = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(
    String(user?.role || '').toUpperCase()
  );

  const [subTab, setSubTab] = useState('requests');
  // 'requests' | 'balances' | 'categories' | 'history' | 'reports' | 'policy'

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Server data
  const [requests, setRequests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [balances, setBalances] = useState([]);
  const [reportData, setReportData] = useState({ summary: {}, byCategory: [], byDepartment: [], staffBalances: [] });
  const [policyData, setPolicyData] = useState({ policy: null, subAdminUsers: [] });

  // Modals
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState({
    teacherId: '',
    leaveType: 'CASUAL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    isHalfDay: false,
    reason: '',
  });

  const [recommendTarget, setRecommendTarget] = useState(null);
  const [recommendText, setRecommendText] = useState('');

  const [decisionTarget, setDecisionTarget] = useState(null);
  const [decisionRemarks, setDecisionRemarks] = useState('');

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({
    code: '',
    name: '',
    maxDaysPerYear: '12',
    isPaid: true,
    carryForwardAllowed: false,
    requiresDocument: false,
    description: '',
    status: 'ACTIVE',
  });

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ casual: '12', sick: '10', earned: '15' });

  function notify(type, text) {
    setFeedback({ type, text });
    if (text) {
      setTimeout(() => setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev)), 5000);
    }
  }

  async function loadAll() {
    setLoading(true);
    try {
      const [reqRes, catRes, balRes, repRes, polRes] = await Promise.all([
        api.getLeaveRequests({ status: statusFilter, leaveType: typeFilter, fromDate, toDate, search }).catch(() => null),
        api.getLeaveCategories().catch(() => null),
        api.getLeaveBalances().catch(() => null),
        api.getLeaveReports({ fromDate, toDate }).catch(() => null),
        api.getLeaveApprovalPolicy().catch(() => null),
      ]);
      if (reqRes) setRequests(reqRes?.data?.leaves || reqRes?.leaves || []);
      if (catRes) setCategories(catRes?.data?.categories || catRes?.categories || []);
      if (balRes) setBalances(balRes?.data?.balances || balRes?.balances || []);
      if (repRes) setReportData(repRes?.data || repRes || {});
      if (polRes) setPolicyData(polRes?.data || polRes || { policy: null, subAdminUsers: [] });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [statusFilter, typeFilter, fromDate, toDate]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (requests || []).filter((r) => {
      if (subTab === 'requests' && !['PENDING', 'UNDER_REVIEW'].includes(r.status)) return false;
      if (q) {
        const t = r.teacher || {};
        const hay = `${r.employeeName || t.fullName || ''} ${r.employeeId || t.employeeId || ''} ${r.department || t.department || ''} ${r.reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, subTab, search]);

  const filteredBalances = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return balances;
    return (balances || []).filter((b) =>
      `${b.fullName} ${b.employeeId} ${b.department} ${b.designation}`.toLowerCase().includes(q)
    );
  }, [balances, search]);

  // Actions
  async function handleApplySubmit(e) {
    e.preventDefault();
    try {
      await api.createLeaveRequest(applyForm);
      setApplyOpen(false);
      setApplyForm({
        teacherId: '',
        leaveType: 'CASUAL',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: new Date().toISOString().slice(0, 10),
        isHalfDay: false,
        reason: '',
      });
      notify('success', 'Employee leave request submitted.');
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not log leave request');
    }
  }

  async function handleRecommendSubmit(e) {
    e.preventDefault();
    if (!recommendTarget) return;
    try {
      await api.recommendLeaveRequest(recommendTarget._id, { recommendation: recommendText });
      setRecommendTarget(null);
      setRecommendText('');
      notify('success', 'Request review recommendation saved.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not save recommendation');
    }
  }

  async function handleDecisionSubmit(status) {
    if (!decisionTarget) return;
    try {
      await api.reviewLeaveRequest(decisionTarget._id, {
        status,
        reviewRemarks: decisionRemarks,
      });
      setDecisionTarget(null);
      setDecisionRemarks('');
      notify('success', `Leave request ${status.toLowerCase()}.`);
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Approval/rejection is not permitted for this request');
    }
  }

  function openCatModal(cat = null) {
    setEditingCat(cat);
    setCatForm(
      cat
        ? {
            code: cat.code || '',
            name: cat.name || '',
            maxDaysPerYear: String(cat.maxDaysPerYear ?? 12),
            isPaid: Boolean(cat.isPaid),
            carryForwardAllowed: Boolean(cat.carryForwardAllowed),
            requiresDocument: Boolean(cat.requiresDocument),
            description: cat.description || '',
            status: cat.status || 'ACTIVE',
          }
        : {
            code: '',
            name: '',
            maxDaysPerYear: '12',
            isPaid: true,
            carryForwardAllowed: false,
            requiresDocument: false,
            description: '',
            status: 'ACTIVE',
          }
    );
    setCatModalOpen(true);
  }

  async function handleCatSubmit(e) {
    e.preventDefault();
    try {
      const payload = { ...catForm, maxDaysPerYear: Number(catForm.maxDaysPerYear) || 0 };
      if (editingCat) {
        await api.updateLeaveCategory(editingCat._id, payload);
        notify('success', 'Leave category updated.');
      } else {
        await api.createLeaveCategory(payload);
        notify('success', 'Leave category created.');
      }
      setCatModalOpen(false);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not save leave category');
    }
  }

  async function handleDeleteCat(id) {
    if (!window.confirm('Delete this leave category?')) return;
    try {
      await api.deleteLeaveCategory(id);
      notify('success', 'Leave category deleted.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Only Principal/Super Admin can delete leave categories');
    }
  }

  async function handleAdjustBalanceSubmit(e) {
    e.preventDefault();
    if (!adjustTarget) return;
    try {
      await api.adjustLeaveBalance(adjustTarget.teacherId, {
        casual: Number(adjustForm.casual),
        sick: Number(adjustForm.sick),
        earned: Number(adjustForm.earned),
      });
      setAdjustTarget(null);
      notify('success', 'Staff leave balance adjusted.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Balance adjustment requires Senior Authority');
    }
  }

  async function handlePolicyToggle(field, value) {
    try {
      await api.updateLeaveApprovalPolicy({ [field]: value });
      notify('success', 'Leave approval permission policy updated.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Only Senior Authority can alter approval permissions');
    }
  }

  async function handleToggleSubAdminUser(uid) {
    const policy = policyData?.policy || {};
    const current = (policy.authorizedSubAdminUsers || []).map((u) => String(u?._id || u));
    const exists = current.includes(String(uid));
    const next = exists ? current.filter((x) => x !== String(uid)) : [...current, String(uid)];
    await handlePolicyToggle('authorizedSubAdminUsers', next);
  }

  function exportReportCsv() {
    const rows = [
      ['Employee ID', 'Name', 'Department', 'Category', 'Casual Rem', 'Sick Rem', 'Earned Rem', 'Used Days'],
      ...(balances || []).map((b) => [
        b.employeeId,
        b.fullName,
        b.department,
        b.category,
        b.remaining?.casual ?? 0,
        b.remaining?.sick ?? 0,
        b.remaining?.earned ?? 0,
        b.used?.totalUsed ?? 0,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'staff-leave-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const policy = policyData?.policy || {};
  const repSummary = reportData?.summary || {};
  const pendingCount = (requests || []).filter((r) => ['PENDING', 'UNDER_REVIEW'].includes(r.status)).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-900">Employee Leave Management</h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isSenior ? 'Full Approval Authority' : 'Sub Admin Desk (Scoped Approval Policy)'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Staff leave requests, leave categories, remaining balances, initial review recommendations, permission-gated approvals, leave history &amp; reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setApplyOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Log Leave Request
          </button>
          <button
            onClick={() => openCatModal(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Layers className="w-4 h-4" />
            Add Leave Category
          </button>
          <button
            onClick={loadAll}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Feedback */}
      {feedback.text && (
        <div
          className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{feedback.text}</span>
          </div>
          <button onClick={() => setFeedback({ type: '', text: '' })} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Pending Review</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1.5">{pendingCount}</div>
          <p className="text-xs text-slate-500 mt-1">Awaiting decision</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Approved Requests</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5">{repSummary.approvedRequests || 0}</div>
          <p className="text-xs text-slate-500 mt-1">{repSummary.totalApprovedDays || 0} total leave days</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Leave Categories</span>
            <Layers className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{categories.length}</div>
          <p className="text-xs text-slate-500 mt-1">Active policy heads</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Tracked Employees</span>
            <Users className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{balances.length}</div>
          <p className="text-xs text-slate-500 mt-1">Live leave balances</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Approval Scope</span>
            <KeyRound className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-sm font-bold text-slate-900 mt-2">
            {isSenior
              ? 'All Employees'
              : policy.subAdminCanApproveAll
              ? 'Blanket Delegated'
              : `Max ${policy.maxDaysSubAdminCanApprove ?? 2}d Scoped`}
          </div>
          <p className="text-xs text-slate-500 mt-1">Policy enforced</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'requests', label: `Active Leave Queue (${pendingCount})`, icon: ClipboardCheck },
          { key: 'balances', label: `Leave Balances (${balances.length})`, icon: Users },
          { key: 'categories', label: `Leave Categories (${categories.length})`, icon: Layers },
          { key: 'history', label: `Leave History (${requests.length})`, icon: History },
          { key: 'reports', label: 'Staff Leave Reports', icon: FileSpreadsheet },
          { key: 'policy', label: 'Approval Permissions', icon: KeyRound },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setSubTab(t.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      {['requests', 'balances', 'history', 'reports'].includes(subTab) && (
        <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name, ID, department, reason..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {['requests', 'history'].includes(subTab) && (
            <>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Leave Types</option>
                {['CASUAL', 'SICK', 'EARNED', 'MATERNITY', 'UNPAID'].map((lt) => (
                  <option key={lt} value={lt}>
                    {lt}
                  </option>
                ))}
              </select>

              {subTab === 'history' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  {['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'].map((st) => (
                    <option key={st} value={st}>
                      {st.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}

          {['history', 'reports'].includes(subTab) && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                title="From Date"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                title="To Date"
              />
            </>
          )}
        </div>
      )}

      {/* TAB 1 & TAB 4: ACTIVE REQUESTS & LEAVE HISTORY */}
      {['requests', 'history'].includes(subTab) && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              {subTab === 'history'
                ? `Complete Leave History (${filteredRequests.length})`
                : `Employee Leave Review Queue (${filteredRequests.length})`}
            </h3>
            <span className="text-xs text-slate-500">
              Sub Admin can add review recommendations; final approval requires explicit policy permission
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Employee</th>
                  <th className="px-4 py-3 font-semibold">Category &amp; Dates</th>
                  <th className="px-4 py-3 font-semibold">Reason &amp; Review Note</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      No employee leave records match current filters.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((lv) => {
                    const t = lv.teacher || {};
                    const isPending = ['PENDING', 'UNDER_REVIEW'].includes(lv.status);
                    return (
                      <tr key={lv._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{lv.employeeName || t.fullName || 'Employee'}</div>
                          <div className="text-[11px] text-slate-500">
                            {lv.employeeId || t.employeeId} • {lv.department || t.department || 'Academics'} ({lv.staffCategory || t.category || 'Teaching'})
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-indigo-700">
                            {lv.leaveType} ({lv.daysCount} {lv.daysCount === 1 ? 'day' : 'days'})
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {fmtDate(lv.startDate)} – {fmtDate(lv.endDate)}
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="text-slate-800">{lv.reason}</div>
                          {lv.reviewRecommendation && (
                            <div className="text-[11px] text-indigo-700 mt-0.5">
                              Review Note ({lv.recommendedByName}): {lv.reviewRecommendation}
                            </div>
                          )}
                          {lv.reviewRemarks && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Decision Remarks: {lv.reviewRemarks}
                            </div>
                          )}
                          {Array.isArray(lv.supportingDocuments) && lv.supportingDocuments.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {lv.supportingDocuments.map((doc, idx) => (
                                <a
                                  key={idx}
                                  href={doc.url || doc.fileUrl || '#'}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-[10px] font-medium text-slate-700 hover:bg-slate-200"
                                >
                                  Doc {idx + 1}: {doc.title || doc.fileName || 'Attachment'}
                                </a>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[lv.status] || 'bg-slate-50'}`}>
                            {lv.status.replace('_', ' ')}
                          </span>
                          {lv.reviewedByName && (
                            <div className="text-[10px] text-slate-400 mt-0.5">by {lv.reviewedByName}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                          {isPending && (
                            <>
                              <button
                                onClick={() => {
                                  setRecommendTarget(lv);
                                  setRecommendText(lv.reviewRecommendation || '');
                                }}
                                className="px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-[11px] font-semibold hover:bg-indigo-100"
                              >
                                Review Note
                              </button>
                              {lv.canApprove ? (
                                <button
                                  onClick={() => {
                                    setDecisionTarget(lv);
                                    setDecisionRemarks('');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                                >
                                  Approve / Reject
                                </button>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium"
                                  title={lv.approvalGateReason}
                                >
                                  <Lock className="w-3 h-3" />
                                  Approval Restricted
                                </span>
                              )}
                              {isSenior && !isPrincipalLevel && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await api.processApprovalCentreAction('LEAVE', lv._id, {
                                        action: 'FORWARD_TO_PRINCIPAL',
                                        remarks: 'Forwarded to Principal for higher-level review',
                                      });
                                      notify('success', 'Leave request forwarded to Principal.');
                                      await loadAll();
                                    } catch (err) {
                                      notify('error', err?.message || 'Unable to forward leave request');
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-purple-200 bg-purple-50 text-purple-700 text-[11px] font-semibold hover:bg-purple-100"
                                >
                                  Forward to Principal
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LEAVE BALANCES */}
      {subTab === 'balances' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Staff Leave Balances ({filteredBalances.length})
            </h3>
            <span className="text-xs text-slate-500">Balances auto-deduct upon approved leaves</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Employee</th>
                  <th className="px-4 py-3 font-semibold">Department / Role</th>
                  <th className="px-4 py-3 font-semibold text-right">Casual (Rem)</th>
                  <th className="px-4 py-3 font-semibold text-right">Sick (Rem)</th>
                  <th className="px-4 py-3 font-semibold text-right">Earned (Rem)</th>
                  <th className="px-4 py-3 font-semibold text-right">Approved Days Used</th>
                  {isSenior && <th className="px-4 py-3 font-semibold text-right">Adjust</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBalances.map((b) => (
                  <tr key={b.teacherId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{b.fullName}</div>
                      <div className="text-[11px] text-slate-500">{b.employeeId}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{b.department}</div>
                      <div className="text-[11px] text-slate-400">
                        {b.designation} • {b.category}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">{b.remaining.casual}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">{b.remaining.sick}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">{b.remaining.earned}</td>
                    <td className="px-4 py-3 text-right font-semibold text-indigo-700">{b.used.totalUsed}</td>
                    {isSenior && (
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => {
                            setAdjustTarget(b);
                            setAdjustForm({
                              casual: String(b.remaining.casual),
                              sick: String(b.remaining.sick),
                              earned: String(b.remaining.earned),
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-medium hover:bg-slate-100"
                        >
                          Adjust
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: LEAVE CATEGORIES */}
      {subTab === 'categories' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">Configured Leave Categories ({categories.length})</h3>
            <button
              onClick={() => openCatModal(null)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              + Add Category
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {categories.map((cat) => (
              <div key={cat._id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {cat.code}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{cat.name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_BADGE[cat.status]}`}>
                      {cat.status}
                    </span>
                  </div>
                  <div className="text-slate-500 mt-1">
                    Annual Cap: <strong>{cat.maxDaysPerYear} days</strong> • {cat.isPaid ? 'Paid Leave' : 'Unpaid / LOP'} •{' '}
                    {cat.carryForwardAllowed ? 'Carry-Forward Allowed' : 'No Carry-Forward'} •{' '}
                    {cat.requiresDocument ? 'Document Required' : 'No Document Required'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openCatModal(cat)}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                    title="Edit Category"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {isSenior && (
                    <button
                      onClick={() => handleDeleteCat(cat._id)}
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      title="Delete Category (Senior Authority)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: STAFF LEAVE REPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Staff Leave Utilization &amp; Departmental Report</h3>
              <p className="text-xs text-slate-500">
                {repSummary.totalRequests || 0} applications • {repSummary.totalApprovedDays || 0} approved leave days
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={exportReportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-800">
                Leaves by Category
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5 text-right">Requests</th>
                    <th className="px-4 py-2.5 text-right">Approved</th>
                    <th className="px-4 py-2.5 text-right">Approved Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData?.byCategory || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                        No leave activity recorded yet.
                      </td>
                    </tr>
                  ) : (
                    (reportData?.byCategory || []).map((c) => (
                      <tr key={c.category}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{c.category}</td>
                        <td className="px-4 py-2.5 text-right">{c.totalRequests}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-700 font-medium">{c.approvedCount}</td>
                        <td className="px-4 py-2.5 text-right font-bold">{c.approvedDays}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-800">
                Leaves by Department
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Department</th>
                    <th className="px-4 py-2.5 text-right">Requests</th>
                    <th className="px-4 py-2.5 text-right">Approved</th>
                    <th className="px-4 py-2.5 text-right">Days Taken</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData?.byDepartment || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                        No department leave logs yet.
                      </td>
                    </tr>
                  ) : (
                    (reportData?.byDepartment || []).map((d) => (
                      <tr key={d.department}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{d.department}</td>
                        <td className="px-4 py-2.5 text-right">{d.requests}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-700 font-medium">{d.approved}</td>
                        <td className="px-4 py-2.5 text-right font-bold">{d.approvedDays}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SUB ADMIN APPROVAL PERMISSION GOVERNANCE */}
      {subTab === 'policy' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
            <Lock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <strong>Restricted Leave Approval Governance:</strong> A Sub Admin does not automatically hold approval authority for every employee&apos;s leave. Senior Authorities (Principal, Vice Principal, Super Admin) control which Sub Admin users can approve, within what day limit, and for teaching vs non-teaching staff.
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-medium text-slate-700">Allow Sub Admins to Approve Non-Teaching Staff Leaves</span>
                <input
                  type="checkbox"
                  disabled={!isSenior}
                  checked={Boolean(policy.allowNonTeachingStaffApproval)}
                  onChange={(e) => handlePolicyToggle('allowNonTeachingStaffApproval', e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-medium text-slate-700">Allow Sub Admins to Approve Teaching Faculty Leaves</span>
                <input
                  type="checkbox"
                  disabled={!isSenior}
                  checked={Boolean(policy.allowTeachingStaffApproval)}
                  onChange={(e) => handlePolicyToggle('allowTeachingStaffApproval', e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-medium text-slate-700">Grant Blanket Approval Rights to All Sub Admins</span>
                <input
                  type="checkbox"
                  disabled={!isSenior}
                  checked={Boolean(policy.subAdminCanApproveAll)}
                  onChange={(e) => handlePolicyToggle('subAdminCanApproveAll', e.target.checked)}
                />
              </label>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-medium text-slate-700">Max Consecutive Days Scoped Sub Admin Can Approve</span>
                <input
                  type="number"
                  min="0"
                  disabled={!isSenior}
                  value={policy.maxDaysSubAdminCanApprove ?? 2}
                  onChange={(e) => handlePolicyToggle('maxDaysSubAdminCanApprove', Number(e.target.value))}
                  className="w-20 px-2.5 py-1 border border-slate-200 rounded-lg bg-white text-right font-semibold"
                />
              </div>
            </div>

            <div>
              <div className="font-semibold text-slate-700 mb-2">
                Explicitly Authorized Sub Admin Approvers ({(policy.authorizedSubAdminUsers || []).length})
              </div>
              <div className="flex flex-wrap gap-2">
                {(policyData.subAdminUsers || []).map((u) => {
                  const active = (policy.authorizedSubAdminUsers || []).some(
                    (au) => String(au?._id || au) === String(u._id)
                  );
                  return (
                    <button
                      key={u._id}
                      type="button"
                      disabled={!isSenior}
                      onClick={() => handleToggleSubAdminUser(u._id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition ${
                        active
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      } ${!isSenior ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      {u.fullName || u.username} ({u.role})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: APPLY / LOG LEAVE REQUEST */}
      <BottomSheetModal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Log Employee Leave Request"
      >
        <form onSubmit={handleApplySubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Employee *</label>
            <select
              required
              value={applyForm.teacherId}
              onChange={(e) => setApplyForm((f) => ({ ...f, teacherId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="">Select Employee</option>
              {teachers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.fullName} ({t.employeeId}) — {t.department || t.specialization || 'Faculty'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Leave Category</label>
              <select
                value={applyForm.leaveType}
                onChange={(e) => setApplyForm((f) => ({ ...f, leaveType: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {['CASUAL', 'SICK', 'EARNED', 'MATERNITY', 'UNPAID'].map((lt) => (
                  <option key={lt} value={lt}>
                    {lt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={applyForm.startDate}
                onChange={(e) => setApplyForm((f) => ({ ...f, startDate: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">End Date *</label>
              <input
                type="date"
                required
                value={applyForm.endDate}
                onChange={(e) => setApplyForm((f) => ({ ...f, endDate: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reason *</label>
            <textarea
              rows={3}
              required
              value={applyForm.reason}
              onChange={(e) => setApplyForm((f) => ({ ...f, reason: e.target.value }))}
              placeholder="Document medical, personal, or official leave reason..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setApplyOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Submit Request
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: INITIAL REVIEW / RECOMMENDATION */}
      <BottomSheetModal
        open={Boolean(recommendTarget)}
        onClose={() => setRecommendTarget(null)}
        title={`Review Leave Request — ${recommendTarget?.employeeName || ''}`}
      >
        <form onSubmit={handleRecommendSubmit} className="space-y-4 text-xs">
          <p className="text-slate-600">
            Sub Admin review notes record substitute coverage or HR checks and transition the request to &ldquo;Under Review&rdquo; for the permitted approver.
          </p>
          <textarea
            rows={3}
            required
            value={recommendText}
            onChange={(e) => setRecommendText(e.target.value)}
            placeholder="e.g. Verified class substitution with Sri K. Ramu; balance checked."
            className="w-full px-3 py-2 border border-slate-200 rounded-xl"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRecommendTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
              Save Review Note
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: APPROVE / REJECT LEAVE */}
      <BottomSheetModal
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={`Leave Decision — ${decisionTarget?.employeeName || ''}`}
      >
        {decisionTarget && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-semibold text-slate-900">
                {decisionTarget.leaveType} • {decisionTarget.daysCount} day(s) ({fmtDate(decisionTarget.startDate)} – {fmtDate(decisionTarget.endDate)})
              </div>
              <div className="text-slate-600">{decisionTarget.reason}</div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Decision Remarks</label>
              <input
                type="text"
                value={decisionRemarks}
                onChange={(e) => setDecisionRemarks(e.target.value)}
                placeholder="Optional approval or rejection notes"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDecisionSubmit('REJECTED')}
                className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => handleDecisionSubmit('APPROVED')}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
              >
                Approve Leave
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* MODAL: CREATE / EDIT LEAVE CATEGORY */}
      <BottomSheetModal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? `Edit Leave Category — ${editingCat.code}` : 'Add Leave Category'}
      >
        <form onSubmit={handleCatSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Code *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingCat)}
                value={catForm.code}
                onChange={(e) => setCatForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="e.g. ACADEMIC"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Days / Year</label>
              <input
                type="number"
                min="0"
                value={catForm.maxDaysPerYear}
                onChange={(e) => setCatForm((f) => ({ ...f, maxDaysPerYear: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Category Name *</label>
              <input
                type="text"
                required
                value={catForm.name}
                onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Exam Duty / Academic Leave"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={catForm.isPaid}
                onChange={(e) => setCatForm((f) => ({ ...f, isPaid: e.target.checked }))}
              />
              <span>Paid Leave</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={catForm.requiresDocument}
                onChange={(e) => setCatForm((f) => ({ ...f, requiresDocument: e.target.checked }))}
              />
              <span>Requires Proof Document</span>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCatModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Save Category
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: ADJUST LEAVE BALANCE */}
      <BottomSheetModal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Adjust Leave Balance — ${adjustTarget?.fullName || ''}`}
      >
        <form onSubmit={handleAdjustBalanceSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Casual (CL)</label>
              <input
                type="number"
                min="0"
                value={adjustForm.casual}
                onChange={(e) => setAdjustForm((f) => ({ ...f, casual: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sick (SL)</label>
              <input
                type="number"
                min="0"
                value={adjustForm.sick}
                onChange={(e) => setAdjustForm((f) => ({ ...f, sick: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Earned (EL)</label>
              <input
                type="number"
                min="0"
                value={adjustForm.earned}
                onChange={(e) => setAdjustForm((f) => ({ ...f, earned: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdjustTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Save Balances
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
