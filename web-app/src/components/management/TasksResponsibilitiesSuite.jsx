import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Flag,
  History,
  KeyRound,
  ListChecks,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';

const SENIOR_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
]);

const PRIORITY_BADGE = {
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  MEDIUM: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  HIGH: 'bg-amber-50 text-amber-800 border-amber-200',
  URGENT: 'bg-rose-100 text-rose-800 border-rose-300',
};

const STATUS_BADGE = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  FORWARDED_TO_PRINCIPAL: 'bg-purple-50 text-purple-700 border-purple-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
};

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function TasksResponsibilitiesSuite({ user }) {
  const isSenior = SENIOR_ROLES.has(user?.role);

  const [subTab, setSubTab] = useState('assigned');
  // 'assigned' | 'pending' | 'completed' | 'history' | 'policy'

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Server data
  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState({});
  const [canCreateTask, setCanCreateTask] = useState(false);
  const [creationGateReason, setCreationGateReason] = useState('');
  const [policyData, setPolicyData] = useState({ policy: null, assignableUsers: [] });

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    category: 'Administration',
    department: 'General Administration',
    priority: 'MEDIUM',
    deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    assignedToUser: '',
    responsibilitiesText: '',
  });

  const [activeTask, setActiveTask] = useState(null);
  const [progressNote, setProgressNote] = useState('');
  const [progressPct, setProgressPct] = useState('0');
  const [newRespTitle, setNewRespTitle] = useState('');
  const [reassignUserId, setReassignUserId] = useState('');
  const [mgmtRemark, setMgmtRemark] = useState('');
  const [mgmtPriority, setMgmtPriority] = useState('HIGH');

  function notify(type, text) {
    setFeedback({ type, text });
    if (text) {
      setTimeout(() => setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev)), 5000);
    }
  }

  async function loadAll() {
    setLoading(true);
    try {
      const scope = subTab === 'assigned' ? 'ASSIGNED_TO_ME' : 'ALL';
      const statusParam =
        subTab === 'pending'
          ? 'PENDING_ACTIVE'
          : subTab === 'completed'
          ? 'COMPLETED'
          : 'ALL';
      const tabParam = ['overdue', 'forwarded'].includes(subTab) ? subTab : undefined;

      const [tRes, pRes] = await Promise.all([
        api.getTasks({ scope, status: statusParam, ...(tabParam ? { tab: tabParam } : {}), priority: priorityFilter, search }).catch(() => null),
        api.getTaskPolicy().catch(() => null),
      ]);

      if (tRes) {
        const d = tRes?.data || tRes;
        setTasks(d?.tasks || []);
        setSummary(d?.summary || {});
        setCanCreateTask(Boolean(d?.canCreateTask));
        setCreationGateReason(d?.creationGateReason || '');
      }
      if (pRes) {
        setPolicyData(pRes?.data || pRes || { policy: null, assignableUsers: [] });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [subTab, priorityFilter]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (tasks || []).filter((t) => {
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${t.taskCode} ${t.title} ${t.description} ${t.assignedToName} ${t.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, priorityFilter, search]);

  const allHistoryLogs = useMemo(() => {
    const rows = [];
    for (const t of tasks) {
      for (const h of t.historyLogs || []) {
        rows.push({ ...h, taskCode: t.taskCode, taskTitle: t.title });
      }
    }
    return rows.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [tasks]);

  async function handleCreateSubmit(e) {
    e.preventDefault();
    try {
      const responsibilities = taskForm.responsibilitiesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      await api.createTask({
        title: taskForm.title,
        description: taskForm.description,
        category: taskForm.category,
        department: taskForm.department,
        priority: taskForm.priority,
        deadline: taskForm.deadline,
        assignedToUser: taskForm.assignedToUser || undefined,
        responsibilities,
      });

      setCreateOpen(false);
      setTaskForm({
        title: '',
        description: '',
        category: 'Administration',
        department: 'General Administration',
        priority: 'MEDIUM',
        deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
        assignedToUser: '',
        responsibilitiesText: '',
      });
      notify('success', 'Task created and responsibilities assigned.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Not authorized to create tasks');
    }
  }

  async function handleUpdateProgress(e) {
    e.preventDefault();
    if (!activeTask) return;
    try {
      const res = await api.updateTaskProgress(activeTask._id, {
        progressPercent: Number(progressPct),
        note: progressNote || `Progress updated to ${progressPct}%`,
      });
      const updated = res?.data?.task || res?.task;
      if (updated) setActiveTask(updated);
      setProgressNote('');
      notify('success', 'Task progress saved.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not update progress');
    }
  }

  async function handleToggleChecklist(task, itemId) {
    try {
      const res = await api.updateTaskProgress(task._id, {
        toggleResponsibilityId: itemId,
        note: 'Checklist responsibility toggled',
      });
      const updated = res?.data?.task || res?.task;
      if (updated && activeTask?._id === task._id) {
        setActiveTask(updated);
        setProgressPct(String(updated.progressPercent || 0));
      }
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not toggle checklist item');
    }
  }

  async function handleAddResponsibility(e) {
    e.preventDefault();
    if (!activeTask || (!newRespTitle.trim() && !reassignUserId)) return;
    try {
      const res = await api.assignTaskResponsibility(activeTask._id, {
        responsibilityTitle: newRespTitle.trim() || undefined,
        assignedToUser: reassignUserId || undefined,
      });
      const updated = res?.data?.task || res?.task;
      if (updated) setActiveTask(updated);
      setNewRespTitle('');
      notify('success', 'Responsibility updated.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Not authorized to assign responsibilities');
    }
  }

  async function handlePolicyToggle(field, value) {
    try {
      await api.updateTaskPolicy({ [field]: value });
      notify('success', 'Task delegation policy updated.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Policy update requires Senior Authority');
    }
  }

  async function handleToggleCreatorUser(uid) {
    const current = (policyData?.policy?.authorizedCreatorUsers || []).map((u) => String(u?._id || u));
    const exists = current.includes(String(uid));
    const next = exists ? current.filter((x) => x !== String(uid)) : [...current, String(uid)];
    await handlePolicyToggle('authorizedCreatorUsers', next);
  }

  const policy = policyData?.policy || {};
  const assignableUsers = policyData?.assignableUsers || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-900">Tasks &amp; Responsibilities Desk</h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              {canCreateTask ? 'Authorized Task Creator' : 'Task Execution & Updates'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Assigned responsibilities, authorized task creation, deadlines, priority levels, progress tracking, completed archive &amp; full audit history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreateTask ? (
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              <Plus className="w-4 h-4" />
              Create &amp; Assign Task
            </button>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-amber-50 border border-amber-200 text-amber-800"
              title={creationGateReason}
            >
              <Lock className="w-3.5 h-3.5" />
              Task Creation Locked to Principal / Authorized Staff
            </span>
          )}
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
            <span>Assigned Tasks</span>
            <ListChecks className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.total || 0}</div>
          <p className="text-xs text-slate-500 mt-1">In current scope</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Pending &amp; Active</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1.5">
            {(summary.pending || 0) + (summary.inProgress || 0)}
          </div>
          <p className="text-xs text-slate-500 mt-1">{summary.inProgress || 0} in progress</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Overdue Deadlines</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1.5">{summary.overdue || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Require immediate follow-up</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Completed Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5">{summary.completed || 0}</div>
          <p className="text-xs text-slate-500 mt-1">100% fulfilled</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Task History Events</span>
            <History className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{allHistoryLogs.length}</div>
          <p className="text-xs text-slate-500 mt-1">Audit trail entries</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'assigned', label: 'Assigned to Me', icon: UserPlus },
          { key: 'pending', label: 'Pending & In Progress', icon: Clock },
          { key: 'overdue', label: `Overdue (${summary.overdue || 0})`, icon: AlertTriangle },
          { key: 'forwarded', label: `Forwarded to Principal (${summary.forwarded || 0})`, icon: Flag },
          { key: 'completed', label: 'Completed Tasks', icon: CheckCircle2 },
          { key: 'history', label: 'Task History Log', icon: History },
          { key: 'policy', label: 'Creation & Delegation Rights', icon: KeyRound },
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
      {['assigned', 'pending', 'overdue', 'forwarded', 'completed'].includes(subTab) && (
        <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task code, title, assignee, department..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
          >
            <option value="ALL">All Priority Levels</option>
            {['URGENT', 'HIGH', 'MEDIUM', 'LOW'].map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* TABS 1-3: ASSIGNED / PENDING / COMPLETED TASKS */}
      {['assigned', 'pending', 'overdue', 'forwarded', 'completed'].includes(subTab) && (
        <div className="space-y-3">
          {filteredTasks.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-400">
              No tasks found in this view.
            </div>
          ) : (
            filteredTasks.map((t) => (
              <div key={t._id} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      {t.taskCode}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{t.title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${PRIORITY_BADGE[t.priority]}`}>
                      {t.priority} PRIORITY
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE[t.status]}`}>
                      {t.status.replace('_', ' ')}
                    </span>
                    {t.isOverdue && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold">
                        OVERDUE
                      </span>
                    )}
                  </div>

                  {t.description && <p className="text-xs text-slate-600">{t.description}</p>}

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                    <span>Assignee: <strong className="text-slate-800">{t.assignedToName}</strong></span>
                    <span>Deadline: <strong className={t.isOverdue ? 'text-rose-700' : 'text-slate-800'}>{fmtDate(t.deadline)}</strong></span>
                    <span>Department: {t.department}</span>
                    <span>Created by: {t.createdByName}</span>
                  </div>

                  {/* Progress bar */}
                  <div className="flex items-center gap-3 max-w-md pt-1">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${t.progressPercent === 100 ? 'bg-emerald-600' : 'bg-indigo-600'}`}
                        style={{ width: `${t.progressPercent || 0}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-700">{t.progressPercent || 0}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setActiveTask(t);
                      setProgressPct(String(t.progressPercent || 0));
                      setProgressNote('');
                      setNewRespTitle('');
                      setMgmtRemark('');
                      setMgmtPriority(t.priority || 'MEDIUM');
                      setReassignUserId(String(t.assignedToUser?._id || t.assignedToUser || ''));
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    Progress &amp; History ({(t.responsibilities || []).length})
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: TASK HISTORY LOG */}
      {subTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-semibold text-slate-800">
            Immutable Task &amp; Responsibility History ({allHistoryLogs.length})
          </div>
          <div className="divide-y divide-slate-100">
            {allHistoryLogs.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">No task history recorded yet.</div>
            ) : (
              allHistoryLogs.map((h) => (
                <div key={h._id} className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-indigo-700">{h.taskCode}</span>
                      <span className="font-semibold text-slate-900">{h.taskTitle}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">{h.action}</span>
                    </div>
                    <div className="text-slate-600 mt-1">{h.note}</div>
                  </div>
                  <div className="text-right text-[11px] text-slate-500">
                    <div>{h.actorName} ({h.actorRole})</div>
                    <div>{fmtDate(h.timestamp)} • {h.progressPercent}%</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: AUTHORIZATION POLICY */}
      {subTab === 'policy' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-900">
            <KeyRound className="w-4 h-4 text-indigo-700 mt-0.5 shrink-0" />
            <div>
              <strong>Task Creation &amp; Responsibility Delegation Control:</strong> Principal, Vice Principal, and Super Admin can create and assign tasks across all staff. Sub Admin task creation is governed below.
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-medium text-slate-700">Allow All Sub Admin Roles to Create &amp; Assign Tasks</span>
                <input
                  type="checkbox"
                  disabled={!isSenior}
                  checked={Boolean(policy.allowAllSubAdminsCreate)}
                  onChange={(e) => handlePolicyToggle('allowAllSubAdminsCreate', e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-medium text-slate-700">Allow Authorized Sub Admins to Assign Tasks to Teachers</span>
                <input
                  type="checkbox"
                  disabled={!isSenior}
                  checked={Boolean(policy.allowSubAdminAssignToTeachers)}
                  onChange={(e) => handlePolicyToggle('allowSubAdminAssignToTeachers', e.target.checked)}
                />
              </label>
            </div>

            <div>
              <div className="font-semibold text-slate-700 mb-2">
                Explicitly Authorized Sub Admin Task Creators ({(policy.authorizedCreatorUsers || []).length})
              </div>
              <div className="flex flex-wrap gap-2">
                {assignableUsers
                  .filter((u) => ['OFFICE', 'SUB_ADMIN', 'ADMIN'].includes(u.role))
                  .map((u) => {
                    const active = (policy.authorizedCreatorUsers || []).some(
                      (au) => String(au?._id || au) === String(u._id)
                    );
                    return (
                      <button
                        key={u._id}
                        type="button"
                        disabled={!isSenior}
                        onClick={() => handleToggleCreatorUser(u._id)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium ${
                          active
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-200 text-slate-700'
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

      {/* MODAL: CREATE & ASSIGN TASK */}
      <BottomSheetModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Task & Assign Responsibilities"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Verify Term-1 Transfer Certificate Files"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Priority Level</label>
              <select
                value={taskForm.priority}
                onChange={(e) => setTaskForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Deadline *</label>
              <input
                type="date"
                required
                value={taskForm.deadline}
                onChange={(e) => setTaskForm((f) => ({ ...f, deadline: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assign Owner</label>
              <select
                value={taskForm.assignedToUser}
                onChange={(e) => setTaskForm((f) => ({ ...f, assignedToUser: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Select Staff Member</option>
                {assignableUsers.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.fullName || u.username} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={taskForm.description}
              onChange={(e) => setTaskForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Responsibility Checklist Items (one per line)
            </label>
            <textarea
              rows={3}
              value={taskForm.responsibilitiesText}
              onChange={(e) => setTaskForm((f) => ({ ...f, responsibilitiesText: e.target.value }))}
              placeholder={'Verify student fee clearance\nScan Aadhaar & Birth Certificate\nSubmit signed register to Principal'}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Create &amp; Assign Task
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: TASK PROGRESS, RESPONSIBILITIES & HISTORY */}
      <BottomSheetModal
        open={Boolean(activeTask)}
        onClose={() => setActiveTask(null)}
        title={`Task Dossier — ${activeTask?.taskCode || ''}`}
      >
        {activeTask && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-bold text-sm text-slate-900">{activeTask.title}</div>
              <div className="text-slate-600 mt-1">{activeTask.description}</div>
              <div className="text-[11px] text-slate-500 mt-1">
                Owner: {activeTask.assignedToName} • Deadline: {fmtDate(activeTask.deadline)}
              </div>
            </div>

            {/* Responsibility checklist */}
            <div className="border border-slate-200 rounded-2xl p-4 space-y-2">
              <div className="font-semibold text-slate-800">Assigned Responsibilities</div>
              {(activeTask.responsibilities || []).length === 0 ? (
                <div className="text-slate-400">No sub-responsibilities listed.</div>
              ) : (
                (activeTask.responsibilities || []).map((item) => (
                  <label key={item._id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(item.isDone)}
                      onChange={() => handleToggleChecklist(activeTask, item._id)}
                    />
                    <span className={item.isDone ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}>
                      {item.title}
                    </span>
                  </label>
                ))
              )}

              {canCreateTask && (
                <form onSubmit={handleAddResponsibility} className="flex gap-2 pt-2">
                  <input
                    type="text"
                    value={newRespTitle}
                    onChange={(e) => setNewRespTitle(e.target.value)}
                    placeholder="Add responsibility item..."
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">
                    Add
                  </button>
                </form>
              )}
            </div>

            {/* Progress Update Form */}
            <form onSubmit={handleUpdateProgress} className="border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Update Progress ({progressPct}%)</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={progressPct}
                  onChange={(e) => setProgressPct(e.target.value)}
                  className="w-40"
                />
              </div>
              <input
                type="text"
                value={progressNote}
                onChange={(e) => setProgressNote(e.target.value)}
                placeholder="Progress update note for task history..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">
                Save Progress
              </button>
            </form>

            {/* Executive Management Remarks, Priority & Principal Forwarding */}
            {isSenior && (
              <div className="border border-indigo-200 bg-indigo-50/40 rounded-2xl p-4 space-y-3">
                <div className="font-semibold text-indigo-950">Executive Oversight: Remarks, Priority &amp; Principal Escalation</div>
                {(activeTask.managementRemarks || []).length > 0 && (
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {activeTask.managementRemarks.map((mr, i) => (
                      <div key={i} className="rounded-xl bg-white border border-indigo-100 px-3 py-2 text-[11px]">
                        <span className="font-bold text-indigo-800">{mr.authorName} ({mr.authorRole})</span>: {mr.remark}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <select
                    value={mgmtPriority}
                    onChange={(e) => setMgmtPriority(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-xl bg-white font-semibold"
                  >
                    {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
                      <option key={p} value={p}>{p} PRIORITY</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await api.managementTaskAction(activeTask._id, {
                          action: 'SET_PRIORITY',
                          priority: mgmtPriority,
                          remark: mgmtRemark || `Priority set to ${mgmtPriority}`,
                        });
                        setActiveTask(res?.data?.task || res?.task);
                        setMgmtRemark('');
                        notify('success', `Task priority updated to ${mgmtPriority}.`);
                        await loadAll();
                      } catch (err) {
                        notify('error', err?.message || 'Unable to set priority');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-semibold"
                  >
                    Set Priority
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={mgmtRemark}
                    onChange={(e) => setMgmtRemark(e.target.value)}
                    placeholder="Add management remark or Principal escalation note..."
                    className="flex-1 min-w-[200px] px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!mgmtRemark.trim()) return notify('error', 'Enter a management remark first.');
                      try {
                        const res = await api.managementTaskAction(activeTask._id, {
                          action: 'ADD_REMARK',
                          remark: mgmtRemark.trim(),
                        });
                        setActiveTask(res?.data?.task || res?.task);
                        setMgmtRemark('');
                        notify('success', 'Management remark added.');
                        await loadAll();
                      } catch (err) {
                        notify('error', err?.message || 'Unable to add remark');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-semibold"
                  >
                    Add Remark
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await api.managementTaskAction(activeTask._id, {
                          action: 'FORWARD_TO_PRINCIPAL',
                          remark: mgmtRemark.trim() || 'Forwarded to Principal for executive oversight',
                        });
                        setActiveTask(res?.data?.task || res?.task);
                        setMgmtRemark('');
                        notify('success', 'Task forwarded to Principal.');
                        await loadAll();
                      } catch (err) {
                        notify('error', err?.message || 'Unable to forward task');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-purple-700 text-white font-semibold"
                  >
                    Forward to Principal
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
}
