import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bus,
  Droplets,
  FlaskConical,
  MonitorPlay,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import { useLanguage } from '../../context/LanguageContext';
import { SafeCampusVector } from '../../components/SchoolIllustrations';
import { TRANSPORT_ROUTES } from '../../data/schoolData';

const FACILITY_SECTIONS = [
  {
    id: 'smart-classrooms',
    tag: 'DIGITAL & VISUAL LEARNING',
    title: 'Smart Classrooms',
    icon: MonitorPlay,
    photo: '/assets/images/smart-classroom.jpg',
    alt: 'Students engaged inside a Smart Classroom at Sri Vidya E.M. High School',
    desc: 'Interactive audio-visual boards and multimedia teaching aids transform abstract lessons into visual demonstrations, improving concept clarity, classroom participation, and bilingual comprehension across Primary through High School sections.',
    highlights: [
      'Digital concept animations aligned with AP SSC & CBSE foundations',
      'Spacious ventilated classrooms designed for comfortable seating',
      'Guided group discussions and visual recap modules',
    ],
  },
  {
    id: 'science-stem-lab',
    tag: 'PRACTICAL EXPLORATION',
    title: 'Science and STEM Lab',
    icon: FlaskConical,
    photo: '/assets/images/science-lab.jpg',
    alt: 'Students conducting guided experiments in the Science and STEM Laboratory',
    desc: 'Hands-on apparatus for Physics, Chemistry, Biology, and Mathematics working models allows students to test scientific principles safely under teacher supervision and prepare projects for annual exhibitions.',
    highlights: [
      'Microscopes, measurement instruments, and demonstration models',
      'Dedicated STEM model-building tables for exhibitions',
      'Supervisor-guided practical safety protocols',
    ],
  },
  {
    id: 'sports-arena',
    tag: 'PHYSICAL DEVELOPMENT',
    title: 'Sports Arena',
    icon: Trophy,
    photo: '/assets/images/sports.jpg',
    alt: 'Students participating in outdoor sports and physical activities on campus',
    desc: 'Structured physical education periods, morning drills, track sprints, Kho-Kho, Kabaddi, and indoor games nurture stamina, teamwork, sportsmanship, and balanced student well-being.',
    highlights: [
      'Dedicated outdoor play area for track, drills, and team sports',
      'Annual Sports Meet encouraging house-level participation',
      'Supervised coaching focusing on fitness and fair play',
    ],
  },
];

export default function FacilitiesPage() {
  const { t } = useLanguage();

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-12 sm:space-y-16">
        {/* Hero */}
        <section className="pb-8 border-b border-black/10">
          <div className="max-w-3xl space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-accent">
              CAMPUS INFRASTRUCTURE • PENDURTHI
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t('An Environment Designed for Learning and Growth')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed">
              Every space at Sri Vidya E.M. High School is thoughtfully organized to support focused
              classroom study, practical curiosity, active play, campus safety, and daily student
              wellness.
            </p>
          </div>
        </section>

        {/* Smart Classrooms, Science & STEM Lab, Sports Arena (Clean Editorial Rows) */}
        <section className="space-y-12">
          {FACILITY_SECTIONS.map((item, idx) => {
            const Icon = item.icon;
            const imageFirst = idx % 2 === 1;
            return (
              <div
                key={item.id}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-10 border-b border-black/10"
              >
                <div
                  className={`lg:col-span-5 overflow-hidden rounded-[1.25rem] border border-black/10 bg-surface-tint ${
                    imageFirst ? 'lg:order-1' : 'lg:order-2'
                  }`}
                >
                  <img
                    src={item.photo}
                    alt={item.alt}
                    className="w-full h-full object-cover min-h-[240px] max-h-[320px]"
                  />
                </div>
                <div
                  className={`lg:col-span-7 flex flex-col justify-center space-y-4 ${
                    imageFirst ? 'lg:order-2' : 'lg:order-1'
                  }`}
                >
                  <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-brand-accent">
                    <Icon className="w-4 h-4" />
                    <span>{item.tag}</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
                    {item.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-ink-body/80 leading-relaxed">
                    {item.desc}
                  </p>
                  <ul className="space-y-2 pt-1 text-xs sm:text-sm text-ink-body/85">
                    {item.highlights.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-accent shrink-0 mt-2" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </section>

        {/* Campus Safety + RO Drinking Water (Open Editorial Split) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-10 border-b border-black/10 items-start">
          <div className="lg:col-span-6 space-y-4 border-l-2 border-brand-accent pl-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-accent mb-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>SURVEILLANCE &amp; GATE SECURITY</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-brand-dark">Campus Safety</h2>
              </div>
              <SafeCampusVector className="w-24 h-auto shrink-0" />
            </div>
            <p className="text-xs sm:text-sm text-ink-body/80 leading-relaxed">
              Our Pendurthi campus operates under supervised gate entry and CCTV-supported monitoring
              across entrances, corridors, and common yards so parents can remain confident about
              their child’s security throughout the school day.
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-ink-body/85">
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-accent shrink-0 mt-2" />
                <span>CCTV-supported surveillance covering hallways, entrances &amp; grounds</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-accent shrink-0 mt-2" />
                <span>Verified visitor sign-in register and monitored pickup protocol</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-accent shrink-0 mt-2" />
                <span>First-aid kit access and fire safety precautions across campus wings</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6 space-y-4 border-l-2 border-brand-dark pl-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-accent">
                <Droplets className="w-4 h-4" />
                <span>STUDENT HEALTH &amp; HYGIENE</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-brand-dark">RO Drinking Water</h2>
              <p className="text-xs sm:text-sm text-ink-body/80 leading-relaxed">
                Clean, multi-stage Reverse Osmosis (RO) purified drinking water points are
                accessible on campus floors, paired with clean washroom facilities checked daily to
                support everyday student hygiene.
              </p>
              <ul className="space-y-2 text-xs sm:text-sm text-ink-body/85">
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-accent shrink-0 mt-2" />
                  <span>Multi-stage RO water dispensers positioned near classroom wings</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-accent shrink-0 mt-2" />
                  <span>Routine tank sanitation and filter cartridge maintenance</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-accent shrink-0 mt-2" />
                  <span>Dedicated student hydration breaks during sports and summer afternoons</span>
                </li>
              </ul>
            </div>
            <Link
              to="/appointments"
              className="inline-flex items-center gap-2 rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-brand-navy-deep transition-colors"
            >
              <span>{t('Schedule a Campus Tour')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        {/* Transport Corridors (Clean List) */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold">
                <Bus className="w-3.5 h-3.5" />
                <span>CAMPUS TRANSPORT OVERVIEW</span>
              </div>
              <h2 className="text-xl font-bold text-brand-dark mt-1">
                {t('Pendurthi & Corridor Bus Routes')}
              </h2>
            </div>
            <span className="font-mono text-[10.5px] text-ink-muted">
              Stop details confirmed by transport office
            </span>
          </div>
          <div className="divide-y divide-black/10 border-y border-black/10">
            {TRANSPORT_ROUTES.map((r) => (
              <div
                key={r.code}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="font-mono text-[10px] font-bold text-accent-gold-ink">
                    {r.code} • {r.stops}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-brand-dark mt-0.5">{r.route}</div>
                </div>
                <span className="self-start sm:self-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono text-[10px] font-bold">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
