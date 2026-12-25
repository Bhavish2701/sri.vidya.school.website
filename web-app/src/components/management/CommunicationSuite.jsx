import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCheck,
  CheckCircle2,
  Clock,
  Inbox,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel } from '../../lib/format';

const CHANNEL_LABELS = {
  PARENT_ENQUIRY: 'Parent Enquiry',
  TEACHER_COMM: 'Teacher Communication',
  STAFF_COMM: 'Staff Communication',
  OFFICE_COMM: 'Office Communications',
  TRANSPORT_HELPDESK: 'Transport Helpdesk',
  INTERNAL_ADMIN: 'Internal Admin',
  GENERAL: 'General',
};

const CHANNEL_BADGE = {
  PARENT_ENQUIRY: 'bg-amber-50 text-amber-800 border-amber-200',
  TEACHER_COMM: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  STAFF_COMM: 'bg-teal-50 text-teal-700 border-teal-200',
  OFFICE_COMM: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  TRANSPORT_HELPDESK: 'bg-sky-50 text-sky-800 border-sky-200',
  INTERNAL_ADMIN: 'bg-violet-50 text-violet-800 border-violet-200',
  GENERAL: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STATUS_BADGE = {
  SENT: 'bg-slate-100 text-slate-700 border-slate-200',
  DELIVERED: 'bg-sky-50 text-sky-700 border-sky-200',
  READ: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REPLIED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ARCHIVED: 'bg-slate-100 text-slate-500 border-slate-200',
};

const PRIORITY_BADGE = {
  NORMAL: 'bg-slate-100 text-slate-600 border-slate-200',
  IMPORTANT: 'bg-amber-50 text-amber-800 border-amber-200',
  URGENT: 'bg-rose-100 text-rose-800 border-rose-300',
};

const ENQUIRY_STATUS_BADGE = {
  NEW: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  FOLLOW_UP_SCHEDULED: 'bg-violet-50 text-violet-700 border-violet-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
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

export default function CommunicationSuite({
  user,
  students = [],
  onReload,
}) {
  const [subTab, setSubTab] = useState('inbox');
  // 'inbox' | 'parent_enquiries' | 'teachers_staff' | 'internal_admin' | 'history'

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [staffSubView, setStaffSubView] = useState('TEACHER'); // 'TEACHER' | 'STAFF'

  // Data
  const [messages, setMessages] = useState([]);
  const [summary, setSummary] = useState({});
  const [directory, setDirectory] = useState({
    users: [],
    teachers: [],
    staff: [],
    internalAdmins: [],
    parents: [],
  });
  const [parentEnquiries, setParentEnquiries] = useState([]);

  // Compose Modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeForm, setComposeForm] = useState({
    channelType: 'TEACHER_COMM',
    recipientId: '',
    studentId: '',
    priority: 'NORMAL',
    subject: '',
    body: '',
  });

  // Thread / Reply Modal
  const [activeThread, setActiveThread] = useState(null);
  const [replyBody, setReplyBody] = useState('');

  // Parent Enquiry Quick Log Modal
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [enquiryForm, setEnquiryForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    studentName: '',
    subject: '',
    message: '',
    priority: 'NORMAL',
  });

  async function loadAllCommunication() {
    setLoading(true);
    try {
      const params = {};
      if (channelFilter !== 'ALL') params.channelType = channelFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();

      const [msgRes, dirRes, enqRes] = await Promise.all([
        api.getManagementMessages(params),
        api.getCommunicationDirectory().catch(() => ({})),
        api.getEnquiries({ enquiryType: 'PARENT_ENQUIRY' }).catch(() => []),
      ]);

      const msgList = Array.isArray(msgRes?.messages) ? msgRes.messages : [];
      setMessages(msgList);
      setSummary(msgRes?.summary || {});

      if (dirRes && (dirRes.users || dirRes.teachers || dirRes.staff)) {
        setDirectory({
          users: dirRes.users || [],
          teachers: dirRes.teachers || [],
          staff: dirRes.staff || [],
          internalAdmins: dirRes.internalAdmins || [],
          parents: dirRes.parents || [],
        });
      }

      const enqList = Array.isArray(enqRes)
        ? enqRes
        : Array.isArray(enqRes?.data)
        ? enqRes.data
        : Array.isArray(enqRes?.enquiries)
        ? enqRes.enquiries
        : [];
      setParentEnquiries(enqList);

      if (activeThread) {
        const refreshed = msgList.find((m) => m._id === activeThread._id);
        if (refreshed) setActiveThread(refreshed);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load communication records' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllCommunication();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelFilter, statusFilter]);

  const myUserId = String(user?._id || user?.id || '');

  const inboxMessages = useMemo(
    () =>
      messages.filter(
        (m) => m.status !== 'ARCHIVED' && (String(m.recipient?._id || m.recipient) === myUserId || !m.isRead || m.channelType !== 'INTERNAL_ADMIN')
      ),
    [messages, myUserId]
  );

  const parentThreadMessages = useMemo(
    () =>
      messages.filter(
        (m) =>
          m.channelType === 'PARENT_ENQUIRY' ||
          m.sender?.role === 'PARENT' ||
          m.recipient?.role === 'PARENT'
      ),
    [messages]
  );

  const teacherStaffMessages = useMemo(
    () =>
      messages.filter(
        (m) =>
          m.channelType === 'TEACHER_COMM' ||
          m.channelType === 'STAFF_COMM' ||
          m.channelType === 'OFFICE_COMM' ||
          m.channelType === 'TRANSPORT_HELPDESK' ||
          m.sender?.role === 'TEACHER' ||
          m.recipient?.role === 'TEACHER'
      ),
    [messages]
  );

  const internalAdminMessages = useMemo(
    () => messages.filter((m) => m.channelType === 'INTERNAL_ADMIN'),
    [messages]
  );

  const openParentEnquiriesCount = useMemo(
    () => parentEnquiries.filter((e) => e.status !== 'RESOLVED').length,
    [parentEnquiries]
  );

  const composeRecipientChoices = useMemo(() => {
    if (composeForm.channelType === 'TEACHER_COMM') return directory.teachers;
    if (['STAFF_COMM', 'OFFICE_COMM', 'TRANSPORT_HELPDESK'].includes(composeForm.channelType)) return directory.staff;
    if (composeForm.channelType === 'INTERNAL_ADMIN') return directory.internalAdmins;
    if (composeForm.channelType === 'PARENT_ENQUIRY') return directory.parents;
    return directory.users;
  }, [composeForm.channelType, directory]);

  function openCompose({ channelType = 'TEACHER_COMM', recipientId = '', subject = '' } = {}) {
    setComposeForm({
      channelType,
      recipientId,
      studentId: '',
      priority: 'NORMAL',
      subject,
      body: '',
    });
    setComposeOpen(true);
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if (!composeForm.subject.trim() || !composeForm.body.trim()) {
      setFeedback({ type: 'error', text: 'Subject and message content are required.' });
      return;
    }
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.sendManagementMessage({
        channelType: composeForm.channelType,
        recipientId: composeForm.recipientId || undefined,
        studentId: composeForm.studentId || undefined,
        priority: composeForm.priority,
        subject: composeForm.subject.trim(),
        body: composeForm.body.trim(),
      });
      setFeedback({ type: 'success', text: 'Message sent and logged.' });
      setComposeOpen(false);
      await loadAllCommunication();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to send message' });
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenThread(msg) {
    setActiveThread(msg);
    setReplyBody('');
    if (!msg.isRead && msg.status === 'SENT') {
      try {
        const res = await api.updateMessageStatus(msg._id, { status: 'READ' });
        if (res?.message) setActiveThread(res.message);
        await loadAllCommunication();
      } catch {
        // non-blocking
      }
    }
  }

  async function handleSendReply(e) {
    e.preventDefault();
    if (!activeThread || !replyBody.trim()) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.replyManagementMessage(activeThread._id, { body: replyBody.trim() });
      setReplyBody('');
      if (res?.message) setActiveThread(res.message);
      setFeedback({ type: 'success', text: 'Reply dispatched.' });
      await loadAllCommunication();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to send reply' });
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusUpdate(msgId, nextStatus) {
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.updateMessageStatus(msgId, { status: nextStatus });
      if (activeThread && activeThread._id === msgId && res?.message) {
        setActiveThread(res.message);
      }
      setFeedback({ type: 'success', text: `Communication marked as ${nextStatus}.` });
      await loadAllCommunication();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to update communication status' });
    }
  }

  async function handleMarkAllRead() {
    setFeedback({ type: '', text: '' });
    try {
      await api.markAllMessagesRead();
      setFeedback({ type: 'success', text: 'All inbox messages marked as READ.' });
      await loadAllCommunication();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to mark messages read' });
    }
  }

  async function handleLogParentEnquiry(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.createStaffEnquiry({
        enquiryType: 'PARENT_ENQUIRY',
        category: 'Parent Enquiry',
        fullName: enquiryForm.fullName.trim(),
        phone: enquiryForm.phone.trim(),
        email: enquiryForm.email.trim(),
        studentName: enquiryForm.studentName.trim(),
        subject: enquiryForm.subject.trim(),
        message: enquiryForm.message.trim(),
        priority: enquiryForm.priority,
      });
      setFeedback({ type: 'success', text: 'Parent enquiry logged successfully.' });
      setEnquiryModalOpen(false);
      setEnquiryForm({
        fullName: '',
        phone: '',
        email: '',
        studentName: '',
        subject: '',
        message: '',
        priority: 'NORMAL',
      });
      await loadAllCommunication();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to log parent enquiry' });
    } finally {
      setSaving(false);
    }
  }

  async function handleEnquiryStatus(enqId, status) {
    try {
      await api.updateEnquiryStatus(enqId, { status });
      setFeedback({ type: 'success', text: `Parent enquiry updated to ${status}.` });
      await loadAllCommunication();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to update enquiry status' });
    }
  }

  function renderMessageTable(list, emptyLabel) {
    if (list.length === 0) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <Mail className="w-8 h-8 text-ink-muted mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">{emptyLabel}</p>
          <p className="text-xs text-slate-500 mt-1">
            Use &ldquo;Compose Message&rdquo; to start a conversation or adjust your active filters.
          </p>
        </div>
      );
    }

    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="divide-y divide-slate-100">
          {list.map((m) => {
            const replyCount = (m.replies || []).length;
            return (
              <div
                key={m._id}
                onClick={() => handleOpenThread(m)}
                className={`p-4 sm:p-5 cursor-pointer transition hover:bg-slate-50/80 ${
                  !m.isRead ? 'bg-indigo-50/25' : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!m.isRead && (
                        <span className="inline-block h-2 w-2 rounded-full bg-indigo-600" title="Unread" />
                      )}
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          CHANNEL_BADGE[m.channelType] || CHANNEL_BADGE.GENERAL
                        }`}
                      >
                        {CHANNEL_LABELS[m.channelType] || m.channelType || 'General'}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          STATUS_BADGE[m.status] || STATUS_BADGE.SENT
                        }`}
                      >
                        {m.status || 'SENT'}
                      </span>
                      {m.priority && m.priority !== 'NORMAL' && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            PRIORITY_BADGE[m.priority] || PRIORITY_BADGE.NORMAL
                          }`}
                        >
                          {m.priority}
                        </span>
                      )}
                      {m.student && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          Student: {m.student.fullName} ({formatClassLabel(m.student.class)} {m.student.section})
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 truncate">{m.subject}</h4>
                    <p className="text-xs text-slate-600 line-clamp-2">{m.body}</p>
                    <p className="text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700">
                        {m.sender?.fullName || 'Sender'} ({m.sender?.role || 'STAFF'})
                      </span>
                      {' → '}
                      <span className="font-semibold text-slate-700">
                        {m.recipient?.fullName || 'Recipient'} ({m.recipient?.role || 'STAFF'})
                      </span>
                      {replyCount > 0 && ` · ${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-2 shrink-0">
                    <span className="text-[11px] text-slate-500">{fmtDateTime(m.updatedAt || m.createdAt)}</span>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleOpenThread(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Reply className="w-3 h-3" />
                        Open Thread
                      </button>
                      {m.status !== 'READ' && m.status !== 'REPLIED' && (
                        <button
                          type="button"
                          onClick={() => handleStatusUpdate(m._id, 'READ')}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & KPIs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
              <MessageSquare className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">Messages &amp; Communication</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Manage parent enquiries, teacher &amp; staff communication, internal administrative messages, inbox status, and conversation history.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadAllCommunication}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark All Read
            </button>
            <button
              type="button"
              onClick={() => openCompose({ channelType: 'TEACHER_COMM' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Compose Message
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Unread Inbox</p>
            <p className="text-2xl font-bold text-indigo-700 mt-1">{summary.unread || 0}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{summary.total || messages.length} total message threads</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Parent Enquiries</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">
              {openParentEnquiriesCount + (summary.parentEnquiries || 0)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {openParentEnquiriesCount} open desk enquiries · {summary.parentEnquiries || 0} portal threads
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Teachers &amp; Staff</p>
            <p className="text-2xl font-bold text-teal-700 mt-1">
              {(summary.teacherComm || 0) + (summary.staffComm || 0)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {directory.teachers.length} teachers · {directory.staff.length} staff contacts
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Internal Admin &amp; Replies</p>
            <p className="text-2xl font-bold text-violet-700 mt-1">{summary.internalAdmin || 0}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {summary.replied || 0} threads replied &amp; tracked
            </p>
          </div>
        </div>

        {/* Feedback */}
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

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-5 border-t border-slate-100 pt-4">
          {[
            { id: 'inbox', label: 'Message Inbox', count: inboxMessages.length, icon: Inbox },
            {
              id: 'parent_enquiries',
              label: 'Parent & Admission Enquiries',
              count: parentEnquiries.length + parentThreadMessages.length,
              icon: Users,
            },
            {
              id: 'teachers_staff',
              label: 'Teachers, Office & Transport',
              count: teacherStaffMessages.length,
              icon: UserCheck,
            },
            {
              id: 'internal_admin',
              label: 'Internal Admin',
              count: internalAdminMessages.length,
              icon: Lock,
            },
            { id: 'history', label: 'Message History', count: messages.length, icon: Clock },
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
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadAllCommunication()}
              placeholder="Search subject, sender, recipient, student..."
              className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
            />
          </div>

          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
          >
            <option value="ALL">All Channels</option>
            <option value="PARENT_ENQUIRY">Parent Enquiry</option>
            <option value="TEACHER_COMM">Teacher Communication</option>
            <option value="STAFF_COMM">Staff Communication</option>
            <option value="OFFICE_COMM">Office Communications</option>
            <option value="TRANSPORT_HELPDESK">Transport Helpdesk</option>
            <option value="INTERNAL_ADMIN">Internal Admin</option>
            <option value="GENERAL">General</option>
          </select>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Communication Statuses</option>
              <option value="SENT">SENT</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="READ">READ</option>
              <option value="REPLIED">REPLIED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
            <button
              type="button"
              onClick={loadAllCommunication}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: MESSAGE INBOX */}
      {subTab === 'inbox' && renderMessageTable(inboxMessages, 'Your message inbox is clear.')}

      {/* TAB 2: PARENT ENQUIRIES */}
      {subTab === 'parent_enquiries' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Parent Enquiry Desk</h3>
                <p className="text-xs text-slate-500">
                  Track phone/portal parent enquiries alongside direct parent message threads.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openCompose({ channelType: 'PARENT_ENQUIRY' })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Message Parent
                </button>
                <button
                  type="button"
                  onClick={() => setEnquiryModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Log Parent Enquiry
                </button>
              </div>
            </div>

            {parentEnquiries.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No walk-in or portal parent enquiries logged yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {parentEnquiries.map((enq) => (
                  <div key={enq._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-slate-400">{enq.enquiryRef}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            ENQUIRY_STATUS_BADGE[enq.status] || ENQUIRY_STATUS_BADGE.NEW
                          }`}
                        >
                          {enq.status}
                        </span>
                        <span className="text-[11px] text-slate-500">{fmtDateTime(enq.createdAt)}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{enq.subject}</h4>
                      <p className="text-xs text-slate-600">{enq.message}</p>
                      <p className="text-[11px] text-slate-500">
                        Parent: <span className="font-semibold text-slate-700">{enq.fullName}</span> · {enq.phone}
                        {enq.studentName ? ` · Student: ${enq.studentName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={enq.status}
                        onChange={(e) => handleEnquiryStatus(enq._id, e.target.value)}
                        className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold bg-white"
                      >
                        <option value="NEW">NEW</option>
                        <option value="IN_REVIEW">IN_REVIEW</option>
                        <option value="FOLLOW_UP_SCHEDULED">FOLLOW_UP_SCHEDULED</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              Parent Portal Message Threads ({parentThreadMessages.length})
            </h3>
            {renderMessageTable(parentThreadMessages, 'No direct parent portal message threads yet.')}
          </div>
        </div>
      )}

      {/* TAB 3: TEACHERS & STAFF */}
      {subTab === 'teachers_staff' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStaffSubView('TEACHER')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                    staffSubView === 'TEACHER'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Teachers Directory ({directory.teachers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStaffSubView('STAFF')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                    staffSubView === 'STAFF'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Administrative &amp; Support Staff ({directory.staff.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  openCompose({
                    channelType: staffSubView === 'TEACHER' ? 'TEACHER_COMM' : 'STAFF_COMM',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Send className="w-3.5 h-3.5" />
                Message {staffSubView === 'TEACHER' ? 'Teacher' : 'Staff'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(staffSubView === 'TEACHER' ? directory.teachers : directory.staff).map((person) => (
                <div
                  key={person._id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{person.fullName}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {person.designation || person.role}
                      {person.department ? ` · ${person.department}` : ''}
                    </p>
                    {person.email && (
                      <p className="text-[10px] text-slate-400 truncate">{person.email}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openCompose({
                        channelType: staffSubView === 'TEACHER' ? 'TEACHER_COMM' : 'STAFF_COMM',
                        recipientId: person._id,
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 shrink-0"
                  >
                    Message
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              Teacher &amp; Staff Communication Threads ({teacherStaffMessages.length})
            </h3>
            {renderMessageTable(teacherStaffMessages, 'No teacher or staff messages recorded yet.')}
          </div>
        </div>
      )}

      {/* TAB 4: INTERNAL ADMIN */}
      {subTab === 'internal_admin' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-violet-200 bg-violet-50/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-violet-700 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-violet-950">Internal Administrative Messages</h3>
                <p className="text-xs text-violet-800/80">
                  Restricted leadership and Sub Admin / Office desk coordination channel. Not visible to parents, students, or teaching faculty.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openCompose({ channelType: 'INTERNAL_ADMIN' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800 shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              New Internal Message
            </button>
          </div>

          {renderMessageTable(internalAdminMessages, 'No internal administrative messages yet.')}
        </div>
      )}

      {/* TAB 5: MESSAGE HISTORY */}
      {subTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Complete Communication History &amp; Status</h3>
              <p className="text-xs text-slate-500">
                Audit log of dispatched, delivered, read, replied, and archived communications.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {messages.length} Records
            </span>
          </div>

          {messages.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No message history matches your filters.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Channel</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">From → To</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Timestamps</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {messages.map((m) => (
                    <tr key={m._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            CHANNEL_BADGE[m.channelType] || CHANNEL_BADGE.GENERAL
                          }`}
                        >
                          {CHANNEL_LABELS[m.channelType] || m.channelType || 'General'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 max-w-xs truncate">
                        {m.subject}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {m.sender?.fullName || 'Sender'} → {m.recipient?.fullName || 'Recipient'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            STATUS_BADGE[m.status] || STATUS_BADGE.SENT
                          }`}
                        >
                          {m.status || 'SENT'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-500">
                        <div>Sent: {fmtDateTime(m.createdAt)}</div>
                        {m.repliedAt && <div>Replied: {fmtDateTime(m.repliedAt)}</div>}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenThread(m)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white"
                          >
                            View
                          </button>
                          {m.status !== 'ARCHIVED' && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(m._id, 'ARCHIVED')}
                              className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100"
                              title="Archive thread"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* COMPOSE MESSAGE MODAL */}
      <BottomSheetModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Compose Message"
        subtitle="Send targeted communication to teachers, staff, parents, or internal administration"
      >
        <form onSubmit={handleSendMessage} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Channel *</label>
              <select
                value={composeForm.channelType}
                onChange={(e) =>
                  setComposeForm((f) => ({ ...f, channelType: e.target.value, recipientId: '' }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="TEACHER_COMM">Teacher Communication</option>
                <option value="STAFF_COMM">Staff Communication</option>
                <option value="OFFICE_COMM">Office Communications</option>
                <option value="TRANSPORT_HELPDESK">Transport Helpdesk</option>
                <option value="INTERNAL_ADMIN">Internal Administrative Message</option>
                <option value="PARENT_ENQUIRY">Parent Communication</option>
                <option value="GENERAL">General School Message</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={composeForm.priority}
                onChange={(e) => setComposeForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="IMPORTANT">IMPORTANT</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Recipient</label>
              <select
                value={composeForm.recipientId}
                onChange={(e) => setComposeForm((f) => ({ ...f, recipientId: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="">-- Self / Office Log (or select recipient user) --</option>
                {composeRecipientChoices.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.fullName} ({u.designation || u.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Link Student Record (Optional)
              </label>
              <select
                value={composeForm.studentId}
                onChange={(e) => setComposeForm((f) => ({ ...f, studentId: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="">-- No student attached --</option>
                {(students || []).slice(0, 80).map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.fullName} ({s.admissionNo}) — {formatClassLabel(s.class)} {s.section}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject *</label>
              <input
                type="text"
                required
                value={composeForm.subject}
                onChange={(e) => setComposeForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="Subject line..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Message Body *</label>
              <textarea
                rows={4}
                required
                value={composeForm.body}
                onChange={(e) => setComposeForm((f) => ({ ...f, body: e.target.value }))}
                placeholder="Write your message..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setComposeOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Sending...' : 'Send Message'}
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* THREAD & REPLY MODAL */}
      <BottomSheetModal
        open={Boolean(activeThread)}
        onClose={() => setActiveThread(null)}
        title={activeThread?.subject || 'Message Thread'}
        subtitle={
          activeThread
            ? `${CHANNEL_LABELS[activeThread.channelType] || activeThread.channelType} · Status: ${
                activeThread.status || 'SENT'
              }`
            : ''
        }
      >
        {activeThread && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
              <div>
                <p className="font-semibold text-slate-800">
                  {activeThread.sender?.fullName || 'Sender'} ({activeThread.sender?.role}) →{' '}
                  {activeThread.recipient?.fullName || 'Recipient'} ({activeThread.recipient?.role})
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Sent: {fmtDateTime(activeThread.createdAt)}
                  {activeThread.readAt ? ` · Read: ${fmtDateTime(activeThread.readAt)}` : ''}
                </p>
              </div>
              <select
                value={activeThread.status || 'SENT'}
                onChange={(e) => handleStatusUpdate(activeThread._id, e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold"
              >
                <option value="SENT">SENT</option>
                <option value="DELIVERED">DELIVERED</option>
                <option value="READ">READ</option>
                <option value="REPLIED">REPLIED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700 whitespace-pre-line">
              {activeThread.body}
            </div>

            {(activeThread.replies || []).length > 0 && (
              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Conversation Replies ({activeThread.replies.length})
                </p>
                {activeThread.replies.map((rep) => (
                  <div
                    key={rep._id}
                    className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-indigo-900">
                        {rep.senderName || 'Staff'} ({rep.senderRole || 'OFFICE'})
                      </span>
                      <span className="text-slate-500">{fmtDateTime(rep.sentAt)}</span>
                    </div>
                    <p className="text-slate-700 whitespace-pre-line">{rep.body}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSendReply} className="space-y-2.5 pt-2 border-t border-slate-100">
              <textarea
                rows={3}
                required
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Write a reply to this thread..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Reply className="w-3.5 h-3.5" />
                  {saving ? 'Sending Reply...' : 'Send Reply'}
                </button>
              </div>
            </form>
          </div>
        )}
      </BottomSheetModal>

      {/* LOG PARENT ENQUIRY MODAL */}
      <BottomSheetModal
        open={enquiryModalOpen}
        onClose={() => setEnquiryModalOpen(false)}
        title="Log Parent Enquiry"
        subtitle="Record phone, desk, or email enquiry from a parent"
      >
        <form onSubmit={handleLogParentEnquiry} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Parent Name *</label>
              <input
                type="text"
                required
                value={enquiryForm.fullName}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                required
                value={enquiryForm.phone}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Student Name</label>
              <input
                type="text"
                value={enquiryForm.studentName}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, studentName: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={enquiryForm.priority}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, priority: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject *</label>
              <input
                type="text"
                required
                value={enquiryForm.subject}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, subject: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Enquiry Details *</label>
              <textarea
                rows={3}
                required
                value={enquiryForm.message}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, message: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEnquiryModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {saving ? 'Logging...' : 'Save Parent Enquiry'}
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
