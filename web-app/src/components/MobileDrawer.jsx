import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, ChevronDown, Globe, LogIn, LogOut, X } from 'lucide-react';

const EASE = [0.16, 1, 0.3, 1];

export default function MobileDrawer({
  open,
  onClose,
  brand = 'Sri Vidya EM High School',
  logoSrc,
  identity,
  items = [],
  moreItems = [],
  moreLabel = 'More',
  activeKey,
  onSelect,
  ctaLabel = 'Sign Out',
  isAuthenticated = false,
  onCtaClick,
  primaryCtaLabel,
  onPrimaryCtaClick,
  langOptions,
  activeLang,
  onSelectLang,
  drawerBreakClass = 'lg:hidden',
}) {
  const [moreExpanded, setMoreExpanded] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});

  useEffect(() => {
    if (!open) {
      setMoreExpanded(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const initials = (identity?.name || 'SV')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  return (
    <AnimatePresence>
      {open ? (
        <motion.aside
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE }}
          className={`fixed inset-0 z-[9990] bg-brand-cream flex flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] ${drawerBreakClass}`}
        >
          {/* 1. Top bar with Brand Logo & Touch-Friendly Close Button */}
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={brand}
                  className="h-9 w-auto object-contain rounded-lg bg-white p-0.5 border border-black/10 shrink-0"
                />
              ) : null}
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-brand-dark truncate">
                {brand}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Menu"
              className="w-11 h-11 rounded-full bg-surface-card border border-black/10 flex items-center justify-center text-brand-dark active:scale-95 transition-transform shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 2. Optional Identity card (Authenticated portals) */}
          {identity ? (
            <div className="flex items-center gap-3 bg-surface-card border border-black/10 rounded-[1.25rem] p-4 mb-4">
              {identity.avatarUrl ? (
                <img
                  src={identity.avatarUrl}
                  alt={identity.name}
                  className="w-11 h-11 rounded-full object-cover border border-black/15 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-surface-obsidian text-white flex items-center justify-center font-bold text-sm shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-accent-gold-ink">
                  {identity.role}
                </div>
                <div className="text-sm font-bold text-brand-dark truncate">{identity.name}</div>
                <div className="text-xs text-ink-muted break-all">{identity.email}</div>
              </div>
            </div>
          ) : null}

          {/* 3. Touch-Friendly Primary Navigation + Collapsible Group Headings */}
          <nav className="flex-1 overflow-y-auto border-y border-black/10 divide-y divide-black/10">
            {items.map((item, idx) => {
              const num = String(idx + 1).padStart(2, '0');
              const isActive = item.key === activeKey;
              const prevGroup = idx > 0 ? items[idx - 1].group : undefined;
              const showGroupHeader = item.group && item.group !== prevGroup;
              const isGroupCollapsed = item.group ? Boolean(collapsedGroups[item.group]) : false;
              const groupUnread = item.group
                ? items
                    .filter((x) => x.group === item.group && Number(x.badge) > 0)
                    .reduce((s, x) => s + Number(x.badge), 0)
                : 0;
              const Icon = item.icon;
              return (
                <React.Fragment key={item.key}>
                  {showGroupHeader ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedGroups((prev) => ({ ...prev, [item.group]: !prev[item.group] }))
                      }
                      aria-expanded={!isGroupCollapsed}
                      className="w-full flex items-center justify-between pt-3 pb-2 px-1 text-left"
                    >
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-brand-dark/80">
                        {item.group}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {isGroupCollapsed && groupUnread > 0 ? (
                          <span className="rounded-full bg-accent-soft text-accent-gold-ink border border-brand-accent/40 px-2 py-0.5 font-mono text-[9.5px] font-bold">
                            {groupUnread}
                          </span>
                        ) : null}
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-brand-dark/75 transition-transform duration-150 ${
                            isGroupCollapsed ? '-rotate-90' : ''
                          }`}
                        />
                      </span>
                    </button>
                  ) : null}
                  {!isGroupCollapsed && (
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        onSelect?.(item.key);
                        onClose();
                      }}
                      className="w-full min-h-[48px] flex items-center justify-between py-3 px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent rounded-lg active:bg-surface-tint/60 transition-colors"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        {Icon ? (
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-brand-accent' : 'text-brand-dark/55'
                            }`}
                          />
                        ) : (
                          <span className="font-mono text-[11px] text-brand-dark/45 w-6 shrink-0">
                            {num}
                          </span>
                        )}
                        <span
                          className={`text-[15px] truncate ${
                            isActive ? 'font-bold text-brand-accent' : 'font-semibold text-brand-dark'
                          }`}
                        >
                          {item.label}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {Number(item.badge) > 0 ? (
                          <span className="rounded-full bg-accent-soft text-accent-gold-ink border border-brand-accent/40 px-2 py-0.5 font-mono text-[10px] font-bold">
                            {item.badge}
                          </span>
                        ) : null}
                        {isActive ? <span className="w-2 h-2 rounded-full bg-brand-accent" /> : null}
                        <ArrowUpRight className="w-4 h-4 text-ink-muted" />
                      </span>
                    </button>
                  )}
                </React.Fragment>
              );
            })}

            {Array.isArray(moreItems) && moreItems.length > 0 ? (
              <div className="py-1">
                <button
                  type="button"
                  onClick={() => setMoreExpanded((v) => !v)}
                  aria-expanded={moreExpanded}
                  className="w-full min-h-[48px] flex items-center justify-between py-3 px-1 text-left active:bg-surface-tint/60 transition-colors"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-[11px] text-brand-dark/45 w-6 shrink-0">
                      {String(items.length + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={`text-[15px] ${
                        moreItems.some((m) => m.key === activeKey)
                          ? 'font-bold text-brand-accent'
                          : 'font-semibold text-brand-dark'
                      }`}
                    >
                      {moreLabel}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-brand-dark/60 transition-transform duration-200 ${
                      moreExpanded ? 'rotate-180 text-brand-accent' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {moreExpanded ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.16, ease: EASE }}
                      className="overflow-hidden pl-9 pr-1 pb-2 space-y-1"
                    >
                      {moreItems.map((sub) => {
                        const Icon = sub.icon;
                        const active = sub.key === activeKey;
                        return (
                          <button
                            key={sub.key}
                            type="button"
                            aria-current={active ? 'page' : undefined}
                            onClick={() => {
                              onSelect?.(sub.key, sub);
                              onClose();
                            }}
                            className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent transition-colors ${
                              active
                                ? 'bg-accent-soft text-accent-gold-ink'
                                : 'bg-surface-card/70 text-brand-dark/85 hover:bg-surface-tint active:bg-surface-tint'
                            }`}
                          >
                            {Icon ? (
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                  sub.badgeClass || 'bg-accent-soft text-brand-accent'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                              </span>
                            ) : null}
                            <span className="flex-1 truncate">{sub.label}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-45 shrink-0" />
                          </button>
                        );
                      })}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            ) : null}
          </nav>

          {/* 4. Touch-Friendly Language Selector + Apply Now + Portal Login CTA */}
          {Array.isArray(langOptions) && langOptions.length > 0 ? (
            <div className="pt-3 space-y-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-dark/55">
                <Globe className="w-3.5 h-3.5 text-brand-accent" />
                <span>Language</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {langOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSelectLang?.(opt.value)}
                    className={`min-h-[44px] px-2 rounded-full text-xs font-bold border transition-colors active:scale-95 ${
                      opt.value === activeLang
                        ? 'bg-brand-dark text-white border-brand-dark'
                        : 'bg-surface-card text-brand-dark border-black/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="pt-3 flex flex-col gap-2">
            {primaryCtaLabel && onPrimaryCtaClick ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPrimaryCtaClick();
                }}
                className="w-full min-h-[48px] rounded-full bg-accent-gold-ink text-white hover:bg-brand-dark active:scale-[0.98] text-xs font-bold tracking-wide shadow-[0_6px_16px_rgba(180,131,39,0.28)] flex items-center justify-center gap-2 transition-all"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            ) : null}

            {ctaLabel && onCtaClick ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCtaClick?.();
                }}
                className={`w-full min-h-[46px] rounded-full text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-all ${
                  primaryCtaLabel
                    ? 'bg-surface-card border border-brand-dark/25 text-brand-dark'
                    : 'bg-brand-dark text-white'
                }`}
              >
                {isAuthenticated ? <LogOut className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                <span>{ctaLabel}</span>
              </button>
            ) : null}
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
