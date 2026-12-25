import React, { Component, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, Menu } from 'lucide-react';
import MobileDrawer from './MobileDrawer';
import BottomSheetModal from './BottomSheetModal';

class PortalContentBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unable to display this view.' };
  }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-surface-card border border-black/10 rounded-[1.5rem] p-6 space-y-3 text-xs">
          <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">View Recovery</div>
          <h3 className="text-base font-bold">Unable to render this section cleanly</h3>
          <div className="text-brand-dark/70">{this.state.message}</div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold"
          >
            Retry Section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function PortalLayout({
  user,
  avatarUrl,
  brandTitle,
  portalLabel = 'Portal',
  logoutLabel = 'Sign Out',
  confirmLogout = false,
  logoutConfirmOpen: controlledLogoutOpen,
  onCancelLogoutConfirm,
  onRequestLogout,
  navItems = [],
  activeTab,
  onSelectTab,
  onLogout,
  headerActions,
  children,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [internalLogoutConfirm, setInternalLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sv_portal_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const currentItem = navItems.find((i) => i.key === activeTab) || navItems[0];

  const identity = {
    name: user?.fullName || user?.name || 'Authorized User',
    role: String(user?.role || portalLabel).replace(/_/g, ' '),
    email: user?.email || user?.username || 'srividyaschools2017@gmail.com',
    avatarUrl: avatarUrl || user?.photoUrl || user?.avatar || '',
  };

  const initials = String(identity.name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'SV';

  function toggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sv_portal_sidebar_collapsed', next ? '1' : '0');
      } catch {}
      return next;
    });
  }

  function handleLogoutClick() {
    if (confirmLogout) {
      if (onRequestLogout) onRequestLogout();
      else setInternalLogoutConfirm(true);
    } else {
      onLogout?.();
    }
  }

  const isConfirmModalOpen = Boolean(confirmLogout && (controlledLogoutOpen || internalLogoutConfirm));
  const closeConfirmModal = () => {
    setInternalLogoutConfirm(false);
    onCancelLogoutConfirm?.();
  };

  return (
    <div className="min-h-[100dvh] bg-brand-cream text-brand-dark flex">
      {/* Desktop Fixed Tinted Sidebar (md+) */}
      <aside
        className={`hidden md:flex md:shrink-0 md:flex-col bg-surface-tint border-r border-black/10 sticky top-0 h-[100dvh] print-hidden transition-all duration-200 ${
          sidebarCollapsed ? 'md:w-[82px] p-3.5' : 'md:w-[276px] p-5'
        }`}
      >
        <div
          className={`flex items-center pb-4 mb-4 border-b border-black/10 ${
            sidebarCollapsed ? 'flex-col gap-2.5' : 'justify-between gap-2'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/images/school-logo.jpg"
              alt="Sri Vidya EM High School"
              className="w-9 h-9 rounded-full object-cover border border-black/10 shrink-0"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-[13.5px] font-extrabold tracking-tight leading-snug text-brand-dark">
                  {brandTitle || (
                    <>
                      Sri Vidya EM High School<span className="text-brand-accent">.</span>
                    </>
                  )}
                </div>
                <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-ink-body/85 leading-snug mt-0.5">
                  {portalLabel}
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            className="w-7 h-7 rounded-full bg-surface-card border border-black/10 flex items-center justify-center text-brand-dark/70 hover:text-brand-dark hover:border-black/25 shrink-0 transition-colors"
          >
            {sidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto no-scrollbar space-y-1 pr-0.5">
          {navItems.map((item, idx) => {
            const Icon = item.icon;
            const isActive = item.key === activeTab;
            const prevGroup = idx > 0 ? navItems[idx - 1].group : undefined;
            const showGroupHeader = item.group && item.group !== prevGroup;
            const isGroupCollapsed = !sidebarCollapsed && item.group ? Boolean(collapsedGroups[item.group]) : false;
            const badgeCount = Number(item.badge) || 0;
            const groupBadgeCount = item.group
              ? navItems
                  .filter((x) => x.group === item.group && Number(x.badge) > 0)
                  .reduce((sum, x) => sum + Number(x.badge), 0)
              : 0;

            return (
              <React.Fragment key={item.key}>
                {showGroupHeader &&
                  (sidebarCollapsed ? (
                    <div className="my-2 border-t border-black/10" />
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedGroups((prev) => ({ ...prev, [item.group]: !prev[item.group] }))
                      }
                      aria-expanded={!isGroupCollapsed}
                      className="w-full flex items-center justify-between px-4 pt-3.5 pb-1 text-left group"
                    >
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-brand-dark/80 group-hover:text-brand-dark transition-colors">
                        {item.group}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {isGroupCollapsed && groupBadgeCount > 0 ? (
                          <span className="rounded-full bg-accent-soft text-accent-gold-ink border border-brand-accent/40 px-1.5 py-0.5 font-mono text-[9px] font-bold">
                            {groupBadgeCount}
                          </span>
                        ) : null}
                        <ChevronDown
                          className={`w-3 h-3 text-brand-dark/75 transition-transform duration-150 ${
                            isGroupCollapsed ? '-rotate-90' : ''
                          }`}
                        />
                      </span>
                    </button>
                  ))}

                {!isGroupCollapsed && (
                  <button
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    title={sidebarCollapsed ? item.label : undefined}
                    aria-label={item.label}
                    onClick={() => onSelectTab?.(item.key)}
                    className={`relative w-full flex items-center rounded-full text-xs font-semibold transition-colors ${
                      sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-4 py-2.5 text-left'
                    } ${
                      isActive
                        ? 'bg-brand-dark text-white'
                        : 'text-brand-dark/90 hover:bg-black/5 hover:text-brand-dark'
                    }`}
                  >
                    <span className={`flex items-center min-w-0 ${sidebarCollapsed ? 'justify-center' : 'gap-3'}`}>
                      {Icon ? <Icon className="w-4 h-4 shrink-0" /> : null}
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>

                    {badgeCount > 0 &&
                      (sidebarCollapsed ? (
                        <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-brand-accent" />
                      ) : (
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold shrink-0 ${
                            isActive ? 'bg-white/20 text-white' : 'bg-accent-soft text-accent-gold-ink border border-brand-accent/40'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      ))}
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <div className="pt-4 mt-4 border-t border-black/10 space-y-3">
          <div
            className={`bg-surface-card border border-black/10 rounded-2xl flex items-center ${
              sidebarCollapsed ? 'justify-center p-2' : 'gap-2.5 p-2.5'
            }`}
            title={`${identity.name} (${identity.role})`}
          >
            {identity.avatarUrl ? (
              <img
                src={identity.avatarUrl}
                alt={identity.name}
                className="w-9 h-9 rounded-full object-cover border border-black/10 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-surface-obsidian text-white flex items-center justify-center font-bold text-xs shrink-0">
                {initials}
              </div>
            )}
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-accent-gold-ink truncate">
                  {identity.role}
                </div>
                <div className="text-xs font-bold text-brand-dark truncate">{identity.name}</div>
                <div className="text-[10.5px] text-ink-muted truncate">{identity.email}</div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogoutClick}
            title={sidebarCollapsed ? logoutLabel : undefined}
            aria-label={logoutLabel}
            className={`w-full rounded-full bg-surface-card border border-black/10 py-2.5 text-xs font-bold text-brand-dark hover:border-black/25 flex items-center justify-center gap-2 transition-colors ${
              sidebarCollapsed ? 'px-2' : 'px-4'
            }`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>{logoutLabel}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-40 bg-brand-cream/85 backdrop-blur-xl border-b border-black/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-3 print-hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open Navigation Drawer"
              className="md:hidden w-9 h-9 rounded-full bg-surface-card border border-black/10 flex items-center justify-center text-brand-dark shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted hidden sm:block">
                SRI VIDYA EM HIGH SCHOOL • {portalLabel}
              </div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-brand-dark truncate">
                {currentItem?.label || 'Dashboard'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={handleLogoutClick}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-black/10 px-4 py-2 text-xs font-bold text-brand-dark hover:border-black/25 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{logoutLabel}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 container mx-auto px-4 sm:px-6 max-w-6xl py-5 sm:py-7">
          <PortalContentBoundary resetKey={activeTab}>{children}</PortalContentBoundary>
        </main>
      </div>

      <MobileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        brand={brandTitle || 'Sri Vidya EM High School'}
        identity={identity}
        items={navItems}
        activeKey={activeTab}
        onSelect={onSelectTab}
        ctaLabel={logoutLabel}
        isAuthenticated={true}
        onCtaClick={handleLogoutClick}
      />

      <BottomSheetModal
        open={isConfirmModalOpen}
        onClose={() => {
          if (!loggingOut) closeConfirmModal();
        }}
        title="Confirm Logout"
      >
        <div className="space-y-4 text-xs">
          <p className="text-brand-dark/75 leading-relaxed">
            Are you sure you want to end your authenticated portal session, sign out, and return to the login page?
          </p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              disabled={loggingOut}
              onClick={closeConfirmModal}
              className="rounded-full bg-surface-tint border border-black/15 px-5 py-2.5 font-bold text-brand-dark disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loggingOut}
              onClick={async () => {
                setLoggingOut(true);
                try {
                  await onLogout?.();
                } finally {
                  setLoggingOut(false);
                  closeConfirmModal();
                }
              }}
              className="rounded-full bg-brand-dark text-white px-5 py-2.5 font-bold disabled:opacity-60"
            >
              {loggingOut ? 'Ending Session...' : 'Confirm Logout'}
            </button>
          </div>
        </div>
      </BottomSheetModal>
    </div>
  );
}
