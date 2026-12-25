import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Bus,
  CalendarOff,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Lock,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../../lib/api';
import { CLASS_OPTIONS } from '../../data/schoolData';

const REPORT_TABS = [
  { id: 'STUDENTS', label: 'Student Registers', icon: Users },
  { id: 'ATTENDANCE', label: 'Attendance Reports', icon: ClipboardCheck },
  { id: 'EXAMINATIONS', label: 'Examination Reports', icon: Award },
  { id: 'FEES', label: 'Fee Reports', icon: Wallet },
  { id: 'FACULTY', label: 'Faculty Reports', icon: UserCheck },
  { id: 'ADMISSIONS', label: 'Admission Reports', icon: GraduationCap },
  { id: 'LEAVES', label: 'Leave Reports', icon: CalendarOff },
  { id: 'TRANSPORT', label: 'Transport Reports', icon: Bus },
  { id: 'ADMINISTRATIVE', label: 'Administrative Reports', icon: ShieldAlert },
];

const POLICY_MANAGER_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'];

export default function ReportsExportsSuite({ user, academicYears = [], initialReportType = '' }) {
  const [reportType, setReportType] = useState(initialReportType || 'STUDENTS');

  useEffect(() => {
    if (initialReportType) {
      setReportType(initialReportType);
    }
  }, [initialReportType]);
  const [loading, setLoading] = useState(false);
  const [exportingFormat, setExportingFormat] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [academicYear, setAcademicYear] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [days, setDays] = useState('30');
  const [search, setSearch] = useState('');

  // Server data
  const [dataset, setDataset] = useState({
    title: 'Student Directory Roster',
    columns: [],
    rows: [],
    summary: {},
    permissions: {},
    allPermissions: {},
  });

  const userRole = String(user?.role || '').toUpperCase();
  const canManagePolicy = POLICY_MANAGER_ROLES.includes(userRole);
  const canModifyFinancialPolicy = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(userRole);
  const canToggleCurrentReportPolicy =
    canManagePolicy && (reportType !== 'FEES' || canModifyFinancialPolicy);

  const yearOptions = useMemo(() => {
    const set = new Set(['2026-2027', '2025-2026']);
    (academicYears || []).forEach((y) => {
      const val = typeof y === 'string' ? y : y?.name || y?.year || '';
      if (val) set.add(val);
    });
    return Array.from(set);
  }, [academicYears]);

  async function loadReport() {
    setLoading(true);
    try {
      const res = await api.getReportsExports({
        type: reportType,
        academicYear,
        class: classFilter,
        section: sectionFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        days,
        search: search.trim(),
      });
      if (res) setDataset(res);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load report dataset' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportType, academicYear, classFilter, sectionFilter, fromDate, toDate, days]);

  async function handleExport(format) {
    setExportingFormat(format);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.downloadReportExport({
        type: reportType,
        format,
        academicYear,
        class: classFilter,
        section: sectionFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        days,
        search: search.trim(),
      });
      setFeedback({ type: 'success', text: `Downloaded ${res.filename} (${format}).` });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || `Failed to export ${format}` });
    } finally {
      setExportingFormat('');
    }
  }

  async function handleToggleSubAdminAccess() {
    const currentAllowed = dataset.permissions?.allowedRoles || [];
    const hasOffice = currentAllowed.includes('OFFICE') || currentAllowed.includes('SUB_ADMIN');
    const nextAllowed = hasOffice
      ? currentAllowed.filter((r) => r !== 'OFFICE' && r !== 'SUB_ADMIN')
      : Array.from(new Set([...currentAllowed, 'OFFICE', 'SUB_ADMIN']));

    setFeedback({ type: '', text: '' });
    try {
      await api.updateReportExportPolicy({
        reportType,
        allowedRoles: nextAllowed,
        allowedFormats: dataset.permissions?.allowedFormats || ['CSV', 'EXCEL', 'PDF', 'PRINT'],
      });
      setFeedback({
        type: 'success',
        text: hasOffice
          ? `Restricted ${reportType} exports from Sub Admin / Office roles.`
          : `Authorized Sub Admin / Office roles to export ${reportType} reports.`,
      });
      await loadReport();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to update export authorization' });
    }
  }

  const perms = dataset.permissions || {};
  const columns = dataset.columns || [];
  const rows = dataset.rows || [];
  const summaryEntries = Object.entries(dataset.summary || {});

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6 print:border-0 print:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 print:hidden">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">Reports &amp; Exports</h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Generate, print, and export Student, Attendance, Examination, Fee, Faculty, Admission, Leave, and Administrative reports in PDF, Excel, or CSV formats where authorised.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={loadReport}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => handleExport('CSV')}
              disabled={!perms.canExportCsv || Boolean(exportingFormat)}
              title={perms.canExportCsv ? 'Download CSV' : 'Export authorization required'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              {exportingFormat === 'CSV' ? 'Exporting...' : 'CSV'}
            </button>

            <button
              type="button"
              onClick={() => handleExport('EXCEL')}
              disabled={!perms.canExportExcel || Boolean(exportingFormat)}
              title={perms.canExportExcel ? 'Download Excel (.xls)' : 'Export authorization required'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {exportingFormat === 'EXCEL' ? 'Exporting...' : 'Excel'}
            </button>

            <button
              type="button"
              onClick={() => handleExport('PDF')}
              disabled={!perms.canExportPdf || Boolean(exportingFormat)}
              title={perms.canExportPdf ? 'Download PDF' : 'Export authorization required'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <FileText className="w-3.5 h-3.5" />
              {exportingFormat === 'PDF' ? 'Exporting...' : 'PDF'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report
            </button>
          </div>
        </div>

        {/* Authorization Status Strip */}
        <div
          className={`mt-4 rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden ${
            perms.hasRoleAccess
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {perms.hasRoleAccess ? (
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            )}
            <span>
              {perms.hasRoleAccess
                ? `Authorized for ${reportType} export (PDF, Excel, CSV & Print).`
                : reportType === 'FEES'
                ? `Sensitive financial export (${reportType}) requires explicit export permission for role "${user?.role || 'OFFICE'}". Print preview remains available.`
                : `Bulk export of ${reportType} reports to PDF/Excel/CSV is restricted for role "${user?.role || 'OFFICE'}". Print preview remains available.`}
            </span>
          </div>

          {canToggleCurrentReportPolicy && (
            <button
              type="button"
              onClick={handleToggleSubAdminAccess}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              {(perms.allowedRoles || []).includes('OFFICE')
                ? 'Revoke Sub Admin Export'
                : 'Authorize Sub Admin Export'}
            </button>
          )}
        </div>

        {feedback.text && (
          <div
            className={`mt-3 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium print:hidden ${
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

        {/* Report Type Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-slate-100 print:hidden">
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = reportType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReportType(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-4 print:hidden">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadReport()}
              placeholder="Search name, ID, roll no, application no..."
              className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs focus:border-slate-400 focus:outline-none"
            />
          </div>

          <select
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
          >
            <option value="ALL">All Academic Years</option>
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
          >
            <option value="ALL">All Classes</option>
            {CLASS_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            {['ATTENDANCE', 'LEAVES', 'ADMINISTRATIVE'].includes(reportType) ? (
              <div className="flex items-center gap-1.5 w-full">
                <input
                  type="date"
                  aria-label="From date"
                  title="From date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-1/2 rounded-xl border border-slate-200 px-2 py-2 text-[11px] bg-white focus:border-slate-400 focus:outline-none"
                />
                <input
                  type="date"
                  aria-label="To date"
                  title="To date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-1/2 rounded-xl border border-slate-200 px-2 py-2 text-[11px] bg-white focus:border-slate-400 focus:outline-none"
                />
              </div>
            ) : (
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:border-slate-400 focus:outline-none"
              >
                <option value="ALL">All Sections</option>
                {['A', 'B', 'C', 'D'].map((s) => (
                  <option key={s} value={s}>
                    Section {s}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={loadReport}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      {summaryEntries.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {summaryEntries.map(([k, v]) => (
            <div key={k} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {k.replace(/([A-Z])/g, ' $1').trim()}
              </p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {k.toLowerCase().includes('collected') || k.toLowerCase().includes('pending')
                  ? `₹${Number(v || 0).toLocaleString('en-IN')}`
                  : k.toLowerCase().includes('rate')
                  ? `${v}%`
                  : v}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Printable Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{dataset.title}</h3>
            <p className="text-xs text-slate-500">
              Sri Vidya E.M. High School · Generated {new Date().toLocaleDateString('en-IN')} · {rows.length} rows
            </p>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No matching records found for {dataset.title}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  {columns.map((c) => (
                    <th key={c.key} className="py-3 px-4 whitespace-nowrap">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => (
                  <tr key={row._id || idx} className="hover:bg-slate-50/60">
                    {columns.map((c) => (
                      <td key={c.key} className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        {row[c.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
