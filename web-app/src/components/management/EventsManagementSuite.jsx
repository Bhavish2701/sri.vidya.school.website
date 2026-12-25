import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const EVENT_CATEGORIES = [
  'Academic',
  'Cultural',
  'Sports',
  'Holiday',
  'PTM',
  'Examination',
  'Administrative',
  'Science & STEM',
  'Community',
  'Other',
];

const EVENT_STATUSES = ['PROPOSED', 'UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED', 'REJECTED'];
const PARTICIPATION_STATUSES = ['REGISTERED', 'PARTICIPATED', 'AWARDED', 'ABSENT'];
const DELETE_ALLOWED_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'];
const REVIEW_PROPOSAL_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'];

const STATUS_BADGE = {
  PROPOSED: 'bg-amber-50 text-amber-800 border-amber-200',
  UPCOMING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ONGOING: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-slate-100 text-slate-700 border-slate-300',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-300',
};

const CATEGORY_BADGE = {
  Academic: 'bg-blue-50 text-blue-700 border-blue-200',
  Cultural: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  Sports: 'bg-amber-50 text-amber-800 border-amber-200',
  Holiday: 'bg-teal-50 text-teal-700 border-teal-200',
  PTM: 'bg-violet-50 text-violet-700 border-violet-200',
  Examination: 'bg-rose-50 text-rose-700 border-rose-200',
  Administrative: 'bg-slate-100 text-slate-700 border-slate-200',
  'Science & STEM': 'bg-cyan-50 text-cyan-700 border-cyan-200',
  Community: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Other: 'bg-slate-100 text-slate-700 border-slate-200',
};

const PARTICIPATION_BADGE = {
  REGISTERED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  PARTICIPATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  AWARDED: 'bg-amber-50 text-amber-800 border-amber-200',
  ABSENT: 'bg-rose-50 text-rose-700 border-rose-200',
};

function fmtDate(d) {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtDateInput(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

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

function isPastEventRecord(ev) {
  if (!ev) return false;
  if (ev.status === 'COMPLETED') return true;
  if (ev.status === 'CANCELLED') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endRef = ev.endDate ? new Date(ev.endDate) : new Date(ev.startDate);
  return !Number.isNaN(endRef.getTime()) && endRef < today;
}

const EMPTY_EVENT_FORM = {
  id: null,
  title: '',
  category: 'Academic',
  startDate: '',
  endDate: '',
  startTime: '09:00',
  endTime: '12:30',
  venue: 'Main Campus Auditorium',
  venueDetails: '',
  organizer: 'School Management',
  targetAudience: 'All Students & Staff',
  academicYear: '2026-2027',
  status: 'UPCOMING',
  description: '',
  highlightsSummary: '',
};

export default function EventsManagementSuite({
  user,
  students = [],
  academicYears = [],
  onReload,
}) {
  const [subTab, setSubTab] = useState('upcoming');
  // 'upcoming' | 'past' | 'participation' | 'announcements'

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Server data
  const [events, setEvents] = useState([]);
  const [summary, setSummary] = useState({});

  // Create / Edit Event Modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM);

  // Selected Event for Participation & Announcements
  const [selectedEventId, setSelectedEventId] = useState('');

  // Participation Modal / Inline Form
  const [participantModalOpen, setParticipantModalOpen] = useState(false);
  const [participantForm, setParticipantForm] = useState({
    studentId: '',
    admissionNo: '',
    studentName: '',
    class: '',
    section: 'A',
    roleOrActivity: 'Participant',
    house: '',
    attendanceStatus: 'REGISTERED',
    awardOrNotes: '',
    remarks: '',
  });
  const [studentQuery, setStudentQuery] = useState('');

  // Announcement Modal / Form
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({
    eventId: '',
    title: '',
    message: '',
    targetRole: 'ALL',
  });

  const canDelete = DELETE_ALLOWED_ROLES.includes(String(user?.role || '').toUpperCase());
  const canReviewProposals = REVIEW_PROPOSAL_ROLES.includes(String(user?.role || '').toUpperCase());

  const yearOptions = useMemo(() => {
    const names = new Set(['2026-2027', '2025-2026']);
    (academicYears || []).forEach((y) => {
      const label = typeof y === 'string' ? y : y?.name || y?.year || '';
      if (label) names.add(label);
    });
    return Array.from(names);
  }, [academicYears]);

  async function loadEvents() {
    setLoading(true);
    try {
      const params = {};
      if (categoryFilter !== 'ALL') params.category = categoryFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (yearFilter !== 'ALL') params.academicYear = yearFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.getEvents(params);
      const list = Array.isArray(res?.events) ? res.events : [];
      setEvents(list);
      setSummary(res?.summary || {});
      if (list.length > 0 && (!selectedEventId || !list.some((e) => e._id === selectedEventId))) {
        setSelectedEventId(list[0]._id);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load school events' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryFilter, statusFilter, yearFilter]);

  const upcomingEvents = useMemo(
    () =>
      events.filter(
        (ev) =>
          !isPastEventRecord(ev) &&
          !['CANCELLED', 'PROPOSED', 'REJECTED'].includes(ev.status)
      ),
    [events]
  );

  const pastEvents = useMemo(
    () =>
      events
        .filter(
          (ev) =>
            !['CANCELLED', 'PROPOSED', 'REJECTED'].includes(ev.status) &&
            isPastEventRecord(ev)
        )
        .sort((a, b) => new Date(b.startDate || 0) - new Date(a.startDate || 0)),
    [events]
  );

  const proposedEvents = useMemo(
    () => events.filter((ev) => ev.status === 'PROPOSED'),
    [events]
  );

  const rejectedEvents = useMemo(
    () => events.filter((ev) => ev.status === 'REJECTED'),
    [events]
  );

  const cancelledEvents = useMemo(
    () => events.filter((ev) => ev.status === 'CANCELLED'),
    [events]
  );

  const activeParticipationEvent = useMemo(
    () => events.find((e) => e._id === selectedEventId) || events[0] || null,
    [events, selectedEventId]
  );

  const filteredDirectoryStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return (students || []).slice(0, 30);
    return (students || [])
      .filter(
        (s) =>
          (s.fullName || '').toLowerCase().includes(q) ||
          (s.admissionNo || '').toLowerCase().includes(q) ||
          String(s.class || '').toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [students, studentQuery]);

  const allAnnouncements = useMemo(() => {
    const rows = [];
    events.forEach((ev) => {
      (ev.announcements || []).forEach((ann) => {
        rows.push({
          ...ann,
          eventObjectId: ev._id,
          eventCode: ev.eventId,
          eventTitle: ev.title,
          eventDate: ev.startDate,
          venue: ev.venue,
        });
      });
    });
    return rows.sort((a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0));
  }, [events]);

  const awardedCount = useMemo(
    () =>
      events.reduce(
        (acc, ev) =>
          acc + (ev.participants || []).filter((p) => p.attendanceStatus === 'AWARDED').length,
        0
      ),
    [events]
  );

  function openCreateModal() {
    setEventForm({
      ...EMPTY_EVENT_FORM,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
    });
    setEventModalOpen(true);
  }

  function openEditModal(ev) {
    setEventForm({
      id: ev._id,
      title: ev.title || '',
      category: ev.category || 'Academic',
      startDate: fmtDateInput(ev.startDate),
      endDate: fmtDateInput(ev.endDate || ev.startDate),
      startTime: ev.startTime || '',
      endTime: ev.endTime || '',
      venue: ev.venue || '',
      venueDetails: ev.venueDetails || '',
      organizer: ev.organizer || 'School Management',
      targetAudience: ev.targetAudience || 'All Students & Staff',
      academicYear: ev.academicYear || '2026-2027',
      status: ev.status || 'UPCOMING',
      description: ev.description || '',
      highlightsSummary: ev.highlightsSummary || '',
    });
    setEventModalOpen(true);
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    if (!eventForm.title.trim() || !eventForm.startDate) {
      setFeedback({ type: 'error', text: 'Event title and start date are required.' });
      return;
    }
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = {
        title: eventForm.title.trim(),
        category: eventForm.category,
        startDate: eventForm.startDate,
        endDate: eventForm.endDate || eventForm.startDate,
        startTime: eventForm.startTime.trim(),
        endTime: eventForm.endTime.trim(),
        venue: eventForm.venue.trim() || 'Main Campus Auditorium',
        venueDetails: eventForm.venueDetails.trim(),
        organizer: eventForm.organizer.trim() || 'School Management',
        targetAudience: eventForm.targetAudience.trim() || 'All Students & Staff',
        academicYear: eventForm.academicYear,
        status: eventForm.status,
        description: eventForm.description.trim(),
        highlightsSummary: eventForm.highlightsSummary.trim(),
      };
      if (eventForm.id) {
        await api.updateEvent(eventForm.id, payload);
        setFeedback({ type: 'success', text: 'Event details updated successfully.' });
      } else {
        await api.createEvent(payload);
        setFeedback({ type: 'success', text: 'School event created successfully.' });
      }
      setEventModalOpen(false);
      await loadEvents();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to save event' });
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatus(ev, nextStatus) {
    setFeedback({ type: '', text: '' });
    try {
      await api.updateEvent(ev._id, { status: nextStatus });
      setFeedback({ type: 'success', text: `"${ev.title}" marked as ${nextStatus}.` });
      await loadEvents();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Status update failed' });
    }
  }

  async function handleDeleteEvent(ev) {
    if (!window.confirm(`Delete event "${ev.title}" permanently?`)) return;
    setFeedback({ type: '', text: '' });
    try {
      await api.deleteEvent(ev._id);
      setFeedback({ type: 'success', text: `Event "${ev.title}" removed.` });
      await loadEvents();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to delete event' });
    }
  }

  function openParticipantModal(ev) {
    if (ev?._id) setSelectedEventId(ev._id);
    setParticipantForm({
      studentId: '',
      admissionNo: '',
      studentName: '',
      class: '',
      section: 'A',
      roleOrActivity: 'Participant',
      house: '',
      attendanceStatus: 'REGISTERED',
      awardOrNotes: '',
      remarks: '',
    });
    setStudentQuery('');
    setParticipantModalOpen(true);
  }

  function handleSelectDirectoryStudent(studentId) {
    const found = (students || []).find((s) => s._id === studentId);
    if (!found) {
      setParticipantForm((p) => ({ ...p, studentId: '' }));
      return;
    }
    setParticipantForm((p) => ({
      ...p,
      studentId: found._id,
      admissionNo: found.admissionNo || '',
      studentName: found.fullName || '',
      class: found.class || '',
      section: found.section || 'A',
    }));
  }

  async function handleAddParticipant(e) {
    e.preventDefault();
    const targetId = selectedEventId || activeParticipationEvent?._id;
    if (!targetId) {
      setFeedback({ type: 'error', text: 'Select an event first.' });
      return;
    }
    if (!participantForm.studentId && !participantForm.studentName.trim()) {
      setFeedback({ type: 'error', text: 'Select a student or enter student name.' });
      return;
    }
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.addEventParticipant(targetId, {
        studentId: participantForm.studentId || undefined,
        admissionNo: participantForm.admissionNo.trim(),
        studentName: participantForm.studentName.trim(),
        class: participantForm.class,
        section: participantForm.section,
        roleOrActivity: participantForm.roleOrActivity.trim() || 'Participant',
        house: participantForm.house.trim(),
        attendanceStatus: participantForm.attendanceStatus,
        awardOrNotes: participantForm.awardOrNotes.trim(),
        remarks: participantForm.remarks.trim(),
      });
      setFeedback({ type: 'success', text: 'Student participation recorded.' });
      setParticipantModalOpen(false);
      await loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to record participant' });
    } finally {
      setSaving(false);
    }
  }

  async function handleParticipantStatusChange(eventId, participantId, patch) {
    setFeedback({ type: '', text: '' });
    try {
      await api.updateEventParticipant(eventId, participantId, patch);
      setFeedback({ type: 'success', text: 'Participant record updated.' });
      await loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to update participant' });
    }
  }

  async function handleRemoveParticipant(eventId, participantId, name) {
    if (!window.confirm(`Remove ${name} from this event's participation roster?`)) return;
    setFeedback({ type: '', text: '' });
    try {
      await api.removeEventParticipant(eventId, participantId);
      setFeedback({ type: 'success', text: `${name} removed from participation list.` });
      await loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to remove participant' });
    }
  }

  function openAnnouncementModal(ev) {
    const target = ev || activeParticipationEvent || events[0];
    setAnnouncementForm({
      eventId: target?._id || '',
      title: target ? `${target.title} — Event Announcement` : '',
      message: target
        ? `Dear Parents, Students & Staff,\n\n${target.title} (${target.category}) is scheduled on ${fmtDate(target.startDate)}${
            target.startTime ? ` at ${target.startTime}` : ''
          } at ${target.venue || 'Main Campus'}.\n\n${target.description || 'All concerned are requested to participate.'}`
        : '',
      targetRole: 'ALL',
    });
    setAnnouncementModalOpen(true);
  }

  async function handleSendAnnouncement(e) {
    e.preventDefault();
    if (!announcementForm.eventId) {
      setFeedback({ type: 'error', text: 'Please select an event for this announcement.' });
      return;
    }
    if (!announcementForm.message.trim()) {
      setFeedback({ type: 'error', text: 'Announcement message is required.' });
      return;
    }
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.sendEventAnnouncement(announcementForm.eventId, {
        title: announcementForm.title.trim(),
        message: announcementForm.message.trim(),
        targetRole: announcementForm.targetRole,
      });
      setFeedback({ type: 'success', text: 'Event announcement published to selected recipients.' });
      setAnnouncementModalOpen(false);
      await loadEvents();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to publish announcement' });
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewProposal(ev, decision) {
    const label = decision === 'APPROVED' ? 'Approve' : 'Reject';
    const remarks = window.prompt(
      `${label} event proposal "${ev.title}" — optional remarks:`,
      decision === 'APPROVED' ? 'Approved for school calendar' : ''
    );
    if (remarks === null) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.reviewEventProposal(ev._id, {
        decision,
        remarks: remarks.trim(),
      });
      setFeedback({
        type: 'success',
        text: `Proposal "${ev.title}" ${decision === 'APPROVED' ? 'approved and scheduled as UPCOMING' : 'rejected'}.`,
      });
      await loadEvents();
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to review event proposal' });
    } finally {
      setSaving(false);
    }
  }

  const displayedUpcomingList = useMemo(() => {
    if (statusFilter === 'CANCELLED') return cancelledEvents;
    if (statusFilter === 'PROPOSED') return proposedEvents;
    if (statusFilter === 'REJECTED') return rejectedEvents;
    return upcomingEvents;
  }, [statusFilter, upcomingEvents, cancelledEvents, proposedEvents, rejectedEvents]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
                <Calendar className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">Events Management</h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  Schedule school events, manage venues & categories, track student participation, publish announcements, and archive past event records.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadEvents}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => openAnnouncementModal()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Megaphone className="w-3.5 h-3.5" />
              Publish Announcement
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Event
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Upcoming & Ongoing
            </p>
            <p className="text-2xl font-bold text-indigo-700 mt-1">
              {(summary.upcoming || 0) + (summary.ongoing || 0)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {summary.ongoing || 0} active now · {summary.upcoming || 0} upcoming
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Past Event Records
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{summary.pastCount || pastEvents.length}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {summary.completed || 0} marked completed
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Student Participation
            </p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{summary.totalParticipants || 0}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {awardedCount} awarded / winners logged
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Event Announcements
            </p>
            <p className="text-2xl font-bold text-amber-700 mt-1">{summary.totalAnnouncements || 0}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Sent across {summary.total || events.length} total events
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
              className="text-[11px] underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-5 border-t border-slate-100 pt-4">
          {[
            { id: 'upcoming', label: 'Upcoming & Active', count: displayedUpcomingList.length, icon: Calendar },
            { id: 'proposals', label: 'Event Proposals', count: proposedEvents.length, icon: ShieldCheck },
            { id: 'past', label: 'Past Event Records', count: pastEvents.length, icon: Archive },
            { id: 'participation', label: 'Student Participation', count: summary.totalParticipants || 0, icon: Users },
            { id: 'announcements', label: 'Event Announcements', count: allAnnouncements.length, icon: Megaphone },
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

        {/* Filters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadEvents()}
              placeholder="Search title, venue, organizer..."
              className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            {EVENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            {EVENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
            >
              <option value="ALL">All Academic Years</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadEvents}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: UPCOMING & ACTIVE EVENTS */}
      {subTab === 'upcoming' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {displayedUpcomingList.length === 0 ? (
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-10 text-center">
              <Calendar className="w-8 h-8 text-ink-muted mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No upcoming or active events match these filters.</p>
              <p className="text-xs text-slate-500 mt-1">
                Create a new school event or check the Past Event Records archive.
              </p>
            </div>
          ) : (
            displayedUpcomingList.map((ev) => {
              const partCount = (ev.participants || []).length;
              const annCount = (ev.announcements || []).length;
              return (
                <div
                  key={ev._id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          <span className="text-[11px] font-mono text-slate-400">{ev.eventId}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              CATEGORY_BADGE[ev.category] || CATEGORY_BADGE.Other
                            }`}
                          >
                            {ev.category}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              STATUS_BADGE[ev.status] || STATUS_BADGE.UPCOMING
                            }`}
                          >
                            {ev.status}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{ev.title}</h3>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          title="Edit Event"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev)}
                            title="Delete Event"
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {ev.description && (
                      <p className="text-xs text-slate-600 mt-2 leading-relaxed">{ev.description}</p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3.5 text-xs text-slate-600 bg-slate-50/80 rounded-xl p-3 border border-slate-100">
                      <div className="flex items-start gap-2">
                        <Clock className="w-3.5 h-3.5 text-indigo-600 mt-0.5 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-800">
                            {fmtDate(ev.startDate)}
                            {ev.endDate && fmtDateInput(ev.endDate) !== fmtDateInput(ev.startDate)
                              ? ` → ${fmtDate(ev.endDate)}`
                              : ''}
                          </p>
                          {(ev.startTime || ev.endTime) && (
                            <p className="text-[11px] text-slate-500">
                              {ev.startTime || '—'} {ev.endTime ? `to ${ev.endTime}` : ''}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-800">{ev.venue || 'Main Campus'}</p>
                          {ev.venueDetails && (
                            <p className="text-[11px] text-slate-500">{ev.venueDetails}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">Organizer:</span> {ev.organizer || 'School Management'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">Audience:</span> {ev.targetAudience || 'All'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEventId(ev._id);
                          setSubTab('participation');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Users className="w-3.5 h-3.5 text-indigo-600" />
                        Participants ({partCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => openAnnouncementModal(ev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <Megaphone className="w-3.5 h-3.5" />
                        Announce ({annCount})
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {ev.status === 'UPCOMING' && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(ev, 'ONGOING')}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          Start Event
                        </button>
                      )}
                      {ev.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(ev, 'COMPLETED')}
                          className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-900"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 1B: EVENT PROPOSALS REVIEW */}
      {subTab === 'proposals' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Pending Event Proposals</h3>
                <p className="text-xs text-slate-500">
                  Review proposed school events submitted by coordinators and faculty before adding them to the official calendar.
                </p>
              </div>
              <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
                {proposedEvents.length} Pending Review
              </span>
            </div>

            {proposedEvents.length === 0 ? (
              <div className="p-10 text-center">
                <ShieldCheck className="w-8 h-8 text-ink-muted mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">No pending event proposals.</p>
                <p className="text-xs text-slate-500 mt-1">
                  Submitted event proposals awaiting Vice Principal or Principal sign-off appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {proposedEvents.map((ev) => (
                  <div key={ev._id} className="p-5 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="space-y-1.5 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-slate-400">{ev.eventId}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            CATEGORY_BADGE[ev.category] || CATEGORY_BADGE.Other
                          }`}
                        >
                          {ev.category}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            STATUS_BADGE[ev.status] || STATUS_BADGE.PROPOSED
                          }`}
                        >
                          {ev.status}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-slate-900">{ev.title}</h4>
                      <p className="text-xs text-slate-500">
                        {fmtDate(ev.startDate)} • {ev.venue || 'Main Campus'} • Proposed by{' '}
                        <span className="font-semibold text-slate-700">
                          {ev.proposedByName || ev.organizer || 'Staff Coordinator'}
                        </span>
                      </p>
                      {(ev.proposalNotes || ev.description) && (
                        <p className="text-xs text-slate-700 bg-amber-50/70 border border-amber-100 rounded-xl px-3 py-2">
                          {ev.proposalNotes || ev.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(ev)}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Edit Details
                      </button>
                      {canReviewProposals && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleReviewProposal(ev, 'APPROVED')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve Proposal
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleReviewProposal(ev, 'REJECTED')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject Proposal
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {rejectedEvents.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Rejected Proposals ({rejectedEvents.length})
                </h4>
              </div>
              <div className="divide-y divide-slate-100">
                {rejectedEvents.map((ev) => (
                  <div key={ev._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{ev.title}</p>
                      <p className="text-xs text-slate-500">
                        {fmtDate(ev.startDate)} • Reviewed by {ev.reviewedByName || 'Administration'}
                        {ev.reviewRemarks ? ` — "${ev.reviewRemarks}"` : ''}
                      </p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${STATUS_BADGE.REJECTED}`}>
                      REJECTED
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PAST EVENT RECORDS */}
      {subTab === 'past' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Past Event Records Archive</h3>
              <p className="text-xs text-slate-500">
                Completed and concluded school events with attendance counts, awards summary, and archive highlights.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {pastEvents.length} Past Events
            </span>
          </div>

          {pastEvents.length === 0 ? (
            <div className="p-10 text-center">
              <Archive className="w-8 h-8 text-ink-muted mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No past event records yet.</p>
              <p className="text-xs text-slate-500 mt-1">
                Events marked COMPLETED or whose end date has passed appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pastEvents.map((ev) => {
                const participants = ev.participants || [];
                const participatedCount = participants.filter(
                  (p) => p.attendanceStatus === 'PARTICIPATED' || p.attendanceStatus === 'AWARDED'
                ).length;
                const winners = participants.filter((p) => p.attendanceStatus === 'AWARDED');
                return (
                  <div key={ev._id} className="p-5 hover:bg-slate-50/50 transition">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="space-y-1.5 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono text-slate-400">{ev.eventId}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              CATEGORY_BADGE[ev.category] || CATEGORY_BADGE.Other
                            }`}
                          >
                            {ev.category}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              STATUS_BADGE[ev.status] || STATUS_BADGE.COMPLETED
                            }`}
                          >
                            {ev.status}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {fmtDate(ev.startDate)}
                            {ev.venue ? ` · ${ev.venue}` : ''}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-900">{ev.title}</h4>
                        {ev.description && <p className="text-xs text-slate-600">{ev.description}</p>}
                        {ev.highlightsSummary && (
                          <div className="mt-2 rounded-xl bg-amber-50/70 border border-amber-200/70 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                            <div>
                              <span className="font-semibold">Event Summary & Highlights: </span>
                              {ev.highlightsSummary}
                            </div>
                          </div>
                        )}
                        {winners.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {winners.map((w) => (
                              <span
                                key={w._id}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                              >
                                <Award className="w-3 h-3" />
                                {w.studentName}
                                {w.awardOrNotes ? ` — ${w.awardOrNotes}` : ''}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-2 shrink-0">
                        <div className="flex items-center gap-3 text-xs">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                            {participatedCount}/{participants.length} Participated
                          </span>
                          <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                            {winners.length} Awarded
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white"
                          >
                            Edit Summary
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEventId(ev._id);
                              setSubTab('participation');
                            }}
                            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            View Roster
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STUDENT PARTICIPATION */}
      {subTab === 'participation' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex-1 max-w-md">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Select School Event
              </label>
              <select
                value={activeParticipationEvent?._id || ''}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 bg-white focus:border-slate-400 focus:outline-none"
              >
                {events.length === 0 && <option value="">No events available</option>}
                {events.map((ev) => (
                  <option key={ev._id} value={ev._id}>
                    {ev.title} ({fmtDate(ev.startDate)} · {(ev.participants || []).length} students)
                  </option>
                ))}
              </select>
            </div>

            {activeParticipationEvent && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  <span className="font-semibold text-slate-800">{activeParticipationEvent.venue || 'Main Campus'}</span>
                  {' · '}
                  <span>{activeParticipationEvent.category}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openParticipantModal(activeParticipationEvent)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Register Student
                </button>
              </div>
            )}
          </div>

          {!activeParticipationEvent ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Create an event first to track student participation, roles, attendance, and awards.
            </div>
          ) : (activeParticipationEvent.participants || []).length === 0 ? (
            <div className="p-8 text-center">
              <Users className="w-8 h-8 text-ink-muted mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                No students registered for "{activeParticipationEvent.title}" yet.
              </p>
              <button
                type="button"
                onClick={() => openParticipantModal(activeParticipationEvent)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add First Participant
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-3">Admission No</th>
                    <th className="py-2.5 pr-3">Student</th>
                    <th className="py-2.5 pr-3">Class / Sec</th>
                    <th className="py-2.5 pr-3">Role / Activity</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 pr-3">Award / Achievement</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeParticipationEvent.participants.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono text-[11px] text-slate-600">
                        {p.admissionNo || '—'}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{p.studentName}</p>
                        {p.house && <p className="text-[11px] text-slate-500">House: {p.house}</p>}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {p.class ? `${formatClassLabel(p.class)} ${p.section || ''}` : '—'}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">{p.roleOrActivity || 'Participant'}</td>
                      <td className="py-3 pr-3">
                        <select
                          value={p.attendanceStatus || 'REGISTERED'}
                          onChange={(e) =>
                            handleParticipantStatusChange(activeParticipationEvent._id, p._id, {
                              attendanceStatus: e.target.value,
                            })
                          }
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold focus:outline-none ${
                            PARTICIPATION_BADGE[p.attendanceStatus] || PARTICIPATION_BADGE.REGISTERED
                          }`}
                        >
                          {PARTICIPATION_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {p.awardOrNotes || (p.remarks ? p.remarks : '—')}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const award = window.prompt(
                                `Enter award or recognition for ${p.studentName}:`,
                                p.awardOrNotes || ''
                              );
                              if (award !== null) {
                                handleParticipantStatusChange(activeParticipationEvent._id, p._id, {
                                  awardOrNotes: award.trim(),
                                  attendanceStatus: award.trim() ? 'AWARDED' : p.attendanceStatus,
                                });
                              }
                            }}
                            className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            Award
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveParticipant(activeParticipationEvent._id, p._id, p.studentName)
                            }
                            className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                            title="Remove Participant"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* TAB 4: EVENT ANNOUNCEMENTS */}
      {subTab === 'announcements' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Event Announcements Log</h3>
              <p className="text-xs text-slate-500">
                Announcements published here appear in school notifications for students, parents, or teachers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAnnouncementModal()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Send className="w-3.5 h-3.5" />
              New Announcement
            </button>
          </div>

          {allAnnouncements.length === 0 ? (
            <div className="p-8 text-center">
              <Megaphone className="w-8 h-8 text-ink-muted mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No event announcements sent yet.</p>
              <p className="text-xs text-slate-500 mt-1">
                Broadcast schedules, reporting times, or competition updates to parents, students, and teachers.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {allAnnouncements.map((ann) => (
                <div
                  key={ann._id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10px] font-bold">
                        Target: {ann.targetRole || 'ALL'}
                      </span>
                      <span className="text-xs font-semibold text-indigo-700">{ann.eventTitle}</span>
                      <span className="text-[11px] font-mono text-slate-400">{ann.eventCode}</span>
                    </div>
                    <span className="text-[11px] text-slate-500">{fmtDateTime(ann.sentAt)}</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{ann.title}</h4>
                  <p className="text-xs text-slate-600 whitespace-pre-line">{ann.message}</p>
                  <p className="text-[11px] text-slate-400 pt-1">
                    Published by {ann.sentByName || 'Administration'} · Venue: {ann.venue || 'Main Campus'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT EVENT MODAL */}
      <BottomSheetModal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={eventForm.id ? 'Edit School Event' : 'Create School Event'}
        subtitle="Configure event dates, timings, venue, category, description, and summary"
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Title *</label>
              <input
                type="text"
                required
                value={eventForm.title}
                onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g., Annual Science & Robotics Exhibition"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={eventForm.category}
                onChange={(e) => setEventForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={eventForm.status}
                onChange={(e) => setEventForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                {EVENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={eventForm.startDate}
                onChange={(e) => setEventForm((f) => ({ ...f, startDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={eventForm.endDate}
                onChange={(e) => setEventForm((f) => ({ ...f, endDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                value={eventForm.startTime}
                onChange={(e) => setEventForm((f) => ({ ...f, startTime: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                value={eventForm.endTime}
                onChange={(e) => setEventForm((f) => ({ ...f, endTime: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Venue</label>
              <input
                type="text"
                value={eventForm.venue}
                onChange={(e) => setEventForm((f) => ({ ...f, venue: e.target.value }))}
                placeholder="Main Campus Auditorium"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Venue Details / Block</label>
              <input
                type="text"
                value={eventForm.venueDetails}
                onChange={(e) => setEventForm((f) => ({ ...f, venueDetails: e.target.value }))}
                placeholder="Ground Floor, Seating Cap 400"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Organizer / Coordinator</label>
              <input
                type="text"
                value={eventForm.organizer}
                onChange={(e) => setEventForm((f) => ({ ...f, organizer: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Audience</label>
              <input
                type="text"
                value={eventForm.targetAudience}
                onChange={(e) => setEventForm((f) => ({ ...f, targetAudience: e.target.value }))}
                placeholder="Classes 6-10 & Parents"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
              <select
                value={eventForm.academicYear}
                onChange={(e) => setEventForm((f) => ({ ...f, academicYear: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Description</label>
              <textarea
                rows={3}
                value={eventForm.description}
                onChange={(e) => setEventForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Agenda, dress code, reporting time, and event rules..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Post-Event Highlights / Archive Summary
              </label>
              <textarea
                rows={2}
                value={eventForm.highlightsSummary}
                onChange={(e) => setEventForm((f) => ({ ...f, highlightsSummary: e.target.value }))}
                placeholder="Key outcomes, chief guest notes, overall winners (for Past Event Records)..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEventModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : eventForm.id ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* REGISTER STUDENT PARTICIPATION MODAL */}
      <BottomSheetModal
        open={participantModalOpen}
        onClose={() => setParticipantModalOpen(false)}
        title="Register Student Participation"
        subtitle={activeParticipationEvent ? activeParticipationEvent.title : 'Assign student role & status'}
      >
        <form onSubmit={handleAddParticipant} className="space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pick from Student Directory
            </label>
            <input
              type="text"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="Filter student by name, admission no, or class..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-slate-400 focus:outline-none"
            />
            <select
              value={participantForm.studentId}
              onChange={(e) => handleSelectDirectoryStudent(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
            >
              <option value="">-- Choose student (or fill manually below) --</option>
              {filteredDirectoryStudents.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.fullName} ({s.admissionNo}) — {formatClassLabel(s.class)} {s.section}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Student Name *</label>
              <input
                type="text"
                required
                value={participantForm.studentName}
                onChange={(e) => setParticipantForm((p) => ({ ...p, studentName: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission No</label>
              <input
                type="text"
                value={participantForm.admissionNo}
                onChange={(e) => setParticipantForm((p) => ({ ...p, admissionNo: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
              <select
                value={participantForm.class}
                onChange={(e) => setParticipantForm((p) => ({ ...p, class: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="">Select Class</option>
                {CLASS_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
              <input
                type="text"
                maxLength={2}
                value={participantForm.section}
                onChange={(e) => setParticipantForm((p) => ({ ...p, section: e.target.value.toUpperCase() }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role / Activity</label>
              <input
                type="text"
                value={participantForm.roleOrActivity}
                onChange={(e) => setParticipantForm((p) => ({ ...p, roleOrActivity: e.target.value }))}
                placeholder="Science Model, Choir, 200m Sprint..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">House / Team</label>
              <input
                type="text"
                value={participantForm.house}
                onChange={(e) => setParticipantForm((p) => ({ ...p, house: e.target.value }))}
                placeholder="Ruby / Emerald / Team A"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Participation Status</label>
              <select
                value={participantForm.attendanceStatus}
                onChange={(e) => setParticipantForm((p) => ({ ...p, attendanceStatus: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                {PARTICIPATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Award / Recognition</label>
              <input
                type="text"
                value={participantForm.awardOrNotes}
                onChange={(e) => setParticipantForm((p) => ({ ...p, awardOrNotes: e.target.value }))}
                placeholder="1st Prize, Best Speaker..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setParticipantModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Recording...' : 'Save Participation'}
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* PUBLISH EVENT ANNOUNCEMENT MODAL */}
      <BottomSheetModal
        open={announcementModalOpen}
        onClose={() => setAnnouncementModalOpen(false)}
        title="Publish Event Announcement"
        subtitle="Send an official event circular/update to students, parents, or teachers"
      >
        <form onSubmit={handleSendAnnouncement} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Event *</label>
            <select
              required
              value={announcementForm.eventId}
              onChange={(e) => {
                const chosen = events.find((ev) => ev._id === e.target.value);
                setAnnouncementForm((prev) => ({
                  ...prev,
                  eventId: e.target.value,
                  title: chosen ? `${chosen.title} — Event Announcement` : prev.title,
                }));
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
            >
              <option value="">Select event</option>
              {events.map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.title} ({fmtDate(ev.startDate)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Audience</label>
              <select
                value={announcementForm.targetRole}
                onChange={(e) => setAnnouncementForm((a) => ({ ...a, targetRole: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="ALL">All (Students, Parents & Teachers)</option>
                <option value="PARENT">Parents</option>
                <option value="STUDENT">Students</option>
                <option value="TEACHER">Teachers & Faculty</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Announcement Title</label>
              <input
                type="text"
                value={announcementForm.title}
                onChange={(e) => setAnnouncementForm((a) => ({ ...a, title: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Message *</label>
            <textarea
              required
              rows={4}
              value={announcementForm.message}
              onChange={(e) => setAnnouncementForm((a) => ({ ...a, message: e.target.value }))}
              placeholder="Write schedule details, venue instructions, or parent invitation notes..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAnnouncementModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
