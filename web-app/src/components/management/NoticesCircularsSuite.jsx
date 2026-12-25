import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Lock,
  Megaphone,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const PUB_BADGE = {
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SCHEDULED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  DRAFT: 'bg-amber-50 text-amber-800 border-amber-200',
  ARCHIVED: 'bg-slate-100 text-slate-600 border-slate-200',
};

const PRIORITY_BADGE = {
  NORMAL: 'bg-slate-100 text-slate-700 border-slate-200',
  IMPORTANT: 'bg-amber-50 text-amber-800 border-amber-200',
  URGENT: 'bg-rose-100 text-rose-800 border-rose-300',
};

function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function NoticesCircularsSuite({ user, myPermissions = null, onReload }) {
  const [subTab, setSubTab] = useState('all');
  // 'all' | 'circulars' | 'scheduled' | 'tracking'

  const role = String(user?.role || '').toUpperCase();
  const hasPublishPermission =
    ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(role) ||
    (myPermissions?.modules?.notices
      ? Boolean(myPermissions.modules.notices.publish)
      : true);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [audienceFilter, setAudienceFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Server data
  const [notices, setNotices] = useState([]);
  const [summary, setSummary] = useState({});

  // Create / Edit modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    category: 'NOTICE',
    title: '',
    message: '',
    priority: 'NORMAL',
    targetAudiences: ['ALL'],
    targetAllClasses: true,
    targetClasses: [],
    publicationStatus: 'PUBLISHED',
    scheduledAt: '',
    attachmentTitle: '',
    attachmentUrl: '',
  });

  // Read receipt detail modal
  const [trackingNotice, setTrackingNotice] = useState(null);

  function notify(type, text) {
    setFeedback({ type, text });
    if (text) {
      setTimeout(() => setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev)), 5000);
    }
  }

  async function loadAll() {
    setLoading(true);
    try {
      const catParam = subTab === 'circulars' ? 'CIRCULAR' : 'ALL';
      const pubParam = subTab === 'scheduled' ? 'SCHEDULED' : statusFilter;
      const res = await api
        .getNotices({
          category: catParam,
          publicationStatus: pubParam,
          audience: audienceFilter,
          className: classFilter !== 'ALL' ? normalizeClassForApi(classFilter) : '',
          search,
        })
        .catch(() => null);

      if (res) {
        const d = res?.data || res;
        setNotices(d?.notices || []);
        setSummary(d?.summary || {});
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [subTab, audienceFilter, classFilter, statusFilter]);

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (notices || []).filter((n) => {
      if (subTab === 'circulars' && n.category !== 'CIRCULAR') return false;
      if (subTab === 'scheduled' && n.publicationStatus !== 'SCHEDULED') return false;
      if (q) {
        const hay = `${n.referenceNo} ${n.title} ${n.message} ${(n.targetClasses || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notices, subTab, search]);

  function openCreateModal(presetCat = 'NOTICE') {
    setForm({
      category: presetCat,
      title: '',
      message: '',
      priority: 'NORMAL',
      targetAudiences: ['PARENTS', 'TEACHERS'],
      targetAllClasses: true,
      targetClasses: [],
      publicationStatus: hasPublishPermission ? 'PUBLISHED' : 'DRAFT',
      scheduledAt: '',
      attachmentTitle: '',
      attachmentUrl: '',
    });
    setCreateOpen(true);
  }

  function toggleAudience(aud) {
    setForm((f) => {
      if (aud === 'ALL') return { ...f, targetAudiences: ['ALL'] };
      const cleaned = f.targetAudiences.filter((x) => x !== 'ALL');
      const exists = cleaned.includes(aud);
      const next = exists ? cleaned.filter((x) => x !== aud) : [...cleaned, aud];
      return { ...f, targetAudiences: next.length > 0 ? next : ['ALL'] };
    });
  }

  function toggleTargetClass(clsVal) {
    const norm = normalizeClassForApi(clsVal);
    setForm((f) => {
      const exists = f.targetClasses.includes(norm);
      const next = exists ? f.targetClasses.filter((c) => c !== norm) : [...f.targetClasses, norm];
      return {
        ...f,
        targetClasses: next,
        targetAllClasses: next.length === 0,
      };
    });
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    try {
      const attachments =
        form.attachmentTitle.trim()
          ? [
              {
                title: form.attachmentTitle.trim(),
                fileName: `${form.attachmentTitle.trim().replace(/\s+/g, '_')}.pdf`,
                fileUrl: form.attachmentUrl.trim() || `/downloads/${form.attachmentTitle.trim().replace(/\s+/g, '_').toLowerCase()}.pdf`,
              },
            ]
          : [];

      const res = await api.createNotice({
        category: form.category,
        title: form.title,
        message: form.message,
        priority: form.priority,
        targetAudiences: form.targetAudiences,
        targetAllClasses: form.targetAllClasses,
        targetClasses: form.targetClasses,
        publicationStatus: form.publicationStatus,
        scheduledAt: form.publicationStatus === 'SCHEDULED' ? form.scheduledAt : null,
        attachments,
      });
      const data = res?.data || res;
      setCreateOpen(false);
      notify('success', `Saved ${data?.notice?.referenceNo || ''} (${form.publicationStatus}).`);
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not create notice/circular');
    }
  }

  async function handlePublishNow(n) {
    try {
      await api.publishNoticeNow(n._id);
      notify('success', `${n.referenceNo} published immediately.`);
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not publish notice');
    }
  }

  async function handleDeleteNotice(id) {
    if (!window.confirm('Delete this school notice/circular permanently?')) return;
    try {
      await api.deleteNotice(id);
      notify('success', 'Notice removed.');
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not delete notice');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Notices &amp; Circulars Desk</h2>
          <p className="text-sm text-slate-500 mt-1">
            Create school notices, publish official circulars, target classes/teachers/parents, attach documents, schedule publication &amp; track read receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openCreateModal('NOTICE')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Create School Notice
          </button>
          <button
            onClick={() => openCreateModal('CIRCULAR')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Megaphone className="w-4 h-4" />
            {hasPublishPermission ? 'Publish Circular' : 'Draft Circular'}
          </button>
          {!hasPublishPermission && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
              <Lock className="w-3.5 h-3.5" />
              Publish Requires Permission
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
            <span>Published Notices</span>
            <Send className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5">{summary.published || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Live across portals</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Official Circulars</span>
            <FileText className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.circularsCount || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Serialized announcements</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Scheduled Queue</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-indigo-700 mt-1.5">{summary.scheduled || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Future publish slots</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Saved Drafts</span>
            <Bell className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.drafts || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Pending release</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Read Receipts</span>
            <Eye className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.totalReadReceipts || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Verified acknowledgements</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'all', label: `All Notices & Circulars (${summary.total || 0})`, icon: Bell },
          { key: 'circulars', label: `Official Circulars (${summary.circularsCount || 0})`, icon: FileText },
          { key: 'scheduled', label: `Scheduled Publication (${summary.scheduled || 0})`, icon: Clock },
          { key: 'tracking', label: 'Publication & Read Tracking', icon: Eye },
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
      <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-2xl p-3.5">
        <div className="relative flex-1 min-w-[210px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search circular number, title, details or class..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={audienceFilter}
          onChange={(e) => setAudienceFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">All Target Audiences</option>
          <option value="PARENTS">Parents Only</option>
          <option value="TEACHERS">Teachers Only</option>
          <option value="STUDENTS">Students</option>
          <option value="STAFF">Office / Staff</option>
        </select>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">All Classes</option>
          {CLASS_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        {subTab !== 'scheduled' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
          >
            <option value="ALL">All Publication Statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        )}
      </div>

      {/* TRACKING TABLE VIEW */}
      {subTab === 'tracking' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-semibold text-slate-800">
            Publication &amp; Read Status Analytics
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ref / Title</th>
                  <th className="px-4 py-3 font-semibold">Target Audience &amp; Classes</th>
                  <th className="px-4 py-3 font-semibold">Publication Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Read / Targeted</th>
                  <th className="px-4 py-3 font-semibold text-right">Read Rate</th>
                  <th className="px-4 py-3 font-semibold text-right">Receipts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredNotices.map((n) => (
                  <tr key={n._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-slate-700">{n.referenceNo}</div>
                      <div className="font-medium text-slate-900">{n.title}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{(n.targetAudiences || ['ALL']).join(', ')}</div>
                      <div className="text-[11px] text-slate-400">
                        {n.targetAllClasses
                          ? 'All Classes'
                          : (n.targetClasses || []).map((c) => formatClassLabel(c)).join(', ')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${PUB_BADGE[n.publicationStatus]}`}>
                        {n.publicationStatus}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {n.publicationStatus === 'SCHEDULED'
                          ? `At ${fmtDateTime(n.scheduledAt)}`
                          : fmtDateTime(n.publishedAt || n.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {n.readCount || 0} / {n.totalTargetedRecipients || 0}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-indigo-700">{n.readPercentage || 0}%</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setTrackingNotice(n)}
                        className="px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-[11px] font-semibold"
                      >
                        View Readers
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* NOTICE / CIRCULAR CARDS */
        <div className="space-y-3">
          {filteredNotices.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-400">
              No notices or circulars match your filters.
            </div>
          ) : (
            filteredNotices.map((n) => (
              <div key={n._id} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                      {n.referenceNo}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                      {n.category.replace('_', ' ')}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${PUB_BADGE[n.publicationStatus]}`}>
                      {n.publicationStatus}
                    </span>
                    {n.priority !== 'NORMAL' && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${PRIORITY_BADGE[n.priority]}`}>
                        {n.priority}
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-slate-900">{n.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
                    <span>
                      Audience: <strong className="text-slate-800">{(n.targetAudiences || ['ALL']).join(', ')}</strong>
                    </span>
                    <span>
                      Classes:{' '}
                      <strong className="text-slate-800">
                        {n.targetAllClasses
                          ? 'All Classes'
                          : (n.targetClasses || []).map((c) => formatClassLabel(c)).join(', ')}
                      </strong>
                    </span>
                    <span>
                      {n.publicationStatus === 'SCHEDULED'
                        ? `Scheduled for: ${fmtDateTime(n.scheduledAt)}`
                        : `Published: ${fmtDateTime(n.publishedAt || n.createdAt)}`}
                    </span>
                    <span>
                      Read Status: <strong className="text-indigo-700">{n.readCount || 0} reads ({n.readPercentage || 0}%)</strong>
                    </span>
                  </div>

                  {Array.isArray(n.attachments) && n.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {n.attachments.map((att) => (
                        <span
                          key={att._id || att.title}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700"
                        >
                          <Paperclip className="w-3 h-3 text-indigo-600" />
                          {att.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {['DRAFT', 'SCHEDULED'].includes(n.publicationStatus) &&
                    (hasPublishPermission ? (
                      <button
                        onClick={() => handlePublishNow(n)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Publish Now
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                        <Lock className="w-3.5 h-3.5" />
                        Publish Requires Permission
                      </span>
                    ))}
                  <button
                    onClick={() => setTrackingNotice(n)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Read Tracking ({n.readCount || 0})
                  </button>
                  <button
                    onClick={() => handleDeleteNotice(n._id)}
                    className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                    title="Delete Notice"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODAL: CREATE SCHOOL NOTICE / CIRCULAR */}
      <BottomSheetModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={form.category === 'CIRCULAR' ? 'Publish Official Circular' : 'Create School Notice'}
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Type *</label>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="NOTICE">School Notice</option>
                <option value="CIRCULAR">Official Circular</option>
                <option value="ANNOUNCEMENT">Announcement</option>
                <option value="EXAM_ALERT">Examination Alert</option>
                <option value="EVENT_CIRCULAR">Event Circular</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="IMPORTANT">IMPORTANT</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Title / Subject *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Parent-Teacher Conference & Term-1 Circular"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Content / Instructions *</label>
            <textarea
              rows={3}
              required
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          {/* Target Audiences */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">Target Recipients</label>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'PARENTS', 'TEACHERS', 'STUDENTS', 'STAFF'].map((aud) => {
                const active = form.targetAudiences.includes(aud);
                return (
                  <button
                    key={aud}
                    type="button"
                    onClick={() => toggleAudience(aud)}
                    className={`px-3 py-1 rounded-lg border text-[11px] font-semibold ${
                      active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {aud}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Specific Classes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-semibold text-slate-700">Target Classes</label>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                <input
                  type="checkbox"
                  checked={form.targetAllClasses}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      targetAllClasses: e.target.checked,
                      targetClasses: e.target.checked ? [] : f.targetClasses,
                    }))
                  }
                />
                All Classes (Nursery – Class 10)
              </label>
            </div>
            {!form.targetAllClasses && (
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-slate-200 bg-slate-50">
                {CLASS_OPTIONS.map((c) => {
                  const key = normalizeClassForApi(c.value);
                  const active = form.targetClasses.includes(key);
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => toggleTargetClass(c.value)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                        active ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Document Attachment */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Attachment Title (Optional)</label>
              <input
                type="text"
                value={form.attachmentTitle}
                onChange={(e) => setForm((f) => ({ ...f, attachmentTitle: e.target.value }))}
                placeholder="e.g. Exam Schedule Circular PDF"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Attachment URL / Path</label>
              <input
                type="text"
                value={form.attachmentUrl}
                onChange={(e) => setForm((f) => ({ ...f, attachmentUrl: e.target.value }))}
                placeholder="/downloads/circular.pdf"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          {/* Publication Timing */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Publication Mode</label>
              <select
                value={form.publicationStatus}
                onChange={(e) => setForm((f) => ({ ...f, publicationStatus: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {hasPublishPermission && (
                  <option value="PUBLISHED">Publish Immediately</option>
                )}
                <option value="SCHEDULED">Schedule Publication</option>
                <option value="DRAFT">Save as Draft</option>
              </select>
              {!hasPublishPermission && (
                <p className="text-[11px] text-amber-700 mt-1">
                  Publish Immediately is restricted by your notice publishing permission. Save as Draft or Schedule instead.
                </p>
              )}
            </div>
            {form.publicationStatus === 'SCHEDULED' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Scheduled Date &amp; Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={form.scheduledAt}
                  onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              {form.publicationStatus === 'SCHEDULED'
                ? 'Schedule Notice'
                : form.publicationStatus === 'DRAFT'
                ? 'Save Draft'
                : 'Publish Now'}
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: READ STATUS & RECIPIENTS TRACKING */}
      <BottomSheetModal
        open={Boolean(trackingNotice)}
        onClose={() => setTrackingNotice(null)}
        title={`Read Status — ${trackingNotice?.referenceNo || ''}`}
      >
        {trackingNotice && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-semibold text-slate-900">{trackingNotice.title}</div>
              <div className="text-slate-600">
                Status: <strong>{trackingNotice.publicationStatus}</strong> •{' '}
                Read Receipts: <strong>{trackingNotice.readCount || 0} / {trackingNotice.totalTargetedRecipients || 0} ({trackingNotice.readPercentage || 0}%)</strong>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {(trackingNotice.readBy || []).length === 0 ? (
                <div className="p-4 text-center text-slate-400">No recipients have marked this notice read yet.</div>
              ) : (
                (trackingNotice.readBy || []).map((rb, idx) => (
                  <div key={`${rb.user}-${idx}`} className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                    <div>
                      <span className="font-semibold text-slate-900">{rb.fullName}</span>
                      <span className="text-slate-500 ml-1.5">({rb.role})</span>
                    </div>
                    <span className="text-slate-500">{fmtDateTime(rb.readAt)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
}
