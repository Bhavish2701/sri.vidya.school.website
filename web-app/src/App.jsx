import React, { Component, useState, useCallback, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { getStoredUser, getAccessToken, clearSession, saveSession, api } from './lib/api';
import HomePage from './pages/public/HomePage';
import AcademicsPage from './pages/public/AcademicsPage';
import AdmissionsPage from './pages/public/AdmissionsPage';
import PortalsPage from './pages/public/PortalsPage';
import AboutPage from './pages/public/AboutPage';
import GalleryPage from './pages/public/GalleryPage';
import AppointmentsPage from './pages/public/AppointmentsPage';
import ContactPage from './pages/public/ContactPage';
import FacultyCareersPage from './pages/public/FacultyCareersPage';
import NoticesPage from './pages/public/NoticesPage';
import FacilitiesPage from './pages/public/FacilitiesPage';
import AchievementsPage from './pages/public/AchievementsPage';
import AcademicCalendarPage from './pages/public/AcademicCalendarPage';
import EventsCalendarPage from './pages/public/EventsCalendarPage';
import LoginPage, { resolveHomeRouteForRole } from './pages/LoginPage';
import ManagementPortal from './pages/ManagementPortal';
import TeacherPortal from './pages/TeacherPortal';
import RoleDeskPortal from './pages/RoleDeskPortal';
import { LanguageProvider } from './context/LanguageContext';

const MANAGEMENT_ROLES = new Set([
  'super_admin',
  'principal',
  'vice_principal',
  'sub_super_admin',
  'sub_admin',
  'management',
  'director',
  'correspondent',
  'clerk',
  'office',
  'office_admin',
  'admin',
  'accounts',
  'exam_coordinator',
]);

const PLATFORM_ADMIN_ROLES = new Set(['super_admin', 'platform_admin', 'principal']);

function AccessDeniedScreen({ user, targetPortal, onLogout }) {
  const navigate = useNavigate();
  const homeRoute = resolveHomeRouteForRole(user?.role);

  return (
    <div className="min-h-[100dvh] bg-brand-cream text-brand-dark flex items-center justify-center px-4 py-10">
      <div className="max-w-md w-full bg-[#FFFFFF] border border-[#C5BBAE] border-t-[3px] border-t-[#B48327] rounded-[1.5rem] p-7 sm:p-8 space-y-5 text-center shadow-[0_14px_34px_rgba(12,27,51,0.06)]">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8A6116] font-bold">
          403 • ACCESS DENIED
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-dark">
          Access Denied
        </h1>
        <p className="text-xs sm:text-sm text-ink-body/80 leading-relaxed">
          You do not have permission to access this page.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2 justify-center">
          <button
            type="button"
            onClick={() => navigate(homeRoute, { replace: true })}
            className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-brand-navy-deep transition-colors"
          >
            Return to My Authorised Portal
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-full bg-surface-tint border border-black/15 text-brand-dark px-5 py-2.5 text-xs font-bold hover:bg-black/5 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

function ProtectedPortal({ user, allowedRoles, portal, onLogout }) {
  const token = getAccessToken();
  if (!user || !token) {
    return <Navigate to="/login" replace />;
  }

  const role = String(user.role || '').toLowerCase();
  if (!allowedRoles.has(role)) {
    return <AccessDeniedScreen user={user} targetPortal={portal} onLogout={onLogout} />;
  }

  if (portal === 'management') {
    return <ManagementPortal user={user} basePath="/management" onLogout={onLogout} />;
  }
  if (portal === 'teacher') {
    return <TeacherPortal user={user} onLogout={onLogout} />;
  }
  return <RoleDeskPortal user={user} portalType={portal} onLogout={onLogout} />;
}

function AppRoutes() {
  const [user, setUser] = useState(() => getStoredUser());
  const navigate = useNavigate();

  useEffect(() => {
    const syncStorage = () => setUser(getStoredUser());
    const handleExpired = () => {
      clearSession();
      setUser(null);
      navigate('/login?expired=1', { replace: true });
    };
    window.addEventListener('storage', syncStorage);
    window.addEventListener('sv:session-expired', handleExpired);
    return () => {
      window.removeEventListener('storage', syncStorage);
      window.removeEventListener('sv:session-expired', handleExpired);
    };
  }, [navigate]);

  // Verify active token & authoritative database role against /auth/me on load
  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    let active = true;
    api
      .getMe()
      .then((res) => {
        const verifiedUser = res?.data?.user;
        if (active && verifiedUser) {
          saveSession(verifiedUser, null, true);
          setUser((prev) => ({ ...(prev || {}), ...verifiedUser }));
        }
      })
      .catch(() => {
        if (active) {
          clearSession();
          setUser(null);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAuthenticated = useCallback(
    (nextUser) => {
      setUser(nextUser);
      const target = nextUser?.targetRoute || resolveHomeRouteForRole(nextUser?.role);
      navigate(target, { replace: true });
    },
    [navigate]
  );

  const handleLogout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session regardless of network response
    } finally {
      clearSession();
      setUser(null);
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  const role = String(user?.role || '').toLowerCase();

  return (
    <Routes>
      {/* Public Multi-Page Website */}
      <Route path="/" element={<HomePage />} />
      <Route path="/public-website" element={<HomePage />} />
      <Route path="/index.html" element={<HomePage />} />
      <Route path="/academics" element={<AcademicsPage />} />
      <Route path="/admissions" element={<AdmissionsPage />} />
      <Route path="/portals" element={<PortalsPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/gallery" element={<GalleryPage />} />
      <Route path="/appointments" element={<AppointmentsPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/facilities" element={<FacilitiesPage />} />
      <Route path="/faculty" element={<FacultyCareersPage mode="faculty" />} />
      <Route path="/careers" element={<FacultyCareersPage mode="careers" />} />
      <Route path="/achievements" element={<AchievementsPage />} />
      <Route path="/news-events" element={<NoticesPage />} />
      <Route path="/news" element={<NoticesPage />} />
      <Route path="/notices" element={<NoticesPage />} />
      <Route path="/academic-calendar" element={<AcademicCalendarPage />} />
      <Route path="/events-calendar" element={<EventsCalendarPage />} />
      <Route path="/events" element={<EventsCalendarPage />} />

      {/* Login & Password Recovery */}
      <Route
        path="/login"
        element={
          user && getAccessToken() && role ? (
            <Navigate to={resolveHomeRouteForRole(role)} replace />
          ) : (
            <LoginPage onAuthenticated={handleAuthenticated} />
          )
        }
      />
      <Route
        path="/forgot-password"
        element={<LoginPage initialMode="forgot" onAuthenticated={handleAuthenticated} />}
      />
      <Route path="/signin" element={<Navigate to="/login" replace />} />
      <Route path="/portal-login" element={<Navigate to="/login" replace />} />

      {/* Management / Executive / Clerk */}
      <Route
        path="/management/*"
        element={
          <ProtectedPortal
            user={user}
            allowedRoles={MANAGEMENT_ROLES}
            portal="management"
            onLogout={handleLogout}
          />
        }
      />
      <Route path="/administration-portal" element={<Navigate to="/management" replace />} />
      <Route path="/portal.html" element={<Navigate to="/management" replace />} />

      {/* Teacher Portal */}
      <Route
        path="/teacher/*"
        element={
          <ProtectedPortal
            user={user}
            allowedRoles={new Set(['teacher', 'faculty'])}
            portal="teacher"
            onLogout={handleLogout}
          />
        }
      />
      <Route path="/faculty-portal" element={<Navigate to="/teacher" replace />} />
      <Route path="/teacher-portal.html" element={<Navigate to="/teacher" replace />} />

      {/* Student Portal */}
      <Route
        path="/student/*"
        element={
          <ProtectedPortal
            user={user}
            allowedRoles={new Set(['student'])}
            portal="student"
            onLogout={handleLogout}
          />
        }
      />
      <Route path="/student-portal" element={<Navigate to="/student" replace />} />

      {/* Parent Portal */}
      <Route
        path="/parent/*"
        element={
          <ProtectedPortal
            user={user}
            allowedRoles={new Set(['parent', 'guardian'])}
            portal="parent"
            onLogout={handleLogout}
          />
        }
      />
      <Route path="/parent-portal" element={<Navigate to="/parent" replace />} />

      {/* Platform Admin Portal */}
      <Route
        path="/platform-admin/*"
        element={
          <ProtectedPortal
            user={user}
            allowedRoles={PLATFORM_ADMIN_ROLES}
            portal="platform-admin"
            onLogout={handleLogout}
          />
        }
      />
      <Route path="/admin" element={<Navigate to="/platform-admin" replace />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'An unexpected rendering issue occurred.' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-brand-cream text-brand-dark flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3 text-xs">
            <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
              Portal Recovery
            </div>
            <h2 className="text-base font-bold">Unable to display this page cleanly</h2>
            <p className="text-brand-dark/70">{this.state.message}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold"
              >
                Reload Page
              </button>
              <a
                href="/login"
                className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 font-bold"
              >
                Go to Login
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <LanguageProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </LanguageProvider>
    </AppErrorBoundary>
  );
}
