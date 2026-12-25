import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  History,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldOff,
  Users,
} from 'lucide-react';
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

const ACTION_DEFS = [
  { key: 'view', label: 'View', example: 'View records' },
  { key: 'create', label: 'Create', example: 'Add new records' },
  { key: 'edit', label: 'Edit', example: 'Update permitted details' },
  { key: 'delete', label: 'Delete', example: 'Delete / deactivate where authorised' },
  { key: 'approve', label: 'Approve', example: 'Approve permitted requests' },
  { key: 'publish', label: 'Publish', example: 'Publish notices or results' },
  { key: 'export', label: 'Export', example: 'Download authorised reports' },
  { key: 'manage', label: 'Manage', example: 'Manage operational module' },
];

const TIER_CARDS = [
  {
    tier: 'SUPER_ADMIN',
    level: 'Tier 1',
    title: 'Super Admin',
    subtitle: 'Principal · Highest school administration',
    note: 'Full institutional authority & all approvals',
  },
  {
    tier: 'SUB_SUPER_ADMIN',
    level: 'Tier 2',
    title: 'Sub Super Admin',
    subtitle: 'Vice Principal',
    note: 'Senior approvals & Sub Admin permission control',
  },
  {
    tier: 'SUB_ADMIN',
    level: 'Tier 3',
    title: 'Sub Admin',
    subtitle: 'Management · Faculty · Staff · Authorised Personnel',
    note: 'Module, action & class-scoped access only',
  },
];

const DEFAULT_AUTHORITY_MATRIX = [
  { responsibility: 'Overall school administration', superAdmin: 'Full', subSuperAdmin: 'Senior oversight', subAdmin: 'Assigned operations' },
  { responsibility: 'Student management', superAdmin: 'Full', subSuperAdmin: 'Oversight and delegated access', subAdmin: 'Assigned access' },
  { responsibility: 'Faculty management', superAdmin: 'Full', subSuperAdmin: 'Supervision', subAdmin: 'Assigned access' },
  { responsibility: 'Academic management', superAdmin: 'Full', subSuperAdmin: 'Senior academic supervision', subAdmin: 'Assigned tasks' },
  { responsibility: 'Examination publication', superAdmin: 'Full authority', subSuperAdmin: 'If explicitly delegated', subAdmin: 'Normally no' },
  { responsibility: 'Fee refunds and adjustments', superAdmin: 'Highest approval', subSuperAdmin: 'Delegated approval only', subAdmin: 'No blanket authority' },
  { responsibility: 'Staff leave approvals', superAdmin: 'Full authority', subSuperAdmin: 'Policy-based approval', subAdmin: 'Assigned review only' },
  { responsibility: 'Certificate issuance', superAdmin: 'Full authority', subSuperAdmin: 'If delegated', subAdmin: 'Draft/review as authorised' },
  { responsibility: 'Sub Admin permissions', superAdmin: 'Full', subSuperAdmin: 'Configure delegated permissions', subAdmin: 'No' },
  { responsibility: 'Platform Administration', superAdmin: 'Full, where authorised', subSuperAdmin: 'No access', subAdmin: 'No access' },
  { responsibility: 'Audit oversight', superAdmin: 'Full', subSuperAdmin: 'Operational oversight', subAdmin: 'Own/assigned activity' },
];

export default function PermissionsHierarchySuite({ user, myPermissions, onReload }) {
  const [subTab, setSubTab] = useState('matrix');
  // 'matrix' | 'accounts' | 'history'
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [historyLogs, setHistoryLogs] = useState([]);

  const [directoryData, setDirectoryData] = useState({
    callerTier: myPermissions?.hierarchyTier || 'SUB_ADMIN',
    modulesCatalog: myPermissions?.modulesCatalog || [],
    presets: {},
    users: [],
  });

  const [selectedUserId, setSelectedUserId] = useState('');
  const [editCategory, setEditCategory] = useState('OFFICE_STAFF');
  const [editScope, setEditScope] = useState('ALL_RECORDS');
  const [editClassesText, setEditClassesText] = useState('');
  const [editDeptsText, setEditDeptsText] = useState('');
  const [editModules, setEditModules] = useState({});
  const [editNotes, setEditNotes] = useState('');

  const canManageHierarchy = Boolean(myPermissions?.canManageHierarchy);
  const callerTier = myPermissions?.hierarchyTier || directoryData.callerTier || 'SUB_ADMIN';

  async function loadPermissionsConsole() {
    if (!canManageHierarchy) return;
    setLoading(true);
    try {
      const [res, histRes] = await Promise.all([
        api.getSubAdminPermissionDirectory(),
        api.getPermissionChangeHistory().catch(() => null),
      ]);
      if (res) {
        setDirectoryData(res);
        const list = res.users || [];
        const target =
          list.find((u) => String(u.user._id) === String(selectedUserId)) ||
          list.find((u) => u.canConfigure) ||
          list[0];
        if (target) {
          hydrateFormFromEntry(target);
        }
      }
      if (histRes?.history) {
        setHistoryLogs(histRes.history);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load hierarchy directory' });
    } finally {
      setLoading(false);
    }
  }

  function hydrateFormFromEntry(entry) {
    if (!entry) return;
    setSelectedUserId(entry.user._id);
    setEditCategory(entry.subAdminCategory || 'OFFICE_STAFF');
    setEditScope(entry.recordScope || 'ALL_RECORDS');
    setEditClassesText((entry.assignedClasses || []).join(', '));
    setEditDeptsText((entry.assignedDepartments || []).join(', '));
    setEditModules(JSON.parse(JSON.stringify(entry.modules || {})));
    setEditNotes(entry.notes || '');
  }

  useEffect(() => {
    loadPermissionsConsole();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageHierarchy]);

  const selectedEntry = useMemo(
    () => (directoryData.users || []).find((u) => String(u.user._id) === String(selectedUserId)) || null,
    [directoryData.users, selectedUserId]
  );

  const modulesCatalog = useMemo(() => {
    if (directoryData.modulesCatalog?.length) return directoryData.modulesCatalog;
    if (myPermissions?.modulesCatalog?.length) return myPermissions.modulesCatalog;
    return Object.keys(myPermissions?.modules || {})
      .filter((k) => k !== 'platform_admin')
      .map((k) => ({ key: k, label: k, group: 'MODULE' }));
  }, [directoryData.modulesCatalog, myPermissions]);

  function handleToggleAction(modKey, actionKey) {
    if (!selectedEntry?.canConfigure || modKey === 'platform_admin') return;
    setEditModules((prev) => {
      const current = prev[modKey] || {};
      const nextVal = !current[actionKey];
      const nextRow = { ...current, [actionKey]: nextVal };
      if (nextVal && actionKey !== 'view') {
        nextRow.view = true;
      }
      if (!nextVal && actionKey === 'view') {
        ACTION_DEFS.forEach((a) => {
          nextRow[a.key] = false;
        });
      }
      return { ...prev, [modKey]: nextRow };
    });
  }

  function handleGrantAllRow(modKey, grant) {
    if (!selectedEntry?.canConfigure || modKey === 'platform_admin') return;
    setEditModules((prev) => {
      const nextRow = {};
      ACTION_DEFS.forEach((a) => {
        nextRow[a.key] = Boolean(grant);
      });
      return { ...prev, [modKey]: nextRow };
    });
  }

  async function handleApplyPreset(presetKey) {
    if (!selectedEntry?.canConfigure) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const assignedClasses = editClassesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const assignedDepartments = editDeptsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.applySubAdminPreset(selectedEntry.user._id, {
        subAdminCategory: presetKey,
        assignedClasses,
        assignedDepartments,
      });
      setFeedback({ type: 'success', text: `Applied ${presetKey.replace('_', ' ')} preset.` });
      if (res?.modules) {
        setEditCategory(res.subAdminCategory);
        setEditScope(res.recordScope);
        setEditModules(res.modules);
      }
      await loadPermissionsConsole();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to apply preset' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveMatrix() {
    if (!selectedEntry?.canConfigure) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const assignedClasses = editClassesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const assignedDepartments = editDeptsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await api.updateSubAdminUserPermissions(selectedEntry.user._id, {
        subAdminCategory: editCategory,
        recordScope: editScope,
        assignedClasses,
        assignedDepartments,
        modulePermissions: editModules,
        notes: editNotes,
      });

      setFeedback({
        type: 'success',
        text: `Permission allocation saved for ${selectedEntry.user.fullName}.`,
      });
      await loadPermissionsConsole();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to save permission matrix' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelegationStatusChange(entry, nextStatus) {
    if (!entry?.canConfigure) return;
    const verb =
      nextStatus === 'SUSPENDED'
        ? 'Suspend'
        : nextStatus === 'REVOKED'
        ? 'Revoke'
        : 'Restore';
    const reason =
      nextStatus === 'ACTIVE'
        ? 'Delegated permissions restored by executive authority'
        : window.prompt(
            `${verb} delegated permissions for ${entry.user.fullName} — enter reason:`,
            `${verb}ed by ${user?.fullName || 'Sub Super Admin'}`
          );
    if (reason === null) return;

    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.updateSubAdminDelegationStatus(entry.user._id, {
        status: nextStatus,
        reason: reason.trim(),
      });
      setFeedback({
        type: 'success',
        text: `Delegated access ${nextStatus.toLowerCase()} for ${entry.user.fullName}.`,
      });
      await loadPermissionsConsole();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || `Unable to ${verb.toLowerCase()} delegated access` });
    } finally {
      setSaving(false);
    }
  }

  const displayModulesMap = canManageHierarchy && selectedEntry ? editModules : myPermissions?.modules || {};

  return (
    <div className="space-y-6">
      {/* Header & 3-Tier Hierarchy Diagram */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Sub Admin Permissions &amp; Hierarchy
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Granular permission-based access control across 24 school modules. No Sub Admin automatically receives unrestricted access or Platform Administration privileges.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-bold text-indigo-800">
              Your Tier: {callerTier.replace(/_/g, ' ')}
            </span>
            {canManageHierarchy && (
              <button
                type="button"
                onClick={loadPermissionsConsole}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
          </div>
        </div>

        {/* Compact 3-Tier Administrative Hierarchy Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {TIER_CARDS.map((card) => {
            const isActiveTier = callerTier === card.tier;
            return (
              <div
                key={card.tier}
                className={`rounded-xl border p-3.5 transition ${
                  isActiveTier
                    ? 'border-indigo-300 bg-indigo-50/70 ring-1 ring-indigo-200'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {card.level}
                  </span>
                  {isActiveTier && (
                    <span className="rounded-full bg-indigo-600 text-white px-2 py-0.5 text-[10px] font-bold">
                      Current Role
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-slate-900 mt-1">{card.title}</div>
                <div className="text-[11px] font-semibold text-indigo-800/90 mt-0.5">
                  {card.subtitle}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{card.note}</div>
              </div>
            );
          })}
        </div>

        {/* 8 Granular Actions Legend */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {ACTION_DEFS.map((a) => (
            <div key={a.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
              <p className="font-bold text-slate-900">{a.label}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">{a.example}</p>
            </div>
          ))}
        </div>

        {/* 3-Tier Management Authority Separation Matrix */}
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">
              Difference Between the Three Management Levels
            </span>
            <span className="text-[11px] text-slate-500">
              Tiered Institutional Governance Matrix
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">Responsibility</th>
                  <th className="py-2.5 px-3">Super Admin — Principal</th>
                  <th className="py-2.5 px-3">Sub Super Admin — Vice Principal</th>
                  <th className="py-2.5 px-3">Sub Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {(directoryData.authorityMatrix || myPermissions?.authorityMatrix || DEFAULT_AUTHORITY_MATRIX).map((row) => (
                  <tr key={row.responsibility} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-semibold text-slate-900">{row.responsibility}</td>
                    <td className="py-2 px-3 text-emerald-700 font-medium">{row.superAdmin}</td>
                    <td className="py-2 px-3 text-indigo-700 font-medium">{row.subSuperAdmin}</td>
                    <td className="py-2 px-3 text-slate-600">{row.subAdmin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {feedback.text && (
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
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
      </div>

      {/* Allocation Console (Super Admin & Sub Super Admin) OR Read-Only Summary (Sub Admin) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
        {canManageHierarchy && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-4">
            {[
              { id: 'matrix', label: 'Permission Matrix & Presets', icon: ShieldAlert },
              { id: 'accounts', label: `Sub Admin Accounts (${(directoryData.users || []).length})`, icon: Users },
              { id: 'history', label: `Permission Change History (${historyLogs.length})`, icon: History },
            ].map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {canManageHierarchy && subTab === 'accounts' && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3">Account &amp; Employee ID</th>
                  <th className="py-3 px-3">Tier / Role</th>
                  <th className="py-3 px-3">Designation</th>
                  <th className="py-3 px-3">Departments</th>
                  <th className="py-3 px-3">Preset &amp; Scope</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(directoryData.users || []).map((entry) => {
                  const status = entry.delegationStatus || 'ACTIVE';
                  return (
                    <tr key={entry.user._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">{entry.user.fullName}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {entry.user.employeeId || '—'} · {entry.user.email}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-slate-800">{entry.user.role}</span>
                        <p className="text-[10px] text-slate-500">{entry.hierarchyTier}</p>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{entry.user.designation || '—'}</td>
                      <td className="py-3 px-3 text-slate-700">
                        {(entry.assignedDepartments || []).length > 0
                          ? entry.assignedDepartments.join(', ')
                          : entry.user.department || 'Administration'}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-800">{entry.subAdminCategory}</p>
                        <p className="text-[10px] text-slate-500">{entry.recordScope}</p>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            status === 'REVOKED'
                              ? 'bg-rose-100 text-rose-800'
                              : status === 'SUSPENDED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              hydrateFormFromEntry(entry);
                              setSubTab('matrix');
                            }}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {entry.canConfigure ? 'Configure' : 'View'}
                          </button>
                          {entry.canConfigure && status === 'ACTIVE' && (
                            <>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleDelegationStatusChange(entry, 'SUSPENDED')}
                                className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-45"
                              >
                                Suspend
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleDelegationStatusChange(entry, 'REVOKED')}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-45"
                              >
                                Revoke
                              </button>
                            </>
                          )}
                          {entry.canConfigure && status !== 'ACTIVE' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleDelegationStatusChange(entry, 'ACTIVE')}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-45"
                            >
                              Restore Access
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {canManageHierarchy && subTab === 'history' && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3">Date &amp; Time</th>
                  <th className="py-3 px-3">Modified By</th>
                  <th className="py-3 px-3">Target Account</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">Details</th>
                  <th className="py-3 px-3 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No permission changes recorded yet.
                    </td>
                  </tr>
                ) : (
                  historyLogs.map((h) => (
                    <tr key={h._id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                        {fmtDateTime(h.createdAt)}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900">{h.user}</p>
                        <p className="text-[10px] text-slate-500">{h.role}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-800">{h.targetName || h.recordReference}</p>
                        {(h.targetRole || h.targetEmployeeId) && (
                          <p className="text-[10px] text-slate-500">
                            {h.targetRole} {h.targetEmployeeId ? `· ${h.targetEmployeeId}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">{h.action}</td>
                      <td className="py-2.5 px-3 text-slate-600">{h.reason || '—'}</td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            h.result === 'DENIED'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {h.result || 'SUCCESS'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {canManageHierarchy && subTab === 'matrix' ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pb-4 border-b border-slate-100">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Select Staff / Sub Admin Account
                </label>
                <select
                  value={selectedUserId}
                  onChange={(e) => {
                    const found = (directoryData.users || []).find(
                      (u) => String(u.user._id) === e.target.value
                    );
                    if (found) hydrateFormFromEntry(found);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  {(directoryData.users || []).map((entry) => (
                    <option key={entry.user._id} value={entry.user._id}>
                      {entry.user.fullName} ({entry.user.role} · {entry.subAdminCategory})
                      {!entry.canConfigure ? ' [View Only]' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Role Category &amp; Quick Preset
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'MANAGEMENT_STAFF', label: 'Management Staff' },
                    { key: 'FACULTY_COORDINATOR', label: 'Faculty Coordinator' },
                    { key: 'OFFICE_STAFF', label: 'Office Staff' },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      disabled={!selectedEntry?.canConfigure || saving}
                      onClick={() => handleApplyPreset(p.key)}
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold border transition disabled:opacity-45 ${
                        editCategory === p.key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Record Visibility Scope
                </label>
                <select
                  value={editScope}
                  disabled={!selectedEntry?.canConfigure}
                  onChange={(e) => setEditScope(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs disabled:bg-slate-50"
                >
                  <option value="ALL_RECORDS">All School Records (Assigned Modules)</option>
                  <option value="ASSIGNED_CLASSES">Assigned Classes Only</option>
                  <option value="ASSIGNED_DEPARTMENT">Assigned Department Only</option>
                  <option value="OWN_RECORDS">Own Records Only</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Classes (comma-separated, e.g. 8, 9, 10)
                </label>
                <input
                  type="text"
                  disabled={!selectedEntry?.canConfigure}
                  value={editClassesText}
                  onChange={(e) => setEditClassesText(e.target.value)}
                  placeholder="Nursery, LKG, 8, 9"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Departments (comma-separated)
                </label>
                <input
                  type="text"
                  disabled={!selectedEntry?.canConfigure}
                  value={editDeptsText}
                  onChange={(e) => setEditDeptsText(e.target.value)}
                  placeholder="Science, Admissions, Front Office"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs text-slate-500">
                  {selectedEntry?.canConfigure
                    ? `Configuring 24-module permissions for ${selectedEntry.user.fullName} (${selectedEntry.user.role} · ${selectedEntry.user.designation || 'Staff'} · ${selectedEntry.user.department || 'Administration'}).`
                    : 'This account belongs to your tier or above and cannot be modified by you.'}
                </p>
                {selectedEntry?.delegationStatus && selectedEntry.delegationStatus !== 'ACTIVE' && (
                  <p className="text-[11px] font-semibold text-rose-700">
                    Delegated Access {selectedEntry.delegationStatus}: {selectedEntry.suspendedReason || 'Inactive until restored.'}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {selectedEntry?.canConfigure && (selectedEntry.delegationStatus || 'ACTIVE') === 'ACTIVE' && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDelegationStatusChange(selectedEntry, 'SUSPENDED')}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-45"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Suspend Access
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDelegationStatusChange(selectedEntry, 'REVOKED')}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-45"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      Revoke Access
                    </button>
                  </>
                )}
                {selectedEntry?.canConfigure && selectedEntry.delegationStatus && selectedEntry.delegationStatus !== 'ACTIVE' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDelegationStatusChange(selectedEntry, 'ACTIVE')}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-45"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore Access
                  </button>
                )}
                <button
                  type="button"
                  disabled={!selectedEntry?.canConfigure || saving}
                  onClick={handleSaveMatrix}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving Matrix...' : 'Save Permission Allocation'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">
                Read-Only Permission Profile · Preset: {myPermissions?.subAdminCategory || 'OFFICE_STAFF'} · Scope: {myPermissions?.recordScope || 'ALL_RECORDS'}
              </p>
              <p className="mt-0.5">
                Higher-level access allocations and approval authority are managed exclusively by Super Admin (Principal) and Sub Super Admin (Vice Principal).
              </p>
            </div>
          </div>
        )}

        {/* 24-Module + Platform Admin Matrix */}
        {(!canManageHierarchy || subTab === 'matrix') && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3">Module</th>
                {ACTION_DEFS.map((a) => (
                  <th key={a.key} className="py-3 px-2 text-center">
                    {a.label}
                  </th>
                ))}
                {canManageHierarchy && selectedEntry?.canConfigure && (
                  <th className="py-3 px-3 text-right">Quick</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {modulesCatalog.map((mod) => {
                const perms = displayModulesMap[mod.key] || {};
                const editable = canManageHierarchy && selectedEntry?.canConfigure;
                return (
                  <tr key={mod.key} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{mod.label}</div>
                      <div className="text-[10px] text-slate-400">{mod.group}</div>
                    </td>
                    {ACTION_DEFS.map((a) => (
                      <td key={a.key} className="py-2.5 px-2 text-center">
                        {editable ? (
                          <input
                            type="checkbox"
                            checked={Boolean(perms[a.key])}
                            onChange={() => handleToggleAction(mod.key, a.key)}
                            className="h-4 w-4 accent-indigo-600 cursor-pointer"
                          />
                        ) : (
                          <span
                            className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              perms[a.key]
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {perms[a.key] ? 'Yes' : '—'}
                          </span>
                        )}
                      </td>
                    ))}
                    {editable && (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleGrantAllRow(mod.key, !perms.view)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {perms.view ? 'Revoke' : 'Grant'}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}

              {/* Locked Platform Administration Row */}
              <tr className="bg-rose-50/40">
                <td className="py-3 px-3">
                  <div className="font-bold text-rose-900 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Platform Administration
                  </div>
                  <div className="text-[10px] text-rose-700">
                    Strictly Super Admin only (No access for Management Staff, Faculty Coordinator, or Office Staff)
                  </div>
                </td>
                {ACTION_DEFS.map((a) => (
                  <td key={a.key} className="py-3 px-2 text-center">
                    <span className="inline-block rounded-md bg-rose-100 text-rose-800 px-1.5 py-0.5 text-[10px] font-bold">
                      Locked
                    </span>
                  </td>
                ))}
                {canManageHierarchy && selectedEntry?.canConfigure && (
                  <td className="py-3 px-3 text-right text-[10px] font-bold text-rose-700">
                    No Access
                  </td>
                )}
              </tr>
            </tbody>
          </table>
        </div>
        )}
      </div>
    </div>
  );
}
