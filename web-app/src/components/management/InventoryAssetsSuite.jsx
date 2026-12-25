import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Armchair,
  Boxes,
  CheckCircle2,
  Cpu,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Monitor,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatCurrencyInr } from '../../lib/format';

const CATEGORY_META = {
  ALL: { label: 'All School Assets', icon: Boxes },
  SMART_CLASSROOM: { label: 'Smart Classroom Equipment', icon: Monitor },
  STEM_LAB: { label: 'Science & STEM Lab Inventory', icon: FlaskConical },
  FURNITURE: { label: 'Furniture & Fixtures', icon: Armchair },
  COMPUTER_EQUIPMENT: { label: 'Computer & IT Equipment', icon: Cpu },
  SCHOOL_INFRASTRUCTURE: { label: 'Campus Infrastructure', icon: Boxes },
};

const STATUS_BADGE = {
  OPERATIONAL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ALLOCATED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  UNDER_MAINTENANCE: 'bg-amber-50 text-amber-800 border-amber-200',
  DAMAGED: 'bg-rose-50 text-rose-700 border-rose-200',
  RETIRED: 'bg-slate-100 text-slate-600 border-slate-200',
  SCHEDULED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function InventoryAssetsSuite({ user }) {
  const isSenior = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'].includes(user?.role);

  const [subTab, setSubTab] = useState('assets');
  // 'assets' | 'allocations' | 'maintenance' | 'reports'

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Server data
  const [assets, setAssets] = useState([]);
  const [summary, setSummary] = useState({});
  const [reportData, setReportData] = useState({ summary: {}, byCategory: [], lowStockItems: [] });
  const [purchaseRequests, setPurchaseRequests] = useState([]);
  const [purchaseForm, setPurchaseForm] = useState({
    title: '',
    department: 'Operations & Inventory',
    priority: 'HIGH',
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    description: '',
  });
  const [disposeTargetId, setDisposeTargetId] = useState('');
  const [disposeReason, setDisposeReason] = useState('');

  // Asset modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [assetForm, setAssetForm] = useState({
    assetTag: '',
    name: '',
    category: 'SMART_CLASSROOM',
    subCategory: '',
    brandOrModel: '',
    serialNumber: '',
    quantityTotal: '1',
    quantityAvailable: '1',
    minimumThreshold: '1',
    unitLabel: 'Units',
    locationWing: 'Academic Block A',
    roomNumber: '',
    custodianName: '',
    unitCostInr: '0',
    condition: 'GOOD',
    status: 'OPERATIONAL',
  });

  // Allocation modal
  const [allocTarget, setAllocTarget] = useState(null);
  const [allocForm, setAllocForm] = useState({
    roomOrLocation: '',
    custodianName: '',
    custodianRole: '',
    quantityAllocated: '1',
    notes: '',
  });

  // Maintenance modal
  const [maintTarget, setMaintTarget] = useState(null);
  const [maintForm, setMaintForm] = useState({
    maintenanceType: 'REPAIR',
    issueDescription: '',
    technicianOrVendor: '',
    costInr: '0',
    nextServiceDue: '',
    status: 'IN_PROGRESS',
  });

  function notify(type, text) {
    setFeedback({ type, text });
    if (text) {
      setTimeout(() => setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev)), 5000);
    }
  }

  async function loadAll() {
    setLoading(true);
    try {
      const [astRes, repRes, taskRes] = await Promise.all([
        api.getInventoryAssets({ category: categoryFilter, status: statusFilter, search }).catch(() => null),
        api.getInventoryReports().catch(() => null),
        api.getTasks().catch(() => null),
      ]);
      if (astRes) {
        const d = astRes?.data || astRes;
        setAssets(d?.assets || []);
        setSummary(d?.summary || {});
      }
      if (repRes) {
        setReportData(repRes?.data || repRes || { summary: {}, byCategory: [], lowStockItems: [] });
      }
      if (taskRes) {
        const tList = taskRes?.data?.tasks || taskRes?.tasks || [];
        setPurchaseRequests(
          Array.isArray(tList)
            ? tList.filter((t) => /inventory|purchase|procurement|asset/i.test(`${t.category || ''} ${t.title || ''}`))
            : []
        );
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [categoryFilter, statusFilter]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (assets || []).filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.assetTag} ${a.name} ${a.subCategory} ${a.brandOrModel} ${a.locationWing} ${a.roomNumber} ${a.custodianName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, categoryFilter, statusFilter, search]);

  const flatAllocations = useMemo(() => {
    const rows = [];
    for (const a of assets) {
      for (const l of a.allocationLogs || []) {
        rows.push({ ...l, assetId: a._id, assetTag: a.assetTag, assetName: a.name, category: a.category });
      }
    }
    return rows;
  }, [assets]);

  const flatMaintenance = useMemo(() => {
    const rows = [];
    for (const a of assets) {
      for (const m of a.maintenanceLogs || []) {
        rows.push({ ...m, assetId: a._id, assetTag: a.assetTag, assetName: a.name, category: a.category });
      }
    }
    return rows;
  }, [assets]);

  function openAssetModal(a = null, presetCategory = 'SMART_CLASSROOM') {
    setEditingAsset(a);
    setAssetForm(
      a
        ? {
            assetTag: a.assetTag || '',
            name: a.name || '',
            category: a.category || presetCategory,
            subCategory: a.subCategory || '',
            brandOrModel: a.brandOrModel || '',
            serialNumber: a.serialNumber || '',
            quantityTotal: String(a.quantityTotal ?? 1),
            quantityAvailable: String(a.quantityAvailable ?? 1),
            minimumThreshold: String(a.minimumThreshold ?? 1),
            unitLabel: a.unitLabel || 'Units',
            locationWing: a.locationWing || '',
            roomNumber: a.roomNumber || '',
            custodianName: a.custodianName || '',
            unitCostInr: String(a.unitCostInr ?? 0),
            condition: a.condition || 'GOOD',
            status: a.status || 'OPERATIONAL',
          }
        : {
            assetTag: '',
            name: '',
            category: presetCategory,
            subCategory: '',
            brandOrModel: '',
            serialNumber: '',
            quantityTotal: '1',
            quantityAvailable: '1',
            minimumThreshold: '1',
            unitLabel: 'Units',
            locationWing: 'Academic Block A',
            roomNumber: '',
            custodianName: '',
            unitCostInr: '0',
            condition: 'GOOD',
            status: 'OPERATIONAL',
          }
    );
    setAssetModalOpen(true);
  }

  async function handleAssetSubmit(e) {
    e.preventDefault();
    try {
      const payload = {
        ...assetForm,
        quantityTotal: Number(assetForm.quantityTotal) || 1,
        quantityAvailable: Number(assetForm.quantityAvailable) || 0,
        minimumThreshold: Number(assetForm.minimumThreshold) || 0,
        unitCostInr: Number(assetForm.unitCostInr) || 0,
      };
      if (editingAsset) {
        await api.updateInventoryAsset(editingAsset._id, payload);
        notify('success', 'Asset record updated.');
      } else {
        await api.createInventoryAsset(payload);
        notify('success', 'New school asset registered.');
      }
      setAssetModalOpen(false);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not save asset');
    }
  }

  async function handleAllocateSubmit(e) {
    e.preventDefault();
    if (!allocTarget) return;
    try {
      await api.allocateInventoryAsset(allocTarget._id, {
        ...allocForm,
        quantityAllocated: Number(allocForm.quantityAllocated) || 1,
      });
      setAllocTarget(null);
      notify('success', 'Asset allocated cleanly.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Allocation failed');
    }
  }

  async function handleReturnAllocation(assetId, logId) {
    try {
      await api.returnInventoryAllocation(assetId, logId);
      notify('success', 'Allocated unit(s) returned to available stock.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not process return');
    }
  }

  async function handleMaintSubmit(e) {
    e.preventDefault();
    if (!maintTarget) return;
    try {
      await api.addAssetMaintenance(maintTarget._id, {
        ...maintForm,
        costInr: Number(maintForm.costInr) || 0,
      });
      setMaintTarget(null);
      notify('success', 'Maintenance record logged.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not log maintenance');
    }
  }

  async function handleCompleteMaint(assetId, logId) {
    try {
      await api.updateAssetMaintenance(assetId, logId, { status: 'COMPLETED', resolutionNotes: 'Serviced and verified' });
      notify('success', 'Maintenance marked completed.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Update failed');
    }
  }

  async function handleDeleteAsset(id) {
    if (!window.confirm('Delete this inventory asset record permanently?')) return;
    try {
      await api.deleteInventoryAsset(id);
      notify('success', 'Asset removed.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Delete requires Senior Authority');
    }
  }

  function exportInventoryCsv() {
    const rows = [
      ['Asset Tag', 'Name', 'Category', 'Total Qty', 'Available Qty', 'Wing / Room', 'Custodian', 'Value (INR)', 'Status'],
      ...(assets || []).map((a) => [
        a.assetTag,
        a.name,
        a.category,
        a.quantityTotal,
        a.quantityAvailable,
        `${a.locationWing} ${a.roomNumber || ''}`,
        a.custodianName || '',
        a.totalValueInr,
        a.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'school-inventory-assets-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Inventory &amp; Assets Management</h2>
          <p className="text-sm text-slate-500 mt-1">
            School assets, Smart Classrooms, Science &amp; STEM Lab inventory, furniture, computer equipment, allocations, maintenance &amp; reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openAssetModal(null, categoryFilter !== 'ALL' ? categoryFilter : 'SMART_CLASSROOM')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Add Asset
          </button>
          <button
            onClick={exportInventoryCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            Export CSV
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
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500 font-medium">Smart Classrooms</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{summary.smartClassroomUnits || 0}</div>
          <div className="text-[11px] text-slate-400">Interactive units</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500 font-medium">STEM Lab Stock</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{summary.stemLabUnits || 0}</div>
          <div className="text-[11px] text-slate-400">Apparatus &amp; kits</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500 font-medium">Furniture Sets</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{summary.furnitureUnits || 0}</div>
          <div className="text-[11px] text-slate-400">Desks &amp; fixtures</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500 font-medium">Computer Systems</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{summary.computerUnits || 0}</div>
          <div className="text-[11px] text-slate-400">Lab PCs &amp; IT</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500 font-medium">Asset Valuation</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{formatCurrencyInr(summary.totalValuationInr || 0)}</div>
          <div className="text-[11px] text-slate-400">{summary.totalAssetRecords || 0} registers</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500 font-medium">Maintenance / Low</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {summary.underMaintenanceCount || 0} / {summary.lowStockCount || 0}
          </div>
          <div className="text-[11px] text-slate-400">Service / low stock</div>
        </div>
      </div>

      {/* Main Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'assets', label: `School Assets Registry (${assets.length})`, icon: Boxes },
          { key: 'allocations', label: `Asset Allocation (${flatAllocations.length})`, icon: Users },
          { key: 'maintenance', label: `Maintenance Records (${flatMaintenance.length})`, icon: Wrench },
          { key: 'procurement', label: `Purchase & Disposal (${purchaseRequests.length})`, icon: Plus },
          { key: 'reports', label: 'Inventory Reports', icon: FileSpreadsheet },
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

      {/* Category Pills & Search */}
      {subTab === 'assets' && (
        <div className="space-y-3 bg-white border border-slate-200 rounded-2xl p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(CATEGORY_META).map(([key, meta]) => {
              const Icon = meta.icon;
              const active = categoryFilter === key;
              return (
                <button
                  key={key}
                  onClick={() => setCategoryFilter(key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {meta.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search asset tag, equipment name, lab, room, custodian..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">All Statuses</option>
              {['OPERATIONAL', 'ALLOCATED', 'UNDER_MAINTENANCE', 'DAMAGED', 'RETIRED'].map((st) => (
                <option key={st} value={st}>
                  {st.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* TAB 1: SCHOOL ASSETS REGISTRY */}
      {subTab === 'assets' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Asset Tag &amp; Item</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Location &amp; Custodian</th>
                  <th className="px-4 py-3 font-semibold text-right">Stock (Avail / Total)</th>
                  <th className="px-4 py-3 font-semibold text-right">Valuation</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No assets found for the selected category or filters.
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                            {a.assetTag}
                          </span>
                          <span className="font-semibold text-slate-900">{a.name}</span>
                        </div>
                        {a.brandOrModel && <div className="text-[11px] text-slate-400 mt-0.5">{a.brandOrModel}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{CATEGORY_META[a.category]?.label || a.category}</div>
                        {a.subCategory && <div className="text-[11px] text-slate-400">{a.subCategory}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="font-medium text-slate-800">{a.locationWing}</div>
                        <div className="text-[11px] text-slate-400">
                          {a.roomNumber || 'Central Store'} {a.custodianName ? `• ${a.custodianName}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {a.quantityAvailable} / {a.quantityTotal} {a.unitLabel}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800">
                        {formatCurrencyInr(a.totalValueInr)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[a.status]}`}>
                          {a.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setAllocTarget(a);
                            setAllocForm({
                              roomOrLocation: '',
                              custodianName: '',
                              custodianRole: '',
                              quantityAllocated: '1',
                              notes: '',
                            });
                          }}
                          className="px-2 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
                        >
                          Allocate
                        </button>
                        <button
                          onClick={() => {
                            setMaintTarget(a);
                            setMaintForm({
                              maintenanceType: 'REPAIR',
                              issueDescription: '',
                              technicianOrVendor: '',
                              costInr: '0',
                              nextServiceDue: '',
                              status: 'IN_PROGRESS',
                            });
                          }}
                          className="px-2 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold hover:bg-amber-100"
                        >
                          Service
                        </button>
                        <button
                          onClick={() => openAssetModal(a)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Edit Asset"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {isSenior && (
                          <button
                            onClick={() => handleDeleteAsset(a._id)}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                            title="Delete Asset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* TAB 2: ASSET ALLOCATION LOGS */}
      {subTab === 'allocations' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-semibold text-slate-800">
            Room &amp; Custodian Asset Allocations ({flatAllocations.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Asset</th>
                  <th className="px-4 py-3 font-semibold">Room / Wing</th>
                  <th className="px-4 py-3 font-semibold">Custodian</th>
                  <th className="px-4 py-3 font-semibold text-right">Qty</th>
                  <th className="px-4 py-3 font-semibold">Allocated Date</th>
                  <th className="px-4 py-3 font-semibold">State</th>
                  <th className="px-4 py-3 font-semibold text-right">Return</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flatAllocations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                      No asset allocation logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  flatAllocations.map((al) => (
                    <tr key={al._id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{al.assetName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{al.assetTag}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{al.roomOrLocation}</td>
                      <td className="px-4 py-3 text-slate-600">{al.custodianName || '—'}</td>
                      <td className="px-4 py-3 text-right font-semibold">{al.quantityAllocated}</td>
                      <td className="px-4 py-3 text-slate-600">{fmtDate(al.allocatedAt)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${al.isActive ? STATUS_BADGE.ALLOCATED : STATUS_BADGE.RETIRED}`}>
                          {al.isActive ? 'ACTIVE' : 'RETURNED'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {al.isActive && (
                          <button
                            onClick={() => handleReturnAllocation(al.assetId, al._id)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-semibold hover:bg-slate-100"
                          >
                            Mark Returned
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

      {/* TAB 3: MAINTENANCE RECORDS */}
      {subTab === 'maintenance' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-semibold text-slate-800">
            Equipment Service &amp; Maintenance Records ({flatMaintenance.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Asset</th>
                  <th className="px-4 py-3 font-semibold">Type &amp; Issue</th>
                  <th className="px-4 py-3 font-semibold">Vendor / Technician</th>
                  <th className="px-4 py-3 font-semibold text-right">Cost</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flatMaintenance.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No maintenance tickets logged. Click &ldquo;Service&rdquo; on any asset to log repair or calibration.
                    </td>
                  </tr>
                ) : (
                  flatMaintenance.map((m) => (
                    <tr key={m._id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{m.assetName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{m.assetTag} • {fmtDate(m.reportedDate)}</div>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="font-semibold text-indigo-700">{m.maintenanceType}</div>
                        <div className="text-slate-600">{m.issueDescription}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{m.technicianOrVendor || 'In-house Maintenance'}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatCurrencyInr(m.costInr)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[m.status]}`}>
                          {m.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {m.status !== 'COMPLETED' && (
                          <button
                            onClick={() => handleCompleteMaint(m.assetId, m._id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                          >
                            Mark Completed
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

      {/* TAB 4: INVENTORY REPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Campus Inventory, Utilisation &amp; Valuation Audit Report</h3>
              <p className="text-xs text-slate-500">
                Overall Utilisation: <strong>{reportData?.summary?.utilizationPercent ?? 0}%</strong> ({reportData?.summary?.utilizedUnits ?? 0}/{reportData?.summary?.totalUnits ?? 0} units allocated) • Valuation: <strong>{formatCurrencyInr(reportData?.summary?.totalValuationInr || 0)}</strong> • Maintenance Spend: <strong>{formatCurrencyInr(reportData?.summary?.totalMaintenanceSpend || 0)}</strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={exportInventoryCsv}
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

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-800">
              Asset Breakdown by Category
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5 text-right">Asset Lines</th>
                  <th className="px-4 py-2.5 text-right">Total Units</th>
                  <th className="px-4 py-2.5 text-right">Available</th>
                  <th className="px-4 py-2.5 text-right">Utilised</th>
                  <th className="px-4 py-2.5 text-right">Utilisation %</th>
                  <th className="px-4 py-2.5 text-right">Valuation</th>
                  <th className="px-4 py-2.5 text-right">Maint. Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reportData?.byCategory || []).map((c) => (
                  <tr key={c.category}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {CATEGORY_META[c.category]?.label || c.category}
                    </td>
                    <td className="px-4 py-2.5 text-right">{c.records}</td>
                    <td className="px-4 py-2.5 text-right">{c.totalUnits}</td>
                    <td className="px-4 py-2.5 text-right">{c.availableUnits}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-indigo-700">
                      {c.utilizedUnits ?? Math.max(0, (c.totalUnits || 0) - (c.availableUnits || 0))}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                      {c.utilizationPercent ?? (c.totalUnits > 0 ? Math.round(((c.totalUnits - c.availableUnits) / c.totalUnits) * 100) : 0)}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                      {formatCurrencyInr(c.valuationInr)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-amber-700">
                      {formatCurrencyInr(c.maintenanceCostInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: PURCHASE REQUESTS & ASSET DISPOSAL RECORDS */}
      {subTab === 'procurement' && (
        <div className="space-y-5 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!purchaseForm.title.trim()) return;
              try {
                await api.createTask({
                  title: purchaseForm.title.trim(),
                  category: 'Inventory Purchase',
                  department: purchaseForm.department,
                  priority: purchaseForm.priority,
                  deadline: purchaseForm.deadline,
                  description: purchaseForm.description.trim() || 'Equipment / asset procurement request',
                });
                notify('success', 'Purchase request submitted and routed to Executive Approval Centre.');
                setPurchaseForm({
                  title: '',
                  department: 'Operations & Inventory',
                  priority: 'HIGH',
                  deadline: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                  description: '',
                });
                await loadAll();
              } catch (err) {
                notify('error', err?.message || 'Unable to submit purchase request');
              }
            }}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Submit Inventory Purchase Request</h3>
              <p className="text-xs text-slate-500">
                Procurement requests automatically surface inside the Executive Approval Centre for Principal sanction.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                required
                value={purchaseForm.title}
                onChange={(e) => setPurchaseForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Item & Quantity (e.g. 15 Lab Microscopes) *"
                className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl"
              />
              <select
                value={purchaseForm.priority}
                onChange={(e) => setPurchaseForm((f) => ({ ...f, priority: e.target.value }))}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="NORMAL">Normal Priority</option>
                <option value="HIGH">High Priority</option>
                <option value="URGENT">Urgent Replacement</option>
              </select>
              <input
                type="date"
                value={purchaseForm.deadline}
                onChange={(e) => setPurchaseForm((f) => ({ ...f, deadline: e.target.value }))}
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={purchaseForm.description}
                onChange={(e) => setPurchaseForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Estimated cost (INR), vendor, and academic/campus justification..."
                className="flex-1 min-w-[220px] px-3 py-2 border border-slate-200 rounded-xl"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
                + Submit Purchase Request
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase text-slate-500">
                Purchase &amp; Procurement Queue ({purchaseRequests.length})
              </div>
              {purchaseRequests.length === 0 ? (
                <div className="text-slate-400 py-2">No inventory purchase requests logged yet.</div>
              ) : (
                purchaseRequests.map((pr) => (
                  <div key={pr._id} className="rounded-xl bg-slate-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-indigo-700 mr-2">{pr.taskCode}</span>
                      <span className="font-semibold text-slate-900">{pr.title}</span>
                      {pr.description && <div className="text-[11px] text-slate-500">{pr.description}</div>}
                    </div>
                    <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                      {pr.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </form>

          {/* Asset Disposal / Retirement */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!disposeTargetId) return;
              try {
                await api.updateInventoryAsset(disposeTargetId, {
                  status: 'RETIRED',
                  condition: 'CONDEMNED',
                  notes: `[DISPOSED ${new Date().toISOString().slice(0, 10)}] ${disposeReason.trim() || 'End-of-life disposal authorized by Principal'}`,
                });
                notify('success', 'Asset marked RETIRED / DISPOSED in inventory register.');
                setDisposeTargetId('');
                setDisposeReason('');
                await loadAll();
              } catch (err) {
                notify('error', err?.message || 'Unable to record asset disposal');
              }
            }}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Asset Disposal &amp; Write-Off Records</h3>
              <p className="text-xs text-slate-500">
                Retire damaged or obsolete assets from active circulation and maintain an immutable disposal log.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                required
                value={disposeTargetId}
                onChange={(e) => setDisposeTargetId(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Select Asset to Dispose / Retire *</option>
                {(assets || [])
                  .filter((a) => a.status !== 'RETIRED')
                  .map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.assetTag} — {a.name} ({a.status})
                    </option>
                  ))}
              </select>
              <input
                required
                value={disposeReason}
                onChange={(e) => setDisposeReason(e.target.value)}
                placeholder="Disposal reason / e-waste vendor / write-off note *"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <button type="submit" disabled={!disposeTargetId} className="px-4 py-2 rounded-xl bg-rose-700 text-white font-semibold disabled:opacity-50">
                Record Asset Disposal
              </button>
            </div>

            <div className="pt-2 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase text-slate-500">
                Disposed / Retired Assets ({(assets || []).filter((a) => a.status === 'RETIRED' || a.condition === 'CONDEMNED').length})
              </div>
              {(assets || []).filter((a) => a.status === 'RETIRED' || a.condition === 'CONDEMNED').length === 0 ? (
                <div className="text-slate-400 py-2">No assets retired or disposed yet.</div>
              ) : (
                (assets || [])
                  .filter((a) => a.status === 'RETIRED' || a.condition === 'CONDEMNED')
                  .map((a) => (
                    <div key={a._id} className="rounded-xl bg-slate-50 px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-slate-700 mr-2">{a.assetTag}</span>
                        <span className="font-semibold text-slate-900">{a.name}</span>
                        {a.notes && <div className="text-[11px] text-slate-500">{a.notes}</div>}
                      </div>
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {a.status}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT ASSET */}
      <BottomSheetModal
        open={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title={editingAsset ? `Edit Asset — ${editingAsset.assetTag}` : 'Register School Asset'}
      >
        <form onSubmit={handleAssetSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Asset Tag *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingAsset)}
                value={assetForm.assetTag}
                onChange={(e) => setAssetForm((f) => ({ ...f, assetTag: e.target.value.toUpperCase() }))}
                placeholder="e.g. SV-SC-002"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={assetForm.category}
                onChange={(e) => setAssetForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="SMART_CLASSROOM">Smart Classroom Equipment</option>
                <option value="STEM_LAB">Science &amp; STEM Lab Inventory</option>
                <option value="FURNITURE">Furniture</option>
                <option value="COMPUTER_EQUIPMENT">Computer Equipment</option>
                <option value="SCHOOL_INFRASTRUCTURE">School Infrastructure</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Equipment / Asset Name *</label>
              <input
                type="text"
                required
                value={assetForm.name}
                onChange={(e) => setAssetForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Total Quantity</label>
              <input
                type="number"
                min="1"
                value={assetForm.quantityTotal}
                onChange={(e) => setAssetForm((f) => ({ ...f, quantityTotal: e.target.value, quantityAvailable: editingAsset ? f.quantityAvailable : e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Unit Cost (₹)</label>
              <input
                type="number"
                min="0"
                value={assetForm.unitCostInr}
                onChange={(e) => setAssetForm((f) => ({ ...f, unitCostInr: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Building / Wing</label>
              <input
                type="text"
                value={assetForm.locationWing}
                onChange={(e) => setAssetForm((f) => ({ ...f, locationWing: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Room / Lab</label>
              <input
                type="text"
                value={assetForm.roomNumber}
                onChange={(e) => setAssetForm((f) => ({ ...f, roomNumber: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAssetModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Save Asset
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: ALLOCATE ASSET */}
      <BottomSheetModal
        open={Boolean(allocTarget)}
        onClose={() => setAllocTarget(null)}
        title={`Allocate Asset — ${allocTarget?.name || ''}`}
      >
        <form onSubmit={handleAllocateSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Room / Lab / Wing *</label>
              <input
                type="text"
                required
                value={allocForm.roomOrLocation}
                onChange={(e) => setAllocForm((f) => ({ ...f, roomOrLocation: e.target.value }))}
                placeholder="e.g. Class 9-A Smart Room"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Quantity (Max {allocTarget?.quantityAvailable ?? 0})</label>
              <input
                type="number"
                required
                min="1"
                max={allocTarget?.quantityAvailable || 1}
                value={allocForm.quantityAllocated}
                onChange={(e) => setAllocForm((f) => ({ ...f, quantityAllocated: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Custodian Name</label>
              <input
                type="text"
                value={allocForm.custodianName}
                onChange={(e) => setAllocForm((f) => ({ ...f, custodianName: e.target.value }))}
                placeholder="Class Teacher / Lab In-charge"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={allocForm.notes}
                onChange={(e) => setAllocForm((f) => ({ ...f, notes: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAllocTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
              Confirm Allocation
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: LOG MAINTENANCE */}
      <BottomSheetModal
        open={Boolean(maintTarget)}
        onClose={() => setMaintTarget(null)}
        title={`Log Maintenance — ${maintTarget?.name || ''}`}
      >
        <form onSubmit={handleMaintSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Service Type</label>
              <select
                value={maintForm.maintenanceType}
                onChange={(e) => setMaintForm((f) => ({ ...f, maintenanceType: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {['REPAIR', 'PREVENTIVE', 'CALIBRATION', 'REPLACEMENT', 'INSPECTION'].map((mt) => (
                  <option key={mt} value={mt}>
                    {mt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Vendor / Technician</label>
              <input
                type="text"
                value={maintForm.technicianOrVendor}
                onChange={(e) => setMaintForm((f) => ({ ...f, technicianOrVendor: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Cost (₹)</label>
              <input
                type="number"
                min="0"
                value={maintForm.costInr}
                onChange={(e) => setMaintForm((f) => ({ ...f, costInr: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Issue / Work Description *</label>
            <textarea
              rows={3}
              required
              value={maintForm.issueDescription}
              onChange={(e) => setMaintForm((f) => ({ ...f, issueDescription: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMaintTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-white font-semibold">
              Log Maintenance
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
