import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BadgeCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  FilePlus2,
  FileText,
  History,
  KeyRound,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const SIGNATORY_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
]);

const CERT_LABELS = {
  BONAFIDE: 'Bonafide Certificate',
  STUDY: 'Study Certificate',
  MERIT: 'Merit Certificate',
  CONDUCT: 'Conduct & Character',
  TRANSFER: 'Transfer Certificate (TC)',
};

const CERT_STATUS_STYLE = {
  PENDING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
  FORWARDED_TO_PRINCIPAL: 'bg-purple-50 text-purple-700 border-purple-200',
  RETURNED_FOR_CORRECTION: 'bg-orange-50 text-orange-800 border-orange-200',
  APPROVED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ISSUED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  REVOKED: 'bg-slate-100 text-slate-600 border-slate-300',
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Pending Verification': 'bg-amber-50 text-amber-800 border-amber-200',
  'Rejected or Invalid': 'bg-rose-50 text-rose-700 border-rose-200',
  'Replacement Requested': 'bg-purple-50 text-purple-700 border-purple-200',
};

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function CertificatesDocumentsSuite({
  user,
  students = [],
  academicYears = [],
  onReload,
}) {
  const isSignatory = SIGNATORY_ROLES.has(user?.role);

  const [subTab, setSubTab] = useState('requests');
  // 'requests' | 'transfers' | 'documents' | 'history' | 'permissions'

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [docStatusFilter, setDocStatusFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Server state
  const [certificates, setCertificates] = useState([]);
  const [certStats, setCertStats] = useState({});
  const [transfers, setTransfers] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);

  // Modals
  const [createCertOpen, setCreateCertOpen] = useState(false);
  const [certForm, setCertForm] = useState({
    studentId: '',
    certificateType: 'BONAFIDE',
    purpose: '',
    meritTitle: '',
    meritCategory: 'Academic Excellence',
    achievementDate: new Date().toISOString().slice(0, 10),
    conductRemarks: 'Good & Satisfactory',
    issueImmediately: false,
  });

  const [tcModalOpen, setTcModalOpen] = useState(false);
  const [tcForm, setTcForm] = useState({
    admissionNo: '',
    reason: 'Parent Relocation',
    detailedExplanation: '',
    proposedLastDate: new Date().toISOString().slice(0, 10),
  });

  const [docUploadOpen, setDocUploadOpen] = useState(false);
  const [docForm, setDocForm] = useState({
    studentId: '',
    docType: 'Birth Certificate',
    title: '',
    docNumber: '',
    category: 'Identification',
    status: 'Verified',
  });

  const [previewCert, setPreviewCert] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');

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
      const [certRes, trRes, docRes, permRes] = await Promise.all([
        api.getCertificates({
          certificateType: typeFilter,
          status: statusFilter,
          className: classFilter !== 'ALL' ? normalizeClassForApi(classFilter) : '',
          search,
        }).catch(() => null),
        api.getTransfers().catch(() => null),
        api.getStudentDocuments().catch(() => null),
        api.getCertificatePermissions().catch(() => null),
      ]);

      if (certRes) {
        const d = certRes?.data || certRes;
        setCertificates(d?.records || []);
        setCertStats(d?.stats || {});
      }
      if (trRes) {
        const td = trRes?.data || trRes;
        setTransfers(td?.records || td?.exits || td || []);
      }
      if (docRes) {
        const dd = docRes?.data || docRes;
        setDocuments(dd?.documents || []);
      }
      if (permRes) {
        const pd = permRes?.data || permRes;
        setPolicies(pd?.policies || []);
        setStaffUsers(pd?.staffUsers || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [typeFilter, statusFilter, classFilter]);

  function canIssueType(certType) {
    if (isSignatory) return true;
    if (certType === 'TRANSFER') return false;
    const pol = policies.find((p) => p.certificateType === certType);
    if (!pol) return false;
    const uid = user?._id || user?.id;
    const inUsers = (pol.authorizedUsers || []).some(
      (u) => String(u?._id || u) === String(uid)
    );
    const inRoles =
      Boolean(pol.allowDirectGenerationBySubAdmin) &&
      (pol.allowedRoles || []).includes(String(user?.role || '').toUpperCase());
    return inUsers || inRoles;
  }

  const filteredCertificates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (certificates || []).filter((c) => {
      if (subTab === 'history' && !['ISSUED', 'REVOKED'].includes(c.status)) return false;
      if (typeFilter !== 'ALL' && c.certificateType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (classFilter !== 'ALL' && normalizeClassForApi(c.class) !== normalizeClassForApi(classFilter)) return false;
      if (q) {
        const hay = `${c.requestId || ''} ${c.certificateNumber || ''} ${c.studentName || ''} ${c.admissionNo || ''} ${c.purpose || ''} ${c.meritTitle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [certificates, subTab, typeFilter, statusFilter, classFilter, search]);

  const filteredDocuments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (documents || []).filter((d) => {
      if (docStatusFilter !== 'ALL' && d.status !== docStatusFilter) return false;
      if (classFilter !== 'ALL' && d.class && normalizeClassForApi(d.class) !== normalizeClassForApi(classFilter)) return false;
      if (q) {
        const hay = `${d.title || ''} ${d.docType || ''} ${d.studentName || ''} ${d.admissionNo || ''} ${d.docNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, docStatusFilter, classFilter, search]);

  const filteredTransfers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (Array.isArray(transfers) ? transfers : []).filter((t) => {
      if (classFilter !== 'ALL' && t.class && normalizeClassForApi(t.class) !== normalizeClassForApi(classFilter)) return false;
      if (q) {
        const hay = `${t.exitRequestId || ''} ${t.studentName || ''} ${t.admissionNo || ''} ${t.transferCertificate?.tcNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transfers, classFilter, search]);

  // Actions
  async function handleCreateCertificate(e) {
    e.preventDefault();
    try {
      const res = await api.createCertificateRequest({
        ...certForm,
        academicYear: defaultAcademicYear,
      });
      const data = res?.data || res;
      setCreateCertOpen(false);
      notify('success', data.message || 'Certificate request saved.');
      if (data?.record?.status === 'ISSUED') {
        setPreviewCert(data.record);
      }
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not create certificate request');
    }
  }

  async function handleReview(id, decision) {
    try {
      await api.reviewCertificateRequest(id, { decision });
      notify('success', `Certificate request ${decision.toLowerCase()}.`);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Review failed');
    }
  }

  async function handleIssue(rec) {
    try {
      const res = await api.issueCertificate(rec._id);
      const data = res?.data || res;
      notify('success', data.message || 'Certificate generated & issued.');
      if (data?.record) setPreviewCert(data.record);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Certificate issuance denied or failed');
    }
  }

  async function handleRevokeSubmit(e) {
    e.preventDefault();
    if (!revokeTarget) return;
    try {
      await api.revokeCertificate(revokeTarget._id, { reason: revokeReason });
      setRevokeTarget(null);
      setRevokeReason('');
      notify('success', 'Certificate revoked.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Revocation failed');
    }
  }

  async function handleCreateTc(e) {
    e.preventDefault();
    try {
      await api.createTransfer(tcForm);
      setTcModalOpen(false);
      notify('success', 'Transfer Certificate request initiated.');
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Failed to initiate TC request');
    }
  }

  async function handleClearanceUpdate(exitItem, dept) {
    try {
      await api.updateTransferClearance(exitItem._id, {
        deptKey: dept,
        status: 'Cleared',
        remarks: `Verified by ${user?.fullName || user?.role}`,
      });
      notify('success', `${dept} clearance marked Cleared for ${exitItem.studentName}.`);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not update clearance');
    }
  }

  async function handleTcPrincipalApprove(exitItem) {
    try {
      await api.principalDecisionTransfer(exitItem._id, {
        decision: 'Approved',
        remarks: 'Authorized for statutory TC generation',
      });
      notify('success', `TC approved for ${exitItem.studentName}.`);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Approval requires Principal / Vice Principal / Super Admin');
    }
  }

  async function handleTcIssue(exitItem) {
    try {
      const res = await api.issueTransferTc(exitItem._id, {
        conduct: 'Excellent',
      });
      const updated = res?.data?.record || res?.record;
      notify('success', `Transfer Certificate ${updated?.transferCertificate?.tcNumber || ''} generated.`);
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'TC issuance failed');
    }
  }

  async function handleVerifyDoc(docId, nextStatus) {
    try {
      await api.verifyStudentDocument(docId, nextStatus, `Reviewed by ${user?.fullName || user?.role}`);
      notify('success', `Document marked as ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Document verification update failed');
    }
  }

  async function handleUploadDoc(e) {
    e.preventDefault();
    try {
      await api.uploadStudentDocument(docForm.studentId, docForm);
      setDocUploadOpen(false);
      notify('success', 'Student document uploaded cleanly.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Upload failed');
    }
  }

  async function handleTogglePolicyField(policy, field) {
    try {
      await api.updateCertificatePermission(policy.certificateType, {
        [field]: !policy[field],
      });
      notify('success', `Updated issuance policy for ${policy.certificateType}.`);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Permission change rejected');
    }
  }

  async function handleToggleUserGrant(policy, targetUserId) {
    const current = (policy.authorizedUsers || []).map((u) => String(u?._id || u));
    const exists = current.includes(String(targetUserId));
    const next = exists ? current.filter((x) => x !== String(targetUserId)) : [...current, String(targetUserId)];
    try {
      await api.updateCertificatePermission(policy.certificateType, {
        authorizedUsers: next,
      });
      notify('success', `Updated explicit staff grant for ${policy.certificateType}.`);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Permission change rejected');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-900">Certificates &amp; Documents Control Desk</h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isSignatory ? 'Authorized Senior Signatory' : 'Sub Admin Desk (Permission-Controlled)'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Bonafide, Study, Transfer &amp; Merit certificates, document verification, certificate generation, issuance history &amp; explicit permission controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setCertForm({
                studentId: '',
                certificateType: 'BONAFIDE',
                purpose: '',
                meritTitle: '',
                meritCategory: 'Academic Excellence',
                achievementDate: new Date().toISOString().slice(0, 10),
                conductRemarks: 'Good & Satisfactory',
                issueImmediately: canIssueType('BONAFIDE'),
              });
              setCreateCertOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition"
          >
            <Plus className="w-4 h-4" />
            New Certificate Request
          </button>

          <button
            onClick={() => {
              setCertForm({
                studentId: '',
                certificateType: 'MERIT',
                purpose: 'Annual Academic & Co-Curricular Recognition',
                meritTitle: '',
                meritCategory: 'Academic Excellence',
                achievementDate: new Date().toISOString().slice(0, 10),
                conductRemarks: 'Exemplary Merit',
                issueImmediately: canIssueType('MERIT'),
              });
              setCreateCertOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-amber-600 text-white hover:bg-amber-700 transition"
          >
            <Award className="w-4 h-4" />
            Issue Merit Certificate
          </button>

          <button
            onClick={() => setTcModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition"
          >
            <FileText className="w-4 h-4" />
            Request TC
          </button>

          <button
            onClick={() => setDocUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
          >
            <Upload className="w-4 h-4" />
            Upload Document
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

      {/* Feedback alert */}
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

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Pending Approval</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{certStats.pendingApproval || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Bonafide / Study / Merit</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Issued Certificates</span>
            <BadgeCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5">{certStats.issued || 0}</div>
          <p className="text-xs text-slate-500 mt-1">{certStats.meritIssued || 0} Merit honors</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>TC Requests</span>
            <FileText className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{filteredTransfers.length}</div>
          <p className="text-xs text-slate-500 mt-1">Statutory exit pipeline</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Docs Pending Check</span>
            <FileCheck2 className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1.5">
            {documents.filter((d) => d.status === 'Pending Verification').length}
          </div>
          <p className="text-xs text-slate-500 mt-1">{documents.length} total documents</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Permission Policies</span>
            <KeyRound className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{policies.length}</div>
          <p className="text-xs text-slate-500 mt-1">
            {isSignatory ? 'Editable by your role' : 'Locked to Principal/Admin'}
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'requests', label: 'Bonafide, Study & Merit Requests', icon: FilePlus2 },
          { key: 'transfers', label: `Transfer Certificates (${filteredTransfers.length})`, icon: FileText },
          { key: 'documents', label: `Document Verification (${documents.length})`, icon: FileCheck2 },
          { key: 'history', label: `Issuance History (${certificates.filter((c) => ['ISSUED', 'REVOKED'].includes(c.status)).length})`, icon: History },
          { key: 'permissions', label: 'Issuance Permissions', icon: KeyRound },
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

      {/* Shared Search & Filter Bar */}
      {subTab !== 'permissions' && (
        <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, admission no, request/cert number..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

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

          {['requests', 'history'].includes(subTab) && (
            <>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Certificate Types</option>
                <option value="BONAFIDE">Bonafide Certificate</option>
                <option value="STUDY">Study Certificate</option>
                <option value="MERIT">Merit Certificate</option>
                <option value="CONDUCT">Conduct Certificate</option>
              </select>

              {subTab === 'requests' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING_APPROVAL">Pending Approval</option>
                  <option value="APPROVED">Approved (Ready to Issue)</option>
                  <option value="ISSUED">Issued</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="REVOKED">Revoked</option>
                </select>
              )}
            </>
          )}

          {subTab === 'documents' && (
            <select
              value={docStatusFilter}
              onChange={(e) => setDocStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">All Verification Statuses</option>
              <option value="Pending Verification">Pending Verification</option>
              <option value="Verified">Verified</option>
              <option value="Rejected or Invalid">Rejected or Invalid</option>
              <option value="Replacement Requested">Replacement Requested</option>
            </select>
          )}
        </div>
      )}

      {/* TAB 1 & TAB 4: BONAFIDE, STUDY, MERIT REQUESTS & ISSUANCE HISTORY */}
      {['requests', 'history'].includes(subTab) && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              {subTab === 'history'
                ? `Issued & Revoked Certificates Archive (${filteredCertificates.length})`
                : `Certificate Requests Queue (${filteredCertificates.length})`}
            </h3>
            <span className="text-xs text-slate-500">
              Generation enforces explicit Issuance Permission policy per certificate type
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Request / Cert No</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Purpose / Merit Title</th>
                  <th className="px-4 py-3 font-semibold">Requested / Issued By</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCertificates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No certificate records match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredCertificates.map((c) => {
                    const allowedToIssue = canIssueType(c.certificateType);
                    return (
                      <tr key={c._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-slate-900">
                            {c.certificateNumber || c.requestId}
                          </div>
                          {c.certificateNumber && (
                            <div className="text-[11px] text-slate-400">{c.requestId}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[11px]">
                            {c.certificateType === 'MERIT' && <Award className="w-3 h-3 text-amber-600" />}
                            {CERT_LABELS[c.certificateType] || c.certificateType}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{c.studentName}</div>
                          <div className="text-[11px] text-slate-500">
                            {c.admissionNo} • {formatClassLabel(c.class)}-{c.section}
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="text-slate-800">{c.meritTitle || c.purpose}</div>
                          {c.digitalSignatureHash && (
                            <div className="text-[10px] font-mono text-emerald-700 mt-0.5">
                              {c.digitalSignatureHash}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>Req: {c.requestedByName || '—'}</div>
                          {c.issuedByName && (
                            <div className="text-[11px] text-emerald-700">
                              Issued: {c.issuedByName} ({fmtDate(c.issuedAt)})
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${CERT_STATUS_STYLE[c.status] || 'bg-slate-50'}`}>
                            {c.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                          {['PENDING_APPROVAL', 'RETURNED_FOR_CORRECTION', 'FORWARDED_TO_PRINCIPAL'].includes(c.status) && isSignatory && (
                            <>
                              <button
                                onClick={() => handleReview(c._id, 'APPROVED')}
                                className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await api.processApprovalCentreAction('CERTIFICATE', c._id, {
                                      action: 'FORWARD_TO_PRINCIPAL',
                                      remarks: 'Forwarded to Principal for final signatory clearance',
                                    });
                                    notify('success', `Certificate ${c.requestId} forwarded to Principal.`);
                                    await loadAll();
                                  } catch (err) {
                                    notify('error', err?.message || 'Unable to forward certificate');
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg border border-purple-200 bg-purple-50 text-purple-700 text-[11px] font-semibold hover:bg-purple-100"
                              >
                                Forward to Principal
                              </button>
                              <button
                                onClick={() => handleReview(c._id, 'REJECTED')}
                                className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-semibold hover:bg-rose-100"
                              >
                                Reject
                              </button>
                            </>
                          )}

                          {['PENDING_APPROVAL', 'APPROVED'].includes(c.status) && (
                            allowedToIssue ? (
                              <button
                                onClick={() => handleIssue(c)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                              >
                                Generate &amp; Issue
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200">
                                <Lock className="w-3 h-3" />
                                Signatory Lock
                              </span>
                            )
                          )}

                          {c.status === 'ISSUED' && (
                            <>
                              <button
                                onClick={() => setPreviewCert(c)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-[11px] font-semibold hover:bg-indigo-100"
                              >
                                <Printer className="w-3 h-3" />
                                Print / View
                              </button>
                              {isSignatory && (
                                <button
                                  onClick={() => {
                                    setRevokeTarget(c);
                                    setRevokeReason('');
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-medium hover:bg-rose-50"
                                >
                                  Revoke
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

      {/* TAB 2: TRANSFER CERTIFICATE REQUESTS */}
      {subTab === 'transfers' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                Transfer Certificate (TC) Requests &amp; Clearances
              </h3>
              <p className="text-xs text-slate-500">
                Sub Admin verifies Accounts/Library clearances; Final TC Approval &amp; Issuance require Principal / Vice Principal / Super Admin
              </p>
            </div>
            <button
              onClick={() => setTcModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              + Initiate TC Request
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {filteredTransfers.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                No active Transfer Certificate requests found.
              </div>
            ) : (
              filteredTransfers.map((ex) => {
                const depts = ex.departmentClearances || {};
                const tcNo = ex.transferCertificate?.tcNumber;
                return (
                  <div key={ex._id} className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/70">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{ex.studentName}</span>
                        <span className="font-mono text-xs text-slate-500">{ex.admissionNo}</span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-medium">
                          {formatClassLabel(ex.class)}-{ex.section || 'A'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
                          {ex.status}
                        </span>
                        {tcNo && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-[11px] font-semibold">
                            TC: {tcNo}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        Req ID: {ex.exitRequestId} • Reason: {ex.reason || ex.reasonCategory} {ex.detailedExplanation ? `— ${ex.detailedExplanation}` : ''}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {['accounts', 'library', 'academic'].map((deptKey) => {
                          const dep = depts[deptKey] || {};
                          const cleared = dep.status === 'Cleared' || dep.status === 'Waiver Approved';
                          return (
                            <button
                              key={deptKey}
                              disabled={cleared}
                              onClick={() => handleClearanceUpdate(ex, deptKey)}
                              className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium transition ${
                                cleared
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {deptKey.toUpperCase()}: {cleared ? 'Cleared' : 'Mark Cleared'}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isSignatory ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                          <Lock className="w-3.5 h-3.5" />
                          TC Approval Locked to Signatory
                        </span>
                      ) : (
                        <>
                          {ex.approval?.principalDecision !== 'Approved' && (
                            <button
                              onClick={() => handleTcPrincipalApprove(ex)}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                            >
                              Approve TC
                            </button>
                          )}
                          {!tcNo && ex.approval?.principalDecision === 'Approved' && (
                            <button
                              onClick={() => handleTcIssue(ex)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                            >
                              Generate &amp; Issue TC
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DOCUMENT VERIFICATION */}
      {subTab === 'documents' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Student Document Verification Ledger ({filteredDocuments.length})
            </h3>
            <button
              onClick={() => setDocUploadOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
            >
              + Upload Document
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Document</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Doc No / Source</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Verified By</th>
                  <th className="px-4 py-3 font-semibold text-right">Verify Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDocuments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No student documents found.
                    </td>
                  </tr>
                ) : (
                  filteredDocuments.map((doc) => (
                    <tr key={doc._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{doc.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {doc.docType} • {doc.category}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{doc.studentName || 'Student'}</div>
                        <div className="text-[11px] text-slate-500">
                          {doc.admissionNo} {doc.class ? `• ${formatClassLabel(doc.class)}-${doc.section || 'A'}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="font-mono">{doc.docNumber || '—'}</div>
                        <div className="text-[11px] text-slate-400">{doc.docSource}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${CERT_STATUS_STYLE[doc.status] || 'bg-slate-50'}`}>
                          {doc.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>{doc.verifiedBy || 'Awaiting Review'}</div>
                        {doc.verificationDate && (
                          <div className="text-[11px] text-slate-400">{fmtDate(doc.verificationDate)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        {doc.status !== 'Verified' && (
                          <button
                            onClick={() => handleVerifyDoc(doc._id, 'Verified')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                          >
                            Verify
                          </button>
                        )}
                        <button
                          onClick={() => handleVerifyDoc(doc._id, 'Replacement Requested')}
                          className="px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-medium hover:bg-amber-100"
                        >
                          Request Re-upload
                        </button>
                        <button
                          onClick={() => handleVerifyDoc(doc._id, 'Rejected or Invalid')}
                          className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-medium hover:bg-rose-50"
                        >
                          Reject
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

      {/* TAB 5: EXPLICIT ISSUANCE PERMISSIONS */}
      {subTab === 'permissions' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-900">
            <KeyRound className="w-4 h-4 text-indigo-700 mt-0.5 shrink-0" />
            <div>
              <strong>Explicit Issuance Permission Governance:</strong> Only Senior Signatory Authorities (Principal, Vice Principal, Super Admin, Platform Admin) can alter who is permitted to generate &amp; issue certificates. Statutory Transfer Certificates remain strictly non-delegable.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {policies.map((pol) => {
              const isTc = pol.certificateType === 'TRANSFER';
              return (
                <div key={pol.certificateType} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {CERT_LABELS[pol.certificateType] || pol.certificateType}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{pol.notes}</p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        isTc
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : pol.allowDirectGenerationBySubAdmin
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {isTc
                        ? 'Senior Signatory Only'
                        : pol.allowDirectGenerationBySubAdmin
                        ? 'Sub Admin Enabled'
                        : 'Approval Gated'}
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="font-medium text-slate-700">
                        Allow Sub Admin / Office Roles to Generate Directly
                      </span>
                      <input
                        type="checkbox"
                        disabled={!isSignatory || isTc}
                        checked={Boolean(pol.allowDirectGenerationBySubAdmin)}
                        onChange={() => handleTogglePolicyField(pol, 'allowDirectGenerationBySubAdmin')}
                        className="h-4 w-4"
                      />
                    </label>

                    <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="font-medium text-slate-700">
                        Require Principal Approval Before Non-Signatory Issuance
                      </span>
                      <input
                        type="checkbox"
                        disabled={!isSignatory || isTc}
                        checked={Boolean(pol.requireHigherApprovalBeforeIssue)}
                        onChange={() => handleTogglePolicyField(pol, 'requireHigherApprovalBeforeIssue')}
                        className="h-4 w-4"
                      />
                    </label>
                  </div>

                  {!isTc && (
                    <div>
                      <div className="text-[11px] font-semibold text-slate-600 mb-2">
                        Explicitly Authorized Staff Users ({(pol.authorizedUsers || []).length})
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {staffUsers
                          .filter((u) => ['OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'].includes(u.role))
                          .map((u) => {
                            const active = (pol.authorizedUsers || []).some(
                              (au) => String(au?._id || au) === String(u._id)
                            );
                            return (
                              <button
                                key={u._id}
                                type="button"
                                disabled={!isSignatory}
                                onClick={() => handleToggleUserGrant(pol, u._id)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition ${
                                  active
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                } ${!isSignatory ? 'opacity-70 cursor-not-allowed' : ''}`}
                              >
                                {u.fullName || u.username} ({u.role})
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL: CREATE BONAFIDE / STUDY / MERIT / CONDUCT CERTIFICATE */}
      <BottomSheetModal
        open={createCertOpen}
        onClose={() => setCreateCertOpen(false)}
        title="New Certificate Request / Generation"
      >
        <form onSubmit={handleCreateCertificate} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Certificate Type *</label>
              <select
                value={certForm.certificateType}
                onChange={(e) =>
                  setCertForm((f) => ({
                    ...f,
                    certificateType: e.target.value,
                    issueImmediately: canIssueType(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="BONAFIDE">Bonafide Certificate</option>
                <option value="STUDY">Study Certificate</option>
                <option value="MERIT">Merit Certificate</option>
                <option value="CONDUCT">Conduct &amp; Character Certificate</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student *</label>
              <select
                required
                value={certForm.studentId}
                onChange={(e) => setCertForm((f) => ({ ...f, studentId: e.target.value }))}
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

          {certForm.certificateType === 'MERIT' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Merit Honor / Award Title *</label>
                <input
                  type="text"
                  required
                  value={certForm.meritTitle}
                  onChange={(e) => setCertForm((f) => ({ ...f, meritTitle: e.target.value }))}
                  placeholder="e.g. First Rank — Science Olympiad"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <input
                  type="text"
                  value={certForm.meritCategory}
                  onChange={(e) => setCertForm((f) => ({ ...f, meritCategory: e.target.value }))}
                  placeholder="Academic / Sports / Attendance"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Purpose / Citation Details *</label>
            <input
              type="text"
              required
              value={certForm.purpose}
              onChange={(e) => setCertForm((f) => ({ ...f, purpose: e.target.value }))}
              placeholder="e.g. Scholarship verification, Passport application, Academic excellence..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          {canIssueType(certForm.certificateType) ? (
            <label className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
              <input
                type="checkbox"
                checked={certForm.issueImmediately}
                onChange={(e) => setCertForm((f) => ({ ...f, issueImmediately: e.target.checked }))}
              />
              <span className="font-medium">Generate &amp; Issue Certificate immediately upon saving</span>
            </label>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
              Your role is authorized to log this request. Generation requires Principal approval or an explicit Issuance Permission grant.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateCertOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              {certForm.issueImmediately && canIssueType(certForm.certificateType)
                ? 'Generate & Issue Certificate'
                : 'Submit Certificate Request'}
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: INITIATE TRANSFER CERTIFICATE */}
      <BottomSheetModal
        open={tcModalOpen}
        onClose={() => setTcModalOpen(false)}
        title="Initiate Transfer Certificate (TC) Request"
      >
        <form onSubmit={handleCreateTc} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Student *</label>
            <select
              required
              value={tcForm.admissionNo}
              onChange={(e) => setTcForm((f) => ({ ...f, admissionNo: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="">Select Student</option>
              {students.map((s) => (
                <option key={s._id} value={s.admissionNo}>
                  {s.fullName} ({s.admissionNo}) — {formatClassLabel(s.class)}-{s.section}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reason Category</label>
              <select
                value={tcForm.reason}
                onChange={(e) => setTcForm((f) => ({ ...f, reason: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="Parent Relocation">Parent Relocation</option>
                <option value="Higher Studies">Higher Studies</option>
                <option value="Course Completion">Course Completion</option>
                <option value="Personal Reason">Personal Reason</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Proposed Last Date</label>
              <input
                type="date"
                value={tcForm.proposedLastDate}
                onChange={(e) => setTcForm((f) => ({ ...f, proposedLastDate: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Details / Remarks</label>
            <input
              type="text"
              value={tcForm.detailedExplanation}
              onChange={(e) => setTcForm((f) => ({ ...f, detailedExplanation: e.target.value }))}
              placeholder="Reason documented by parent..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTcModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Submit TC Request
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: UPLOAD STUDENT DOCUMENT */}
      <BottomSheetModal
        open={docUploadOpen}
        onClose={() => setDocUploadOpen(false)}
        title="Upload Student Document for Verification"
      >
        <form onSubmit={handleUploadDoc} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Student *</label>
            <select
              required
              value={docForm.studentId}
              onChange={(e) => setDocForm((f) => ({ ...f, studentId: e.target.value }))}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Document Type *</label>
              <select
                value={docForm.docType}
                onChange={(e) => setDocForm((f) => ({ ...f, docType: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="Birth Certificate">Birth Certificate</option>
                <option value="Previous TC">Previous School TC</option>
                <option value="Aadhaar / ID Proof">Aadhaar / ID Proof</option>
                <option value="Caste / Community Certificate">Caste / Community Certificate</option>
                <option value="Income Certificate">Income Certificate</option>
                <option value="Medical Fitness Record">Medical Fitness Record</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Document Number</label>
              <input
                type="text"
                value={docForm.docNumber}
                onChange={(e) => setDocForm((f) => ({ ...f, docNumber: e.target.value }))}
                placeholder="e.g. BC-2026-9910"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Document Title *</label>
            <input
              type="text"
              required
              value={docForm.title}
              onChange={(e) => setDocForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Municipal Birth Certificate (Original Verified)"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDocUploadOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
              Save Document Record
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: OFFICIAL CERTIFICATE PRINT / PREVIEW */}
      <BottomSheetModal
        open={Boolean(previewCert)}
        onClose={() => setPreviewCert(null)}
        title={`Official Certificate — ${previewCert?.certificateNumber || ''}`}
      >
        {previewCert && (
          <div className="space-y-4 text-xs">
            <div className="border-2 border-slate-800 rounded-2xl p-6 bg-white space-y-5">
              <div className="text-center border-b border-slate-200 pb-4">
                <div className="text-lg font-bold tracking-wide text-slate-900">
                  SRI VIDYA E.M HIGH SCHOOL
                </div>
                <div className="text-[11px] text-slate-500">
                  Kothapet, Hyderabad • Recognized by State Board of Education
                </div>
                <div className="mt-3 inline-block px-4 py-1 rounded-full bg-slate-900 text-white font-semibold tracking-wider uppercase text-xs">
                  {CERT_LABELS[previewCert.certificateType] || previewCert.certificateType}
                </div>
              </div>

              <div className="flex justify-between font-mono text-[11px] text-slate-600">
                <span>Serial No: <strong>{previewCert.certificateNumber}</strong></span>
                <span>Issue Date: <strong>{fmtDate(previewCert.issuedAt || previewCert.createdAt)}</strong></span>
              </div>

              <div className="text-sm leading-relaxed text-slate-800">
                {previewCert.certificateType === 'MERIT' ? (
                  <p>
                    This Certificate of Merit is proudly awarded to{' '}
                    <strong>{previewCert.studentName}</strong> (Admission No:{' '}
                    <strong>{previewCert.admissionNo}</strong>), student of{' '}
                    <strong>
                      {formatClassLabel(previewCert.class)} - Section {previewCert.section}
                    </strong>{' '}
                    for achieving <strong>{previewCert.meritTitle || previewCert.purpose}</strong> during
                    Academic Year <strong>{previewCert.academicYear}</strong>.
                  </p>
                ) : previewCert.certificateType === 'STUDY' ? (
                  <p>
                    This is to certify that <strong>{previewCert.studentName}</strong> (Admission No:{' '}
                    <strong>{previewCert.admissionNo}</strong>) is/was a bonafide student of this institution
                    studying in <strong>{formatClassLabel(previewCert.class)} - {previewCert.section}</strong>{' '}
                    during the Academic Year <strong>{previewCert.academicYear}</strong>. Their character and conduct
                    are recorded as <strong>{previewCert.conductRemarks || 'Good & Satisfactory'}</strong>.
                  </p>
                ) : (
                  <p>
                    This is to certify that <strong>{previewCert.studentName}</strong> (Admission No:{' '}
                    <strong>{previewCert.admissionNo}</strong>) is a bonafide student on the active rolls of this
                    school studying in{' '}
                    <strong>
                      {formatClassLabel(previewCert.class)} - Section {previewCert.section}
                    </strong>{' '}
                    for Academic Year <strong>{previewCert.academicYear}</strong>. Issued for:{' '}
                    <strong>{previewCert.purpose}</strong>.
                  </p>
                )}
              </div>

              <div className="border-t border-slate-200 pt-4 flex items-end justify-between">
                <div>
                  <div className="text-[10px] font-mono text-slate-400">
                    Digital Verification Hash: {previewCert.digitalSignatureHash}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1">
                    Issued By: {previewCert.issuedByName} ({previewCert.issuedByRole})
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-slate-900">{previewCert.approvedByName || previewCert.issuedByName}</div>
                  <div className="text-[11px] text-slate-500">Authorized Signatory &amp; School Seal</div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewCert(null)}
                className="px-4 py-2 rounded-xl border border-slate-200"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Official Copy
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* MODAL: REVOKE CERTIFICATE */}
      <BottomSheetModal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={`Revoke Certificate — ${revokeTarget?.certificateNumber || ''}`}
      >
        <form onSubmit={handleRevokeSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Revocation Reason *</label>
            <textarea
              required
              rows={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Document official reason for revoking this certificate..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRevokeTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold">
              Confirm Revoke
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
