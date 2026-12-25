import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Building2,
  CalendarDays,
  Compass,
  GraduationCap,
  Images,
  Landmark,
  Languages,
  MapPin,
  Newspaper,
  Users,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../lib/api';
import {
  AdmissionsJourneyVector,
  HeroSchoolCampusVector,
} from '../../components/SchoolIllustrations';
import { SCHOOL_INFO } from '../../data/schoolData';

const EASE = [0.16, 1, 0.3, 1];

const QUICK_HIGHLIGHTS = [
  {
    value: 'Nursery – Class 10',
    label: 'Classes offered',
    icon: GraduationCap,
    badgeClass: 'bg-[#FBF3DB] text-[#8A6116]',
  },
  {
    value: 'State Board',
    label: 'Curriculum',
    icon: BookOpen,
    badgeClass: 'bg-[#EAE2D3] text-[#13294B]',
  },
  {
    value: 'English Medium',
    label: 'Medium of instruction',
    icon: Languages,
    badgeClass: 'bg-[#FBF3DB] text-[#8A6116]',
  },
  {
    value: 'Established 2017',
    label: 'School establishment',
    icon: Landmark,
    badgeClass: 'bg-[#EAE2D3] text-[#13294B]',
  },
];

const SCHOOL_DIRECTORY_CARDS = [
  {
    kicker: 'SCHOOL PROFILE',
    title: 'School Profile, Vision & Leadership',
    desc: 'Learn about our founding journey in 2017, educational vision, and school leadership guiding students every day.',
    icon: Compass,
    to: '/about',
    cta: 'About School',
    secondary: { label: 'Meet Faculty', to: '/faculty' },
  },
  {
    kicker: 'CURRICULUM & STEM',
    title: 'Curriculum & STEM (Nursery – SSC)',
    desc: 'Explore classes from Nursery to Class 10, State Board subjects, STEM Lab foundations, and the academic year schedule.',
    icon: BookOpen,
    to: '/academics',
    cta: 'Explore Academics',
    secondary: { label: 'Academic Calendar', to: '/academic-calendar' },
  },
  {
    kicker: 'CAMPUS SPACES',
    title: 'Facilities & Photo Gallery',
    desc: 'Discover smart classrooms, our Science & STEM Lab, sports arena, CCTV safety, RO water, and campus photographs.',
    icon: Building2,
    to: '/facilities',
    cta: 'View Facilities',
    secondary: { label: 'Open Gallery', to: '/gallery' },
  },
  {
    kicker: 'COMMUNITY & UPDATES',
    title: 'News, Events & Achievements',
    desc: 'Read official school announcements, upcoming calendar celebrations, and verified institutional milestones.',
    icon: Newspaper,
    to: '/news',
    cta: 'Latest News & Events',
    secondary: { label: 'Achievements', to: '/achievements' },
  },
];

export default function HomePage() {
  const { t, tr } = useLanguage();
  const [academicYear, setAcademicYear] = useState('2026–2027');

  useEffect(() => {
    let active = true;
    api
      .getPublicAcademicContext()
      .then((res) => {
        const yr = res?.data?.academicYear || res?.academicYear;
        if (active && yr) {
          setAcademicYear(String(yr));
        }
      })
      .catch(() => {
        // Fallback preserves default configured session
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      {/* 1. Split Hero Section */}
      <section className="container mx-auto px-4 sm:px-6 max-w-7xl pt-6 sm:pt-10 pb-8 sm:pb-12 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="lg:col-span-6 space-y-5 text-left"
          >
            {/* Admin-Controlled Admission Announcement Badge */}
            <Link
              to="/admissions?tab=apply"
              className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FBF3DB] border border-[#B48327] text-[#8A6116] text-xs font-bold hover:bg-[#EAE2D3] transition-colors"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B48327] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#B48327]" />
              </span>
              <span>
                {t('Admissions Open •')} {academicYear}
              </span>
              <span className="text-[#8A6116] font-mono text-[10px] hidden sm:inline">
                ({t('State Board Recognized • Est. 2017')})
              </span>
            </Link>

            {/* Small Introductory Label */}
            <div className="flex items-center gap-2">
              <span className="w-6 h-0.5 rounded-full shrink-0 bg-[#B48327]" />
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#8A6116] font-bold">
                {t('WELCOME TO SRI VIDYA EM HIGH SCHOOL')}
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-3xl sm:text-4xl xl:text-[2.95rem] font-bold tracking-[-0.03em] leading-[1.12] text-[#13294B]">
              Building <span className="text-[#B48327]">Knowledge</span>. Inspiring Excellence. Shaping Tomorrow.
            </h1>

            {/* Hero School Introduction */}
            <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-[#1A202C]">
              <p>
                {t(
                  'At Sri Vidya EM High School, we believe education is about more than academic learning. We encourage students to develop knowledge, discipline, creativity, confidence and values that prepare them for the future.'
                )}
              </p>
              <p className="text-[#4A5568]">
                {t(
                  'From early learning to secondary education, our aim is to create an environment where every student can explore their potential and grow with confidence.'
                )}
              </p>
            </div>

            {/* Hero Buttons Hierarchy */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/admissions?tab=apply"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#13294B] text-[#FFFFFF] px-6 py-3 text-xs font-bold tracking-wide hover:bg-[#0C1B33] active:scale-95 transition-all"
              >
                <span>{t('Enquiry Form')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/appointments"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#FFFFFF] text-[#13294B] border-[1.5px] border-[#13294B] px-5 py-3 text-xs font-bold hover:bg-[#EAE2D3] active:scale-95 transition-all"
              >
                <span>{t('Request Appointment')}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#13294B]" />
              </Link>
              <Link
                to="/about"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-transparent text-[#1A202C] border border-[#C5BBAE] px-5 py-3 text-xs font-bold hover:bg-[#EAE2D3] active:scale-95 transition-all"
              >
                <span>{t('About School')}</span>
              </Link>
            </div>
          </motion.div>

          {/* Box-Free Hero Illustration */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="lg:col-span-6 flex items-center justify-center"
          >
            <HeroSchoolCampusVector className="w-full max-w-xl h-auto" />
          </motion.div>
        </div>

        {/* Hero Grounding Institutional Identity Bar */}
        <div className="w-full pt-6 border-t border-border-sand grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-left">
          <div className="border-l-[3px] border-brand-accent pl-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              {t('Motto & Founding')}
            </div>
            <div className="text-xs sm:text-sm font-bold text-brand-dark mt-1">
              {tr(
                `${SCHOOL_INFO.motto} • Est. ${SCHOOL_INFO.established}`,
                'విద్యతే విజయం • స్థాపన 2017',
                'विद्यते विजयम् • स्थापना 2017'
              )}
            </div>
            <div className="text-[11px] text-ink-muted">{t('Knowledge Brings Victory')}</div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              {t('Recognition & Registry')}
            </div>
            <div className="text-xs sm:text-sm font-bold text-brand-dark mt-1">
              {t(SCHOOL_INFO.govtRecognition)}
            </div>
            <div className="font-mono text-[11px] text-ink-muted">
              Reg: {SCHOOL_INFO.recognitionCode} • U-DISE+: {SCHOOL_INFO.udiseCode}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              {t('Official Campus Address')}
            </div>
            <Link
              to="/contact"
              className="inline-flex items-start gap-1 text-xs font-semibold text-brand-dark mt-1 hover:text-brand-accent transition-colors leading-snug"
            >
              <MapPin className="w-3.5 h-3.5 text-brand-accent shrink-0 mt-0.5" />
              <span>
                {t('Near Sai Nagar, Chinnamushidiwada, Pendurthi, Visakhapatnam – 531173')}
              </span>
            </Link>
          </div>
          <div className="lg:text-right">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              {t('Official Contact Numbers')}
            </div>
            <div className="mt-1 space-y-0.5 font-mono tabular-nums">
              <a
                href={`tel:${SCHOOL_INFO.phones.admissions.replace(/\s+/g, '')}`}
                className="block text-sm font-bold text-brand-dark hover:text-brand-accent"
              >
                {SCHOOL_INFO.phones.admissions}
              </a>
              <a
                href={`tel:${SCHOOL_INFO.phones.principal.replace(/\s+/g, '')}`}
                className="block text-[11px] text-ink-muted hover:text-brand-dark"
              >
                {tr(
                  `Principal Desk: 0${SCHOOL_INFO.phones.principal}`,
                  `ప్రిన్సిపాల్ డెస్క్: 0${SCHOOL_INFO.phones.principal}`,
                  `प्राचार्या डेस्क: 0${SCHOOL_INFO.phones.principal}`
                )}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Quick Information / School Highlights Strip (Clean Borderless Row) */}
      <section
        aria-label="School Quick Highlights"
        className="container mx-auto px-4 sm:px-6 max-w-7xl py-4"
      >
        <div className="border-y border-border-sand py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {QUICK_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-3.5">
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${item.badgeClass}`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-bold tracking-tight text-brand-dark">
                    {t(item.value)}
                  </div>
                  <div className="text-xs font-medium text-ink-muted mt-0.5">
                    {t(item.label)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Concise School Overview & Learning Stages (Open Canvas, No Outer Box) */}
      <section
        aria-label="Discover Sri Vidya EM High School"
        className="container mx-auto px-4 sm:px-6 max-w-7xl py-10 sm:py-12 border-b border-border-sand"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-brand-accent font-bold">
              {t('DISCOVER OUR INSTITUTION • EST. 2017')}
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-brand-dark">
              {t('Discover Sri Vidya EM High School')}
            </h2>
            <p className="text-sm leading-relaxed text-ink-body/85">
              {t(
                'Sri Vidya EM High School is committed to providing a supportive and engaging learning environment where students can develop academically, socially and personally.'
              )}
            </p>
            <p className="text-xs sm:text-sm leading-relaxed text-ink-muted">
              {t(
                'Our school focuses on quality education, discipline, creativity and the overall development of every student. Through dedicated teaching and meaningful learning experiences, we encourage students to become responsible, confident and capable individuals.'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-full bg-brand-dark text-white px-6 py-3 text-xs font-bold hover:bg-navy-hover transition-colors"
              >
                <span>{t('Read More About Us')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/appointments"
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-black/15 text-brand-dark px-5 py-3 text-xs font-bold hover:bg-surface-tint transition-colors"
              >
                <span>{t('Schedule Campus Visit')}</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 divide-y divide-border-sand border-y border-border-sand">
            {[
              { label: 'Pre-Primary', classes: 'Nursery, LKG & UKG' },
              { label: 'Primary School', classes: 'Classes 1 – 5' },
              { label: 'Middle School', classes: 'Classes 6 – 8' },
              { label: 'Secondary School', classes: 'Classes 9 – 10' },
            ].map((stage) => (
              <Link
                key={stage.label}
                to="/academics"
                className="flex items-center justify-between gap-4 py-3.5 group hover:pl-1.5 transition-all"
              >
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
                    {stage.classes}
                  </div>
                  <div className="text-sm font-bold text-brand-dark mt-0.5">{stage.label}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-brand-accent transition-colors shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Explore Our Dedicated School Sections (Clean Editorial Directory) */}
      <section className="container mx-auto px-4 sm:px-6 max-w-7xl py-10 sm:py-12 border-b border-border-sand space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
              {t('EXPLORE SRI VIDYA')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
              {t('Dedicated pages for every part of campus life')}
            </h2>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-accent hover:underline"
          >
            <span>{t('Contact & Campus Map')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {SCHOOL_DIRECTORY_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="bg-[#FFFFFF] border border-[#C5BBAE]/70 border-t-[3px] border-t-[#B48327] rounded-2xl p-6 flex flex-col justify-between space-y-3 shadow-xs"
              >
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#8A6116] font-semibold">
                    <Icon className="w-3.5 h-3.5 text-[#B48327]" />
                    <span>{card.kicker}</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#13294B]">{card.title}</h3>
                  <p className="text-xs sm:text-sm text-[#4A5568] leading-relaxed">{card.desc}</p>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-bold">
                  <Link
                    to={card.to}
                    className="inline-flex items-center gap-1 text-[#13294B] hover:text-[#B48327] transition-colors"
                  >
                    <span>{card.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  {card.secondary && (
                    <Link
                      to={card.secondary.to}
                      className="text-[#4A5568] hover:text-[#13294B] transition-colors"
                    >
                      {card.secondary.label}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Direct Visual Quick Links Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            to="/gallery"
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-black/10 px-4 py-2 text-xs font-semibold text-brand-dark hover:border-brand-accent/50"
          >
            <Images className="w-3.5 h-3.5 text-brand-accent" />
            <span>{t('Campus Gallery')}</span>
          </Link>
          <Link
            to="/faculty"
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-black/10 px-4 py-2 text-xs font-semibold text-brand-dark hover:border-brand-accent/50"
          >
            <Users className="w-3.5 h-3.5 text-brand-accent" />
            <span>{t('Faculty')}</span>
          </Link>
          <Link
            to="/achievements"
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-black/10 px-4 py-2 text-xs font-semibold text-brand-dark hover:border-brand-accent/50"
          >
            <Award className="w-3.5 h-3.5 text-brand-accent" />
            <span>{t('Achievements')}</span>
          </Link>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-black/10 px-4 py-2 text-xs font-semibold text-brand-dark hover:border-brand-accent/50"
          >
            <CalendarDays className="w-3.5 h-3.5 text-brand-accent" />
            <span>{t('Events Calendar')}</span>
          </Link>
        </div>
      </section>

      {/* 5. Admissions Gateway Callout (Open Canvas, No White Wrapper Box) */}
      <section className="container mx-auto px-4 sm:px-6 max-w-7xl py-10 sm:py-12 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-2">
              {t('ADMISSIONS 2026–27 OPEN')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark mb-3">
              {t("Begin your child's journey from Nursery to Class 10")}
            </h2>
            <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed mb-6 max-w-xl">
              {t(
                'Review AP Board age eligibility, required documents, submit the online admission enquiry in 2 minutes, or track an existing application by mobile number.'
              )}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/admissions?tab=apply"
                className="rounded-full bg-[#13294B] text-[#FFFFFF] px-6 py-3 text-xs font-bold hover:bg-[#0C1B33] transition-colors"
              >
                {t('Enquiry Form')}
              </Link>
              <Link
                to="/appointments"
                className="rounded-full bg-[#FFFFFF] text-[#13294B] border-[1.5px] border-[#13294B] px-5 py-3 text-xs font-bold hover:bg-[#EAE2D3] transition-colors"
              >
                {t('Request Appointment')}
              </Link>
              <Link
                to="/about"
                className="rounded-full bg-transparent text-[#1A202C] border border-[#C5BBAE] px-5 py-3 text-xs font-bold hover:bg-[#EAE2D3] transition-colors"
              >
                {t('About School')}
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5 flex justify-center">
            <AdmissionsJourneyVector className="w-full max-w-xs sm:max-w-sm h-auto" />
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
