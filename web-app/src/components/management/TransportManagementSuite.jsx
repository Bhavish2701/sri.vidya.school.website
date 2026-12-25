import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Bus,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileSpreadsheet,
  MapPin,
  Megaphone,
  Navigation,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Route,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, formatCurrencyInr } from '../../lib/format';

const DOC_TYPES = [
  { value: 'INSURANCE', label: 'Motor Insurance' },
  { value: 'FITNESS_CERTIFICATE', label: 'RTA Fitness Certificate (FC)' },
  { value: 'PERMIT', label: 'Institution Bus Permit' },
  { value: 'POLLUTION_PUC', label: 'Pollution Control (PUC)' },
  { value: 'ROAD_TAX', label: 'Road Tax Receipt' },
  { value: 'RC_BOOK', label: 'Registration Certificate (RC)' },
  { value: 'DRIVER_LICENSE', label: 'Heavy Vehicle Driver License' },
];

const STATUS_BADGE = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MAINTENANCE: 'bg-amber-50 text-amber-800 border-amber-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  EXPIRING_SOON: 'bg-orange-50 text-orange-800 border-orange-200',
  EXPIRED: 'bg-rose-50 text-rose-700 border-rose-200',
  URGENT: 'bg-rose-50 text-rose-700 border-rose-200',
  NORMAL: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function TransportManagementSuite({ user = null, students = [], onReload }) {
  const [subTab, setSubTab] = useState('fleet');
  // 'fleet' | 'routes' | 'allocations' | 'fees' | 'documents' | 'notices' | 'compliance'

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [search, setSearch] = useState('');

  // Data
  const [overview, setOverview] = useState({ summary: {}, vehicles: [], routes: [], allocations: [] });
  const [feesData, setFeesData] = useState({ routeSlabs: [], studentFeeRows: [], totalEstimatedAnnual: 0 });
  const [notices, setNotices] = useState([]);
  const [oversight, setOversight] = useState(null);

  const isExecutiveSupervisor = [
    'SUPER_ADMIN',
    'PLATFORM_ADMIN',
    'PRINCIPAL',
    'VICE_PRINCIPAL',
    'SUB_SUPER_ADMIN',
  ].includes(String(user?.role || '').toUpperCase());

  // Vehicle modal
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [vehicleForm, setVehicleForm] = useState({
    vehicleCode: '',
    busNumber: '',
    modelName: 'Ashok Leyland Sunshine 42-Seater',
    capacity: '40',
    fuelType: 'DIESEL',
    driverName: '',
    driverPhone: '',
    driverLicenseNo: '',
    attendantName: '',
    attendantPhone: '',
    gpsDeviceId: '',
    status: 'ACTIVE',
  });

  // Route modal
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState(null);
  const [routeForm, setRouteForm] = useState({
    routeCode: '',
    routeName: '',
    vehicle: '',
    startPoint: '',
    endPoint: 'Sri Vidya Campus, Chinnamushidiwada',
    distanceKm: '12',
    morningDeparture: '07:30 AM',
    eveningDeparture: '04:05 PM',
    annualFee: '12000',
    termFee: '4000',
    monthlyFee: '1200',
    status: 'ACTIVE',
  });

  // Stop modal
  const [stopModalRoute, setStopModalRoute] = useState(null);
  const [stopForm, setStopForm] = useState({
    stopName: '',
    landmark: '',
    sequenceOrder: '1',
    pickupTime: '07:45 AM',
    dropTime: '04:30 PM',
    feeSlabAnnual: '12000',
    feeSlabMonthly: '1200',
  });

  // Student Allocation modal
  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [allocForm, setAllocForm] = useState({
    studentId: '',
    routeId: '',
    stopId: '',
  });

  // Vehicle Document modal
  const [docModalVehicle, setDocModalVehicle] = useState(null);
  const [docForm, setDocForm] = useState({
    docType: 'INSURANCE',
    title: '',
    documentNumber: '',
    issuer: '',
    issueDate: new Date().toISOString().slice(0, 10),
    expiryDate: '',
    status: 'VERIFIED',
    notes: '',
  });

  // Notice modal
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    message: '',
    routeCode: 'ALL',
    priority: 'NORMAL',
    recipientRole: 'PARENT',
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
      const [ovRes, feeRes, notRes] = await Promise.all([
        api.getTransportOverview().catch(() => null),
        api.getTransportFeesOverview().catch(() => null),
        api.getTransportNotices().catch(() => null),
      ]);
      if (ovRes) setOverview(ovRes?.data || ovRes);
      if (feeRes) setFeesData(feeRes?.data || feeRes);
      if (notRes) setNotices(notRes?.data?.notices || notRes?.notices || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const vehicles = overview?.vehicles || [];
  const routes = overview?.routes || [];
  const allocations = overview?.allocations || [];
  const summary = overview?.summary || {};

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vehicles;
    return vehicles.filter((v) =>
      `${v.vehicleCode} ${v.busNumber} ${v.driverName} ${v.modelName}`.toLowerCase().includes(q)
    );
  }, [vehicles, search]);

  const filteredRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter((r) => {
      const stopText = (r.stops || []).map((s) => s.stopName).join(' ');
      return `${r.routeCode} ${r.routeName} ${r.busNumber} ${stopText}`.toLowerCase().includes(q);
    });
  }, [routes, search]);

  const filteredAllocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allocations;
    return allocations.filter((s) =>
      `${s.fullName} ${s.admissionNo} ${s.transportDetails?.assignedRoute || ''} ${s.transportDetails?.pickupStop || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [allocations, search]);

  const allDocuments = useMemo(() => {
    const list = [];
    for (const v of vehicles) {
      for (const d of v.documents || []) {
        list.push({
          ...d,
          vehicleId: v._id,
          vehicleCode: v.vehicleCode,
          busNumber: v.busNumber,
        });
      }
    }
    const q = search.trim().toLowerCase();
    return q
      ? list.filter((d) =>
          `${d.busNumber} ${d.vehicleCode} ${d.title} ${d.docType} ${d.documentNumber}`.toLowerCase().includes(q)
        )
      : list;
  }, [vehicles, search]);

  const selectedAllocRoute = useMemo(
    () => routes.find((r) => r._id === allocForm.routeId),
    [routes, allocForm.routeId]
  );

  // Handlers
  function openVehicleModal(v = null) {
    setEditingVehicle(v);
    setVehicleForm(
      v
        ? {
            vehicleCode: v.vehicleCode || '',
            busNumber: v.busNumber || '',
            modelName: v.modelName || '',
            capacity: String(v.capacity || 40),
            fuelType: v.fuelType || 'DIESEL',
            driverName: v.driverName || '',
            driverPhone: v.driverPhone || '',
            driverLicenseNo: v.driverLicenseNo || '',
            attendantName: v.attendantName || '',
            attendantPhone: v.attendantPhone || '',
            gpsDeviceId: v.gpsDeviceId || '',
            status: v.status || 'ACTIVE',
          }
        : {
            vehicleCode: '',
            busNumber: '',
            modelName: 'Ashok Leyland Sunshine 42-Seater',
            capacity: '40',
            fuelType: 'DIESEL',
            driverName: '',
            driverPhone: '',
            driverLicenseNo: '',
            attendantName: '',
            attendantPhone: '',
            gpsDeviceId: '',
            status: 'ACTIVE',
          }
    );
    setVehicleModalOpen(true);
  }

  async function handleVehicleSubmit(e) {
    e.preventDefault();
    try {
      const payload = { ...vehicleForm, capacity: Number(vehicleForm.capacity) || 40 };
      if (editingVehicle) {
        await api.updateTransportVehicle(editingVehicle._id, payload);
        notify('success', 'Bus fleet record updated.');
      } else {
        await api.createTransportVehicle(payload);
        notify('success', 'New bus added to fleet.');
      }
      setVehicleModalOpen(false);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not save vehicle');
    }
  }

  function openRouteModal(r = null) {
    setEditingRoute(r);
    setRouteForm(
      r
        ? {
            routeCode: r.routeCode || '',
            routeName: r.routeName || '',
            vehicle: r.vehicle?._id || r.vehicle || '',
            startPoint: r.startPoint || '',
            endPoint: r.endPoint || 'Sri Vidya Campus, Chinnamushidiwada',
            distanceKm: String(r.distanceKm || 12),
            morningDeparture: r.morningDeparture || '07:30 AM',
            eveningDeparture: r.eveningDeparture || '04:05 PM',
            annualFee: String(r.annualFee || 12000),
            termFee: String(r.termFee || 4000),
            monthlyFee: String(r.monthlyFee || 1200),
            status: r.status || 'ACTIVE',
          }
        : {
            routeCode: '',
            routeName: '',
            vehicle: '',
            startPoint: '',
            endPoint: 'Sri Vidya Campus, Chinnamushidiwada',
            distanceKm: '12',
            morningDeparture: '07:30 AM',
            eveningDeparture: '04:05 PM',
            annualFee: '12000',
            termFee: '4000',
            monthlyFee: '1200',
            status: 'ACTIVE',
          }
    );
    setRouteModalOpen(true);
  }

  async function handleRouteSubmit(e) {
    e.preventDefault();
    try {
      const payload = {
        ...routeForm,
        distanceKm: Number(routeForm.distanceKm) || 0,
        annualFee: Number(routeForm.annualFee) || 0,
        termFee: Number(routeForm.termFee) || 0,
        monthlyFee: Number(routeForm.monthlyFee) || 0,
      };
      if (editingRoute) {
        await api.updateTransportRoute(editingRoute._id, payload);
        notify('success', 'Transport route updated.');
      } else {
        await api.createTransportRoute(payload);
        notify('success', 'Transport route created.');
      }
      setRouteModalOpen(false);
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not save route');
    }
  }

  async function handleAddStop(e) {
    e.preventDefault();
    if (!stopModalRoute) return;
    try {
      await api.addTransportStop(stopModalRoute._id, {
        ...stopForm,
        sequenceOrder: Number(stopForm.sequenceOrder) || 1,
        feeSlabAnnual: Number(stopForm.feeSlabAnnual) || 0,
        feeSlabMonthly: Number(stopForm.feeSlabMonthly) || 0,
      });
      setStopModalRoute(null);
      notify('success', 'Bus stop added cleanly.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not add bus stop');
    }
  }

  async function handleDeleteStop(routeId, stopId) {
    if (!window.confirm('Remove this bus stop from the route?')) return;
    try {
      await api.deleteTransportStop(routeId, stopId);
      notify('success', 'Bus stop removed.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not remove stop');
    }
  }

  async function handleAllocateSubmit(e) {
    e.preventDefault();
    try {
      await api.allocateStudentTransport(allocForm);
      setAllocModalOpen(false);
      notify('success', 'Student allocated to transport route.');
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Allocation failed');
    }
  }

  async function handleRemoveAllocation(studentId) {
    if (!window.confirm('Remove transport allocation for this student?')) return;
    try {
      await api.removeStudentTransportAllocation(studentId);
      notify('success', 'Student transport allocation removed.');
      await loadAll();
      onReload?.();
    } catch (err) {
      notify('error', err.message || 'Could not remove allocation');
    }
  }

  async function handleAddDocument(e) {
    e.preventDefault();
    if (!docModalVehicle) return;
    try {
      await api.addVehicleDocument(docModalVehicle._id, docForm);
      setDocModalVehicle(null);
      notify('success', 'Vehicle compliance document saved.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not save document');
    }
  }

  async function handleDeleteDocument(vehicleId, docId) {
    if (!window.confirm('Delete this vehicle compliance document?')) return;
    try {
      await api.deleteVehicleDocument(vehicleId, docId);
      notify('success', 'Vehicle document deleted.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not delete document');
    }
  }

  async function handlePublishNotice(e) {
    e.preventDefault();
    try {
      await api.createTransportNotice(noticeForm);
      setNoticeModalOpen(false);
      setNoticeForm({ title: '', message: '', routeCode: 'ALL', priority: 'NORMAL', recipientRole: 'PARENT' });
      notify('success', 'Transport advisory published to parent & student portals.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not publish notice');
    }
  }

  async function handleDeleteNotice(id) {
    if (!window.confirm('Delete this transport notice?')) return;
    try {
      await api.deleteTransportNotice(id);
      notify('success', 'Transport notice removed.');
      await loadAll();
    } catch (err) {
      notify('error', err.message || 'Could not delete notice');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Transport Management Desk</h2>
          <p className="text-sm text-slate-500 mt-1">
            Bus fleet operations, routes &amp; stops, student seat allocations, transport fee slabs, vehicle compliance documents &amp; route advisories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openVehicleModal(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Add Bus
          </button>
          <button
            onClick={() => openRouteModal(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Route className="w-4 h-4" />
            Add Route
          </button>
          <button
            onClick={() => {
              setAllocForm({ studentId: '', routeId: routes[0]?._id || '', stopId: routes[0]?.stops?.[0]?._id || '' });
              setAllocModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Users className="w-4 h-4" />
            Allocate Student
          </button>
          <button
            onClick={() => setNoticeModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Megaphone className="w-4 h-4" />
            Post Notice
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
            <span>Bus Fleet</span>
            <Bus className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {summary.activeVehicles || 0} / {summary.totalVehicles || 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">{summary.totalCapacity || 0} active seats</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Routes &amp; Stops</span>
            <Navigation className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.totalRoutes || 0} Routes</div>
          <p className="text-xs text-slate-500 mt-1">{summary.totalStops || 0} pickup stops</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Allocated Students</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">{summary.allocatedStudentsCount || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Active bus riders</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Est. Transport Fee</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1.5">
            {formatCurrencyInr(feesData.totalEstimatedAnnual || 0)}
          </div>
          <p className="text-xs text-slate-500 mt-1">Annualized rider projection</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Docs Alert</span>
            <FileCheck2 className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1.5">{summary.expiringDocsCount || 0}</div>
          <p className="text-xs text-slate-500 mt-1">Expiring / expired docs</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'fleet', label: `Bus Fleet (${vehicles.length})`, icon: Bus },
          { key: 'routes', label: `Routes & Bus Stops (${routes.length})`, icon: MapPin },
          { key: 'allocations', label: `Student Allocations (${allocations.length})`, icon: Users },
          { key: 'fees', label: 'Transport Fees', icon: Wallet },
          { key: 'documents', label: `Vehicle Documents (${allDocuments.length})`, icon: FileCheck2 },
          { key: 'notices', label: `Transport Notices (${notices.length})`, icon: Bell },
          { key: 'reports', label: 'Transport Reports', icon: FileSpreadsheet },
          ...(isExecutiveSupervisor
            ? [{ key: 'compliance', label: 'Compliance & Complaints', icon: ShieldAlert }]
            : []),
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

      {/* Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bus number, route, stop, student or document..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* TAB 1: BUS FLEET INFORMATION */}
      {subTab === 'fleet' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVehicles.map((v) => {
            const linkedRoute = routes.find((r) => String(r.vehicle?._id || r.vehicle) === String(v._id));
            return (
              <div key={v._id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold bg-slate-900 text-white px-2 py-0.5 rounded-md">
                        {v.vehicleCode}
                      </span>
                      <span className="text-sm font-bold text-slate-900">{v.busNumber}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">{v.modelName}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[v.status]}`}>
                    {v.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div>
                    <div className="text-slate-400">Driver</div>
                    <div className="font-semibold text-slate-800">{v.driverName}</div>
                    <div className="text-[11px] text-slate-500">{v.driverPhone}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Capacity / Fuel</div>
                    <div className="font-semibold text-slate-800">{v.capacity} Seats</div>
                    <div className="text-[11px] text-slate-500">{v.fuelType}</div>
                  </div>
                </div>

                <div className="text-xs text-slate-600 space-y-0.5">
                  <div>Route: <strong>{linkedRoute ? linkedRoute.routeName : 'Standby / Spare'}</strong></div>
                  <div>Attendant: {v.attendantName || 'Not Assigned'} {v.gpsDeviceId ? `• GPS: ${v.gpsDeviceId}` : ''}</div>
                  <div>Compliance Docs: <strong>{(v.documents || []).length}</strong> on file</div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setDocModalVehicle(v);
                      setDocForm({
                        docType: 'INSURANCE',
                        title: '',
                        documentNumber: '',
                        issuer: '',
                        issueDate: new Date().toISOString().slice(0, 10),
                        expiryDate: '',
                        status: 'VERIFIED',
                        notes: '',
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-[11px] font-semibold hover:bg-indigo-100"
                  >
                    + Document
                  </button>
                  <button
                    onClick={() => openVehicleModal(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-medium hover:bg-slate-50"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit Bus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: TRANSPORT ROUTES & BUS STOP MANAGEMENT */}
      {subTab === 'routes' && (
        <div className="space-y-4">
          {filteredRoutes.map((r) => (
            <div key={r._id} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-indigo-600 text-white px-2 py-0.5 rounded-md">
                      {r.routeCode}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{r.routeName}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[r.status]}`}>
                      {r.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Bus: <strong>{r.busNumber || 'Unassigned'}</strong> • Departure: {r.morningDeparture} / Return: {r.eveningDeparture} • Standard Fee: {formatCurrencyInr(r.annualFee)}/yr ({formatCurrencyInr(r.monthlyFee)}/mo)
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setStopModalRoute(r);
                      setStopForm({
                        stopName: '',
                        landmark: '',
                        sequenceOrder: String((r.stops?.length || 0) + 1),
                        pickupTime: '07:45 AM',
                        dropTime: '04:30 PM',
                        feeSlabAnnual: String(r.annualFee || 12000),
                        feeSlabMonthly: String(r.monthlyFee || 1200),
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    + Add Bus Stop
                  </button>
                  <button
                    onClick={() => openRouteModal(r)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50"
                  >
                    Edit Route
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">#</th>
                      <th className="px-4 py-2.5">Stop Name</th>
                      <th className="px-4 py-2.5">Landmark</th>
                      <th className="px-4 py-2.5">Morning Pickup</th>
                      <th className="px-4 py-2.5">Evening Drop</th>
                      <th className="px-4 py-2.5 text-right">Stop Fee (Annual / Monthly)</th>
                      <th className="px-4 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(r.stops || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                          No stops added to this route yet.
                        </td>
                      </tr>
                    ) : (
                      (r.stops || []).map((st) => (
                        <tr key={st._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-mono text-slate-500">{st.sequenceOrder}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{st.stopName}</td>
                          <td className="px-4 py-2.5 text-slate-600">{st.landmark || '—'}</td>
                          <td className="px-4 py-2.5 text-emerald-700 font-medium">{st.pickupTime}</td>
                          <td className="px-4 py-2.5 text-indigo-700 font-medium">{st.dropTime}</td>
                          <td className="px-4 py-2.5 text-right font-medium text-slate-800">
                            {formatCurrencyInr(st.feeSlabAnnual)} / {formatCurrencyInr(st.feeSlabMonthly)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              onClick={() => handleDeleteStop(r._id, st._id)}
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Remove Stop"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: STUDENT ROUTE ALLOCATION */}
      {subTab === 'allocations' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Allocated Bus Riders ({filteredAllocations.length})
            </h3>
            <button
              onClick={() => {
                setAllocForm({ studentId: '', routeId: routes[0]?._id || '', stopId: routes[0]?.stops?.[0]?._id || '' });
                setAllocModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              + Allocate Student
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Assigned Route &amp; Bus</th>
                  <th className="px-4 py-3 font-semibold">Boarding Stop &amp; Timings</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAllocations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      No students allocated to school transport yet.
                    </td>
                  </tr>
                ) : (
                  filteredAllocations.map((stu) => {
                    const td = stu.transportDetails || {};
                    return (
                      <tr key={stu._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{stu.fullName}</div>
                          <div className="text-[11px] text-slate-500">{stu.admissionNo}</div>
                        </td>
                        <td className="px-4 py-3">
                          {formatClassLabel(stu.class)}-{stu.section}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">{td.assignedRoute}</div>
                          <div className="text-[11px] text-slate-500">Bus: {td.busNumber}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div className="font-medium text-slate-800">{td.pickupStop}</div>
                          <div className="text-[11px] text-slate-400">
                            Pickup: {td.pickupTime} • Drop: {td.dropTime}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => handleRemoveAllocation(stu._id)}
                            className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-medium hover:bg-rose-50"
                          >
                            Unallocate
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

      {/* TAB 4: TRANSPORT FEE INFORMATION */}
      {subTab === 'fees' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-semibold text-slate-800">
              Route-wise Transport Fee Structure &amp; Revenue Projection
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Route</th>
                    <th className="px-4 py-3 font-semibold">Bus</th>
                    <th className="px-4 py-3 font-semibold text-right">Monthly Slab</th>
                    <th className="px-4 py-3 font-semibold text-right">Term Slab</th>
                    <th className="px-4 py-3 font-semibold text-right">Annual Slab</th>
                    <th className="px-4 py-3 font-semibold text-right">Allocated Riders</th>
                    <th className="px-4 py-3 font-semibold text-right">Projected Annual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(feesData.routeSlabs || []).map((rs) => (
                    <tr key={rs.routeId}>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {rs.routeCode} • {rs.routeName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{rs.busNumber || '—'}</td>
                      <td className="px-4 py-3 text-right">{formatCurrencyInr(rs.monthlyFee)}</td>
                      <td className="px-4 py-3 text-right">{formatCurrencyInr(rs.termFee)}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatCurrencyInr(rs.annualFee)}</td>
                      <td className="px-4 py-3 text-right">{rs.allocatedRiders}</td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">
                        {formatCurrencyInr(rs.estimatedAnnualRevenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-semibold text-slate-800">
              Student-wise Transport Fee Mapping ({(feesData.studentFeeRows || []).length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Stop / Route</th>
                    <th className="px-4 py-3 font-semibold text-right">Stop Annual Slab</th>
                    <th className="px-4 py-3 font-semibold text-right">Ledger Transport Billed</th>
                    <th className="px-4 py-3 font-semibold">Ledger Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(feesData.studentFeeRows || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Allocate students to routes to view transport fee slabs here.
                      </td>
                    </tr>
                  ) : (
                    (feesData.studentFeeRows || []).map((row) => (
                      <tr key={row.studentId}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{row.fullName}</div>
                          <div className="text-[11px] text-slate-500">
                            {row.admissionNo} • {formatClassLabel(row.class)}-{row.section}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800">{row.pickupStop}</div>
                          <div className="text-[11px] text-slate-500">{row.assignedRoute}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">{formatCurrencyInr(row.annualSlab)}</td>
                        <td className="px-4 py-3 text-right">{formatCurrencyInr(row.billedTransportFee)}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium">
                            {row.ledgerStatus}
                          </span>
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

      {/* TAB 5: VEHICLE DOCUMENTS */}
      {subTab === 'documents' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Fleet Statutory Compliance Documents ({allDocuments.length})
            </h3>
            <span className="text-xs text-slate-500">Insurance, Fitness (FC), Permits, PUC, RC &amp; Driver Licenses</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Bus</th>
                  <th className="px-4 py-3 font-semibold">Document</th>
                  <th className="px-4 py-3 font-semibold">Number &amp; Issuer</th>
                  <th className="px-4 py-3 font-semibold">Expiry Date</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allDocuments.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-slate-900">{d.vehicleCode}</div>
                      <div className="text-[11px] text-slate-500">{d.busNumber}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{d.title}</div>
                      <div className="text-[11px] text-slate-500">{d.docType}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div className="font-mono">{d.documentNumber || '—'}</div>
                      <div className="text-[11px] text-slate-400">{d.issuer || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{fmtDate(d.expiryDate)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_BADGE[d.status] || 'bg-slate-50'}`}>
                        {d.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeleteDocument(d.vehicleId, d._id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        title="Delete Document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: TRANSPORT NOTICES */}
      {subTab === 'notices' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white border border-slate-200 rounded-2xl p-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Transport Advisories &amp; Route Alerts</h3>
              <p className="text-xs text-slate-500">
                Notices posted here are delivered directly to Parent &amp; Student transport dashboards.
              </p>
            </div>
            <button
              onClick={() => setNoticeModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
            >
              + Publish Transport Notice
            </button>
          </div>

          <div className="space-y-3">
            {notices.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-400">
                No transport notices published yet.
              </div>
            ) : (
              notices.map((n) => (
                <div key={n._id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{n.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE[n.priority] || STATUS_BADGE.NORMAL}`}>
                        {n.priority}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px]">
                        Route: {n.routeCode} • Audience: {n.recipientRole}
                      </span>
                    </div>
                    <p className="text-slate-600">{n.message}</p>
                    <div className="text-[11px] text-slate-400">Published {fmtDate(n.createdAt)}</div>
                  </div>
                  <button
                    onClick={() => handleDeleteNotice(n._id)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    title="Delete Notice"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 7: SUB SUPER ADMIN COMPLIANCE & COMPLAINTS MONITOR */}
      {subTab === 'compliance' && isExecutiveSupervisor && (
        <div className="space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Vehicle Compliance &amp; Transport Complaints Oversight</h3>
              <p className="text-xs text-slate-500">
                Monitor mandatory vehicle documentation (Insurance, Fitness FC, Permit, PUC) and review parent/student transport complaints.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await api.getSubSuperAdminTransportOversight();
                  setOversight(res?.data || null);
                } catch {}
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-semibold text-white hover:bg-slate-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Scan Compliance &amp; Complaints
            </button>
          </div>

          {!oversight ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
              <p className="text-slate-600">Click &ldquo;Scan Compliance &amp; Complaints&rdquo; to load the latest fleet compliance and complaint register.</p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await api.getSubSuperAdminTransportOversight();
                    setOversight(res?.data || null);
                  } catch {}
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white"
              >
                Load Transport Oversight
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Compliant Buses</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">
                    {oversight.complianceSummary?.compliantVehicles ?? 0} / {oversight.complianceSummary?.totalVehicles ?? 0}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Expired / Missing Docs</div>
                  <div className="text-2xl font-bold text-rose-700 mt-1">
                    {(oversight.complianceSummary?.totalExpired ?? 0) + (oversight.complianceSummary?.totalMissingMandatory ?? 0)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Expiring Within 30d</div>
                  <div className="text-2xl font-bold text-amber-700 mt-1">
                    {oversight.complianceSummary?.totalExpiringSoon ?? 0}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Transport Complaints</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {oversight.complianceSummary?.openComplaintsCount ?? 0} open ({oversight.complianceSummary?.complaintsCount ?? 0} total)
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-800">
                  Fleet Mandatory Document Compliance Matrix
                </div>
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Bus</th>
                      <th className="px-4 py-2.5">Driver</th>
                      <th className="px-4 py-2.5">Docs Status</th>
                      <th className="px-4 py-2.5">Missing Mandatory</th>
                      <th className="px-4 py-2.5 text-right">Compliance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(oversight.vehicleCompliance || []).map((vc) => (
                      <tr key={vc.vehicleId}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{vc.vehicleCode} • {vc.busNumber}</td>
                        <td className="px-4 py-2.5 text-slate-600">{vc.driverName} ({vc.driverPhone})</td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">
                          {vc.verifiedDocs} OK • {vc.expiringSoonDocs} expiring • {vc.expiredDocs} expired
                        </td>
                        <td className="px-4 py-2.5 text-rose-700 font-mono text-[11px]">
                          {vc.missingMandatory?.length > 0 ? vc.missingMandatory.join(', ') : 'None'}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${vc.isCompliant ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                            {vc.isCompliant ? 'COMPLIANT' : 'ACTION NEEDED'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-800">
                  Transport-Related Complaints &amp; Enquiries ({(oversight.complaints || []).length})
                </div>
                {(oversight.complaints || []).length === 0 ? (
                  <div className="p-8 text-center text-slate-400">No transport-related complaints logged.</div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {oversight.complaints.map((cp) => (
                      <div key={`${cp.source}-${cp.id}`} className="p-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-indigo-700">{cp.reference}</span>
                            <span className="font-bold text-slate-900">{cp.subject}</span>
                          </div>
                          <div className="text-slate-600 mt-0.5">{cp.description}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            By {cp.submittedBy} {cp.phone ? `(${cp.phone})` : ''} • {fmtDate(cp.createdAt)}
                          </div>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                          {cp.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 8: TRANSPORT REPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Fleet, Route Utilization &amp; Transport Fee Report</h3>
              <p className="text-xs text-slate-500">
                {vehicles.length} vehicles ({summary.totalCapacity || 0} seats) • {routes.length} routes • {allocations.length} student riders • Est. Annual Fee {formatCurrencyInr(feesData.totalEstimatedAnnual || 0)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const csvRows = [
                    ['Route Code', 'Route Name', 'Bus', 'Allocated Riders', 'Stops', 'Annual Fee (INR)', 'Monthly Fee (INR)', 'Status'],
                    ...routes.map((r) => [
                      r.routeCode,
                      r.routeName,
                      r.busNumber || r.vehicle?.busNumber || '—',
                      allocations.filter((a) => a.assignedRoute === r.routeName).length,
                      Array.isArray(r.stops) ? r.stops.length : 0,
                      r.annualFee || 0,
                      r.monthlyFee || 0,
                      r.status || 'ACTIVE',
                    ]),
                  ];
                  const csv = csvRows.map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'transport-operations-report.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Report
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Route</th>
                  <th className="px-4 py-3 font-semibold">Assigned Bus</th>
                  <th className="px-4 py-3 font-semibold text-right">Stops</th>
                  <th className="px-4 py-3 font-semibold text-right">Allocated Riders</th>
                  <th className="px-4 py-3 font-semibold text-right">Annual Fee</th>
                  <th className="px-4 py-3 font-semibold text-right">Est. Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {routes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No transport routes configured yet.
                    </td>
                  </tr>
                ) : (
                  routes.map((r) => {
                    const riderCount = allocations.filter((a) => a.assignedRoute === r.routeName).length;
                    return (
                      <tr key={r._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{r.routeName}</div>
                          <div className="font-mono text-[11px] text-slate-500">{r.routeCode}</div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{r.busNumber || r.vehicle?.busNumber || '—'}</td>
                        <td className="px-4 py-2.5 text-right">{Array.isArray(r.stops) ? r.stops.length : 0}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{riderCount}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrencyInr(r.annualFee || 0)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                          {formatCurrencyInr(riderCount * (r.annualFee || 0))}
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

      {/* MODAL: ADD / EDIT VEHICLE */}
      <BottomSheetModal
        open={vehicleModalOpen}
        onClose={() => setVehicleModalOpen(false)}
        title={editingVehicle ? `Edit Bus — ${editingVehicle.vehicleCode}` : 'Add School Bus to Fleet'}
      >
        <form onSubmit={handleVehicleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Vehicle Code *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingVehicle)}
                value={vehicleForm.vehicleCode}
                onChange={(e) => setVehicleForm((f) => ({ ...f, vehicleCode: e.target.value.toUpperCase() }))}
                placeholder="e.g. BUS-04"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Registration / Bus No *</label>
              <input
                type="text"
                required
                value={vehicleForm.busNumber}
                onChange={(e) => setVehicleForm((f) => ({ ...f, busNumber: e.target.value.toUpperCase() }))}
                placeholder="e.g. AP 31 TZ 4044"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Model</label>
              <input
                type="text"
                value={vehicleForm.modelName}
                onChange={(e) => setVehicleForm((f) => ({ ...f, modelName: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Seating Capacity *</label>
              <input
                type="number"
                required
                min="8"
                value={vehicleForm.capacity}
                onChange={(e) => setVehicleForm((f) => ({ ...f, capacity: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Driver Name *</label>
              <input
                type="text"
                required
                value={vehicleForm.driverName}
                onChange={(e) => setVehicleForm((f) => ({ ...f, driverName: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Driver Phone *</label>
              <input
                type="text"
                required
                value={vehicleForm.driverPhone}
                onChange={(e) => setVehicleForm((f) => ({ ...f, driverPhone: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Attendant Name</label>
              <input
                type="text"
                value={vehicleForm.attendantName}
                onChange={(e) => setVehicleForm((f) => ({ ...f, attendantName: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fleet Status</label>
              <select
                value={vehicleForm.status}
                onChange={(e) => setVehicleForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setVehicleModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Save Bus
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: ADD / EDIT ROUTE */}
      <BottomSheetModal
        open={routeModalOpen}
        onClose={() => setRouteModalOpen(false)}
        title={editingRoute ? `Edit Route — ${editingRoute.routeCode}` : 'Create Transport Route'}
      >
        <form onSubmit={handleRouteSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Route Code *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingRoute)}
                value={routeForm.routeCode}
                onChange={(e) => setRouteForm((f) => ({ ...f, routeCode: e.target.value.toUpperCase() }))}
                placeholder="e.g. RT-04"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assigned Bus</label>
              <select
                value={routeForm.vehicle}
                onChange={(e) => setRouteForm((f) => ({ ...f, vehicle: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Unassigned</option>
                {vehicles.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.vehicleCode} — {v.busNumber} ({v.capacity} seats)
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Route Name *</label>
              <input
                type="text"
                required
                value={routeForm.routeName}
                onChange={(e) => setRouteForm((f) => ({ ...f, routeName: e.target.value }))}
                placeholder="e.g. Route 4 • Gopalapatnam – NAD – School"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Annual Fee (₹)</label>
              <input
                type="number"
                min="0"
                value={routeForm.annualFee}
                onChange={(e) => setRouteForm((f) => ({ ...f, annualFee: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Monthly Fee (₹)</label>
              <input
                type="number"
                min="0"
                value={routeForm.monthlyFee}
                onChange={(e) => setRouteForm((f) => ({ ...f, monthlyFee: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRouteModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold">
              Save Route
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: ADD BUS STOP */}
      <BottomSheetModal
        open={Boolean(stopModalRoute)}
        onClose={() => setStopModalRoute(null)}
        title={`Add Bus Stop — ${stopModalRoute?.routeCode || ''}`}
      >
        <form onSubmit={handleAddStop} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Stop Name *</label>
              <input
                type="text"
                required
                value={stopForm.stopName}
                onChange={(e) => setStopForm((f) => ({ ...f, stopName: e.target.value }))}
                placeholder="e.g. BRTS Junction"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Landmark</label>
              <input
                type="text"
                value={stopForm.landmark}
                onChange={(e) => setStopForm((f) => ({ ...f, landmark: e.target.value }))}
                placeholder="Opposite Bank / Temple"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Morning Pickup</label>
              <input
                type="text"
                value={stopForm.pickupTime}
                onChange={(e) => setStopForm((f) => ({ ...f, pickupTime: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Evening Drop</label>
              <input
                type="text"
                value={stopForm.dropTime}
                onChange={(e) => setStopForm((f) => ({ ...f, dropTime: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Stop Annual Fee (₹)</label>
              <input
                type="number"
                min="0"
                value={stopForm.feeSlabAnnual}
                onChange={(e) => setStopForm((f) => ({ ...f, feeSlabAnnual: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sequence #</label>
              <input
                type="number"
                min="1"
                value={stopForm.sequenceOrder}
                onChange={(e) => setStopForm((f) => ({ ...f, sequenceOrder: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStopModalRoute(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">
              Add Stop
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: ALLOCATE STUDENT ROUTE */}
      <BottomSheetModal
        open={allocModalOpen}
        onClose={() => setAllocModalOpen(false)}
        title="Allocate Student to Bus Route & Stop"
      >
        <form onSubmit={handleAllocateSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Student *</label>
            <select
              required
              value={allocForm.studentId}
              onChange={(e) => setAllocForm((f) => ({ ...f, studentId: e.target.value }))}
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
            <label className="block font-semibold text-slate-700 mb-1">Transport Route *</label>
            <select
              required
              value={allocForm.routeId}
              onChange={(e) => {
                const rt = routes.find((r) => r._id === e.target.value);
                setAllocForm((f) => ({
                  ...f,
                  routeId: e.target.value,
                  stopId: rt?.stops?.[0]?._id || '',
                }));
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="">Select Route</option>
              {routes.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.routeCode} — {r.routeName} ({r.busNumber || 'No Bus'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Boarding Bus Stop</label>
            <select
              value={allocForm.stopId}
              onChange={(e) => setAllocForm((f) => ({ ...f, stopId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="">Main / Start Point</option>
              {(selectedAllocRoute?.stops || []).map((st) => (
                <option key={st._id} value={st._id}>
                  {st.stopName} ({st.pickupTime} / {formatCurrencyInr(st.feeSlabAnnual)}/yr)
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAllocModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold">
              Confirm Allocation
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: ADD VEHICLE DOCUMENT */}
      <BottomSheetModal
        open={Boolean(docModalVehicle)}
        onClose={() => setDocModalVehicle(null)}
        title={`Add Vehicle Document — ${docModalVehicle?.busNumber || ''}`}
      >
        <form onSubmit={handleAddDocument} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Document Type *</label>
              <select
                value={docForm.docType}
                onChange={(e) => setDocForm((f) => ({ ...f, docType: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                {DOC_TYPES.map((dt) => (
                  <option key={dt.value} value={dt.value}>
                    {dt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Document Number</label>
              <input
                type="text"
                value={docForm.documentNumber}
                onChange={(e) => setDocForm((f) => ({ ...f, documentNumber: e.target.value }))}
                placeholder="e.g. INS-AP31-2026"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={docForm.title}
                onChange={(e) => setDocForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Third-Party & Comprehensive Bus Insurance"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Issuing Authority</label>
              <input
                type="text"
                value={docForm.issuer}
                onChange={(e) => setDocForm((f) => ({ ...f, issuer: e.target.value }))}
                placeholder="RTA / Insurer"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expiry Date</label>
              <input
                type="date"
                value={docForm.expiryDate}
                onChange={(e) => setDocForm((f) => ({ ...f, expiryDate: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDocModalVehicle(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
              Save Vehicle Document
            </button>
          </div>
        </form>
      </BottomSheetModal>

      {/* MODAL: PUBLISH TRANSPORT NOTICE */}
      <BottomSheetModal
        open={noticeModalOpen}
        onClose={() => setNoticeModalOpen(false)}
        title="Publish Transport-Related Notice"
      >
        <form onSubmit={handlePublishNotice} className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Route</label>
              <select
                value={noticeForm.routeCode}
                onChange={(e) => setNoticeForm((f) => ({ ...f, routeCode: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="ALL">All Routes</option>
                {routes.map((r) => (
                  <option key={r._id} value={r.routeCode}>
                    {r.routeCode} ({r.busNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={noticeForm.priority}
                onChange={(e) => setNoticeForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Audience</label>
              <select
                value={noticeForm.recipientRole}
                onChange={(e) => setNoticeForm((f) => ({ ...f, recipientRole: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="PARENT">Parents</option>
                <option value="ALL">All Portals</option>
                <option value="STUDENT">Students</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Notice Title *</label>
            <input
              type="text"
              required
              value={noticeForm.title}
              onChange={(e) => setNoticeForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Morning Pickup Revised by 10 Mins Due to Road Work"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Notice Details *</label>
            <textarea
              rows={3}
              required
              value={noticeForm.message}
              onChange={(e) => setNoticeForm((f) => ({ ...f, message: e.target.value }))}
              placeholder="Provide updated boarding timing or alternate stop instructions..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNoticeModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">
              Publish Notice
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
}
