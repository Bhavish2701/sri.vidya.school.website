import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  CheckSquare,
  Clock,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { api, saveSession } from '../../lib/api';
import { formatClassLabel } from '../../lib/format';

function fmtDate(d) {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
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

function getInitials(name) {
  const parts = String(name || 'SA').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'SA';
}

function getDefaultDesignation(role) {
  switch (String(role || '').toUpperCase()) {
    case 'SUPER_ADMIN':
    case 'PRINCIPAL':
      return 'Principal · Super Admin';
    case 'PLATFORM_ADMIN':
      return 'Platform Administrator';
    case 'SUB_SUPER_ADMIN':
    case 'VICE_PRINCIPAL':
      return 'Vice Principal';
    default:
      return 'Sub Admin';
  }
}

const HR_ADMIN_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'];

export default function MyProfileSuite({
  user,
  onOpenChangePassword,
  onNavigateTab,
  onReload,
}) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [profile, setProfile] = useState(null);
  const [newResponsibility, setNewResponsibility] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    alternateEmail: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    emergencyContact: '',
    emergencyPhone: '',
    qualification: '',
    bloodGroup: '',
    bio: '',
    avatarUrl: '',
    employeeId: '',
    designation: '',
    department: '',
    customResponsibilities: [],
  });

  const canEditHrFields = HR_ADMIN_ROLES.includes(String(user?.role || '').toUpperCase());

  async function loadProfile() {
    setLoading(true);
    try {
      const res = await api.getManagementProfile();
      const p = res?.profile || null;
      if (p) {
        setProfile(p);
        setForm({
          fullName: p.fullName || '',
          phone: p.phone || '',
          alternateEmail: p.alternateEmail || '',
          address: p.address || '',
          city: p.city || '',
          state: p.state || '',
          pincode: p.pincode || '',
          emergencyContact: p.emergencyContact || '',
          emergencyPhone: p.emergencyPhone || '',
          qualification: p.qualification || '',
          bloodGroup: p.bloodGroup || '',
          bio: p.bio || '',
          avatarUrl: p.avatarUrl || '',
          employeeId: p.employeeId || '',
          designation: p.designation || '',
          department: p.department || '',
          customResponsibilities: Array.isArray(p.customResponsibilities) ? p.customResponsibilities : [],
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load profile details' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, []);

  function handlePhotoFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', text: 'Please select a valid image file (PNG, JPG, WebP).' });
      return;
    }
    if (file.size > 450 * 1024) {
      setFeedback({ type: 'error', text: 'Profile photograph must be under 450 KB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, avatarUrl: String(reader.result || '') }));
      setFeedback({ type: 'success', text: 'Photo staged. Click "Save Profile Changes" to store.' });
    };
    reader.readAsDataURL(file);
  }

  function handleAddResponsibility() {
    const text = newResponsibility.trim();
    if (!text) return;
    if (form.customResponsibilities.some((r) => r.toLowerCase() === text.toLowerCase())) {
      setNewResponsibility('');
      return;
    }
    setForm((prev) => ({
      ...prev,
      customResponsibilities: [...prev.customResponsibilities, text],
    }));
    setNewResponsibility('');
  }

  function handleRemoveResponsibility(index) {
    setForm((prev) => ({
      ...prev,
      customResponsibilities: prev.customResponsibilities.filter((_, i) => i !== index),
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setFeedback({ type: 'error', text: 'Name cannot be empty.' });
      return;
    }
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        alternateEmail: form.alternateEmail.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        emergencyContact: form.emergencyContact.trim(),
        emergencyPhone: form.emergencyPhone.trim(),
        qualification: form.qualification.trim(),
        bloodGroup: form.bloodGroup.trim(),
        bio: form.bio.trim(),
        avatarUrl: form.avatarUrl.trim(),
      };
      if (canEditHrFields) {
        payload.employeeId = form.employeeId.trim();
        payload.designation = form.designation.trim();
        payload.department = form.department.trim();
        payload.responsibilities = form.customResponsibilities;
      }
      const res = await api.updateManagementProfile(payload);
      if (res?.profile) setProfile(res.profile);
      if (res?.user) saveSession(res.user, null);
      setFeedback({ type: 'success', text: 'Profile and responsibilities updated successfully.' });
      if (onReload) onReload();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to save profile updates' });
    } finally {
      setSaving(false);
    }
  }

  const displayName = form.fullName || profile?.fullName || user?.fullName || 'Administrator';
  const defaultResponsibilities = profile?.defaultResponsibilities || profile?.responsibilities || [];
  const customResponsibilities = form.customResponsibilities || [];
  const assignedTasks = profile?.assignedTasks || [];
  const assignedClasses = profile?.assignedClasses || [];
  const fallbackDesignation = getDefaultDesignation(profile?.role || user?.role);

  return (
    <div className="space-y-6">
      {/* Top Identity Hero Card */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {/* Profile Photograph */}
            <div className="relative shrink-0">
              {form.avatarUrl ? (
                <img
                  src={form.avatarUrl}
                  alt={displayName}
                  className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl object-cover border-2 border-[#B48327] shadow-sm"
                />
              ) : (
                <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl bg-[#FBF3DB] border-2 border-[#B48327] flex items-center justify-center text-2xl font-bold text-[#13294B]">
                  {getInitials(displayName)}
                </div>
              )}
              <label
                className="absolute -bottom-2 -right-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-[#13294B] text-[#FFFFFF] shadow hover:bg-[#0C1B33] transition"
                title="Upload Profile Photograph"
              >
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {/* Identity Details */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-[#13294B]">{displayName}</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF3DB] border border-[#B48327] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A6116]">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {profile?.accountStatus || 'Active'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#1A202C]">
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#EAE2D3] border border-[#C5BBAE] px-2.5 py-1 font-mono font-semibold text-[#13294B]">
                  ID: {form.employeeId || profile?.employeeId || '—'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#13294B] px-2.5 py-1 font-semibold text-[#FFFFFF]">
                  <Briefcase className="w-3.5 h-3.5 text-[#FBF3DB]" />
                  {form.designation || profile?.designation || fallbackDesignation}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#FBF3DB] border border-[#B48327]/60 px-2.5 py-1 font-semibold text-[#8A6116]">
                  <Building2 className="w-3.5 h-3.5" />
                  {form.department || profile?.department || 'School Administration'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#4A5568] pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-[#13294B]" />
                  {profile?.email || user?.email || '—'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#13294B]" />
                  {form.phone || profile?.phone || 'Not set'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#13294B]" />
                  Joined: {fmtDate(profile?.joiningDate)} · Last login: {fmtDateTime(profile?.lastLogin)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
            <button
              type="button"
              onClick={loadProfile}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3] disabled:opacity-50 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {onOpenChangePassword && (
              <button
                type="button"
                onClick={onOpenChangePassword}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#13294B] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3] transition"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Change Password
              </button>
            )}
          </div>
        </div>

        {feedback.text && (
          <div
            className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'bg-[#EAE2D3] text-[#13294B] border-[#13294B]'
                : 'bg-[#FBF3DB] text-[#8A6116] border-[#B48327]'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-[#13294B]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#8A6116]" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback({ type: '', text: '' })}
              className="text-[11px] underline text-[#13294B]"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Main Grid: Profile Form + Assigned Responsibilities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Employee & Contact Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D3] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#13294B]">Identity &amp; Contact Information</h3>
              <p className="text-xs text-[#4A5568]">
                Manage full name, Employee ID, designation, contact information, and profile photograph.
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#13294B] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#0C1B33] disabled:opacity-50 transition"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">
                Employee ID {!canEditHrFields && <span className="text-[10px] text-[#4A5568]">(HR Managed)</span>}
              </label>
              <input
                type="text"
                value={form.employeeId}
                disabled={!canEditHrFields}
                onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value.toUpperCase() }))}
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs font-mono text-[#1A202C] disabled:bg-[#EAE2D3]/60 disabled:text-[#4A5568] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">
                Designation {!canEditHrFields && <span className="text-[10px] text-[#4A5568]">(HR Managed)</span>}
              </label>
              <input
                type="text"
                value={form.designation}
                disabled={!canEditHrFields}
                onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] disabled:bg-[#EAE2D3]/60 disabled:text-[#4A5568] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">
                Department {!canEditHrFields && <span className="text-[10px] text-[#4A5568]">(HR Managed)</span>}
              </label>
              <input
                type="text"
                value={form.department}
                disabled={!canEditHrFields}
                onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] disabled:bg-[#EAE2D3]/60 disabled:text-[#4A5568] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">Official Email</label>
              <input
                type="email"
                value={profile?.email || user?.email || ''}
                disabled
                className="w-full rounded-xl border border-[#C5BBAE] px-3 py-2 text-xs bg-[#EAE2D3]/60 text-[#4A5568]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">Primary Contact Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">Alternate Email</label>
              <input
                type="email"
                value={form.alternateEmail}
                onChange={(e) => setForm((f) => ({ ...f, alternateEmail: e.target.value }))}
                placeholder="personal.email@example.com"
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">Qualification</label>
              <input
                type="text"
                value={form.qualification}
                onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
                placeholder="M.Sc, M.Ed, Ph.D..."
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#13294B] mb-1">
                Profile Photograph URL (or click camera icon above to upload image)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={form.avatarUrl}
                  onChange={(e) => setForm((f) => ({ ...f, avatarUrl: e.target.value }))}
                  placeholder="https://... or uploaded image data"
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                />
                {form.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, avatarUrl: '' }))}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#13294B] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3] shrink-0 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#13294B] mb-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#8A6116]" />
                  Residential Address
                </span>
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="Street, Locality, Landmark"
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#13294B] mb-1">State</label>
                <input
                  type="text"
                  value={form.state}
                  onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#13294B] mb-1">PIN Code</label>
                <input
                  type="text"
                  value={form.pincode}
                  onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#13294B] mb-1">Emergency Contact Name</label>
              <input
                type="text"
                value={form.emergencyContact}
                onChange={(e) => setForm((f) => ({ ...f, emergencyContact: e.target.value }))}
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#13294B] mb-1">Emergency Phone</label>
                <input
                  type="text"
                  value={form.emergencyPhone}
                  onChange={(e) => setForm((f) => ({ ...f, emergencyPhone: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#13294B] mb-1">Blood Group</label>
                <select
                  value={form.bloodGroup}
                  onChange={(e) => setForm((f) => ({ ...f, bloodGroup: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                >
                  <option value="">Select</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#13294B] mb-1">Short Bio / Office Availability Note</label>
              <textarea
                rows={2}
                value={form.bio}
                onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
                placeholder="Leadership note, office visiting hours, or administrative desk details..."
                className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
              />
            </div>
          </div>
        </form>

        {/* Right Col: Assigned Responsibilities & Active Tasks */}
        <div className="space-y-5">
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 space-y-3.5">
            <div className="flex items-center gap-2 border-b border-[#EAE2D3] pb-2.5">
              <ShieldCheck className="w-4 h-4 text-[#8A6116]" />
              <h3 className="text-sm font-bold text-[#13294B]">Assigned Responsibilities</h3>
            </div>

            {customResponsibilities.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A6116]">
                  Custom Assigned Mandates
                </p>
                <ul className="space-y-2">
                  {customResponsibilities.map((resp, idx) => (
                    <li
                      key={`${resp}-${idx}`}
                      className="flex items-start justify-between gap-2 rounded-xl bg-[#FBF3DB] border border-[#B48327]/50 p-2.5 text-xs text-[#1A202C]"
                    >
                      <span className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#8A6116] mt-0.5 shrink-0" />
                        <span>{resp}</span>
                      </span>
                      {canEditHrFields && (
                        <button
                          type="button"
                          onClick={() => handleRemoveResponsibility(idx)}
                          className="text-[#4A5568] hover:text-[#13294B] shrink-0"
                          title="Remove responsibility (save profile to persist)"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {canEditHrFields && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newResponsibility}
                  onChange={(e) => setNewResponsibility(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddResponsibility();
                    }
                  }}
                  placeholder="Add custom responsibility..."
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddResponsibility}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#13294B] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3] shrink-0 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A5568]">
                Core Role Governance Duties
              </p>
              {defaultResponsibilities.length === 0 ? (
                <p className="text-xs text-[#4A5568]">No role responsibilities configured.</p>
              ) : (
                <ul className="space-y-2">
                  {defaultResponsibilities.map((resp, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-xl bg-[#F4EFE6] border border-[#C5BBAE] p-2.5 text-xs text-[#1A202C]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#13294B] mt-0.5 shrink-0" />
                      <span>{resp}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {assignedClasses.length > 0 && (
              <div className="pt-2 border-t border-[#EAE2D3] space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#4A5568]">
                  Academic / Class Allocations
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {assignedClasses.map((ac, i) => (
                    <span
                      key={i}
                      className="rounded-lg bg-[#EAE2D3] border border-[#C5BBAE] px-2 py-1 text-[11px] font-semibold text-[#13294B]"
                    >
                      {formatClassLabel(ac.class)} {ac.section} · {ac.subject}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#EAE2D3] pb-2.5">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-[#8A6116]" />
                <h3 className="text-sm font-bold text-[#13294B]">Delegated Operational Tasks</h3>
              </div>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('tasks')}
                  className="text-[11px] font-semibold text-[#13294B] hover:underline"
                >
                  Open Tasks
                </button>
              )}
            </div>

            {assignedTasks.length === 0 ? (
              <p className="text-xs text-[#4A5568]">No active delegated tasks linked to your account.</p>
            ) : (
              <div className="space-y-2.5">
                {assignedTasks.slice(0, 6).map((t) => (
                  <div key={t._id} className="rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#4A5568]">{t.taskCode}</span>
                      <span className="rounded-full bg-[#FBF3DB] border border-[#B48327]/60 px-2 py-0.5 text-[10px] font-semibold text-[#8A6116]">
                        {t.status}
                      </span>
                    </div>
                    <p className="font-semibold text-[#13294B]">{t.title}</p>
                    <p className="text-[11px] text-[#4A5568]">
                      Due: {fmtDate(t.deadline)} · Progress: {t.progressPercent || 0}%
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
