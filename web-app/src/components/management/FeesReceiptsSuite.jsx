import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  BadgeCheck,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  Filter,
  Layers,
  Lock,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, formatCurrencyInr, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS } from '../../data/schoolData';

const HIGHER_APPROVAL_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
]);

const PAYMENT_METHOD_OPTIONS = [
  { value: 'CASH', label: 'Cash (Counter)' },
  { value: 'UPI', label: 'UPI / QR' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer / NEFT / IMPS' },
  { value: 'CARD', label: 'Debit / Credit Card' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'DEMAND_DRAFT', label: 'Demand Draft' },
];

const FREQUENCY_OPTIONS = ['ANNUAL', 'TERM', 'MONTHLY', 'ONE_TIME'];

const STATUS_BADGE = {
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Partial: 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-rose-50 text-rose-700 border-rose-200',
  Overdue: 'bg-rose-100 text-rose-800 border-rose-300',
  Waived: 'bg-slate-100 text-slate-600 border-slate-200',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING_VERIFICATION: 'bg-amber-50 text-amber-700 border-amber-200',
  DISPUTED: 'bg-rose-50 text-rose-700 border-rose-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700 border-amber-200',
  FORWARDED_TO_PRINCIPAL: 'bg-purple-50 text-purple-700 border-purple-200',
  RETURNED_FOR_CORRECTION: 'bg-orange-50 text-orange-800 border-orange-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REFUNDED: 'bg-purple-50 text-purple-700 border-purple-200',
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

export default function FeesReceiptsSuite({
  user,
  students = [],
  academicYears = [],
  initialTab = '',
  onReload,
}) {
  const userRoleUpper = String(user?.role || '').toUpperCase();
  const isHigherAuthority = HIGHER_APPROVAL_ROLES.has(userRoleUpper);
  const isSuperPrincipal = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(userRoleUpper);
  const isVpTier = ['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(userRoleUpper);

  const [subTab, setSubTab] = useState(initialTab || (isVpTier ? 'approvals' : 'ledgers'));
  // 'ledgers' | 'pending' | 'payments' | 'structures' | 'reports' | 'approvals'

  useEffect(() => {
    if (initialTab) {
      setSubTab(initialTab);
    }
  }, [initialTab]);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [yearFilter, setYearFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Payment filters
  const [payMethodFilter, setPayMethodFilter] = useState('ALL');
  const [payVerifyFilter, setPayVerifyFilter] = useState('ALL');
  const [payStatusFilter, setPayStatusFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Server data
  const [overview, setOverview] = useState(null);
  const [structures, setStructures] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pendingData, setPendingData] = useState({ records: [], totalPendingAmount: 0 });
  const [payments, setPayments] = useState([]);
  const [reportData, setReportData] = useState(null);
  const [approvalsData, setApprovalsData] = useState({ requests: [], pendingCount: 0 });

  // Modals
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    studentId: '',
    feeStructureId: '',
    totalAmount: '',
    concessionAmount: '0',
    academicYear: '',
    term: 'Annual',
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    feeId: '',
    studentId: '',
    studentName: '',
    admissionNo: '',
    maxDue: 0,
    amount: '',
    paymentMethod: 'CASH',
    transactionRef: '',
    remarks: '',
  });

  const [receiptModal, setReceiptModal] = useState(null);

  const [structureModalOpen, setStructureModalOpen] = useState(false);
  const [editingStructure, setEditingStructure] = useState(null);
  const [structureForm, setStructureForm] = useState({
    name: '',
    class: '10',
    academicYear: '',
    term: 'Annual',
    tuitionFee: '0',
    transportFee: '0',
    labFee: '0',
    computerFee: '0',
    libraryFee: '0',
    examinationFee: '0',
    extracurricularFee: '0',
    admissionFee: '0',
    dueDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
    description: '',
    reason: '',
  });

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({
    code: '',
    name: '',
    frequency: 'ANNUAL',
    defaultAmount: '',
    isRefundable: false,
    description: '',
    status: 'ACTIVE',
  });

  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [approvalForm, setApprovalForm] = useState({
    requestType: 'FINANCIAL_ADJUSTMENT',
    studentId: '',
    feeId: '',
    paymentId: '',
    adjustmentType: 'CONCESSION',
    amount: '',
    reason: '',
  });

  const [verifyModal, setVerifyModal] = useState(null);
  const [verifyStatus, setVerifyStatus] = useState('VERIFIED');
  const [verifyRemarks, setVerifyRemarks] = useState('');

  const [reviewModal, setReviewModal] = useState(null);
  const [reviewRemarks, setReviewRemarks] = useState('');

  const defaultAcademicYear = useMemo(() => {
    const active = (academicYears || []).find((y) => y.isCurrent);
    return active?.name || overview?.academicYear || '2026-2027';
  }, [academicYears, overview?.academicYear]);

  function notify(type, text) {
    setFeedback({ type, text });
    if (text) {
      setTimeout(() => setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev)), 5000);
    }
  }

  async function loadAllData() {
    setLoading(true);
    try {
      const yearParam = yearFilter !== 'ALL' ? yearFilter : '';
      const [ovRes, stRes, catRes, pendRes, payRes, repRes, appRes] = await Promise.all([
        api.getFeeOverview(yearParam).catch(() => null),
        api.getFeeStructures().catch(() => null),
        api.getFeeCategories().catch(() => null),
        api.getPendingFees('limit=200').catch(() => null),
        api.getPaymentHistory({
          paymentMethod: payMethodFilter,
          verificationStatus: payVerifyFilter,
          status: payStatusFilter,
          fromDate,
          toDate,
          limit: 150,
        }).catch(() => null),
        api.getFeeCollectionReport({
          academicYear: yearFilter,
          className: classFilter !== 'ALL' ? normalizeClassForApi(classFilter) : '',
          fromDate,
          toDate,
        }).catch(() => null),
        api.getFeeApprovalRequests().catch(() => null),
      ]);

      if (ovRes?.data || ovRes) setOverview(ovRes?.data || ovRes);
      if (stRes) setStructures(stRes?.data?.structures || stRes?.structures || []);
      if (catRes) setCategories(catRes?.data?.categories || catRes?.categories || []);
      if (pendRes) {
        const pd = pendRes?.data || pendRes;
        setPendingData({
          records: pd?.records || [],
          totalPendingAmount: pd?.totalPendingAmount || 0,
          totalPendingRecords: pd?.totalPendingRecords || 0,
        });
      }
      if (payRes) {
        setPayments(payRes?.data?.payments || payRes?.payments || []);
      }
      if (repRes) setReportData(repRes?.data || repRes);
      if (appRes) {
        const ad = appRes?.data || appRes;
        setApprovalsData({
          requests: ad?.requests || [],
          pendingCount: ad?.pendingCount || 0,
        });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllData();
  }, [yearFilter, classFilter, payMethodFilter, payVerifyFilter, payStatusFilter, fromDate, toDate]);

  // Filtered student fee ledgers
  const ledgers = useMemo(() => {
    const list = overview?.feeLedgers || [];
    const q = search.trim().toLowerCase();
    return list.filter((row) => {
      if (yearFilter !== 'ALL' && row.academicYear !== yearFilter) return false;
      if (classFilter !== 'ALL' && normalizeClassForApi(row.class) !== normalizeClassForApi(classFilter)) return false;
      if (sectionFilter !== 'ALL' && String(row.section || '').toUpperCase() !== sectionFilter) return false;
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (q) {
        const hay = `${row.studentName || ''} ${row.admissionNo || ''} ${row.term || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview?.feeLedgers, yearFilter, classFilter, sectionFilter, statusFilter, search]);

  const filteredPending = useMemo(() => {
    const list = pendingData?.records || [];
    const q = search.trim().toLowerCase();
    return list.filter((r) => {
      const stu = r.student || {};
      if (yearFilter !== 'ALL' && r.academicYear !== yearFilter) return false;
      if (classFilter !== 'ALL' && normalizeClassForApi(stu.class) !== normalizeClassForApi(classFilter)) return false;
      if (sectionFilter !== 'ALL' && String(stu.section || '').toUpperCase() !== sectionFilter) return false;
      if (q) {
        const hay = `${stu.fullName || ''} ${stu.admissionNo || ''} ${r.term || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pendingData?.records, yearFilter, classFilter, sectionFilter, search]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (payments || []).filter((p) => {
      const stu = p.student || {};
      if (classFilter !== 'ALL' && stu.class && normalizeClassForApi(stu.class) !== normalizeClassForApi(classFilter)) {
        return false;
      }
      if (q) {
        const hay = `${stu.fullName || ''} ${stu.admissionNo || ''} ${p.receiptNumber || ''} ${p.paymentId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, classFilter, search]);

  // Helpers to open modals
  function openPaymentModalForLedger(row) {
    setPaymentForm({
      feeId: row.feeId || row._id || '',
      studentId: row.studentId || row.student?._id || '',
      studentName: row.studentName || row.student?.fullName || 'Student',
      admissionNo: row.admissionNo || row.student?.admissionNo || '',
      maxDue: Number(row.dueAmount ?? row.pendingAmount ?? 0),
      amount: String(row.dueAmount ?? row.pendingAmount ?? ''),
      paymentMethod: 'CASH',
      transactionRef: '',
      remarks: '',
    });
    setPaymentModalOpen(true);
  }

  function openApprovalForLedger(row, type = 'FINANCIAL_ADJUSTMENT') {
    setApprovalForm({
      requestType: type,
      studentId: row.studentId || row.student?._id || '',
      feeId: row.feeId || row._id || '',
      paymentId: '',
      adjustmentType: type === 'REFUND' ? 'REFUND' : 'CONCESSION',
      amount: type === 'REFUND' ? String(row.paidAmount || '') : '',
      reason: '',
    });
    setApprovalModalOpen(true);
  }

  function openCreateStructure() {
    setEditingStructure(null);
    setStructureForm({
      name: '',
      class: '10',
      academicYear: defaultAcademicYear,
      term: 'Annual',
      tuitionFee: '0',
      transportFee: '0',
      labFee: '0',
      computerFee: '0',
      libraryFee: '0',
      examinationFee: '0',
      extracurricularFee: '0',
      admissionFee: '0',
      dueDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
      description: '',
      reason: '',
    });
    setStructureModalOpen(true);
  }

  function openEditStructure(fs) {
    setEditingStructure(fs);
    setStructureForm({
      name: fs.name || '',
      class: fs.class || '10',
      academicYear: fs.academicYear || defaultAcademicYear,
      term: fs.term || 'Annual',
      tuitionFee: String(fs.tuitionFee || 0),
      transportFee: String(fs.transportFee || 0),
      labFee: String(fs.labFee || 0),
      computerFee: String(fs.computerFee || 0),
      libraryFee: String(fs.libraryFee || 0),
      examinationFee: String(fs.examinationFee || 0),
      extracurricularFee: String(fs.extracurricularFee || 0),
      admissionFee: String(fs.admissionFee || 0),
      dueDate: fs.dueDate ? new Date(fs.dueDate).toISOString().slice(0, 10) : '',
      description: fs.description || '',
      reason: '',
    });
    setStructureModalOpen(true);
  }

  function openCategoryModal(cat = null) {
    setEditingCategory(cat);
    setCategoryForm(
      cat
        ? {
            code: cat.code || '',
            name: cat.name || '',
            frequency: cat.frequency || 'ANNUAL',
            defaultAmount: String(cat.defaultAmount || 0),
            isRefundable: Boolean(cat.isRefundable),
            description: cat.description || '',
            status: cat.status || 'ACTIVE',
          }
        : {
            code: '',
            name: '',
            frequency: 'ANNUAL',
            defaultAmount: '',
            isRefundable: false,
            description: '',
            status: 'ACTIVE',
          }
    );
    setCategoryModalOpen(true);
  }

  // Submissions
  async function handleAssignSubmit(e) {
    e.preventDefault();
    try {
      const payload = {
        studentId: assignForm.studentId,
        academicYear: assignForm.academicYear || defaultAcademicYear,
        term: assignForm.term || 'Annual',
        dueDate: assignForm.dueDate,
        concessionAmount: Number(assignForm.concessionAmount) || 0,
      };
      if (assignForm.feeStructureId) {
        payload.feeStructureId = assignForm.feeStructureId;
      } else {
        payload.totalAmount = Number(assignForm.totalAmount);
      }
      await api.assignStudentFee(payload);
      setAssignModalOpen(false);
      notify('success', 'Student fee ledger created successfully.');
      await loadAllData();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Failed to assign fee ledger');
    }
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    try {
      const res = await api.recordFeePayment({
        feeId: paymentForm.feeId || undefined,
        studentId: paymentForm.studentId || paymentForm.admissionNo,
        amount: Number(paymentForm.amount),
        paymentMethod: paymentForm.paymentMethod,
        transactionRef: paymentForm.transactionRef,
        remarks: paymentForm.remarks,
      });
      const data = res?.data || res;
      setPaymentModalOpen(false);
      notify('success', `Payment recorded (${data.receiptNumber}).`);
      if (data?.receipt) {
        setReceiptModal(data.receipt);
      } else if (data?.receiptNumber) {
        const rRes = await api.getFeeReceipt(data.receiptNumber).catch(() => null);
        if (rRes) setReceiptModal(rRes?.data?.receipt || rRes?.data || rRes);
      }
      await loadAllData();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Failed to record payment');
    }
  }

  async function handleViewReceipt(receiptNumber) {
    if (!receiptNumber) return;
    try {
      const res = await api.getFeeReceipt(receiptNumber);
      setReceiptModal(res?.data?.receipt || res?.data || res);
    } catch (err) {
      notify('error', err.message || 'Could not load receipt');
    }
  }

  async function handleStructureSubmit(e) {
    e.preventDefault();
    const numericHeads = {
      tuitionFee: Number(structureForm.tuitionFee) || 0,
      transportFee: Number(structureForm.transportFee) || 0,
      labFee: Number(structureForm.labFee) || 0,
      computerFee: Number(structureForm.computerFee) || 0,
      libraryFee: Number(structureForm.libraryFee) || 0,
      examinationFee: Number(structureForm.examinationFee) || 0,
      extracurricularFee: Number(structureForm.extracurricularFee) || 0,
      admissionFee: Number(structureForm.admissionFee) || 0,
    };
    const totalAmount = Object.values(numericHeads).reduce((a, b) => a + b, 0);

    try {
      if (editingStructure) {
        if (isSuperPrincipal) {
          await api.updateFeeStructure(editingStructure._id, {
            name: structureForm.name,
            description: structureForm.description,
            ...numericHeads,
            totalAmount,
          });
          notify('success', 'Fee structure updated.');
        } else {
          if (!structureForm.reason.trim()) {
            return notify('error', 'Please enter a reason for higher-level approval.');
          }
          await api.createFeeApprovalRequest({
            requestType: 'FEE_STRUCTURE_CHANGE',
            feeStructureId: editingStructure._id,
            amount: totalAmount,
            proposedChanges: {
              name: structureForm.name,
              description: structureForm.description,
              ...numericHeads,
              totalAmount,
            },
            reason: structureForm.reason.trim(),
          });
          notify('success', 'Fee structure modification submitted for Principal/Admin approval.');
        }
      } else {
        await api.createFeeStructure({
          name: structureForm.name,
          class: normalizeClassForApi(structureForm.class),
          academicYear: structureForm.academicYear || defaultAcademicYear,
          term: structureForm.term,
          ...numericHeads,
          totalAmount,
          dueDate: structureForm.dueDate,
          description: structureForm.description,
        });
        notify('success', 'Fee structure created.');
      }
      setStructureModalOpen(false);
      await loadAllData();
    } catch (err) {
      notify('error', err.message || 'Could not save fee structure');
    }
  }

  async function handleCategorySubmit(e) {
    e.preventDefault();
    try {
      const payload = {
        ...categoryForm,
        defaultAmount: Number(categoryForm.defaultAmount) || 0,
      };
      if (editingCategory) {
        await api.updateFeeCategory(editingCategory._id, payload);
        notify('success', 'Fee category updated.');
      } else {
        await api.createFeeCategory(payload);
        notify('success', 'Fee category created.');
      }
      setCategoryModalOpen(false);
      await loadAllData();
    } catch (err) {
      notify('error', err.message || 'Could not save fee category');
    }
  }

  async function handleDeleteCategory(id) {
    if (!window.confirm('Delete this fee category? This action cannot be undone.')) return;
    try {
      await api.deleteFeeCategory(id);
      notify('success', 'Fee category removed.');
      await loadAllData();
    } catch (err) {
      notify('error', err.message || 'Cannot delete fee category');
    }
  }

  async function handleVerifyPaymentSubmit(e) {
    e.preventDefault();
    if (!verifyModal) return;
    try {
      await api.verifyRecordedPayment(verifyModal._id, {
        verificationStatus: verifyStatus,
        remarks: verifyRemarks,
      });
      setVerifyModal(null);
      setVerifyRemarks('');
      notify('success', `Payment marked ${verifyStatus}.`);
      await loadAllData();
    } catch (err) {
      notify('error', err.message || 'Verification failed');
    }
  }

  async function handleApprovalSubmit(e) {
    e.preventDefault();
    try {
      await api.createFeeApprovalRequest({
        ...approvalForm,
        amount: Number(approvalForm.amount) || 0,
      });
      setApprovalModalOpen(false);
      notify('success', 'Financial request submitted for higher-level approval.');
      await loadAllData();
    } catch (err) {
      notify('error', err.message || 'Failed to submit approval request');
    }
  }

  async function handleReviewDecision(decision) {
    if (!reviewModal) return;
    try {
      await api.reviewFeeApprovalRequest(reviewModal._id, {
        decision,
        remarks: reviewRemarks,
      });
      setReviewModal(null);
      setReviewRemarks('');
      notify('success', `Request ${decision.toLowerCase()}.`);
      await loadAllData();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Review failed');
    }
  }

  async function handleSendReminder(rec) {
    const stu = rec.student || rec;
    try {
      await api.sendFeeReminder({
        admissionNo: stu.admissionNo,
        amountFormatted: formatCurrencyInr(rec.dueAmount || rec.pendingAmount),
      });
      notify('success', `Reminder sent for ${stu.fullName} (${stu.admissionNo}).`);
      await loadAllData();
    } catch (err) {
      notify('error', err.message || 'Failed to send reminder');
    }
  }

  function exportReportCsv() {
    const rows = [
      ['Class', 'Ledgers', 'Billed (INR)', 'Concessions (INR)', 'Collected (INR)', 'Outstanding (INR)'],
      ...(reportData?.byClass || []).map((c) => [
        formatClassLabel(c.className),
        c.ledgersCount,
        c.billed,
        c.concessions,
        c.collected,
        c.outstanding,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fee-collection-report-${yearFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const structTotalPreview =
    (Number(structureForm.tuitionFee) || 0) +
    (Number(structureForm.transportFee) || 0) +
    (Number(structureForm.labFee) || 0) +
    (Number(structureForm.computerFee) || 0) +
    (Number(structureForm.libraryFee) || 0) +
    (Number(structureForm.examinationFee) || 0) +
    (Number(structureForm.extracurricularFee) || 0) +
    (Number(structureForm.admissionFee) || 0);

  const summary = reportData?.summary || {
    totalBilled: overview?.totalBilled || 0,
    totalConcessions: overview?.totalConcessions || 0,
    totalCollected: overview?.totalCollected || 0,
    totalOutstanding: overview?.totalOutstanding || 0,
    totalRefunded: 0,
    collectionRate: overview?.collectionPercentage || 0,
    verifiedPaymentsCount: 0,
    pendingVerificationCount: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-900">Fees & Receipts Management</h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isHigherAuthority ? 'Full Approval Authority' : 'Sub Admin Finance Desk'}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Student fee ledgers, class structures, fee categories, payment recording, verification, receipts, reports & governed financial adjustments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setAssignForm((f) => ({ ...f, academicYear: defaultAcademicYear }));
              setAssignModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition"
          >
            <Plus className="w-4 h-4" />
            Assign Student Fee
          </button>
          <button
            onClick={() => {
              setPaymentForm({
                feeId: '',
                studentId: '',
                studentName: '',
                admissionNo: '',
                maxDue: 0,
                amount: '',
                paymentMethod: 'CASH',
                transactionRef: '',
                remarks: '',
              });
              setPaymentModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition"
          >
            <Banknote className="w-4 h-4" />
            Record Payment
          </button>
          <button
            onClick={() => {
              setApprovalForm({
                requestType: 'FINANCIAL_ADJUSTMENT',
                studentId: '',
                feeId: '',
                paymentId: '',
                adjustmentType: 'CONCESSION',
                amount: '',
                reason: '',
              });
              setApprovalModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition"
          >
            <RotateCcw className="w-4 h-4" />
            Request Refund / Adjustment
          </button>
          <button
            onClick={loadAllData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition"
            title="Refresh Fees Data"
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

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Today&apos;s Collection</span>
            <Banknote className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {formatCurrencyInr(overview?.todayCollected || 0)}
          </div>
          <p className="text-xs text-slate-500 mt-1">{overview?.todayReceiptsCount || 0} receipts today</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Collected</span>
            <CheckCircle2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {formatCurrencyInr(summary.totalCollected || 0)}
          </div>
          <p className="text-xs text-indigo-600 font-medium mt-1">{summary.collectionRate || 0}% recovery rate</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Balances</span>
            <Wallet className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1.5">
            {formatCurrencyInr(summary.totalOutstanding || 0)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {overview?.pendingStudentsCount || filteredPending.length} students due
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Verifications Queue</span>
            <BadgeCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {summary.pendingVerificationCount || 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">{summary.verifiedPaymentsCount || 0} verified</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Approval Queue</span>
            <Lock className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {approvalsData.pendingCount || 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">Refunds &amp; adjustments</p>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'ledgers', label: 'Student Fee Records', icon: Wallet },
          { key: 'pending', label: `Pending Balances (${filteredPending.length})`, icon: Clock },
          { key: 'payments', label: `Payment History & Receipts (${filteredPayments.length})`, icon: Receipt },
          { key: 'structures', label: 'Structures & Categories', icon: Layers },
          { key: 'reports', label: 'Collection Reports', icon: FileSpreadsheet },
          {
            key: 'approvals',
            label: `Refunds & Approvals${approvalsData.pendingCount ? ` (${approvalsData.pendingCount})` : ''}`,
            icon: ShieldCheck,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setSubTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Shared Filters Bar */}
      {['ledgers', 'pending', 'payments', 'reports'].includes(subTab) && (
        <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, admission no, receipt no..."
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
            {CLASS_OPTIONS.map((cls) => (
              <option key={cls.value} value={cls.value}>
                {cls.label}
              </option>
            ))}
          </select>

          {['ledgers', 'pending'].includes(subTab) && (
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">All Sections</option>
              {['A', 'B', 'C', 'D'].map((s) => (
                <option key={s} value={s}>
                  Section {s}
                </option>
              ))}
            </select>
          )}

          {subTab === 'ledgers' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">All Statuses</option>
              {['Pending', 'Partial', 'Paid', 'Overdue', 'Waived'].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          )}

          {subTab === 'payments' && (
            <>
              <select
                value={payMethodFilter}
                onChange={(e) => setPayMethodFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Modes</option>
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>

              <select
                value={payVerifyFilter}
                onChange={(e) => setPayVerifyFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Verification</option>
                <option value="PENDING_VERIFICATION">Pending Verification</option>
                <option value="VERIFIED">Verified</option>
                <option value="DISPUTED">Disputed</option>
              </select>

              <select
                value={payStatusFilter}
                onChange={(e) => setPayStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Tx Status</option>
                <option value="SUCCESS">Success (Settled)</option>
                <option value="CREATED">Pending Transaction</option>
                <option value="FAILED">Failed Transaction</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </>
          )}

          {['payments', 'reports'].includes(subTab) && (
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

      {/* TAB 1: STUDENT FEE RECORDS */}
      {subTab === 'ledgers' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Student Fee Ledgers ({ledgers.length})
            </h3>
            <span className="text-xs text-slate-500">
              Adjustments &amp; refunds post-billing require higher-level approval
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Year / Term</th>
                  <th className="px-4 py-3 font-semibold text-right">Billed</th>
                  <th className="px-4 py-3 font-semibold text-right">Concession</th>
                  <th className="px-4 py-3 font-semibold text-right">Paid</th>
                  <th className="px-4 py-3 font-semibold text-right">Due Balance</th>
                  <th className="px-4 py-3 font-semibold">Due Date</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgers.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-slate-400">
                      No student fee ledgers match the selected filters. Click &ldquo;Assign Student Fee&rdquo; to create one.
                    </td>
                  </tr>
                ) : (
                  ledgers.map((row) => (
                    <tr key={row.feeId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{row.studentName}</div>
                        <div className="text-[11px] text-slate-500">{row.admissionNo}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatClassLabel(row.class)}-{row.section}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{row.academicYear}</div>
                        <div className="text-[11px] text-slate-400">{row.term}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800">
                        {formatCurrencyInr(row.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {formatCurrencyInr(row.concessionAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-emerald-700">
                        {formatCurrencyInr(row.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-rose-700">
                        {formatCurrencyInr(row.dueAmount)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{fmtDate(row.dueDate)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[row.status] || 'bg-slate-50 text-slate-700'}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        {row.dueAmount > 0 && (
                          <button
                            onClick={() => openPaymentModalForLedger(row)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                          >
                            Collect
                          </button>
                        )}
                        <button
                          onClick={() => openApprovalForLedger(row, 'FINANCIAL_ADJUSTMENT')}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-medium hover:bg-slate-100"
                          title="Request Concession / Adjustment"
                        >
                          Adjust
                        </button>
                        {row.paidAmount > 0 && (
                          <button
                            onClick={() => openApprovalForLedger(row, 'REFUND')}
                            className="px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-medium hover:bg-amber-100"
                            title="Request Refund"
                          >
                            Refund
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

      {/* TAB 2: PENDING BALANCES */}
      {subTab === 'pending' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Pending Fee Balances ({filteredPending.length})
            </h3>
            <span className="text-xs font-semibold text-rose-700">
              Total Outstanding: {formatCurrencyInr(filteredPending.reduce((s, r) => s + (r.dueAmount || 0), 0))}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Parent Contact</th>
                  <th className="px-4 py-3 font-semibold">Due Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold text-right">Paid</th>
                  <th className="px-4 py-3 font-semibold text-right">Pending Due</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPending.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                      No pending fee balances found!
                    </td>
                  </tr>
                ) : (
                  filteredPending.map((rec) => {
                    const stu = rec.student || {};
                    const isPast = rec.dueDate && new Date(rec.dueDate).getTime() < Date.now();
                    return (
                      <tr key={rec._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{stu.fullName || 'Student'}</div>
                          <div className="text-[11px] text-slate-500">{stu.admissionNo}</div>
                        </td>
                        <td className="px-4 py-3">
                          {formatClassLabel(stu.class)}-{stu.section}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>{stu.parentName || 'Parent'}</div>
                          <div className="text-[11px] text-slate-400">{stu.parentPhone || '—'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={isPast ? 'text-rose-700 font-semibold' : 'text-slate-700'}>
                            {fmtDate(rec.dueDate)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">{formatCurrencyInr(rec.totalAmount)}</td>
                        <td className="px-4 py-3 text-right text-emerald-700">{formatCurrencyInr(rec.paidAmount)}</td>
                        <td className="px-4 py-3 text-right font-bold text-rose-700">
                          {formatCurrencyInr(rec.dueAmount)}
                        </td>
                        <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => openPaymentModalForLedger(rec)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                          >
                            Collect Fee
                          </button>
                          <button
                            onClick={() => handleSendReminder(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-medium hover:bg-slate-100"
                          >
                            <Send className="w-3 h-3" />
                            Remind
                          </button>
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

      {/* TAB 3: PAYMENT HISTORY, VERIFICATION & RECEIPTS */}
      {subTab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Payment History &amp; Verification ({filteredPayments.length})
            </h3>
            <span className="text-xs text-slate-500">
              Verify UPI/Bank/Cheque settlements and print official receipts
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Receipt / Tx Ref</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Mode</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  <th className="px-4 py-3 font-semibold">Tx Status</th>
                  <th className="px-4 py-3 font-semibold">Verification</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                      No payment transactions recorded for the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((p) => {
                    const stu = p.student || {};
                    const vStatus = p.verificationStatus || 'VERIFIED';
                    return (
                      <tr key={p._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-slate-600">{fmtDate(p.paidAt || p.createdAt)}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{p.receiptNumber || '—'}</div>
                          <div className="text-[11px] text-slate-400">{p.paymentId}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{stu.fullName || 'Student'}</div>
                          <div className="text-[11px] text-slate-500">
                            {stu.admissionNo} {stu.class ? `• ${formatClassLabel(stu.class)}-${stu.section}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[11px]">
                            {p.paymentMethod || 'CASH'}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {String(p.paymentChannel || 'ONLINE_GATEWAY').replace(/_/g, ' ')}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatCurrencyInr(p.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[p.status] || 'bg-slate-50'}`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[vStatus] || 'bg-slate-50'}`}>
                            {vStatus.replace('_', ' ')}
                          </span>
                          {p.verifiedByName && (
                            <div className="text-[10px] text-slate-400 mt-0.5">by {p.verifiedByName}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                          {p.receiptNumber && (
                            <button
                              onClick={() => handleViewReceipt(p.receiptNumber)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-[11px] font-semibold hover:bg-indigo-100"
                            >
                              <Receipt className="w-3 h-3" />
                              Receipt
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setVerifyModal(p);
                              setVerifyStatus(vStatus === 'VERIFIED' ? 'DISPUTED' : 'VERIFIED');
                              setVerifyRemarks(p.verificationRemarks || '');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-medium hover:bg-slate-100"
                          >
                            <BadgeCheck className="w-3 h-3" />
                            {vStatus === 'VERIFIED' ? 'Update' : 'Verify'}
                          </button>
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

      {/* TAB 4: FEE STRUCTURES & FEE CATEGORIES */}
      {subTab === 'structures' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Fee Structures (7 cols) */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Class Fee Structures ({structures.length})</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isSuperPrincipal
                    ? 'Direct editing enabled for Super Admin / Principal authority.'
                    : 'Fee structure changes require Super Admin / Principal approval. Request Change to escalate.'}
                </p>
              </div>
              {!isVpTier && (
                <button
                  onClick={openCreateStructure}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Structure
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {structures.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No fee structures configured yet.
                </div>
              ) : (
                structures.map((fs) => (
                  <div key={fs._id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{fs.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-medium">
                          {formatClassLabel(fs.class)}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px]">
                          {fs.academicYear} • {fs.term}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                        {fs.tuitionFee > 0 && <span>Tuition: {formatCurrencyInr(fs.tuitionFee)}</span>}
                        {fs.transportFee > 0 && <span>Transport: {formatCurrencyInr(fs.transportFee)}</span>}
                        {fs.labFee > 0 && <span>Lab: {formatCurrencyInr(fs.labFee)}</span>}
                        {fs.computerFee > 0 && <span>Computer: {formatCurrencyInr(fs.computerFee)}</span>}
                        {fs.libraryFee > 0 && <span>Library: {formatCurrencyInr(fs.libraryFee)}</span>}
                        {fs.examinationFee > 0 && <span>Exam: {formatCurrencyInr(fs.examinationFee)}</span>}
                        {fs.admissionFee > 0 && <span>Admission: {formatCurrencyInr(fs.admissionFee)}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-base font-bold text-slate-900">{formatCurrencyInr(fs.totalAmount)}</div>
                        <div className="text-[11px] text-slate-400">Due {fmtDate(fs.dueDate)}</div>
                      </div>
                      <button
                        onClick={() => openEditStructure(fs)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {isSuperPrincipal ? 'Edit' : 'Request Change'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Fee Categories (5 cols) */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Fee Categories ({categories.length})</h3>
                <p className="text-xs text-slate-500 mt-0.5">Standard fee heads &amp; default rates</p>
              </div>
              <button
                onClick={() => openCategoryModal(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Category
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {categories.map((cat) => (
                <div key={cat._id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                        {cat.code}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">{cat.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_BADGE[cat.status] || 'bg-slate-50'}`}>
                        {cat.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {cat.frequency} • Default: {formatCurrencyInr(cat.defaultAmount)} •{' '}
                      {cat.isRefundable ? 'Refundable' : 'Non-refundable'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openCategoryModal(cat)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                      title="Edit Category"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {isHigherAuthority && (
                      <button
                        onClick={() => handleDeleteCategory(cat._id)}
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                        title="Delete Category (Higher Authority)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FEE COLLECTION REPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Fee Collection &amp; Reconciliation Report</h3>
              <p className="text-xs text-slate-500">
                Aggregated across {reportData?.summary?.totalLedgers || 0} student fee ledgers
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

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Billed', value: formatCurrencyInr(summary.totalBilled) },
              { label: 'Concessions', value: formatCurrencyInr(summary.totalConcessions) },
              { label: 'Total Collected', value: formatCurrencyInr(summary.totalCollected) },
              { label: 'Refunded', value: formatCurrencyInr(summary.totalRefunded) },
              { label: 'Outstanding', value: formatCurrencyInr(summary.totalOutstanding) },
              { label: 'Collection Rate', value: `${summary.collectionRate || 0}%` },
            ].map((item) => (
              <div key={item.label} className="bg-white border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-500">{item.label}</div>
                <div className="text-lg font-bold text-slate-900 mt-1">{item.value}</div>
              </div>
            ))}
          </div>

          {/* Daily, Monthly & Reconciliation Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-500">Daily Fee Collection (Today)</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{formatCurrencyInr(summary.dailyCollected || 0)}</div>
              <div className="text-[11px] text-slate-400">{summary.dailyCount || 0} payments today</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-500">Monthly Fee Collection (MTD)</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{formatCurrencyInr(summary.monthlyCollected || 0)}</div>
              <div className="text-[11px] text-slate-400">{summary.monthlyCount || 0} payments this month</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-500">Verified &amp; Reconciled Txns</div>
              <div className="text-lg font-bold text-emerald-700 mt-1">{summary.verifiedPaymentsCount || 0}</div>
              <div className="text-[11px] text-slate-400">{summary.pendingVerificationCount || 0} pending verification</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-500">Disputed / Failed Txns</div>
              <div className="text-lg font-bold text-rose-700 mt-1">
                {(summary.disputedPaymentsCount || 0) + (summary.failedPaymentsCount || 0)}
              </div>
              <div className="text-[11px] text-slate-400">
                {summary.disputedPaymentsCount || 0} disputed • {summary.failedPaymentsCount || 0} failed
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* By Payment Mode */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-800">
                Collection by Payment Mode &amp; Gateway Channel
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Mode / Channel</th>
                    <th className="px-4 py-2.5 text-right">Transactions</th>
                    <th className="px-4 py-2.5 text-right">Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData?.byPaymentMode || []).length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-slate-400">
                        No settled payments in this window.
                      </td>
                    </tr>
                  ) : (
                    (reportData?.byPaymentMode || []).map((m) => (
                      <tr key={m.method}>
                        <td className="px-4 py-2.5 font-medium text-slate-800">{m.method}</td>
                        <td className="px-4 py-2.5 text-right text-slate-600">{m.count}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                          {formatCurrencyInr(m.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                  {(reportData?.byGatewayChannel || []).map((gw) => (
                    <tr key={gw.channel} className="bg-slate-50/50">
                      <td className="px-4 py-2 text-[11px] font-medium text-slate-600">
                        {String(gw.channel).replace(/_/g, ' ')} ({gw.verifiedCount} verified)
                      </td>
                      <td className="px-4 py-2 text-right text-slate-500">{gw.count}</td>
                      <td className="px-4 py-2 text-right font-semibold text-slate-800">
                        {formatCurrencyInr(gw.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* By Class */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-800">
                Class-wise Fee Collection Breakdown
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Class</th>
                    <th className="px-4 py-2.5 text-right">Ledgers</th>
                    <th className="px-4 py-2.5 text-right">Billed</th>
                    <th className="px-4 py-2.5 text-right">Collected</th>
                    <th className="px-4 py-2.5 text-right">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData?.byClass || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                        No fee records found for report.
                      </td>
                    </tr>
                  ) : (
                    (reportData?.byClass || []).map((c) => (
                      <tr key={c.className}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{formatClassLabel(c.className)}</td>
                        <td className="px-4 py-2.5 text-right">{c.ledgersCount}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrencyInr(c.billed)}</td>
                        <td className="px-4 py-2.5 text-right text-emerald-700 font-semibold">
                          {formatCurrencyInr(c.collected)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-rose-700 font-semibold">
                          {formatCurrencyInr(c.outstanding)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fee Category Breakdown & 6-Month Trend Analysis */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-800">
                Fee Category Breakdown
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Fee Category / Term</th>
                    <th className="px-4 py-2.5 text-right">Billed</th>
                    <th className="px-4 py-2.5 text-right">Est. Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData?.byCategory || []).length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-slate-400">
                        No fee category billing rows recorded yet.
                      </td>
                    </tr>
                  ) : (
                    (reportData?.byCategory || []).map((cat) => (
                      <tr key={cat.category}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{cat.category}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrencyInr(cat.billed)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                          {formatCurrencyInr(cat.estimatedCollected)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-800">6-Month Financial Trend Analysis</div>
                <span className="text-[10px] font-mono text-slate-500">Live Settled Receipts</span>
              </div>
              <div className="grid grid-cols-6 gap-2 items-end pt-2">
                {(() => {
                  const series = reportData?.monthlyTrend || [];
                  const maxAmt = Math.max(1, ...series.map((x) => Number(x.amount || 0)));
                  return series.map((m) => {
                    const pct = m.amount > 0 ? Math.max(14, Math.round((m.amount / maxAmt) * 100)) : 6;
                    return (
                      <div key={m.monthKey} className="flex flex-col items-center gap-1">
                        <span className="font-mono text-[9px] text-slate-600">
                          {m.amount > 0 ? formatCurrencyInr(m.amount) : '₹0'}
                        </span>
                        <div className="w-full h-20 flex items-end justify-center">
                          <div
                            className={`w-full max-w-[34px] rounded-t-md ${m.amount > 0 ? 'bg-slate-900' : 'bg-slate-200'}`}
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-slate-500">{m.label}</span>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: REFUNDS, ADJUSTMENTS & HIGHER-LEVEL APPROVALS */}
      {subTab === 'approvals' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-amber-50/70 border border-amber-200 rounded-2xl p-4">
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
              <div className="text-xs text-amber-900">
                <strong>Higher-Level Financial Governance:</strong> Refunds, modifications to active fee structures, and post-billing financial adjustments (concessions/waivers/extra charges) submitted by Sub Admin require approval from Principal, Vice Principal, or Super Admin before ledger balances change.
              </div>
            </div>
            <button
              onClick={() => setApprovalModalOpen(true)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Submit Request
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Request ID</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Target</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                    <th className="px-4 py-3 font-semibold">Reason &amp; Requested By</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Review Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(approvalsData.requests || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                        No financial approval requests submitted yet.
                      </td>
                    </tr>
                  ) : (
                    (approvalsData.requests || []).map((reqItem) => (
                      <tr key={reqItem._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-semibold text-slate-800">{reqItem.requestId}</td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-900">{reqItem.requestType.replace(/_/g, ' ')}</span>
                          {reqItem.adjustmentType && reqItem.adjustmentType !== 'NONE' && (
                            <div className="text-[11px] text-slate-500">{reqItem.adjustmentType}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {reqItem.student ? (
                            <>
                              <div className="font-medium text-slate-900">{reqItem.student.fullName}</div>
                              <div className="text-[11px] text-slate-500">{reqItem.student.admissionNo}</div>
                            </>
                          ) : reqItem.feeStructure ? (
                            <>
                              <div className="font-medium text-slate-900">{reqItem.feeStructure.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {formatClassLabel(reqItem.feeStructure.class)} • {reqItem.feeStructure.academicYear}
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatCurrencyInr(reqItem.amount)}
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="text-slate-800 line-clamp-2">{reqItem.reason}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            By {reqItem.requestedByName} ({reqItem.requestedByRole}) on {fmtDate(reqItem.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[reqItem.status]}`}>
                            {reqItem.status.replace('_', ' ')}
                          </span>
                          {reqItem.reviewedByName && (
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {reqItem.reviewedByName} • {fmtDate(reqItem.reviewedAt)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'].includes(reqItem.status) ? (
                            isHigherAuthority ? (
                              <button
                                onClick={() => {
                                  setReviewModal(reqItem);
                                  setReviewRemarks('');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
                              >
                                Review &amp; Decide
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                                <Lock className="w-3 h-3" />
                                Awaiting Principal / Super Admin
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {reqItem.reviewRemarks || 'Processed'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ASSIGN STUDENT FEE LEDGER */}
      <BottomSheetModal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Student Fee Ledger"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Student *</label>
            <select
              required
              value={assignForm.studentId}
              onChange={(e) => setAssignForm((f) => ({ ...f, studentId: e.target.value }))}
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

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Fee Structure Template (Optional)</label>
            <select
              value={assignForm.feeStructureId}
              onChange={(e) => {
                const fs = structures.find((x) => x._id === e.target.value);
                setAssignForm((f) => ({
                  ...f,
                  feeStructureId: e.target.value,
                  totalAmount: fs ? String(fs.totalAmount) : f.totalAmount,
                  academicYear: fs?.academicYear || f.academicYear,
                  term: fs?.term || f.term,
                }));
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="">Custom Total Amount</option>
              {structures.map((fs) => (
                <option key={fs._id} value={fs._id}>
                  {fs.name} ({formatClassLabel(fs.class)} • {formatCurrencyInr(fs.totalAmount)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Total Fee Amount (₹) *</label>
              <input
                type="number"
                required={!assignForm.feeStructureId}
                min="1"
                value={assignForm.totalAmount}
                onChange={(e) => setAssignForm((f) => ({ ...f, totalAmount: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                disabled={Boolean(assignForm.feeStructureId)}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Initial Concession (₹)</label>
              <input
                type="number"
                min="0"
                value={assignForm.concessionAmount}
                onChange={(e) => setAssignForm((f) => ({ ...f, concessionAmount: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
              <input
                type="text"
                value={assignForm.academicYear}
                onChange={(e) => setAssignForm((f) => ({ ...f, academicYear: e.target.value }))}
                placeholder="2026-2027"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Term</label>
              <select
                value={assignForm.term}
                onChange={(e) => setAssignForm((f) => ({ ...f, term: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {['Annual', 'Term 1', 'Term 2', 'Term 3'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={assignForm.dueDate}
                onChange={(e) => setAssignForm((f) => ({ ...f, dueDate: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAssignModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Assign Fee Ledger
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: RECORD PAYMENT */}
      <BottomSheetModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Record Fee Payment & Generate Receipt"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4 text-xs">
          {!paymentForm.feeId ? (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Select Pending Student Ledger *</label>
              <select
                required
                value={paymentForm.feeId}
                onChange={(e) => {
                  const rec = (overview?.feeLedgers || []).find((x) => x.feeId === e.target.value);
                  if (rec) {
                    setPaymentForm((f) => ({
                      ...f,
                      feeId: rec.feeId,
                      studentId: rec.studentId,
                      studentName: rec.studentName,
                      admissionNo: rec.admissionNo,
                      maxDue: rec.dueAmount,
                      amount: String(rec.dueAmount),
                    }));
                  }
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Select Student Fee Ledger</option>
                {(overview?.feeLedgers || [])
                  .filter((l) => l.dueAmount > 0)
                  .map((l) => (
                    <option key={l.feeId} value={l.feeId}>
                      {l.studentName} ({l.admissionNo}) — Due: {formatCurrencyInr(l.dueAmount)} ({l.term})
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-900">{paymentForm.studentName}</div>
              <div className="text-slate-500 mt-0.5">
                {paymentForm.admissionNo} • Outstanding Due: <strong className="text-rose-700">{formatCurrencyInr(paymentForm.maxDue)}</strong>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount Collected (₹) *</label>
              <input
                type="number"
                required
                min="1"
                max={paymentForm.maxDue || undefined}
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm((f) => ({ ...f, amount: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Mode *</label>
              <select
                value={paymentForm.paymentMethod}
                onChange={(e) => setPaymentForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {PAYMENT_METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {paymentForm.paymentMethod !== 'CASH' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Transaction Reference / UTR / Cheque No
              </label>
              <input
                type="text"
                value={paymentForm.transactionRef}
                onChange={(e) => setPaymentForm((f) => ({ ...f, transactionRef: e.target.value }))}
                placeholder="e.g. UTR429182910 or CHQ-00912"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
              <p className="text-[11px] text-amber-700 mt-1">
                Non-cash digital/cheque payments enter &ldquo;Pending Verification&rdquo; until reconciled in Payment History.
              </p>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
              value={paymentForm.remarks}
              onChange={(e) => setPaymentForm((f) => ({ ...f, remarks: e.target.value }))}
              placeholder="Optional counter receipt notes"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPaymentModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700">
              Record &amp; Issue Receipt
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: OFFICIAL FEE RECEIPT */}
      <BottomSheetModal
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title={`Official Fee Receipt — ${receiptModal?.receiptNumber || ''}`}
      >
        {receiptModal && (
          <div className="space-y-4 text-xs">
            <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/60 space-y-4">
              <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                <div>
                  <div className="text-base font-bold text-slate-900">
                    {receiptModal.institutionName || 'Sri Vidya High School'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {receiptModal.institutionAddress || 'Kothapet, Hyderabad'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-indigo-700 text-sm">{receiptModal.receiptNumber}</div>
                  <div className="text-[11px] text-slate-500">{fmtDate(receiptModal.paymentDate || receiptModal.createdAt)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-slate-400">Student Name</div>
                  <div className="font-semibold text-slate-900">
                    {receiptModal.student?.fullName || receiptModal.payer || 'Student'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Admission No &amp; Class</div>
                  <div className="font-semibold text-slate-900">
                    {receiptModal.student?.admissionNo || '—'}{' '}
                    {receiptModal.student?.class ? `• ${formatClassLabel(receiptModal.student.class)}-${receiptModal.student.section}` : ''}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Payment Mode</div>
                  <div className="font-semibold text-slate-900">{receiptModal.paymentMode || 'CASH'}</div>
                </div>
                <div>
                  <div className="text-slate-400">Issued By</div>
                  <div className="font-semibold text-slate-900">{receiptModal.issuedBy || 'Accounts Office'}</div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                <div>
                  <div className="text-slate-500">{receiptModal.description || 'School Fee Payment'}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Remaining Balance: {formatCurrencyInr(receiptModal.remainingDue || 0)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Amount Paid</div>
                  <div className="text-xl font-bold text-emerald-700">
                    {formatCurrencyInr(receiptModal.amountPaid)}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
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
                Print Receipt
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* MODAL: FEE STRUCTURE CREATE / EDIT REQUEST */}
      <BottomSheetModal
        open={structureModalOpen}
        onClose={() => setStructureModalOpen(false)}
        title={
          editingStructure
            ? isSuperPrincipal
              ? 'Edit Fee Structure'
              : 'Request Fee Structure Change (Principal Approval Required)'
            : 'Create Class Fee Structure'
        }
      >
        <form onSubmit={handleStructureSubmit} className="space-y-4 text-xs">
          {editingStructure && !isSuperPrincipal && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
              Changes to an existing active fee structure require Principal / Vice Principal / Super Admin approval. Submitting this form will queue an approval request.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Structure Name *</label>
              <input
                type="text"
                required
                value={structureForm.name}
                onChange={(e) => setStructureForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Annual Fee Structure Class 10"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class *</label>
              <select
                disabled={Boolean(editingStructure)}
                value={normalizeClassForApi(structureForm.class)}
                onChange={(e) => setStructureForm((f) => ({ ...f, class: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls.value} value={normalizeClassForApi(cls.value)}>
                    {cls.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Academic Year *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingStructure)}
                value={structureForm.academicYear}
                onChange={(e) => setStructureForm((f) => ({ ...f, academicYear: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['tuitionFee', 'Tuition Fee'],
              ['transportFee', 'Transport'],
              ['labFee', 'Lab Fee'],
              ['computerFee', 'Computer'],
              ['libraryFee', 'Library'],
              ['examinationFee', 'Exam Fee'],
              ['extracurricularFee', 'Sports/Misc'],
              ['admissionFee', 'Admission'],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block font-medium text-slate-600 mb-1">{label} (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={structureForm[key]}
                  onChange={(e) => setStructureForm((f) => ({ ...f, [key]: e.target.value }))}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Due Date *</label>
              <input
                type="date"
                required={!editingStructure}
                disabled={Boolean(editingStructure)}
                value={structureForm.dueDate}
                onChange={(e) => setStructureForm((f) => ({ ...f, dueDate: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-right">
              <div className="text-slate-500">Computed Total</div>
              <div className="text-lg font-bold text-slate-900">{formatCurrencyInr(structTotalPreview)}</div>
            </div>
          </div>

          {editingStructure && !isSuperPrincipal && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reason for Fee Structure Change *</label>
              <input
                type="text"
                required
                value={structureForm.reason}
                onChange={(e) => setStructureForm((f) => ({ ...f, reason: e.target.value }))}
                placeholder="Explain why fee heads need modification..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStructureModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              {editingStructure
                ? isSuperPrincipal
                  ? 'Save Structure'
                  : 'Submit Change Request'
                : 'Create Fee Structure'}
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: FEE CATEGORY CREATE / EDIT */}
      <BottomSheetModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title={editingCategory ? 'Edit Fee Category' : 'Add Fee Category'}
      >
        <form onSubmit={handleCategorySubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category Code *</label>
              <input
                type="text"
                required
                value={categoryForm.code}
                onChange={(e) => setCategoryForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="e.g. FEE-SPT"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category Name *</label>
              <input
                type="text"
                required
                value={categoryForm.name}
                onChange={(e) => setCategoryForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Sports & Athletics Fee"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Billing Frequency</label>
              <select
                value={categoryForm.frequency}
                onChange={(e) => setCategoryForm((f) => ({ ...f, frequency: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {FREQUENCY_OPTIONS.map((fr) => (
                  <option key={fr} value={fr}>
                    {fr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Default Amount (₹)</label>
              <input
                type="number"
                min="0"
                value={categoryForm.defaultAmount}
                onChange={(e) => setCategoryForm((f) => ({ ...f, defaultAmount: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={categoryForm.status}
                onChange={(e) => setCategoryForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                id="cat-refund"
                type="checkbox"
                checked={categoryForm.isRefundable}
                onChange={(e) => setCategoryForm((f) => ({ ...f, isRefundable: e.target.checked }))}
              />
              <label htmlFor="cat-refund" className="font-medium text-slate-700">
                Refundable Caution / Security Head
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCategoryModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
              Save Category
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: SUBMIT REFUND / FINANCIAL ADJUSTMENT REQUEST */}
      <BottomSheetModal
        open={approvalModalOpen}
        onClose={() => setApprovalModalOpen(false)}
        title="Submit Refund / Financial Adjustment Request"
      >
        <form onSubmit={handleApprovalSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Request Type *</label>
              <select
                value={approvalForm.requestType}
                onChange={(e) =>
                  setApprovalForm((f) => ({
                    ...f,
                    requestType: e.target.value,
                    adjustmentType: e.target.value === 'REFUND' ? 'REFUND' : 'CONCESSION',
                  }))
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="FINANCIAL_ADJUSTMENT">Financial Adjustment (Concession / Waiver / Charge)</option>
                <option value="FINANCIAL_EXCEPTION">Financial Exception Request</option>
                <option value="REFUND">Fee Refund</option>
              </select>
            </div>

            {approvalForm.requestType === 'FINANCIAL_ADJUSTMENT' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Adjustment Kind</label>
                <select
                  value={approvalForm.adjustmentType}
                  onChange={(e) => setApprovalForm((f) => ({ ...f, adjustmentType: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  <option value="CONCESSION">Scholarship / Concession</option>
                  <option value="WAIVER">Fee Waiver</option>
                  <option value="EXTRA_CHARGE">Additional Charge / Fine</option>
                </select>
              </div>
            )}
          </div>

          {!approvalForm.feeId && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student Fee Ledger *</label>
              <select
                required
                value={approvalForm.feeId}
                onChange={(e) => {
                  const rec = (overview?.feeLedgers || []).find((l) => l.feeId === e.target.value);
                  setApprovalForm((f) => ({
                    ...f,
                    feeId: e.target.value,
                    studentId: rec?.studentId || '',
                  }));
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Select Fee Ledger</option>
                {(overview?.feeLedgers || []).map((l) => (
                  <option key={l.feeId} value={l.feeId}>
                    {l.studentName} ({l.admissionNo}) — Paid: {formatCurrencyInr(l.paidAmount)} / Due: {formatCurrencyInr(l.dueAmount)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Amount (₹) *</label>
            <input
              type="number"
              required
              min="1"
              value={approvalForm.amount}
              onChange={(e) => setApprovalForm((f) => ({ ...f, amount: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Justification / Reason *</label>
            <textarea
              rows={3}
              required
              value={approvalForm.reason}
              onChange={(e) => setApprovalForm((f) => ({ ...f, reason: e.target.value }))}
              placeholder="Document supporting details for Principal / Super Admin review..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setApprovalModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Submit for Approval
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: PAYMENT VERIFICATION */}
      <BottomSheetModal
        open={Boolean(verifyModal)}
        onClose={() => setVerifyModal(null)}
        title={`Verify Payment — ${verifyModal?.receiptNumber || verifyModal?.paymentId || ''}`}
      >
        <form onSubmit={handleVerifyPaymentSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Verification Decision</label>
            <select
              value={verifyStatus}
              onChange={(e) => setVerifyStatus(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="VERIFIED">VERIFIED (Reconciled with Bank/Counter)</option>
              <option value="DISPUTED">DISPUTED (Mismatch / Bounce / Hold)</option>
              <option value="PENDING_VERIFICATION">PENDING VERIFICATION</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Verification Notes</label>
            <input
              type="text"
              value={verifyRemarks}
              onChange={(e) => setVerifyRemarks(e.target.value)}
              placeholder="UTR matched / bank statement serial..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setVerifyModal(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">
              Save Verification
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: HIGHER-LEVEL APPROVAL DECISION */}
      <BottomSheetModal
        open={Boolean(reviewModal)}
        onClose={() => setReviewModal(null)}
        title={`Review Request — ${reviewModal?.requestId || ''}`}
      >
        {reviewModal && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-semibold text-slate-900">
                {reviewModal.requestType.replace(/_/g, ' ')} • {formatCurrencyInr(reviewModal.amount)}
              </div>
              <div className="text-slate-600">{reviewModal.reason}</div>
              <div className="text-[11px] text-slate-400">
                Submitted by {reviewModal.requestedByName} ({reviewModal.requestedByRole})
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Authority Remarks</label>
              <input
                type="text"
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                placeholder="Optional approval or rejection remarks"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.processApprovalCentreAction('FEE', reviewModal._id, {
                      action: 'SEND_BACK',
                      remarks: reviewRemarks || 'Sent back for verification/documents',
                    });
                    setReviewModal(null);
                    setFeedback({ type: 'success', text: `Request ${reviewModal.requestId} sent back for correction.` });
                    await loadAll();
                  } catch (err) {
                    setFeedback({ type: 'error', text: err?.message || 'Unable to send back request' });
                  }
                }}
                className="px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 font-semibold hover:bg-amber-100"
              >
                Send Back
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.processApprovalCentreAction('FEE', reviewModal._id, {
                      action: 'FORWARD_TO_PRINCIPAL',
                      remarks: reviewRemarks || 'Forwarded to Principal for higher financial authority',
                    });
                    setReviewModal(null);
                    setFeedback({ type: 'success', text: `Request ${reviewModal.requestId} forwarded to Principal.` });
                    await loadAll();
                  } catch (err) {
                    setFeedback({ type: 'error', text: err?.message || 'Unable to forward request' });
                  }
                }}
                className="px-3.5 py-2 rounded-xl border border-purple-200 bg-purple-50 text-purple-700 font-semibold hover:bg-purple-100"
              >
                Forward to Principal
              </button>
              <button
                type="button"
                onClick={() => handleReviewDecision('REJECTED')}
                className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={reviewModal.requestType === 'FEE_STRUCTURE_CHANGE' && !isSuperPrincipal}
                title={
                  reviewModal.requestType === 'FEE_STRUCTURE_CHANGE' && !isSuperPrincipal
                    ? 'Fee structure changes require Super Admin / Principal approval'
                    : 'Approve & apply adjustment'
                }
                onClick={() => handleReviewDecision('APPROVED')}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-45"
              >
                Approve &amp; Apply
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
}
