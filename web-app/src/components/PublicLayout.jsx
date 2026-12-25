import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Globe,
  GraduationCap,
  Images,
  Mail,
  MapPin,
  Menu,
  Newspaper,
  Phone,
  Send,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import MobileDrawer from './MobileDrawer';
import { SCHOOL_INFO } from '../data/schoolData';
import { LANG_OPTIONS, useLanguage } from '../context/LanguageContext';
import { api } from '../lib/api';

const EASE = [0.16, 1, 0.3, 1];

export const HEADER_NAV = [
  { key: 'home', label: 'Home', to: '/' },
  { key: 'about', label: 'About', to: '/about' },
  { key: 'academics', label: 'Academics', to: '/academics' },
  { key: 'admissions', label: 'Admissions', to: '/admissions' },
  { key: 'contact', label: 'Contact', to: '/contact' },
];

export const MORE_MENU_ITEMS = [
  { key: 'facilities', label: 'Facilities', to: '/facilities', icon: Building2, badgeClass: 'bg-[#FBF3DB] text-[#8A6116]' },
  { key: 'faculty', label: 'Faculty', to: '/faculty', icon: Users, badgeClass: 'bg-[#EAE2D3] text-[#13294B]' },
  { key: 'achievements', label: 'Achievements', to: '/achievements', icon: Trophy, badgeClass: 'bg-[#FBF3DB] text-[#8A6116]' },
  { key: 'news-events', label: 'News & Events', to: '/news-events', icon: Newspaper, badgeClass: 'bg-[#EAE2D3] text-[#13294B]' },
  { key: 'gallery', label: 'Gallery', to: '/gallery', icon: Images, badgeClass: 'bg-[#FBF3DB] text-[#8A6116]' },
  { key: 'careers', label: 'Careers', to: '/careers', icon: Briefcase, badgeClass: 'bg-[#EAE2D3] text-[#13294B]' },
  { key: 'academic-calendar', label: 'Academic Calendar', to: '/academic-calendar', icon: CalendarDays, badgeClass: 'bg-[#FBF3DB] text-[#8A6116]' },
  { key: 'events-calendar', label: 'Events Calendar', to: '/events-calendar', icon: CalendarRange, badgeClass: 'bg-[#EAE2D3] text-[#13294B]' },
  { key: 'appointments', label: 'Campus Appointments', to: '/appointments', icon: CalendarCheck, badgeClass: 'bg-[#FBF3DB] text-[#8A6116]' },
];

const ALL_PUBLIC_NAV = [...HEADER_NAV, ...MORE_MENU_ITEMS];

function handleDropdownKeyDown(e, containerRef, closeFn) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(e.key)) return;
  if (e.key === 'Escape') {
    closeFn();
    return;
  }
  const items = Array.from(containerRef.current?.querySelectorAll('[role="menuitem"]') || []);
  if (!items.length) return;
  e.preventDefault();
  const idx = items.indexOf(document.activeElement);
  if (e.key === 'Home') {
    items[0]?.focus();
  } else if (e.key === 'End') {
    items[items.length - 1]?.focus();
  } else if (e.key === 'ArrowDown') {
    items[(idx + 1) % items.length]?.focus();
  } else if (e.key === 'ArrowUp') {
    items[(idx - 1 + items.length) % items.length]?.focus();
  }
}

export default function PublicLayout({ children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { lang, setLang, t } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [subEmail, setSubEmail] = useState('');
  const [subState, setSubState] = useState({ status: 'idle', message: '' });
  const moreRef = useRef(null);
  const moreBtnRef = useRef(null);
  const langRef = useRef(null);
  const langBtnRef = useRef(null);
  const activeLangOption = LANG_OPTIONS.find((opt) => opt.value === lang) || LANG_OPTIONS[0];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setMoreOpen(false);
    setLangOpen(false);
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false);
      if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false);
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        if (moreOpen) {
          setMoreOpen(false);
          moreBtnRef.current?.focus();
        }
        if (langOpen) {
          setLangOpen(false);
          langBtnRef.current?.focus();
        }
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [moreOpen, langOpen]);

  const currentNavItem = ALL_PUBLIC_NAV.find((n) => n.to === pathname) || ALL_PUBLIC_NAV[0];

  return (
    <div className="min-h-screen flex flex-col bg-brand-cream text-ink-body">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[9999] focus:px-4 focus:py-2 focus:rounded-full focus:bg-brand-dark focus:text-white focus:text-xs focus:font-bold"
      >
        Skip to content
      </a>
      {/* Institutional Antique Gold Accent Strip */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full print-hidden bg-[#B48327]"
      />
      {/* Live Updates & Top Utility Ticker */}
      <div className="bg-[#EAE2D3] text-[#1A202C] border-b border-[#C5BBAE] print-hidden">
        <div className="container mx-auto px-4 sm:px-6 max-w-7xl py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-4 text-[#1A202C]">
            <a href="tel:+919398578584" className="text-[#13294B] font-bold hover:text-[#B48327] inline-flex items-center gap-1.5 font-mono">
              <Phone className="w-3 h-3 text-[#B48327]" /> +91 93985 78584
            </a>
            <a href="tel:8106636230" className="hidden sm:inline-flex items-center gap-1.5 font-mono font-bold text-[#13294B] hover:text-[#B48327]">
              Desk: 81066 36230
            </a>
            <a href={`mailto:${SCHOOL_INFO.email}`} className="hidden md:inline-flex items-center gap-1.5 text-[#4A5568] hover:text-[#13294B]">
              <Mail className="w-3 h-3 text-[#B48327]" /> {SCHOOL_INFO.email}
            </a>
          </div>
          <span className="font-mono uppercase tracking-wider text-[#8A6116] font-semibold border-l-2 border-[#B48327] pl-2.5">
            {t('Vidyathe Vijayam • Est. 2017')}
          </span>
        </div>
      </div>

      {/* Sticky Top Navigation Header */}
      <header
        className={`sticky top-0 z-50 transition-all duration-200 ease-out print-hidden ${
          scrolled
            ? 'bg-surface-card/95 backdrop-blur-xl border-b border-brand-dark/15 shadow-[0_10px_28px_rgba(12,27,51,0.08)]'
            : 'bg-brand-cream/95 backdrop-blur-md border-b border-border-sand/75 shadow-none'
        }`}
      >
        <div className="container mx-auto px-4 sm:px-6 max-w-7xl h-16 sm:h-[4.25rem] flex items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="Sri Vidya EM High School Homepage"
            className="flex items-center gap-2.5 min-w-0 shrink-0 group"
          >
            <img
              src="/assets/images/school-logo.jpg"
              alt="Sri Vidya EM High School Logo"
              className="h-10 sm:h-11 w-auto object-contain rounded-lg bg-white p-0.5 border border-black/10 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold tracking-tight text-brand-dark group-hover:text-brand-accent transition-colors leading-tight">
                {t('Sri Vidya EM High School')}
              </div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-brand-dark/55 truncate hidden xl:block">
                {t('Vidyathe Vijayam • Est. 2017')}
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-3.5 lg:gap-5 2xl:gap-7" aria-label="Main Navigation">
            {HEADER_NAV.map((item) => {
              const isActive =
                item.to === pathname ||
                (item.to === '/' && pathname === '/public-website');
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={isActive ? 'page' : undefined}
                  className={`text-xs lg:text-[13px] font-semibold transition-colors whitespace-nowrap rounded-md px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 ${
                    isActive
                      ? 'text-brand-dark font-bold underline decoration-brand-accent decoration-2 underline-offset-8'
                      : 'text-brand-dark/70 hover:text-brand-dark'
                  }`}
                >
                  {t(item.label)}
                </Link>
              );
            })}

            <div className="relative hidden lg:block" ref={moreRef}>
              <button
                ref={moreBtnRef}
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && !moreOpen) {
                    e.preventDefault();
                    setMoreOpen(true);
                  }
                }}
                className={`inline-flex items-center gap-1 text-xs lg:text-[13px] font-semibold transition-colors whitespace-nowrap rounded-md px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 ${
                  moreOpen || MORE_MENU_ITEMS.some((m) => m.to === pathname)
                    ? 'text-brand-dark font-bold underline decoration-brand-accent decoration-2 underline-offset-8'
                    : 'text-brand-dark/70 hover:text-brand-dark'
                }`}
              >
                <span>{t('More')}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    moreOpen ? 'rotate-180 text-brand-accent' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {moreOpen && (
                  <motion.div
                    role="menu"
                    aria-label="More Navigation Options"
                    onKeyDown={(e) => handleDropdownKeyDown(e, moreRef, () => setMoreOpen(false))}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14, ease: EASE }}
                    className="absolute right-0 lg:left-0 mt-3 w-64 rounded-2xl bg-surface-card border border-black/10 p-2 shadow-[0_16px_36px_rgba(12,27,51,0.12)] z-50"
                  >
                    <div className="px-3 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-brand-dark/45">
                      {t('Explore Sri Vidya')}
                    </div>
                    <div className="space-y-0.5">
                      {MORE_MENU_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const active = pathname === item.to;
                        return (
                          <Link
                            key={item.key}
                            role="menuitem"
                            to={item.to}
                            aria-current={active ? 'page' : undefined}
                            onClick={() => setMoreOpen(false)}
                            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent transition-colors ${
                              active
                                ? 'bg-accent-soft text-accent-gold-ink'
                                : 'text-brand-dark/80 hover:bg-surface-tint hover:text-brand-dark'
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${item.badgeClass}`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </span>
                            <span className="flex-1">{t(item.label)}</span>
                            <ArrowUpRight className="w-3 h-3 opacity-40" />
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative hidden md:block" ref={langRef}>
              <button
                ref={langBtnRef}
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                aria-label="Select Language"
                aria-expanded={langOpen}
                aria-haspopup="menu"
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && !langOpen) {
                    e.preventDefault();
                    setLangOpen(true);
                  }
                }}
                className="h-9 lg:h-10 px-3 rounded-full bg-surface-card border border-black/10 hover:border-black/25 inline-flex items-center gap-1.5 text-xs font-bold text-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent transition-colors whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-[#13294B] shrink-0" />
                <span>{activeLangOption.label}</span>
                <ChevronDown
                  className={`w-3 h-3 text-brand-dark/50 transition-transform duration-150 shrink-0 ${
                    langOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {langOpen && (
                  <motion.div
                    role="menu"
                    aria-label="Select Website Language"
                    onKeyDown={(e) => handleDropdownKeyDown(e, langRef, () => setLangOpen(false))}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14, ease: EASE }}
                    className="absolute right-0 mt-2 w-40 rounded-2xl bg-surface-card border border-black/10 p-1.5 shadow-[0_12px_32px_rgba(5,5,5,0.08)] z-50"
                  >
                    {LANG_OPTIONS.map((opt) => {
                      const active = opt.value === lang;
                      return (
                        <button
                          key={opt.value}
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            setLang(opt.value);
                            setLangOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent transition-colors ${
                            active
                              ? 'bg-accent-soft text-brand-accent'
                              : 'text-brand-dark/80 hover:bg-surface-tint hover:text-brand-dark'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active ? <Check className="w-3.5 h-3.5" /> : null}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link
              to="/admissions?tab=apply"
              className="group hidden md:inline-flex items-center gap-1.5 rounded-full bg-brand-accent text-white px-4 lg:px-5 py-2 lg:py-2.5 text-xs font-bold tracking-wide shadow-[0_6px_16px_rgba(180,131,39,0.28)] hover:bg-accent-gold-ink hover:shadow-[0_8px_20px_rgba(138,97,22,0.34)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 transition-all duration-150 whitespace-nowrap"
            >
              <span>{t('Apply Now')}</span>
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open Navigation"
              className="lg:hidden w-11 h-11 rounded-full bg-surface-card border border-black/10 flex items-center justify-center text-brand-dark active:scale-95 transition-transform"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <MobileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        brand={t('Sri Vidya EM High School')}
        logoSrc="/assets/images/school-logo.jpg"
        items={HEADER_NAV.map((item) => ({ ...item, label: t(item.label) }))}
        moreItems={MORE_MENU_ITEMS.map((item) => ({ ...item, label: t(item.label) }))}
        moreLabel={t('More')}
        activeKey={currentNavItem.key}
        primaryCtaLabel={t('Apply Now')}
        onPrimaryCtaClick={() => navigate('/admissions?tab=apply')}
        isAuthenticated={false}
        langOptions={LANG_OPTIONS}
        activeLang={lang}
        onSelectLang={setLang}
        drawerBreakClass="lg:hidden"
        onSelect={(key, sub) => {
          const item = sub || ALL_PUBLIC_NAV.find((n) => n.key === key);
          if (!item) return;
          if (item.href) {
            window.location.href = item.href;
          } else {
            navigate(item.to);
          }
        }}
      />

      {/* Recognition & Affiliation Bar (Desktop / Tablet only; hero & footer already carry statutory IDs on mobile) */}
      <div className="hidden md:block bg-brand-dark text-white border-b border-brand-accent/40 print-hidden">
        <div className="container mx-auto px-4 sm:px-6 max-w-7xl py-2 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-accent-dark-ui">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t(SCHOOL_INFO.govtRecognition)}</span>
            </span>
            <span className="text-white/25 hidden sm:inline">•</span>
            <span className="text-white/80">
              {t('Board:')} <strong className="text-white font-semibold">{t('AP SSC (BSEAP)')}</strong>
            </span>
            <span className="text-white/25 hidden sm:inline">•</span>
            <span className="font-mono text-white/80">
              {t('Registration Code:')}{' '}
              <strong className="text-white font-bold">{SCHOOL_INFO.recognitionCode}</strong>
            </span>
            <span className="text-white/25 hidden sm:inline">•</span>
            <span className="font-mono text-white/80">
              {t('U-DISE+ Code:')}{' '}
              <strong className="text-accent-dark-ui font-bold">{SCHOOL_INFO.udiseCode}</strong>
            </span>
          </div>
          <Link
            to="/about?tab=disclosures"
            className="inline-flex items-center gap-1 font-mono text-[10.5px] uppercase tracking-wider text-accent-dark-ui hover:underline shrink-0"
          >
            <span>{t('Mandatory Disclosures')}</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      <main id="main-content" className="flex-1">{children}</main>

      <footer className="mt-14 bg-surface-obsidian text-white rounded-t-[2rem] lg:rounded-t-[2.75rem] border-t border-white/10 print-hidden">
        <div className="container mx-auto px-5 sm:px-6 max-w-6xl pt-14 pb-10 sm:pt-16 sm:pb-12 space-y-10">
          {/* Top Grid: Institutional Identity + 4 Directory Columns */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-10 border-b border-white/10">
            {/* Brand & Identity */}
            <div className="lg:col-span-4 space-y-4">
              <Link to="/" className="inline-flex items-center gap-3">
                <img
                  src="/assets/images/school-logo.jpg"
                  alt="Sri Vidya EM High School Logo"
                  className="h-11 w-auto object-contain rounded-lg bg-white p-0.5 border border-white/20 shrink-0"
                />
                <div>
                  <div className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                    {t('Sri Vidya EM High School')}
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent-dark-ui">
                    {t('Vidyathe Vijayam · Established 2017')}
                  </div>
                </div>
              </Link>

              <p className="text-xs sm:text-sm leading-relaxed text-white/75 max-w-sm">
                {t('An English-medium educational institution in Pendurthi, Visakhapatnam.')}
              </p>

              <div className="text-[11px] font-mono text-white/55 space-y-1 pt-1">
                <div>{SCHOOL_INFO.govtRecognition} • Reg: {SCHOOL_INFO.recognitionCode}</div>
                <div>U-DISE+: {SCHOOL_INFO.udiseCode} • POCSO Child-Safe Campus</div>
              </div>
            </div>

            {/* 4 Navigation Columns: School, Explore, Resources, Quick Access */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent-dark-ui mb-4">
                  {t('School')}
                </div>
                <ul className="space-y-2.5 text-xs font-medium text-white/75">
                  <li>
                    <Link to="/about" className="hover:text-white transition-colors">
                      {t('About Us')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/academics" className="hover:text-white transition-colors">
                      {t('Academics')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/admissions" className="hover:text-white transition-colors">
                      {t('Admissions')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/facilities" className="hover:text-white transition-colors">
                      {t('Facilities')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/faculty" className="hover:text-white transition-colors">
                      {t('Faculty')}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent-dark-ui mb-4">
                  {t('Explore')}
                </div>
                <ul className="space-y-2.5 text-xs font-medium text-white/75">
                  <li>
                    <Link to="/achievements" className="hover:text-white transition-colors">
                      {t('Achievements')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/news" className="hover:text-white transition-colors">
                      {t('News & Events')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/gallery" className="hover:text-white transition-colors">
                      {t('Gallery')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/careers" className="hover:text-white transition-colors">
                      {t('Careers')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/events" className="hover:text-white transition-colors">
                      {t('Events Calendar')}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent-dark-ui mb-4">
                  {t('Resources')}
                </div>
                <ul className="space-y-2.5 text-xs font-medium text-white/75">
                  <li>
                    <Link to="/academic-calendar" className="hover:text-white transition-colors">
                      {t('Academic Calendar')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/appointments" className="hover:text-white transition-colors">
                      {t('Campus Appointments')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="hover:text-white transition-colors">
                      {t('Contact Us')}
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent-dark-ui mb-4">
                  {t('Quick Access')}
                </div>
                <div className="space-y-2.5">
                  <Link
                    to="/login"
                    className="flex items-center justify-between gap-2 rounded-full bg-white/10 border border-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/15 transition-colors"
                  >
                    <span>{t('Portal Login')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-accent-dark-ui" />
                  </Link>
                  <Link
                    to="/admissions?tab=apply"
                    className="flex items-center justify-between gap-2 rounded-full bg-brand-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-gold-ink transition-colors"
                  >
                    <span>{t('Apply Now')}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Us + Stay Connected Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8 border-b border-white/10">
            {/* Contact Us */}
            <div className="lg:col-span-6 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent-dark-ui">
                {t('Contact Us')}
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-3 text-xs">
                <div className="flex items-start gap-2.5 text-white/80 leading-relaxed">
                  <MapPin className="w-4 h-4 text-accent-dark-ui shrink-0 mt-0.5" />
                  <span>Near Sai Nagar, Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam.</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11.5px]">
                  <a
                    href="tel:+919398578584"
                    className="inline-flex items-center gap-1.5 text-white hover:text-accent-dark-ui transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-accent-dark-ui" />
                    <span>+91 93985 78584</span>
                  </a>
                  <a
                    href={`mailto:${SCHOOL_INFO.email}`}
                    className="inline-flex items-center gap-1.5 text-white/85 hover:text-accent-dark-ui font-sans transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-accent-dark-ui" />
                    <span>{SCHOOL_INFO.email}</span>
                  </a>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${SCHOOL_INFO.coordinates.lat},${SCHOOL_INFO.coordinates.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-accent-dark-ui hover:underline font-sans font-bold"
                  >
                    <span>Campus Map</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>

            {/* Stay Connected */}
            <div className="lg:col-span-6 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent-dark-ui">
                {t('Stay Connected')}
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
                  <span>Optional school-news &amp; announcement updates</span>
                  <span className="font-mono text-[10px] text-white/50">
                    Approved social channels pending management release
                  </span>
                </div>

                {subState.status === 'done' ? (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 px-4 py-2.5 text-xs text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{subState.message}</span>
                  </div>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setSubState({ status: 'loading', message: '' });
                      try {
                        await api.subscribeNewsletter(subEmail);
                        setSubState({
                          status: 'done',
                          message: `Subscribed ${subEmail} for school announcements.`,
                        });
                        setSubEmail('');
                      } catch (err) {
                        setSubState({
                          status: 'error',
                          message: err?.message || 'Enter a valid email address.',
                        });
                      }
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="email"
                      required
                      value={subEmail}
                      onChange={(e) => setSubEmail(e.target.value)}
                      placeholder="Enter email for school updates (optional)"
                      className="flex-1 min-w-0 rounded-full bg-white/10 border border-white/15 px-4 py-2 text-xs text-white placeholder:text-white/45 outline-none focus:border-accent-dark-ui"
                    />
                    <button
                      type="submit"
                      disabled={subState.status === 'loading'}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-accent-dark-ui text-brand-dark px-5 py-2 text-xs font-bold hover:opacity-90 disabled:opacity-60 transition-opacity shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{subState.status === 'loading' ? 'Subscribing...' : 'Subscribe'}</span>
                    </button>
                  </form>
                )}
                {subState.status === 'error' && (
                  <div className="text-[11px] text-red-300">{subState.message}</div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Legal & Copyright Strip */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-white/60 font-mono">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <a href="/privacy" className="hover:text-white transition-colors">
                {t('Privacy Policy')}
              </a>
              <span>·</span>
              <a href="/terms" className="hover:text-white transition-colors">
                {t('Terms and Conditions')}
              </a>
              <span>·</span>
              <a href="/cookie-policy" className="hover:text-white transition-colors">
                {t('Cookie Policy')}
              </a>
            </div>
            <div className="text-center sm:text-right">
              © Sri Vidya EM High School. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
