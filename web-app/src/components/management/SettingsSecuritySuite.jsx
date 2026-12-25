import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Globe,
  History,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';

const LANGUAGE_OPTIONS = [
  { value: 'en-IN', label: 'English (India)' },
  { value: 'te-IN', label: 'Telugu (తెలుగు)' },
  { value: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { value: 'en-US', label: 'English (US)' },
];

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

function getRoleTierBadge(role) {
  const r = String(role || '').toUpperCase();
  if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(r)) {
    return 'Super Admin · Highest School Authority';
  }
  if (['SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'].includes(r)) {
    return 'Sub Super Admin · Executive Signatory';
  }
  return 'Sub Admin Operational Scope';
}

export default function SettingsSecuritySuite({ user }) {
  const [subTab, setSubTab] = useState('security');
  // 'security' | 'preferences' | 'sessions' | 'history' | 'permissions'

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Server state
  const [accountSecurity, setAccountSecurity] = useState({});
  const [currentSessionId, setCurrentSessionId] = useState('');
  const [activeSessions, setActiveSessions] = useState([]);
  const [accessHistory, setAccessHistory] = useState([]);
  const [accessAndPermissions, setAccessAndPermissions] = useState({
    role: user?.role || 'OFFICE',
    capabilities: [],
    reportExportRights: [],
  });

  // Editable preferences
  const [languagePreference, setLanguagePreference] = useState('en-IN');
  const [notificationPrefs, setNotificationPrefs] = useState({
    inApp: true,
    email: true,
    sms: false,
    eventReminders: true,
    leaveAlerts: true,
    feeAlerts: true,
    enquiryAlerts: true,
    digestFrequency: 'IMMEDIATE',
  });
  const [securityPrefs, setSecurityPrefs] = useState({
    twoFactorEnabled: false,
    loginAlerts: true,
    sessionTimeoutMinutes: 240,
  });

  // Change Password form
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPwd, setChangingPwd] = useState(false);

  async function loadSettings() {
    setLoading(true);
    try {
      const res = await api.getSettingsSecurity();
      if (res) {
        setCurrentSessionId(res.currentSessionId || '');
        setAccountSecurity(res.accountSecurity || {});
        setActiveSessions(Array.isArray(res.activeSessions) ? res.activeSessions : []);
        setAccessHistory(Array.isArray(res.accountAccessHistory) ? res.accountAccessHistory : []);
        if (res.accessAndPermissions) setAccessAndPermissions(res.accessAndPermissions);
        setLanguagePreference(res.languagePreference || 'en-IN');
        if (res.notificationPreferences) {
          setNotificationPrefs((prev) => ({ ...prev, ...res.notificationPreferences }));
        }
        if (res.accountSecurity) {
          setSecurityPrefs({
            twoFactorEnabled: Boolean(res.accountSecurity.twoFactorEnabled),
            loginAlerts: res.accountSecurity.loginAlerts ?? true,
            sessionTimeoutMinutes: Number(res.accountSecurity.sessionTimeoutMinutes || 240),
          });
        }
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load settings & security details' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  async function handleSavePreferences(overrideSec) {
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = {
        languagePreference,
        notificationPreferences: notificationPrefs,
        securitySettings: overrideSec || securityPrefs,
      };
      await api.updateSettingsSecurity(payload);
      try {
        localStorage.setItem('sv_portal_lang', languagePreference);
      } catch {
        // ignore storage restrictions
      }
      setFeedback({ type: 'success', text: 'Settings and preferences saved.' });
      await loadSettings();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to save settings' });
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    if (pwdForm.newPassword.length < 6) {
      setFeedback({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setFeedback({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setChangingPwd(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.changePassword(pwdForm.currentPassword, pwdForm.newPassword);
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setFeedback({ type: 'success', text: 'Password updated successfully.' });
      await loadSettings();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to update password' });
    } finally {
      setChangingPwd(false);
    }
  }

  async function handleRevokeSession(sessionId) {
    setFeedback({ type: '', text: '' });
    try {
      await api.revokeActiveSession(sessionId);
      setFeedback({ type: 'success', text: `Session ${sessionId} revoked.` });
      await loadSettings();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to revoke session' });
    }
  }

  async function handleRevokeAllOthers() {
    if (!window.confirm('Sign out all other active portal sessions?')) return;
    setFeedback({ type: '', text: '' });
    try {
      await api.revokeOtherSessions(currentSessionId);
      setFeedback({ type: 'success', text: 'All other active sessions signed out.' });
      await loadSettings();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to revoke other sessions' });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF3DB] text-[#8A6116] border border-[#B48327]">
              <Settings className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#13294B]">Security &amp; Settings</h2>
              <p className="text-xs sm:text-sm text-[#4A5568]">
                Manage password, two-factor authentication, login alerts, active sessions, session timeout, language &amp; notification preferences, and account access history.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadSettings}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3] disabled:opacity-50 self-start lg:self-auto transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5">
          <div className="rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5568]">Account Status</p>
            <p className="text-lg font-bold text-[#13294B] mt-1">
              {accountSecurity.accountStatus || 'Active'}
            </p>
            <p className="text-[11px] text-[#4A5568] mt-0.5">
              Role: {accessAndPermissions.role || user?.role || 'OFFICE'}
            </p>
          </div>
          <div className="rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5568]">Account Protection</p>
            <p className="text-lg font-bold text-[#8A6116] mt-1">
              {securityPrefs.twoFactorEnabled ? '2FA Enabled' : 'Standard Auth'}
            </p>
            <p className="text-[11px] text-[#4A5568] mt-0.5">
              Session timeout: {securityPrefs.sessionTimeoutMinutes} mins
            </p>
          </div>
          <div className="rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5568]">Active Sessions</p>
            <p className="text-lg font-bold text-[#13294B] mt-1">{activeSessions.length}</p>
            <p className="text-[11px] text-[#4A5568] mt-0.5">
              Last login: {fmtDateTime(accountSecurity.lastLogin)}
            </p>
          </div>
          <div className="rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4A5568]">Portal Language</p>
            <p className="text-lg font-bold text-[#13294B] mt-1">
              {LANGUAGE_OPTIONS.find((l) => l.value === languagePreference)?.label || languagePreference}
            </p>
            <p className="text-[11px] text-[#4A5568] mt-0.5">
              Alerts: {notificationPrefs.digestFrequency}
            </p>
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

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-5 border-t border-[#EAE2D3] pt-4">
          {[
            { id: 'security', label: 'Password & Account Security', icon: KeyRound },
            { id: 'preferences', label: 'Notifications & Language', icon: Bell },
            { id: 'sessions', label: 'Active Sessions', icon: Laptop },
            { id: 'history', label: 'Account Access History', icon: History },
            { id: 'permissions', label: 'Access & Permissions', icon: ShieldCheck },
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
                    ? 'bg-[#13294B] text-[#FFFFFF] shadow-sm'
                    : 'bg-[#EAE2D3] text-[#13294B] hover:bg-[#EAE2D3]/80 border border-[#C5BBAE]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: CHANGE PASSWORD & ACCOUNT SECURITY */}
      {subTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={handlePasswordSubmit}
            className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#EAE2D3] pb-3">
              <KeyRound className="w-4 h-4 text-[#8A6116]" />
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">Change Password</h3>
                <p className="text-xs text-[#4A5568]">
                  Last changed: {fmtDateTime(accountSecurity.passwordChangedAt)}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#13294B] mb-1">Current Password *</label>
                <input
                  type="password"
                  required
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#13294B] mb-1">New Password (min 6 chars) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#13294B] mb-1">Confirm New Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdForm.confirmPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={changingPwd}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#13294B] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#0C1B33] disabled:opacity-50 transition"
            >
              <Lock className="w-3.5 h-3.5" />
              {changingPwd ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>

          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#EAE2D3] pb-3">
              <Shield className="w-4 h-4 text-[#8A6116]" />
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">Account Security Controls</h3>
                <p className="text-xs text-[#4A5568]">
                  Signed in as {accountSecurity.username || user?.username} ({accountSecurity.email || user?.email})
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3 cursor-pointer">
                <div>
                  <p className="font-semibold text-[#13294B]">Two-Factor Authentication (2FA OTP)</p>
                  <p className="text-[11px] text-[#4A5568]">Require OTP verification when signing in from new devices</p>
                </div>
                <input
                  type="checkbox"
                  checked={securityPrefs.twoFactorEnabled}
                  onChange={(e) =>
                    setSecurityPrefs((s) => ({ ...s, twoFactorEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#13294B]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3 cursor-pointer">
                <div>
                  <p className="font-semibold text-[#13294B]">Login Alerts</p>
                  <p className="text-[11px] text-[#4A5568]">Notify my registered email on new or unrecognized portal sign-ins</p>
                </div>
                <input
                  type="checkbox"
                  checked={securityPrefs.loginAlerts}
                  onChange={(e) =>
                    setSecurityPrefs((s) => ({ ...s, loginAlerts: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#13294B]"
                />
              </label>

              <div className="rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3">
                <label className="block font-semibold text-[#13294B] mb-1">Session Timeout</label>
                <select
                  value={securityPrefs.sessionTimeoutMinutes}
                  onChange={(e) =>
                    setSecurityPrefs((s) => ({ ...s, sessionTimeoutMinutes: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                >
                  <option value={15}>15 Minutes</option>
                  <option value={30}>30 Minutes</option>
                  <option value={60}>1 Hour</option>
                  <option value={240}>4 Hours (Recommended)</option>
                  <option value={480}>8 Hours (Full Shift)</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#4A5568] px-1">
                <span>Email Verified: {accountSecurity.isEmailVerified ? 'Yes' : 'Pending'}</span>
                <span>Failed Logins Since Reset: {accountSecurity.failedLoginAttempts || 0}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSavePreferences(securityPrefs)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#13294B] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#0C1B33] disabled:opacity-50 transition"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Security Settings'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: NOTIFICATION & LANGUAGE PREFERENCES */}
      {subTab === 'preferences' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#EAE2D3] pb-3">
              <Bell className="w-4 h-4 text-[#8A6116]" />
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">Notification Preferences</h3>
                <p className="text-xs text-[#4A5568]">Choose alert channels and operational notification triggers</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { key: 'inApp', label: 'In-App Portal Notifications', desc: 'Show live alerts inside the Sri Vidya management portal' },
                { key: 'email', label: 'Email Notifications', desc: 'Receive summary alerts on your registered email' },
                { key: 'sms', label: 'SMS Alerts', desc: 'Urgent escalations sent to primary contact number' },
                { key: 'eventReminders', label: 'Event & Circular Reminders', desc: 'Upcoming school events and circular broadcasts' },
                { key: 'leaveAlerts', label: 'Leave & Attendance Alerts', desc: 'Employee leave submissions and correction requests' },
                { key: 'feeAlerts', label: 'Fee & Financial Alerts', desc: 'Payment verification, waivers, and refund alerts' },
                { key: 'enquiryAlerts', label: 'Parent & Admission Enquiries', desc: 'New walk-in, appointment, and portal enquiry alerts' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-3 cursor-pointer"
                >
                  <div>
                    <p className="font-semibold text-[#13294B]">{item.label}</p>
                    <p className="text-[11px] text-[#4A5568]">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(notificationPrefs[item.key])}
                    onChange={(e) =>
                      setNotificationPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#13294B]"
                  />
                </label>
              ))}

              <div className="pt-1">
                <label className="block font-semibold text-[#13294B] mb-1">Notification Digest Frequency</label>
                <select
                  value={notificationPrefs.digestFrequency}
                  onChange={(e) =>
                    setNotificationPrefs((p) => ({ ...p, digestFrequency: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#C5BBAE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1A202C] focus:border-[#13294B] focus:outline-none"
                >
                  <option value="IMMEDIATE">Immediate (Real-Time)</option>
                  <option value="DAILY">Daily Evening Summary</option>
                  <option value="WEEKLY">Weekly Administrative Digest</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 sm:p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-[#EAE2D3] pb-3">
                <Globe className="w-4 h-4 text-[#8A6116]" />
                <div>
                  <h3 className="text-sm font-bold text-[#13294B]">Language Preference</h3>
                  <p className="text-xs text-[#4A5568]">Select preferred display &amp; circular language</p>
                </div>
              </div>

              <div className="space-y-2">
                {LANGUAGE_OPTIONS.map((lang) => (
                  <label
                    key={lang.value}
                    className={`flex items-center justify-between rounded-xl border p-3.5 text-xs cursor-pointer transition ${
                      languagePreference === lang.value
                        ? 'border-[#B48327] bg-[#FBF3DB] font-bold text-[#13294B]'
                        : 'border-[#C5BBAE] bg-[#F4EFE6] text-[#1A202C]'
                    }`}
                  >
                    <span>{lang.label}</span>
                    <input
                      type="radio"
                      name="portalLang"
                      value={lang.value}
                      checked={languagePreference === lang.value}
                      onChange={(e) => setLanguagePreference(e.target.value)}
                      className="accent-[#13294B]"
                    />
                  </label>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSavePreferences()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#13294B] px-4 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#0C1B33] disabled:opacity-50 transition"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving Preferences...' : 'Save Notification & Language Preferences'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: ACTIVE SESSIONS */}
      {subTab === 'sessions' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE2D3]">
            <div>
              <h3 className="text-sm font-bold text-[#13294B]">Active Portal Sessions</h3>
              <p className="text-xs text-[#4A5568]">
                Review active sign-ins for your account and revoke any unrecognized browser sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRevokeAllOthers}
              disabled={activeSessions.length <= 1}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#13294B] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3] disabled:opacity-45 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out All Other Sessions
            </button>
          </div>

          {activeSessions.length === 0 ? (
            <p className="text-xs text-[#4A5568] py-6 text-center">No active session logs recorded.</p>
          ) : (
            <div className="divide-y divide-[#EAE2D3]">
              {activeSessions.map((ses) => (
                <div key={ses.sessionId} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#13294B]">{ses.deviceLabel}</span>
                      {ses.isCurrent && (
                        <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-2 py-0.5 text-[10px] font-bold text-[#8A6116]">
                          Current Session
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-[#4A5568]">{ses.sessionId}</span>
                    </div>
                    <p className="text-[11px] text-[#4A5568]">
                      IP: {ses.ipAddress || '127.0.0.1'} · Last active: {fmtDateTime(ses.lastActiveAt)} · Started: {fmtDateTime(ses.createdAt)}
                    </p>
                    {ses.userAgent && (
                      <p className="text-[10px] text-[#4A5568] truncate max-w-2xl">{ses.userAgent}</p>
                    )}
                  </div>

                  {!ses.isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(ses.sessionId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#13294B] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#13294B] hover:bg-[#EAE2D3] shrink-0 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ACCOUNT ACCESS HISTORY */}
      {subTab === 'history' && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE2D3]">
            <div>
              <h3 className="text-sm font-bold text-[#13294B]">Account Access History</h3>
              <p className="text-xs text-[#4A5568]">
                Chronological security log of sign-ins, password updates, session revocations, and security preference changes for your account.
              </p>
            </div>
            <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-3 py-1 text-[11px] font-bold text-[#8A6116]">
              {accessHistory.length} Recorded Events
            </span>
          </div>

          {accessHistory.length === 0 ? (
            <div className="rounded-xl border border-[#C5BBAE] bg-[#F4EFE6] p-6 text-center text-xs text-[#4A5568]">
              No authentication or account security events recorded yet for this account.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#C5BBAE] text-[11px] uppercase text-[#4A5568]">
                    <th className="py-2 pr-4">Date &amp; Time</th>
                    <th className="py-2 pr-4">Event</th>
                    <th className="py-2 pr-4">Outcome</th>
                    <th className="py-2 pr-4">IP Address</th>
                    <th className="py-2">Activity Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3]">
                  {accessHistory.map((ev) => (
                    <tr key={ev._id} className="text-[#1A202C]">
                      <td className="py-2.5 pr-4 whitespace-nowrap font-mono text-[11px] text-[#4A5568]">
                        {fmtDateTime(ev.timestamp)}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-[#13294B]">
                        {ev.action}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                            ev.result === 'SUCCESS'
                              ? 'bg-[#FBF3DB] border-[#B48327] text-[#8A6116]'
                              : 'bg-[#EAE2D3] border-[#13294B] text-[#13294B]'
                          }`}
                        >
                          {ev.result || 'SUCCESS'}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-[#4A5568]">
                        {ev.ipAddress || '—'}
                      </td>
                      <td className="py-2.5 text-[#1A202C]">{ev.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ACCESS & PERMISSION INFORMATION */}
      {subTab === 'permissions' && (
        <div className="space-y-5">
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE2D3] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#13294B]">Role Access &amp; Permission Boundaries</h3>
                <p className="text-xs text-[#4A5568]">
                  Explicit operational scope and approval gates enforced for role{' '}
                  <span className="font-bold text-[#13294B]">{accessAndPermissions.role}</span>.
                </p>
              </div>
              <span className="rounded-full bg-[#FBF3DB] border border-[#B48327] px-3 py-1 text-xs font-bold text-[#8A6116]">
                {getRoleTierBadge(accessAndPermissions.role || user?.role)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(accessAndPermissions.capabilities || []).map((cap) => (
                <div
                  key={cap.area}
                  className={`rounded-xl border p-3.5 space-y-1 ${
                    cap.restricted
                      ? 'border-[#C5BBAE] bg-[#EAE2D3]/60'
                      : 'border-[#B48327]/50 bg-[#FBF3DB]/55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#13294B]">{cap.area}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                        cap.restricted
                          ? 'bg-[#EAE2D3] border-[#C5BBAE] text-[#13294B]'
                          : 'bg-[#FBF3DB] border-[#B48327] text-[#8A6116]'
                      }`}
                    >
                      {cap.access}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4A5568]">{cap.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#13294B]">Report Export Authorizations</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#C5BBAE] text-[11px] uppercase text-[#4A5568]">
                    <th className="py-2 pr-4">Report Module</th>
                    <th className="py-2 pr-4">CSV</th>
                    <th className="py-2 pr-4">Excel</th>
                    <th className="py-2 pr-4">PDF</th>
                    <th className="py-2">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3]">
                  {(accessAndPermissions.reportExportRights || []).map((r) => (
                    <tr key={r.reportType} className="text-[#1A202C]">
                      <td className="py-2.5 pr-4 font-semibold text-[#13294B]">{r.reportType}</td>
                      <td className="py-2.5 pr-4">{r.canExportCsv ? 'Allowed' : 'Restricted'}</td>
                      <td className="py-2.5 pr-4">{r.canExportExcel ? 'Allowed' : 'Restricted'}</td>
                      <td className="py-2.5 pr-4">{r.canExportPdf ? 'Allowed' : 'Restricted'}</td>
                      <td className="py-2.5">{r.canPrint ? 'Allowed' : 'Restricted'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
