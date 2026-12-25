import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api, saveSession } from '../lib/api';

const EASE = [0.16, 1, 0.3, 1];

export function resolveHomeRouteForRole(role) {
  switch (String(role || '').toUpperCase()) {
    case 'PLATFORM_ADMIN':
      return '/platform-admin';
    case 'SUPER_ADMIN':
    case 'PRINCIPAL':
    case 'VICE_PRINCIPAL':
    case 'SUB_SUPER_ADMIN':
    case 'SUB_ADMIN':
    case 'OFFICE':
    case 'CLERK':
    case 'ADMIN':
    case 'ACCOUNTS':
    case 'EXAM_COORDINATOR':
      return '/management';
    case 'TEACHER':
    case 'FACULTY':
      return '/teacher';
    case 'STUDENT':
      return '/student';
    case 'PARENT':
      return '/parent';
    default:
      return '/management';
  }
}

export default function LoginPage({ onAuthenticated, initialMode = 'login' }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const expiredSession = searchParams.get('expired') === '1';
  const requestedPortal = String(searchParams.get('portal') || '').trim().toLowerCase();

  const submittingRef = useRef(false);
  const [mode, setMode] = useState(initialMode); // 'login' | 'otp' | 'forgot' | 'reset'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState(
    expiredSession ? 'Your session has expired. Please sign in again.' : ''
  );

  // Security verification (2FA / OTP) state when triggered by backend
  const [otpChallenge, setOtpChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState('');

  // Forgot & Reset Password state
  const [recoveryId, setRecoveryId] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const completeSignIn = (data) => {
    const user = data?.user;
    const tokens = data?.tokens;
    if (!user || !tokens?.accessToken) {
      throw new Error('Unable to connect. Please check your internet connection and try again.');
    }
    saveSession(user, tokens, remember);
    setInfoMsg('Login successful. Redirecting to your portal.');
    const targetRoute =
      user?.portal === 'platform-admin' &&
      Array.isArray(user?.allowedPortals) &&
      user.allowedPortals.includes('platform-admin')
        ? '/platform-admin'
        : resolveHomeRouteForRole(user.role);
    setTimeout(() => {
      submittingRef.current = false;
      onAuthenticated?.({ ...user, targetRoute });
      navigate(targetRoute, { replace: true });
    }, 350);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;

    setError('');
    setInfoMsg('');
    if (!identifier.trim()) {
      setError('Please enter your login ID.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    let navigating = false;
    try {
      const res = await api.login(
        identifier.trim(),
        password,
        requestedPortal ? { requestedPortal } : {}
      );
      if (res?.requiresOtp && res?.data?.preAuthToken) {
        setOtpChallenge(res.data);
        setOtpCode('');
        setMode('otp');
        setInfoMsg(
          `Security verification required. Enter the 6-digit code sent to ${
            res.data.destination || 'your registered contact'
          }.`
        );
        return;
      }
      navigating = true;
      completeSignIn(res?.data);
    } catch (err) {
      if (err?.code === 'NETWORK_ERROR') {
        setError('Unable to connect. Please check your internet connection and try again.');
      } else if (err?.code === 'ACCOUNT_LOCKED' || err?.status === 423) {
        setError('Your account is temporarily locked. Please follow the account recovery process.');
      } else if (err?.code === 'ACCOUNT_DEACTIVATED') {
        setError('Your account is currently inactive. Please contact the school administration.');
      } else if (err?.code === 'PORTAL_UNAUTHORIZED') {
        setError('You do not have permission to access this page.');
      } else if (err?.status === 401 || err?.code === 'INVALID_CREDENTIALS') {
        setError('Invalid login credentials. Please check and try again.');
      } else {
        setError(err.message || 'Invalid login credentials. Please check and try again.');
      }
    } finally {
      setLoading(false);
      if (!navigating) {
        submittingRef.current = false;
      }
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;

    setError('');
    if (!otpCode.trim()) {
      setError('Enter the 6-digit security verification code.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    let navigating = false;
    try {
      const res = await api.verifyOtp(
        otpChallenge.preAuthToken,
        otpCode.trim(),
        requestedPortal ? { requestedPortal } : {}
      );
      navigating = true;
      completeSignIn(res?.data);
    } catch (err) {
      if (err?.code === 'NETWORK_ERROR') {
        setError('Unable to connect. Please check your internet connection and try again.');
      } else {
        setError(err.message || 'Invalid verification code.');
      }
    } finally {
      setLoading(false);
      if (!navigating) {
        submittingRef.current = false;
      }
    }
  };

  const handleResendOtp = async () => {
    if (submittingRef.current || loading || !otpChallenge?.preAuthToken) return;
    setError('');
    submittingRef.current = true;
    setLoading(true);
    try {
      await api.resendOtp(otpChallenge.preAuthToken);
      setInfoMsg('A new security verification code has been dispatched.');
    } catch (err) {
      setError(err.message || 'Unable to resend code right now.');
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;

    setError('');
    setInfoMsg('');
    if (!recoveryId.trim()) {
      setError('Please enter your login ID.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const res = await api.forgotPassword(recoveryId.trim());
      setInfoMsg(
        `Recovery instructions sent to ${
          res?.data?.destination || 'your registered school contact'
        } (${res?.data?.expiresIn || '15 minutes'}).`
      );
      setMode('reset');
    } catch (err) {
      if (err?.code === 'NETWORK_ERROR') {
        setError('Unable to connect. Please check your internet connection and try again.');
      } else if (err?.code === 'ACCOUNT_INACTIVE' || err?.status === 403) {
        setError('Your account is currently inactive. Please contact the school administration.');
      } else {
        setError(err.message || 'Unable to initiate password recovery.');
      }
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;

    setError('');
    setInfoMsg('');
    if (!resetToken.trim() || newPassword.length < 6) {
      setError('Reset token and a new password (minimum 6 characters) are required.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      await api.resetPassword(resetToken.trim(), newPassword, confirmPassword);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setResetToken('');
      setMode('login');
      setInfoMsg('Password reset successfully. Please sign in with your new password.');
    } catch (err) {
      if (err?.code === 'NETWORK_ERROR') {
        setError('Unable to connect. Please check your internet connection and try again.');
      } else {
        setError(err.message || 'Unable to reset password.');
      }
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="min-h-[100dvh] bg-brand-cream text-brand-dark flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: EASE }}
        className="w-full max-w-xl lg:max-w-5xl mx-auto"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-dark/70 hover:text-brand-dark transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to School Website</span>
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-wider text-brand-dark/55">
            UNIFIED PORTAL LOGIN
          </span>
        </div>

        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] overflow-hidden shadow-[0_18px_46px_rgba(12,27,51,0.07)] grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column (Desktop) / Top Header (Mobile & Tablet): School Identity */}
          <div className="lg:col-span-5 bg-surface-obsidian text-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-white/15">
            <div className="space-y-5">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/images/school-logo.jpg"
                  alt="Sri Vidya EM High School Logo"
                  className="w-12 h-12 rounded-xl object-contain bg-white p-0.5 border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                    Sri Vidya EM High School
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-dark-ui">
                    Vidyathe Vijayam • Established 2017
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                  Welcome Back to Sri Vidya EM High School
                </h1>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  Your school workspace, all in one place. Access your authorised portal to manage
                  school activities, teaching, learning and communication.
                </p>
              </div>
            </div>

            <div className="hidden sm:block pt-5 border-t border-white/10 space-y-2.5 text-xs">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent-dark-ui">
                Authorised Portal Access
              </div>
              <p className="text-white/70 leading-relaxed">
                Management, Teachers, Students, and Parents sign in through this central gateway.
                Access permissions are assigned automatically from your school account.
              </p>
            </div>
          </div>

          {/* Right Column: Login / Verification / Recovery Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-5">
            {infoMsg ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-900 flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700 flex items-start gap-2.5"
              >
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            ) : null}

            {/* SIGN IN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="svLoginId"
                    className="block font-mono text-[10.5px] uppercase tracking-wider text-brand-dark/65 mb-1.5"
                  >
                    Username / Employee ID / Admission ID
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-brand-dark/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="svLoginId"
                      type="text"
                      disabled={loading}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Enter your login ID"
                      autoComplete="username"
                      autoFocus
                      className="w-full rounded-2xl border border-black/15 bg-brand-cream/60 pl-10 pr-4 py-3 text-sm font-medium text-brand-dark disabled:opacity-60 focus:outline-none focus:border-brand-accent focus-visible:ring-2 focus-visible:ring-brand-accent/35"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="svLoginPass"
                    className="block font-mono text-[10.5px] uppercase tracking-wider text-brand-dark/65 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-brand-dark/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="svLoginPass"
                      type={showPass ? 'text' : 'password'}
                      disabled={loading}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full rounded-2xl border border-black/15 bg-brand-cream/60 pl-10 pr-11 py-3 text-sm font-medium text-brand-dark disabled:opacity-60 focus:outline-none focus:border-brand-accent focus-visible:ring-2 focus-visible:ring-brand-accent/35"
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      aria-pressed={showPass}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-dark/50 hover:text-brand-dark p-1.5 rounded-lg"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-brand-dark/75 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      disabled={loading}
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="rounded border-black/25 accent-brand-dark"
                    />
                    <span>Remember Me</span>
                  </label>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setError('');
                      setInfoMsg('');
                      setRecoveryId(identifier);
                      setMode('forgot');
                    }}
                    className="text-xs font-bold text-brand-accent hover:underline disabled:opacity-60"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading}
                  className="w-full min-h-[46px] rounded-full bg-brand-dark text-white px-5 py-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 hover:bg-brand-navy-deep disabled:opacity-65 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="pt-3 border-t border-black/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Protected role-based school gateway
                  </span>
                  <span className="font-mono text-[10px]">Pendurthi • Visakhapatnam</span>
                </div>
              </form>
            )}

            {/* SECURITY VERIFICATION STEP WHEN REQUIRED */}
            {mode === 'otp' && (
              <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
                <div className="rounded-2xl bg-accent-gold-bg/70 border border-brand-accent/30 p-4 space-y-1 text-xs">
                  <div className="font-bold text-brand-dark flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-brand-accent" />
                    <span>Security Verification Required</span>
                  </div>
                  <p className="text-ink-body/80">
                    Verification code sent to: <strong>{otpChallenge?.destination}</strong>
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="svOtpCode"
                    className="block font-mono text-[10.5px] uppercase tracking-wider text-brand-dark/65 mb-1.5"
                  >
                    6-Digit Security Code
                  </label>
                  <input
                    id="svOtpCode"
                    type="text"
                    disabled={loading}
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit verification code"
                    autoFocus
                    className="w-full rounded-2xl border border-black/15 bg-brand-cream/60 px-4 py-3 font-mono text-sm tracking-widest text-brand-dark disabled:opacity-60 focus:outline-none focus:border-brand-accent"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="submit"
                    disabled={loading}
                    aria-busy={loading}
                    className="flex-1 min-h-[46px] rounded-full bg-brand-dark text-white px-5 py-3 text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-brand-navy-deep disabled:opacity-65"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <span>Verify &amp; Sign In</span>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleResendOtp}
                    className="min-h-[46px] rounded-full bg-surface-tint border border-black/15 px-4 py-3 text-xs font-bold text-brand-dark inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Resend Code</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfoMsg('');
                  }}
                  className="text-xs font-semibold text-ink-muted hover:text-brand-dark"
                >
                  ← Return to Sign In
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD STEP 1 */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>ACCOUNT PASSWORD RECOVERY</span>
                  </div>
                  <h2 className="text-lg font-bold text-brand-dark">Reset Your Portal Password</h2>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Enter your registered login ID (Username, Employee ID, Admission ID, or Email)
                    to initiate password recovery.
                  </p>
                </div>

                <div>
                  <label className="block font-mono text-[10.5px] uppercase tracking-wider text-brand-dark/65 mb-1.5">
                    Username / Employee ID / Admission ID / Email
                  </label>
                  <input
                    type="text"
                    disabled={loading}
                    value={recoveryId}
                    onChange={(e) => setRecoveryId(e.target.value)}
                    placeholder="Enter your registered login ID or email"
                    autoFocus
                    className="w-full rounded-2xl border border-black/15 bg-brand-cream/60 px-4 py-3 text-sm font-medium text-brand-dark disabled:opacity-60 focus:outline-none focus:border-brand-accent"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading}
                  className="w-full min-h-[46px] rounded-full bg-brand-dark text-white px-5 py-3 text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-brand-navy-deep disabled:opacity-65"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Submitting Request...</span>
                    </>
                  ) : (
                    <span>Request Password Reset</span>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setInfoMsg('');
                    }}
                    className="font-semibold text-ink-muted hover:text-brand-dark"
                  >
                    ← Back to Sign In
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setError('');
                      setMode('reset');
                    }}
                    className="font-bold text-brand-accent hover:underline"
                  >
                    Already have a token?
                  </button>
                </div>
              </form>
            )}

            {/* RESET PASSWORD STEP 2 */}
            {mode === 'reset' && (
              <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>COMPLETE PASSWORD RESET</span>
                  </div>
                  <h2 className="text-lg font-bold text-brand-dark">Set a New Portal Password</h2>
                </div>

                <div>
                  <label className="block font-mono text-[10.5px] uppercase tracking-wider text-brand-dark/65 mb-1.5">
                    Reset Token
                  </label>
                  <input
                    type="text"
                    disabled={loading}
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Enter the reset token from your recovery message"
                    className="w-full rounded-2xl border border-black/15 bg-brand-cream/60 px-4 py-2.5 font-mono text-xs text-brand-dark disabled:opacity-60 focus:outline-none focus:border-brand-accent"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[10.5px] uppercase tracking-wider text-brand-dark/65 mb-1.5">
                      New Password
                    </label>
                    <input
                      type="password"
                      disabled={loading}
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full rounded-2xl border border-black/15 bg-brand-cream/60 px-4 py-2.5 text-sm text-brand-dark disabled:opacity-60 focus:outline-none focus:border-brand-accent"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10.5px] uppercase tracking-wider text-brand-dark/65 mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      disabled={loading}
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full rounded-2xl border border-black/15 bg-brand-cream/60 px-4 py-2.5 text-sm text-brand-dark disabled:opacity-60 focus:outline-none focus:border-brand-accent"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading}
                  className="w-full min-h-[46px] rounded-full bg-brand-dark text-white px-5 py-3 text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-brand-navy-deep disabled:opacity-65"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfoMsg('');
                  }}
                  className="text-xs font-semibold text-ink-muted hover:text-brand-dark"
                >
                  ← Cancel &amp; Return to Sign In
                </button>
              </form>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
