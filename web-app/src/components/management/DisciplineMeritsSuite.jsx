import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  HeartHandshake,
  Lock,
  MessageSquare,
  PhoneCall,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const SENIOR_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
]);

const SEVERITY_BADGE = {
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200',
  HIGH: 'bg-orange-50 text-orange-800 border-orange-200',
  CRITICAL: 'bg-rose-100 text-rose-800 border-rose-300',
};

const STATUS_BADGE = {
  OPEN: 'bg-rose-50 text-rose-700 border-rose-200',
  UNDER_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  ESCALATED: 'bg-purple-50 text-purple-700 border-purple-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const CONF_BADGE = {
  STANDARD: 'bg-slate-50 text-slate-600 border-slate-200',
  RESTRICTED: 'bg-amber-50 text-amber-800 border-amber-300',
  CONFIDENTIAL: 'bg-rose-50 text-rose-800 border-rose-300',
};

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function DisciplineMeritsSuite({
  user,
  students = [],
  academicYears = [],
  onReload,
}) {
  const isSenior = SENIOR_ROLES.has(user?.role);

  const [subTab, setSubTab] = useState('incidents');
  // 'incidents' | 'behaviour' | 'merits' | 'followups'

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [yearFilter, setYearFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [confFilter, setConfFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Server data
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({});
  const [reportData, setReportData] = useState({ summary: {}, byStudent: [], byClass: [] });
  const [staffUsers, setStaffUsers] = useState([]);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    recordType: 'DISCIPLINE',
    studentId: '',
    admissionNo: '',
    studentName: '',
    class: '10',
    section: 'A',
    date: new Date().toISOString().slice(0, 10),
    location: '',
    category: 'Classroom Conduct',
    severity: 'LOW',
    meritPoints: '10',
    badgeTitle: '',
    description: '',
    actionTaken: '',
    confidentialityLevel: 'STANDARD',
    isSensitive: false,
    authorizedUsers: [],
    authorizedRoles: [],
    parentNotified: false,
  });

  // Case Detail / Follow-up / Parent Comm Modal
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [followUpForm, setFollowUpForm] = useState({
    note: '',
    actionPlanned: '',
    nextFollowUpDate: '',
    statusAfter: 'UNDER_REVIEW',
  });
  const [parentCommForm, setParentCommForm] = useState({
    channel: 'CALL',
    contactedTo: 'Parent / Guardian',
    phoneOrEmail: '',
    summary: '',
    outcome: '',
  });

  // Sensitive Access Control Modal
  const [accessModalRecord, setAccessModalRecord] = useState(null);
  const [accessForm, setAccessForm] = useState({
    confidentialityLevel: 'RESTRICTED',
    isSensitive: true,
    authorizedUsers: [],
    authorizedRoles: [],
  });

  const defaultAcademicYear = useMemo(() => {
    const active = (academicYears || []).find((y) => y.isCurrent);
    return active?.name || '2026-2027';
  }, [academicYears]);

  function notify(type, text) {
    setFeedback({ type, text });
    if (text) {
      setTimeout(() => setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev)), 5000);
    }
  }

  async function loadAll() {
    setLoading(true);
    try {
      const [recRes, repRes, staffRes] = await Promise.all([
        api.getDiscipline({
          academicYear: yearFilter,
          class: classFilter !== 'ALL' ? normalizeClassForApi(classFilter) : '',
          status: statusFilter,
          severity: severityFilter,
          confidentialityLevel: confFilter,
          search,
        }).catch(() => null),
        api.getBehaviourReports({
          academicYear: yearFilter,
          class: classFilter !== 'ALL' ? normalizeClassForApi(classFilter) : '',
        }).catch(() => null),
        api.getDisciplineAuthorizedStaff().catch(() => null),
      ]);

      if (recRes) {
        const d = recRes?.data || recRes;
        setRecords(d?.incidents || []);
        setSummary(d?.summary || {});
      }
      if (repRes) {
        setReportData(repRes?.data || repRes || { summary: {}, byStudent: [], byClass: [] });
      }
      if (staffRes) {
        const sd = staffRes?.data || staffRes;
        setStaffUsers(sd?.staffUsers || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [yearFilter, classFilter, statusFilter, severityFilter, confFilter]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (records || []).filter((r) => {
      const rType = r.recordType || 'DISCIPLINE';
      if (subTab === 'incidents' && rType !== 'DISCIPLINE') return false;
      if (subTab === 'behaviour' && rType !== 'BEHAVIOUR') return false;
      if (subTab === 'merits' && !['MERIT', 'APPRECIATION'].includes(rType)) return false;
      if (subTab === 'followups' && rType !== 'DISCIPLINE') return false;

      if (classFilter !== 'ALL' && normalizeClassForApi(r.class) !== normalizeClassForApi(classFilter)) return false;
      if (q) {
        const hay = `${r.incidentId || ''} ${r.studentName || ''} ${r.admissionNo || ''} ${r.description || ''} ${r.badgeTitle || ''} ${r.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, subTab, classFilter, search]);

  function openCreateModal(presetType = 'DISCIPLINE') {
    const isPositive = ['MERIT', 'APPRECIATION'].includes(presetType);
    setCreateForm({
      recordType: presetType,
      studentId: '',
      admissionNo: '',
      studentName: '',
      class: '10',
      section: 'A',
      date: new Date().toISOString().slice(0, 10),
      location: '',
      category: isPositive ? 'Positive Commendation' : 'Classroom Conduct',
      severity: 'LOW',
      meritPoints: presetType === 'MERIT' ? '10' : presetType === 'APPRECIATION' ? '5' : '0',
      badgeTitle: '',
      description: '',
      actionTaken: '',
      confidentialityLevel: 'STANDARD',
      isSensitive: false,
      authorizedUsers: [],
      authorizedRoles: [],
      parentNotified: false,
    });
    setCreateOpen(true);
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    try {
      await api.createDiscipline({
        ...createForm,
        class: normalizeClassForApi(createForm.class),
        academicYear: defaultAcademicYear,
        meritPoints: Number(createForm.meritPoints) || 0,
        isSensitive:
          Boolean(createForm.isSensitive) ||
          ['RESTRICTED', 'CONFIDENTIAL'].includes(createForm.confidentialityLevel),
      });
      setCreateOpen(false);
      notify('success', `${createForm.recordType} record saved.`);
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not log record');
    }
  }

  async function handleStatusUpdate(rec, nextStatus) {
    try {
      const updated = await api.updateDiscipline(rec._id, { status: nextStatus });
      const data = updated?.data || updated;
      if (selectedRecord?._id === rec._id && data) setSelectedRecord(data);
      notify('success', `Record ${rec.incidentId} updated to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Update failed');
    }
  }

  async function handleAddFollowUp(e) {
    e.preventDefault();
    if (!selectedRecord) return;
    try {
      const res = await api.addDisciplineFollowUp(selectedRecord._id, followUpForm);
      const updated = res?.data?.record || res?.record;
      if (updated) setSelectedRecord(updated);
      setFollowUpForm({ note: '', actionPlanned: '', nextFollowUpDate: '', statusAfter: 'UNDER_REVIEW' });
      notify('success', 'Disciplinary follow-up added.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not add follow-up');
    }
  }

  async function handleAddParentComm(e) {
    e.preventDefault();
    if (!selectedRecord) return;
    try {
      const res = await api.addDisciplineParentComm(selectedRecord._id, parentCommForm);
      const updated = res?.data?.record || res?.record;
      if (updated) setSelectedRecord(updated);
      setParentCommForm({
        channel: 'CALL',
        contactedTo: 'Parent / Guardian',
        phoneOrEmail: '',
        summary: '',
        outcome: '',
      });
      notify('success', 'Parent communication logged.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not log parent communication');
    }
  }

  function openAccessModal(rec) {
    setAccessModalRecord(rec);
    setAccessForm({
      confidentialityLevel: rec.confidentialityLevel || (rec.isSensitive ? 'RESTRICTED' : 'STANDARD'),
      isSensitive: Boolean(rec.isSensitive),
      authorizedUsers: (rec.authorizedUsers || []).map((u) => String(u?._id || u)),
      authorizedRoles: rec.authorizedRoles || [],
    });
  }

  async function handleSaveAccess(e) {
    e.preventDefault();
    if (!accessModalRecord) return;
    try {
      await api.updateDisciplineAccess(accessModalRecord._id, accessForm);
      setAccessModalRecord(null);
      notify('success', 'Confidentiality and authorized access updated.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Only Principal / Vice Principal / Super Admin can manage sensitive access');
    }
  }

  function exportBehaviourCsv() {
    const rows = [
      ['Admission No', 'Student', 'Class', 'Discipline Cases', 'Behaviour Notes', 'Merits', 'Appreciations', 'Merit Points', 'Behaviour Index %'],
      ...(reportData?.byStudent || []).map((s) => [
        s.admissionNo,
        s.studentName,
        `${formatClassLabel(s.class)}-${s.section}`,
        s.disciplineCount,
        s.behaviourNotesCount,
        s.meritCount,
        s.appreciationCount,
        s.meritPoints,
        s.behaviourIndex,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-behaviour-report-${yearFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-900">Discipline &amp; Merits Desk</h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isSenior ? 'Full Confidentiality Access' : 'Scoped Sub Admin Access'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Incident records, behaviour reports, merit badges, student appreciation, follow-up tracking, parent communications &amp; restricted dossier controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openCreateModal('DISCIPLINE')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition"
          >
            <Plus className="w-4 h-4" />
            Log Incident
          </button>
          <button
            onClick={() => openCreateModal('BEHAVIOUR')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition"
          >
            <ClipboardList className="w-4 h-4" />
            Behaviour Observation
          </button>
          <button
            onClick={() => openCreateModal('MERIT')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-amber-600 text-white hover:bg-amber-700 transition"
          >
            <Award className="w-4 h-4" />
            Award Merit
          </button>
          <button
            onClick={() => openCreateModal('APPRECIATION')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition"
          >
            <Sparkles className="w-4 h-4" />
            Student Appreciation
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
        <button
          type="button"
          onClick={() => {
            setStatusFilter('UNRESOLVED');
            setSubTab('incidents');
          }}
          className="text-left bg-white border border-rose-200/80 rounded-2xl p-4 hover:border-rose-400 transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Unresolved Cases</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1.5">{(summary.open || 0) + (summary.escalated || 0)}</div>
          <p className="text-xs text-slate-500 mt-1">{summary.escalated || 0} escalated • Click to filter</p>
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Merits &amp; Appreciation</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5">
            {(summary.merits || 0) + (summary.appreciations || 0)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {reportData?.summary?.totalMeritPoints || 0} merit points awarded
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Behaviour Observations</span>
            <BarChart3 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.behaviourReports || 0}</div>
          <p className="text-xs text-slate-500 mt-1">
            {(reportData?.byStudent || []).length} students profiled
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Resolved Cases</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.resolved || 0}</div>
          <p className="text-xs text-slate-500 mt-1">{summary.total || 0} total visible entries</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Authorized Sensitive</span>
            <Lock className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.sensitiveCount || 0}</div>
          <p className="text-xs text-slate-500 mt-1">
            {isSenior ? 'All confidential visible' : 'Only permitted records shown'}
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'incidents', label: 'Discipline & Incident Records', icon: ShieldAlert },
          { key: 'behaviour', label: 'Behaviour Reports & Analytics', icon: BarChart3 },
          { key: 'merits', label: 'Merit Entries & Appreciation', icon: Award },
          { key: 'followups', label: 'Follow-ups & Parent Comms', icon: PhoneCall },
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

      {/* Shared Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-2xl p-3.5">
        <div className="relative flex-1 min-w-[210px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, admission no, incident ID, badge..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">All Academic Years</option>
          {(academicYears || []).map((y) => (
            <option key={y._id || y.name} value={y.name}>
              {y.name} {y.isCurrent ? '(Current)' : ''}
            </option>
          ))}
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

        {['incidents', 'followups'].includes(subTab) && (
          <>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">All Severities</option>
              {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="UNRESOLVED">Unresolved Cases Only</option>
              {['OPEN', 'UNDER_REVIEW', 'ESCALATED', 'RESOLVED'].map((st) => (
                <option key={st} value={st}>
                  {st.replace('_', ' ')}
                </option>
              ))}
            </select>
          </>
        )}

        <select
          value={confFilter}
          onChange={(e) => setConfFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">All Sensitivity Levels</option>
          <option value="STANDARD">Standard</option>
          <option value="RESTRICTED">Restricted</option>
          <option value="CONFIDENTIAL">Confidential</option>
        </select>
      </div>

      {/* TAB 1: DISCIPLINE & INCIDENT RECORDS */}
      {subTab === 'incidents' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Discipline &amp; Incident Registry ({filteredRecords.length})
            </h3>
            <span className="text-xs text-slate-500">
              Sensitive records are filtered server-side to authorized personnel only
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Case / Date</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Category &amp; Incident</th>
                  <th className="px-4 py-3 font-semibold">Severity / Privacy</th>
                  <th className="px-4 py-3 font-semibold">Status &amp; Outreach</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No visible discipline incidents match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => (
                    <tr key={rec._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900">{rec.incidentId}</div>
                        <div className="text-[11px] text-slate-400">{fmtDate(rec.date)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{rec.studentName}</div>
                        <div className="text-[11px] text-slate-500">
                          {rec.admissionNo || '—'} • {formatClassLabel(rec.class)}-{rec.section}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="font-medium text-slate-800">{rec.category}</div>
                        <div className="text-slate-600 line-clamp-2">{rec.description}</div>
                      </td>
                      <td className="px-4 py-3 space-y-1">
                        <div>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${SEVERITY_BADGE[rec.severity]}`}>
                            {rec.severity}
                          </span>
                        </div>
                        {(rec.isSensitive || rec.confidentialityLevel !== 'STANDARD') && (
                          <div>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${CONF_BADGE[rec.confidentialityLevel || 'RESTRICTED']}`}>
                              <Lock className="w-2.5 h-2.5" />
                              {rec.confidentialityLevel || 'RESTRICTED'}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[rec.status]}`}>
                          {rec.status.replace('_', ' ')}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {(rec.followUps || []).length} follow-ups • {(rec.parentCommunications || []).length} parent logs
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => setSelectedRecord(rec)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
                        >
                          Dossier &amp; Follow-up
                        </button>
                        {isSenior && (
                          <button
                            onClick={() => openAccessModal(rec)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-medium hover:bg-slate-100"
                            title="Manage Confidentiality & Authorized Viewers"
                          >
                            Access
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: BEHAVIOUR REPORTS & ANALYTICS */}
      {subTab === 'behaviour' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Student Behaviour &amp; Conduct Report</h3>
              <p className="text-xs text-slate-500">
                Aggregated across accessible records ({(reportData?.byStudent || []).length} students)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={exportBehaviourCsv}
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

          {/* Student Behaviour Summary Matrix */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-800">
              Student Conduct &amp; Behaviour Index Summary
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Class</th>
                    <th className="px-4 py-2.5 text-right">Incidents</th>
                    <th className="px-4 py-2.5 text-right">Behaviour Notes</th>
                    <th className="px-4 py-2.5 text-right">Merits / Appreciations</th>
                    <th className="px-4 py-2.5 text-right">Merit Points</th>
                    <th className="px-4 py-2.5 text-right">Behaviour Index</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData?.byStudent || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        No behaviour report data available for current filters.
                      </td>
                    </tr>
                  ) : (
                    (reportData?.byStudent || []).map((s, idx) => (
                      <tr key={`${s.admissionNo}-${idx}`}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{s.studentName}</div>
                          <div className="text-[11px] text-slate-400">{s.admissionNo}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          {formatClassLabel(s.class)}-{s.section}
                        </td>
                        <td className="px-4 py-2.5 text-right text-rose-700 font-semibold">{s.disciplineCount}</td>
                        <td className="px-4 py-2.5 text-right">{s.behaviourNotesCount}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-700 font-semibold">
                          {s.meritCount + s.appreciationCount}
                        </td>
                        <td className="px-4 py-2.5 text-right text-amber-700 font-semibold">{s.meritPoints}</td>
                        <td className="px-4 py-2.5 text-right">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.behaviourIndex >= 85 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                            {s.behaviourIndex}%
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Individual Behaviour Observation Logs */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-800">
              Qualitative Behaviour Observations ({filteredRecords.length})
            </div>
            <div className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No standalone behaviour observation entries yet.
                </div>
              ) : (
                filteredRecords.map((r) => (
                  <div key={r._id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{r.studentName}</span>
                        <span className="text-slate-400">
                          {formatClassLabel(r.class)}-{r.section} • {fmtDate(r.date)}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{r.description}</p>
                      <div className="text-[11px] text-slate-400 mt-1">Observed by {r.reportedBy}</div>
                    </div>
                    <button
                      onClick={() => setSelectedRecord(r)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50"
                    >
                      View / Follow-up
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MERITS & STUDENT APPRECIATION */}
      {subTab === 'merits' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRecords.length === 0 ? (
            <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-400">
              No merit entries or student appreciation notes logged yet.
            </div>
          ) : (
            filteredRecords.map((m) => (
              <div key={m._id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 hover:shadow-xs transition">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                      m.recordType === 'MERIT'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {m.recordType === 'MERIT' ? <Award className="w-3 h-3" /> : <HeartHandshake className="w-3 h-3" />}
                    {m.recordType === 'MERIT' ? 'Merit Award' : 'Appreciation'}
                  </span>
                  <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                    +{m.meritPoints || 0} pts
                  </span>
                </div>

                <div>
                  <div className="text-sm font-semibold text-slate-900">{m.badgeTitle || m.category}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {m.studentName} ({m.admissionNo || 'Student'}) • {formatClassLabel(m.class)}-{m.section}
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{m.description}</p>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>By {m.reportedBy} • {fmtDate(m.date)}</span>
                  <button
                    onClick={() => setSelectedRecord(m)}
                    className="text-indigo-600 font-semibold hover:underline"
                  >
                    Parent Notice / Log
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: FOLLOW-UPS & PARENT COMMUNICATIONS */}
      {subTab === 'followups' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Active Disciplinary Follow-ups &amp; Parent Outreach Timeline
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredRecords.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                No accessible discipline records with follow-ups found.
              </div>
            ) : (
              filteredRecords.map((rec) => (
                <div key={rec._id} className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-800">{rec.incidentId}</span>
                      <span className="text-sm font-semibold text-slate-900">{rec.studentName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[rec.status]}`}>
                        {rec.status}
                      </span>
                      <span className="text-xs text-slate-500">
                        Parent Notified: <strong>{rec.parentNotified ? 'Yes' : 'Pending'}</strong>
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{rec.description}</p>
                    <div className="text-[11px] text-slate-500 space-y-0.5">
                      {(rec.followUps || []).slice(-2).map((fu) => (
                        <div key={fu._id}>
                          • <strong>Follow-up ({fmtDate(fu.date)}):</strong> {fu.note}
                          {fu.nextFollowUpDate ? ` (Next: ${fmtDate(fu.nextFollowUpDate)})` : ''}
                        </div>
                      ))}
                      {(rec.parentCommunications || []).slice(-2).map((pc) => (
                        <div key={pc._id} className="text-indigo-700">
                          • <strong>[{pc.channel}] Parent Comm ({fmtDate(pc.communicatedAt)}):</strong> {pc.summary}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0">
                    <button
                      onClick={() => setSelectedRecord(rec)}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                    >
                      Add Follow-up / Parent Log
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MODAL: LOG NEW ENTRY */}
      <BottomSheetModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Discipline, Behaviour, Merit or Appreciation Entry"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Record Type *</label>
              <select
                value={createForm.recordType}
                onChange={(e) => {
                  const t = e.target.value;
                  const pos = ['MERIT', 'APPRECIATION'].includes(t);
                  setCreateForm((f) => ({
                    ...f,
                    recordType: t,
                    category: pos ? 'Positive Commendation' : 'Classroom Conduct',
                    meritPoints: t === 'MERIT' ? '10' : t === 'APPRECIATION' ? '5' : '0',
                  }));
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="DISCIPLINE">Discipline Incident</option>
                <option value="BEHAVIOUR">Behaviour Report / Observation</option>
                <option value="MERIT">Merit Award Entry</option>
                <option value="APPRECIATION">Student Appreciation</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student *</label>
              <select
                required
                value={createForm.studentId}
                onChange={(e) => {
                  const stu = students.find((s) => s._id === e.target.value);
                  setCreateForm((f) => ({
                    ...f,
                    studentId: e.target.value,
                    studentName: stu?.fullName || '',
                    admissionNo: stu?.admissionNo || '',
                    class: stu?.class || f.class,
                    section: stu?.section || f.section,
                  }));
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Select Student</option>
                {students.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.fullName} ({s.admissionNo}) — {formatClassLabel(s.class)}-{s.section}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={createForm.category}
                onChange={(e) => setCreateForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {[
                  'Classroom Conduct',
                  'Attendance/Punctuality',
                  'Uniform/Dress Code',
                  'Academic Integrity',
                  'Property Damage',
                  'Counseling & Wellbeing',
                  'Positive Commendation',
                  'Academic Excellence',
                  'Leadership & Service',
                  'Sports & Cultural',
                  'Other',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {['MERIT', 'APPRECIATION'].includes(createForm.recordType) ? (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Merit Points</label>
                <input
                  type="number"
                  min="0"
                  value={createForm.meritPoints}
                  onChange={(e) => setCreateForm((f) => ({ ...f, meritPoints: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            ) : (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Severity</label>
                <select
                  value={createForm.severity}
                  onChange={(e) => setCreateForm((f) => ({ ...f, severity: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
            )}
          </div>

          {['MERIT', 'APPRECIATION'].includes(createForm.recordType) && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Badge / Appreciation Title</label>
              <input
                type="text"
                value={createForm.badgeTitle}
                onChange={(e) => setCreateForm((f) => ({ ...f, badgeTitle: e.target.value }))}
                placeholder="e.g. Star Citizen Award / Peer Mentor Excellence"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description / Summary *</label>
            <textarea
              rows={3}
              required
              value={createForm.description}
              onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Document detailed observations, incident context, or appreciation citation..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Confidentiality Level</label>
              <select
                value={createForm.confidentialityLevel}
                onChange={(e) =>
                  setCreateForm((f) => ({
                    ...f,
                    confidentialityLevel: e.target.value,
                    isSensitive: e.target.value !== 'STANDARD',
                  }))
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="STANDARD">STANDARD (All Desk Staff)</option>
                <option value="RESTRICTED">RESTRICTED (Sensitive - Authorized Only)</option>
                <option value="CONFIDENTIAL">CONFIDENTIAL (Signatory &amp; Named Staff)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Immediate Action / Notes</label>
              <input
                type="text"
                value={createForm.actionTaken}
                onChange={(e) => setCreateForm((f) => ({ ...f, actionTaken: e.target.value }))}
                placeholder="Counseling, warning, commendation..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Save Record
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: CASE DOSSIER, FOLLOW-UPS & PARENT COMMUNICATION */}
      <BottomSheetModal
        open={Boolean(selectedRecord)}
        onClose={() => setSelectedRecord(null)}
        title={`Record Dossier — ${selectedRecord?.incidentId || ''}`}
      >
        {selectedRecord && (
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-slate-900">{selectedRecord.studentName}</span>
                  <span className="text-slate-500 ml-2">
                    {selectedRecord.admissionNo} • {formatClassLabel(selectedRecord.class)}-{selectedRecord.section}
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[selectedRecord.status]}`}>
                  {selectedRecord.status}
                </span>
              </div>
              <p className="text-slate-700">{selectedRecord.description}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {['OPEN', 'UNDER_REVIEW', 'ESCALATED', 'RESOLVED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => handleStatusUpdate(selectedRecord, st)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                      selectedRecord.status === st
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Add Disciplinary Follow-up */}
            <form onSubmit={handleAddFollowUp} className="space-y-2.5 border border-slate-200 rounded-2xl p-4">
              <div className="font-semibold text-slate-800">Disciplinary Follow-ups ({(selectedRecord.followUps || []).length})</div>
              {(selectedRecord.followUps || []).map((fu) => (
                <div key={fu._id} className="p-2.5 rounded-xl bg-slate-50 text-slate-700">
                  <div><strong>{fmtDate(fu.date)}</strong> ({fu.recordedBy}): {fu.note}</div>
                  {fu.actionPlanned && <div className="text-[11px] text-slate-500">Action: {fu.actionPlanned}</div>}
                </div>
              ))}
              <input
                type="text"
                required
                value={followUpForm.note}
                onChange={(e) => setFollowUpForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="Follow-up observation or counseling note *"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={followUpForm.actionPlanned}
                  onChange={(e) => setFollowUpForm((f) => ({ ...f, actionPlanned: e.target.value }))}
                  placeholder="Next action planned"
                  className="px-3 py-1.5 border border-slate-200 rounded-xl"
                />
                <input
                  type="date"
                  value={followUpForm.nextFollowUpDate}
                  onChange={(e) => setFollowUpForm((f) => ({ ...f, nextFollowUpDate: e.target.value }))}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl"
                />
                <select
                  value={followUpForm.statusAfter}
                  onChange={(e) => setFollowUpForm((f) => ({ ...f, statusAfter: e.target.value }))}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl bg-white"
                >
                  <option value="UNDER_REVIEW">Under Review</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="ESCALATED">Escalated</option>
                </select>
              </div>
              <button type="submit" className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-semibold">
                Save Follow-up
              </button>
            </form>

            {/* Log Parent Communication */}
            <form onSubmit={handleAddParentComm} className="space-y-2.5 border border-slate-200 rounded-2xl p-4">
              <div className="font-semibold text-slate-800">
                Parent Communication History ({(selectedRecord.parentCommunications || []).length})
              </div>
              {(selectedRecord.parentCommunications || []).map((pc) => (
                <div key={pc._id} className="p-2.5 rounded-xl bg-indigo-50/60 text-slate-700">
                  <div>
                    <strong>[{pc.channel}]</strong> {pc.contactedTo} on {fmtDate(pc.communicatedAt)} ({pc.communicatedBy}): {pc.summary}
                  </div>
                  {pc.outcome && <div className="text-[11px] text-slate-500">Outcome: {pc.outcome}</div>}
                </div>
              ))}
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={parentCommForm.channel}
                  onChange={(e) => setParentCommForm((f) => ({ ...f, channel: e.target.value }))}
                  className="px-3 py-1.5 border border-slate-200 rounded-xl bg-white"
                >
                  {['CALL', 'SMS', 'WHATSAPP', 'EMAIL', 'IN_PERSON', 'MEETING'].map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={parentCommForm.contactedTo}
                  onChange={(e) => setParentCommForm((f) => ({ ...f, contactedTo: e.target.value }))}
                  placeholder="Father / Mother / Guardian"
                  className="px-3 py-1.5 border border-slate-200 rounded-xl"
                />
                <input
                  type="text"
                  value={parentCommForm.outcome}
                  onChange={(e) => setParentCommForm((f) => ({ ...f, outcome: e.target.value }))}
                  placeholder="Response / Outcome"
                  className="px-3 py-1.5 border border-slate-200 rounded-xl"
                />
              </div>
              <input
                type="text"
                required
                value={parentCommForm.summary}
                onChange={(e) => setParentCommForm((f) => ({ ...f, summary: e.target.value }))}
                placeholder="Parent communication summary *"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
              <button type="submit" className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold">
                Log Parent Communication
              </button>
            </form>
          </div>
        )}
      </BottomSheetModal>

      {/* MODAL: SENSITIVE RECORD ACCESS CONTROL (SENIOR AUTHORITY) */}
      <BottomSheetModal
        open={Boolean(accessModalRecord)}
        onClose={() => setAccessModalRecord(null)}
        title={`Sensitive Record Access — ${accessModalRecord?.incidentId || ''}`}
      >
        <form onSubmit={handleSaveAccess} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Confidentiality Classification</label>
            <select
              value={accessForm.confidentialityLevel}
              onChange={(e) =>
                setAccessForm((f) => ({
                  ...f,
                  confidentialityLevel: e.target.value,
                  isSensitive: e.target.value !== 'STANDARD',
                }))
              }
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="STANDARD">STANDARD</option>
              <option value="RESTRICTED">RESTRICTED (Authorized Staff Only)</option>
              <option value="CONFIDENTIAL">CONFIDENTIAL (Strict Need-to-Know)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-2">
              Explicitly Authorized Sub Admin / Teacher Users
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50">
              {staffUsers
                .filter((u) => !SENIOR_ROLES.has(u.role))
                .map((u) => {
                  const active = accessForm.authorizedUsers.includes(String(u._id));
                  return (
                    <button
                      key={u._id}
                      type="button"
                      onClick={() =>
                        setAccessForm((f) => ({
                          ...f,
                          authorizedUsers: active
                            ? f.authorizedUsers.filter((id) => id !== String(u._id))
                            : [...f.authorizedUsers, String(u._id)],
                        }))
                      }
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                        active
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {u.fullName || u.username} ({u.role})
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAccessModalRecord(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Save Access Controls
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
