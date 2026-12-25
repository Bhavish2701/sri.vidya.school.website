import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  GraduationCap,
  MessageSquare,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const ENQUIRY_STATUS_STYLE = {
  NEW: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  FOLLOW_UP_SCHEDULED: 'bg-purple-50 text-purple-700 border-purple-200',
  RESPONDED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CONVERTED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  CLOSED: 'bg-slate-100 text-slate-600 border-slate-200',
};

const APT_STATUS_STYLE = {
  PENDING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  RESCHEDULED: 'bg-purple-50 text-purple-700 border-purple-200',
  COMPLETED: 'bg-slate-100 text-slate-700 border-slate-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const HOST_PRESETS = [
  { label: 'Principal — Smt. Gorle Varalakshmi', hostRole: 'Principal', facultyName: 'Smt. Gorle Varalakshmi', category: 'PRINCIPAL' },
  { label: 'Vice Principal — Sri Navva Anand', hostRole: 'Vice Principal', facultyName: 'Sri Navva Anand', category: 'VICE_PRINCIPAL' },
  { label: 'Campus Visit & Admissions Tour', hostRole: 'Campus Visit', facultyName: 'Admissions & Transport Coordinator', category: 'CAMPUS_VISIT' },
  { label: 'Admissions Counseling Desk', hostRole: 'Admissions Desk', facultyName: 'Admissions Coordinator', category: 'ADMISSION_COUNSELING' },
];

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AppointmentsEnquiriesSuite({ admissions = [], onReload }) {
  const [subTab, setSubTab] = useState('enquiries');
  // 'enquiries' | 'campus_visits' | 'principal' | 'vice_principal' | 'admissions_queue'

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [search, setSearch] = useState('');
  const [enquiryTypeFilter, setEnquiryTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Data
  const [enquiries, setEnquiries] = useState([]);
  const [appointments, setAppointments] = useState([]);

  // Modals
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [enquiryForm, setEnquiryForm] = useState({
    enquiryType: 'ADMISSION_ENQUIRY',
    fullName: '',
    phone: '',
    email: '',
    studentName: '',
    applyingClass: 'Class 6',
    preferredVisitDate: '',
    subject: '',
    message: '',
    priority: 'NORMAL',
  });

  const [aptModalOpen, setAptModalOpen] = useState(false);
  const [aptPresetIdx, setAptPresetIdx] = useState(0);
  const [aptForm, setAptForm] = useState({
    parentName: '',
    parentPhone: '',
    studentName: '',
    date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    time: '10:30 AM',
    agenda: '',
    numberOfVisitors: '1',
    notes: '',
  });

  const [followUpEnquiry, setFollowUpEnquiry] = useState(null);
  const [followUpForm, setFollowUpForm] = useState({
    channel: 'CALL',
    note: '',
    nextFollowUpDate: '',
    statusAfter: 'FOLLOW_UP_SCHEDULED',
  });

  const [aptDetail, setAptDetail] = useState(null);
  const [aptUpdateForm, setAptUpdateForm] = useState({
    status: 'CONFIRMED',
    date: '',
    time: '',
    decisionNote: '',
  });
  const [aptFollowUpNote, setAptFollowUpNote] = useState('');

  function notify(type, text) {
    setFeedback({ type, text });
    if (text) {
      setTimeout(() => setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev)), 5000);
    }
  }

  async function loadAll() {
    setLoading(true);
    try {
      const [enqRes, aptRes] = await Promise.all([
        api.getContactEnquiries({ enquiryType: enquiryTypeFilter, status: statusFilter, search }).catch(() => null),
        api.getAppointments({ search }).catch(() => null),
      ]);
      if (enqRes) {
        const list = enqRes?.data || enqRes || [];
        setEnquiries(Array.isArray(list) ? list : []);
      }
      if (aptRes) {
        const list = aptRes?.data || aptRes || [];
        setAppointments(Array.isArray(list) ? list : []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [enquiryTypeFilter, statusFilter]);

  const filteredEnquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (enquiries || []).filter((e) => {
      if (subTab === 'campus_visits' && e.enquiryType !== 'CAMPUS_VISIT' && e.category !== 'Campus Visit') {
        return false;
      }
      if (subTab === 'enquiries' && enquiryTypeFilter !== 'ALL' && e.enquiryType !== enquiryTypeFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (q) {
        const hay = `${e.enquiryRef || ''} ${e.fullName || ''} ${e.phone || ''} ${e.studentName || ''} ${e.subject || ''} ${e.message || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enquiries, subTab, enquiryTypeFilter, statusFilter, search]);

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (appointments || []).filter((a) => {
      const cat = a.appointmentCategory || '';
      const role = String(a.hostRole || a.facultyName || '').toLowerCase();
      if (subTab === 'principal' && cat !== 'PRINCIPAL' && !role.includes('principal')) return false;
      if (subTab === 'principal' && (cat === 'VICE_PRINCIPAL' || role.includes('vice principal'))) return false;
      if (subTab === 'vice_principal' && cat !== 'VICE_PRINCIPAL' && !role.includes('vice principal')) return false;
      if (subTab === 'campus_visits' && cat !== 'CAMPUS_VISIT' && !role.includes('visit') && !role.includes('campus')) {
        return false;
      }
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.appointmentId || ''} ${a.parentName || ''} ${a.parentPhone || ''} ${a.studentName || ''} ${a.agenda || ''} ${a.facultyName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, subTab, statusFilter, search]);

  // Actions
  async function handleCreateEnquiry(e) {
    e.preventDefault();
    try {
      await api.createStaffEnquiry(enquiryForm);
      setEnquiryModalOpen(false);
      setEnquiryForm({
        enquiryType: 'ADMISSION_ENQUIRY',
        fullName: '',
        phone: '',
        email: '',
        studentName: '',
        applyingClass: 'Class 6',
        preferredVisitDate: '',
        subject: '',
        message: '',
        priority: 'NORMAL',
      });
      notify('success', 'Enquiry logged to helpdesk queue.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not log enquiry');
    }
  }

  async function handleBookAppointment(e) {
    e.preventDefault();
    const preset = HOST_PRESETS[aptPresetIdx] || HOST_PRESETS[0];
    try {
      await api.bookAppointment({
        ...aptForm,
        hostRole: preset.hostRole,
        facultyName: preset.facultyName,
        appointmentCategory: preset.category,
        numberOfVisitors: Number(aptForm.numberOfVisitors) || 1,
      });
      setAptModalOpen(false);
      setAptForm({
        parentName: '',
        parentPhone: '',
        studentName: '',
        date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        time: '10:30 AM',
        agenda: '',
        numberOfVisitors: '1',
        notes: '',
      });
      notify('success', `Scheduled appointment with ${preset.hostRole}.`);
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not schedule appointment');
    }
  }

  async function handleEnquiryStatusChange(enqId, nextStatus) {
    try {
      await api.updateEnquiryStatus(enqId, { status: nextStatus });
      notify('success', `Enquiry status updated to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Status update failed');
    }
  }

  async function handleFollowUpSubmit(e) {
    e.preventDefault();
    if (!followUpEnquiry) return;
    try {
      const updated = await api.addEnquiryFollowUp(followUpEnquiry._id, followUpForm);
      setFollowUpEnquiry(updated?.data || updated);
      setFollowUpForm({ channel: 'CALL', note: '', nextFollowUpDate: '', statusAfter: 'FOLLOW_UP_SCHEDULED' });
      notify('success', 'Enquiry follow-up saved.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not save follow-up');
    }
  }

  async function handleUpdateAppointmentSubmit(e) {
    e.preventDefault();
    if (!aptDetail) return;
    try {
      await api.updateAppointment(aptDetail._id, aptUpdateForm);
      setAptDetail(null);
      notify('success', `Appointment updated (${aptUpdateForm.status}).`);
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not update appointment');
    }
  }

  async function handleAptFollowUp(e) {
    e.preventDefault();
    if (!aptDetail || !aptFollowUpNote.trim()) return;
    try {
      const res = await api.addAppointmentFollowUp(aptDetail._id, { note: aptFollowUpNote });
      setAptDetail(res?.data || res);
      setAptFollowUpNote('');
      notify('success', 'Appointment follow-up logged.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not save follow-up');
    }
  }

  const principalCount = appointments.filter(
    (a) => a.appointmentCategory === 'PRINCIPAL' || (String(a.hostRole || '').toLowerCase() === 'principal')
  ).length;
  const vpCount = appointments.filter(
    (a) => a.appointmentCategory === 'VICE_PRINCIPAL' || String(a.hostRole || '').toLowerCase().includes('vice principal')
  ).length;
  const visitCount =
    enquiries.filter((e) => e.enquiryType === 'CAMPUS_VISIT' || e.category === 'Campus Visit').length +
    appointments.filter((a) => a.appointmentCategory === 'CAMPUS_VISIT').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Appointments &amp; Enquiries Desk</h2>
          <p className="text-sm text-slate-500 mt-1">
            Admission &amp; parent enquiries, campus visit gate passes, Principal &amp; Vice Principal scheduling, follow-ups &amp; request status workflow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setEnquiryForm((f) => ({ ...f, enquiryType: 'ADMISSION_ENQUIRY' }));
              setEnquiryModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Log Enquiry
          </button>
          <button
            onClick={() => {
              setAptPresetIdx(2);
              setAptModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Building2 className="w-4 h-4" />
            Schedule Campus Visit
          </button>
          <button
            onClick={() => {
              setAptPresetIdx(0);
              setAptModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <CalendarCheck className="w-4 h-4" />
            Book Appointment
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
            <span>Open Enquiries</span>
            <MessageSquare className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {enquiries.filter((e) => !['CLOSED', 'CONVERTED'].includes(e.status)).length}
          </div>
          <p className="text-xs text-slate-500 mt-1">{enquiries.length} total logged</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Campus Visits</span>
            <Building2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5">{visitCount}</div>
          <p className="text-xs text-slate-500 mt-1">Scheduled &amp; requested</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Principal Slots</span>
            <UserCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{principalCount}</div>
          <p className="text-xs text-slate-500 mt-1">Conflict-checked diary</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Vice Principal Slots</span>
            <Users className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{vpCount}</div>
          <p className="text-xs text-slate-500 mt-1">Academic &amp; discipline</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Admissions Queue</span>
            <GraduationCap className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{admissions.length}</div>
          <p className="text-xs text-slate-500 mt-1">Submitted applications</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'enquiries', label: `Admission & Parent Enquiries (${enquiries.length})`, icon: PhoneCall },
          { key: 'campus_visits', label: `Campus Visits (${visitCount})`, icon: Building2 },
          { key: 'principal', label: `Principal Appointments (${principalCount})`, icon: UserCheck },
          { key: 'vice_principal', label: `Vice Principal Appointments (${vpCount})`, icon: Users },
          { key: 'admissions_queue', label: `Admission Applications (${admissions.length})`, icon: GraduationCap },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => {
                setSubTab(t.key);
                setStatusFilter('ALL');
              }}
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
      {subTab !== 'admissions_queue' && (
        <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, ref ID, subject or agenda..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {subTab === 'enquiries' && (
            <>
              <select
                value={enquiryTypeFilter}
                onChange={(e) => setEnquiryTypeFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Enquiry Types</option>
                <option value="ADMISSION_ENQUIRY">Admission Enquiries</option>
                <option value="PARENT_ENQUIRY">Parent Enquiries</option>
                <option value="CAMPUS_VISIT">Campus Visit Requests</option>
                <option value="GENERAL_ENQUIRY">General Enquiries</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Statuses</option>
                {['NEW', 'IN_REVIEW', 'FOLLOW_UP_SCHEDULED', 'RESPONDED', 'CONVERTED', 'CLOSED'].map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </>
          )}

          {['principal', 'vice_principal', 'campus_visits'].includes(subTab) && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">All Appointment Statuses</option>
              {['PENDING_APPROVAL', 'APPROVED', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'REJECTED', 'CANCELLED'].map((st) => (
                <option key={st} value={st}>
                  {st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* TAB 1: ADMISSION & PARENT ENQUIRIES */}
      {subTab === 'enquiries' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ref / Date</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold">Type &amp; Enquiry Details</th>
                  <th className="px-4 py-3 font-semibold">Follow-ups</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEnquiries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No enquiries match current filters. Click &ldquo;Log Enquiry&rdquo; to record a walk-in or phone call.
                    </td>
                  </tr>
                ) : (
                  filteredEnquiries.map((enq) => (
                    <tr key={enq._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900">{enq.enquiryRef}</div>
                        <div className="text-[11px] text-slate-400">{fmtDate(enq.createdAt)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{enq.fullName}</div>
                        <div className="text-[11px] text-slate-500">{enq.phone}</div>
                        {enq.studentName && (
                          <div className="text-[11px] text-indigo-700">
                            Child: {enq.studentName} {enq.applyingClass ? `(${enq.applyingClass})` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {enq.category || enq.enquiryType}
                        </span>
                        <div className="font-medium text-slate-900 mt-1">{enq.subject}</div>
                        <div className="text-slate-600 line-clamp-2">{enq.message}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 space-y-1">
                        <div>{(enq.followUps || []).length} logged</div>
                        <select
                          value={enq.assignedToName || ''}
                          onChange={async (e) => {
                            try {
                              await api.updateContactEnquiryStatus(enq._id, {
                                assignedToName: e.target.value,
                              });
                              notify('success', `Enquiry assigned to ${e.target.value || 'Unassigned'}.`);
                              await loadAll();
                            } catch (err) {
                              notify('error', err?.message || 'Unable to assign enquiry');
                            }
                          }}
                          aria-label="Assign enquiry staff"
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px]"
                        >
                          <option value="">Assign Staff Desk...</option>
                          <option value="Admissions Coordinator">Admissions Coordinator</option>
                          <option value="Front Office Desk">Front Office Desk</option>
                          <option value="Vice Principal Office">Vice Principal Office</option>
                          <option value="Principal Secretary">Principal Secretary</option>
                          <option value="Transport & Accounts Desk">Transport &amp; Accounts Desk</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={enq.status}
                          onChange={(e) => handleEnquiryStatusChange(enq._id, e.target.value)}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${ENQUIRY_STATUS_STYLE[enq.status] || 'bg-slate-50'}`}
                        >
                          {['NEW', 'IN_REVIEW', 'FOLLOW_UP_SCHEDULED', 'RESPONDED', 'CONVERTED', 'CLOSED'].map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            setFollowUpEnquiry(enq);
                            setFollowUpForm({
                              channel: 'CALL',
                              note: '',
                              nextFollowUpDate: '',
                              statusAfter: 'FOLLOW_UP_SCHEDULED',
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
                        >
                          Follow-up ({(enq.followUps || []).length})
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2, 3, 4: CAMPUS VISITS, PRINCIPAL APPOINTMENTS & VICE PRINCIPAL APPOINTMENTS */}
      {['campus_visits', 'principal', 'vice_principal'].includes(subTab) && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                {subTab === 'principal'
                  ? 'Principal Appointment Diary'
                  : subTab === 'vice_principal'
                  ? 'Vice Principal Appointment Diary'
                  : 'Scheduled Campus Visits & Tours'}
              </h3>
              <button
                onClick={() => {
                  setAptPresetIdx(subTab === 'vice_principal' ? 1 : subTab === 'campus_visits' ? 2 : 0);
                  setAptModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                + Schedule Slot
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Appointment / Gate Pass</th>
                    <th className="px-4 py-3 font-semibold">Visitor / Parent</th>
                    <th className="px-4 py-3 font-semibold">Official &amp; Agenda</th>
                    <th className="px-4 py-3 font-semibold">Date &amp; Time</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAppointments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                        No scheduled slots in this view yet.
                      </td>
                    </tr>
                  ) : (
                    filteredAppointments.map((apt) => (
                      <tr key={apt._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-slate-900">{apt.appointmentId}</div>
                          {apt.gatePassCode && (
                            <div className="text-[11px] font-mono text-emerald-700">Pass: {apt.gatePassCode}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{apt.parentName}</div>
                          <div className="text-[11px] text-slate-500">
                            {apt.parentPhone || '—'} {apt.studentName ? `• Student: ${apt.studentName}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="font-medium text-indigo-700">
                            {apt.hostRole} ({apt.facultyName})
                          </div>
                          <div className="text-slate-600 line-clamp-2">{apt.agenda}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <div className="font-semibold">{fmtDate(apt.date)}</div>
                          <div className="text-[11px] text-slate-500">{apt.time}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${APT_STATUS_STYLE[apt.status] || 'bg-slate-50'}`}>
                            {apt.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            onClick={() => {
                              setAptDetail(apt);
                              setAptUpdateForm({
                                status: apt.status,
                                date: apt.date ? new Date(apt.date).toISOString().slice(0, 10) : '',
                                time: apt.time || '',
                                decisionNote: apt.decisionNote || '',
                              });
                              setAptFollowUpNote('');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
                          >
                            Reschedule / Status
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {subTab === 'campus_visits' && filteredEnquiries.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-semibold text-slate-800">
                Website / Helpdesk Campus Visit Requests ({filteredEnquiries.length})
              </div>
              <div className="divide-y divide-slate-100">
                {filteredEnquiries.map((e) => (
                  <div key={e._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {e.fullName} ({e.phone}) — {e.subject}
                      </div>
                      <div className="text-slate-600 mt-0.5">{e.message}</div>
                      {e.preferredVisitDate && (
                        <div className="text-[11px] text-indigo-700 mt-0.5">
                          Preferred Date: {fmtDate(e.preferredVisitDate)}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={e.status}
                        onChange={(ev) => handleEnquiryStatusChange(e._id, ev.target.value)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${ENQUIRY_STATUS_STYLE[e.status] || 'bg-slate-50'}`}
                      >
                        {['NEW', 'IN_REVIEW', 'FOLLOW_UP_SCHEDULED', 'RESPONDED', 'CONVERTED', 'CLOSED'].map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => setFollowUpEnquiry(e)}
                        className="px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 font-semibold"
                      >
                        Follow-up
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ADMISSION APPLICATIONS QUEUE */}
      {subTab === 'admissions_queue' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-semibold text-slate-800">
            Submitted Admission Applications ({admissions.length})
          </div>
          <div className="divide-y divide-slate-100">
            {admissions.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">No admission applications submitted yet.</div>
            ) : (
              admissions.map((adm) => (
                <div key={adm._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">
                      {adm.studentName} • {formatClassLabel(adm.applyingClass)}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {adm.applicationNumber} • Parent: {adm.parentName} ({adm.phone})
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-mono text-[10px] uppercase">
                      {adm.status}
                    </span>
                    {adm.status !== 'APPROVED' && adm.status !== 'ENROLLED' && (
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .updateAdmissionStatus(adm._id, 'APPROVED')
                            .then(() => {
                              notify('success', `Approved ${adm.studentName}.`);
                              onReload?.();
                            })
                            .catch((err) => notify('error', err.message))
                        }
                        className="rounded-lg bg-emerald-600 text-white px-3 py-1 font-semibold"
                      >
                        Approve
                      </button>
                    )}
                    {adm.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() =>
                          api
                            .enrollAdmission(adm._id, { section: 'A' })
                            .then(() => {
                              notify('success', `Enrolled ${adm.studentName} as active student.`);
                              onReload?.();
                            })
                            .catch((err) => notify('error', err.message))
                        }
                        className="rounded-lg bg-slate-900 text-white px-3 py-1 font-semibold"
                      >
                        Enroll
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MODAL: LOG ENQUIRY */}
      <BottomSheetModal
        open={enquiryModalOpen}
        onClose={() => setEnquiryModalOpen(false)}
        title="Log Admission / Parent / Campus Visit Enquiry"
      >
        <form onSubmit={handleCreateEnquiry} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Enquiry Type *</label>
              <select
                value={enquiryForm.enquiryType}
                onChange={(e) => setEnquiryForm((f) => ({ ...f, enquiryType: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="ADMISSION_ENQUIRY">Admission Enquiry</option>
                <option value="PARENT_ENQUIRY">Parent Enquiry</option>
                <option value="CAMPUS_VISIT">Campus Visit Request</option>
                <option value="GENERAL_ENQUIRY">General Enquiry</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={enquiryForm.priority}
                onChange={(e) => setEnquiryForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Visitor / Parent Name *</label>
              <input
                type="text"
                required
                value={enquiryForm.fullName}
                onChange={(e) => setEnquiryForm((f) => ({ ...f, fullName: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mobile Phone *</label>
              <input
                type="text"
                required
                value={enquiryForm.phone}
                onChange={(e) => setEnquiryForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student Name</label>
              <input
                type="text"
                value={enquiryForm.studentName}
                onChange={(e) => setEnquiryForm((f) => ({ ...f, studentName: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class</label>
              <select
                value={enquiryForm.applyingClass}
                onChange={(e) => setEnquiryForm((f) => ({ ...f, applyingClass: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {CLASS_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Subject *</label>
            <input
              type="text"
              required
              value={enquiryForm.subject}
              onChange={(e) => setEnquiryForm((f) => ({ ...f, subject: e.target.value }))}
              placeholder="e.g. Admission Seat Availability & Fee Enquiry"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Enquiry Details *</label>
            <textarea
              rows={3}
              required
              value={enquiryForm.message}
              onChange={(e) => setEnquiryForm((f) => ({ ...f, message: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEnquiryModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Save Enquiry
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: SCHEDULE APPOINTMENT / CAMPUS VISIT */}
      <BottomSheetModal
        open={aptModalOpen}
        onClose={() => setAptModalOpen(false)}
        title="Schedule Appointment or Campus Visit"
      >
        <form onSubmit={handleBookAppointment} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Appointment With *</label>
            <select
              value={aptPresetIdx}
              onChange={(e) => setAptPresetIdx(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              {HOST_PRESETS.map((p, idx) => (
                <option key={p.label} value={idx}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Parent / Visitor Name *</label>
              <input
                type="text"
                required
                value={aptForm.parentName}
                onChange={(e) => setAptForm((f) => ({ ...f, parentName: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={aptForm.parentPhone}
                onChange={(e) => setAptForm((f) => ({ ...f, parentPhone: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={aptForm.date}
                onChange={(e) => setAptForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Time Slot *</label>
              <input
                type="text"
                required
                value={aptForm.time}
                onChange={(e) => setAptForm((f) => ({ ...f, time: e.target.value }))}
                placeholder="10:30 AM"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Agenda / Visit Purpose *</label>
            <input
              type="text"
              required
              value={aptForm.agenda}
              onChange={(e) => setAptForm((f) => ({ ...f, agenda: e.target.value }))}
              placeholder="e.g. Admission interaction / Fee scholarship discussion"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAptModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
              Confirm Booking
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: ENQUIRY FOLLOW-UPS */}
      <BottomSheetModal
        open={Boolean(followUpEnquiry)}
        onClose={() => setFollowUpEnquiry(null)}
        title={`Enquiry Follow-ups — ${followUpEnquiry?.enquiryRef || ''}`}
      >
        {followUpEnquiry && (
          <form onSubmit={handleFollowUpSubmit} className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-semibold text-slate-900">
                {followUpEnquiry.fullName} ({followUpEnquiry.phone})
              </div>
              <div className="text-slate-600">{followUpEnquiry.message}</div>
            </div>

            <div className="space-y-2 max-h-40 overflow-y-auto">
              {(followUpEnquiry.followUps || []).map((fu) => (
                <div key={fu._id} className="p-2.5 rounded-xl bg-indigo-50/60 text-slate-700">
                  <strong>[{fu.channel}]</strong> {fmtDate(fu.date)} ({fu.recordedBy}): {fu.note}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <select
                value={followUpForm.channel}
                onChange={(e) => setFollowUpForm((f) => ({ ...f, channel: e.target.value }))}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {['CALL', 'EMAIL', 'SMS', 'WHATSAPP', 'CAMPUS_MEETING'].map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
              <select
                value={followUpForm.statusAfter}
                onChange={(e) => setFollowUpForm((f) => ({ ...f, statusAfter: e.target.value }))}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {['FOLLOW_UP_SCHEDULED', 'IN_REVIEW', 'RESPONDED', 'CONVERTED', 'CLOSED'].map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={followUpForm.nextFollowUpDate}
                onChange={(e) => setFollowUpForm((f) => ({ ...f, nextFollowUpDate: e.target.value }))}
                className="px-3 py-2 border border-slate-200 rounded-xl"
                title="Next Follow-up Date"
              />
            </div>

            <textarea
              rows={2}
              required
              value={followUpForm.note}
              onChange={(e) => setFollowUpForm((f) => ({ ...f, note: e.target.value }))}
              placeholder="Document call outcome or campus tour scheduling note *"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFollowUpEnquiry(null)} className="px-4 py-2 rounded-xl border border-slate-200">
                Close
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
                Save Follow-up
              </button>
            </div>
          </form>
        )}
      </BottomSheetModal>

      {/* MODAL: MANAGE / RESCHEDULE APPOINTMENT */}
      <BottomSheetModal
        open={Boolean(aptDetail)}
        onClose={() => setAptDetail(null)}
        title={`Manage Appointment — ${aptDetail?.appointmentId || ''}`}
      >
        {aptDetail && (
          <div className="space-y-4 text-xs">
            <form onSubmit={handleUpdateAppointmentSubmit} className="space-y-3 border border-slate-200 rounded-2xl p-4">
              <div className="font-semibold text-slate-900">
                {aptDetail.parentName} — {aptDetail.hostRole} ({aptDetail.facultyName})
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={aptUpdateForm.status}
                  onChange={(e) => setAptUpdateForm((f) => ({ ...f, status: e.target.value }))}
                  className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  {['PENDING_APPROVAL', 'APPROVED', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'REJECTED', 'CANCELLED'].map((st) => (
                    <option key={st} value={st}>
                      {st.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={aptUpdateForm.date}
                  onChange={(e) => setAptUpdateForm((f) => ({ ...f, date: e.target.value }))}
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  type="text"
                  value={aptUpdateForm.time}
                  onChange={(e) => setAptUpdateForm((f) => ({ ...f, time: e.target.value }))}
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <input
                type="text"
                value={aptUpdateForm.decisionNote}
                onChange={(e) => setAptUpdateForm((f) => ({ ...f, decisionNote: e.target.value }))}
                placeholder="Confirmation or reschedule remarks"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
                Update Status &amp; Slot
              </button>
            </form>

            <form onSubmit={handleAptFollowUp} className="space-y-2 border border-slate-200 rounded-2xl p-4">
              <div className="font-semibold text-slate-800">
                Meeting / Visit Notes ({(aptDetail.followUps || []).length})
              </div>
              {(aptDetail.followUps || []).map((fu) => (
                <div key={fu._id} className="p-2 rounded-lg bg-slate-50 text-slate-700">
                  {fmtDate(fu.date)} ({fu.recordedBy}): {fu.note}
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={aptFollowUpNote}
                  onChange={(e) => setAptFollowUpNote(e.target.value)}
                  placeholder="Add meeting outcome or follow-up note..."
                  className="flex-1 px-3 py-2 border border-slate-200 rounded-xl"
                />
                <button type="submit" className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
                  Add Note
                </button>
              </div>
            </form>
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
}
