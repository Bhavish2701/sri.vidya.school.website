import React, { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  Camera,
  CheckCircle2,
  Compass,
  Droplets,
  FlaskConical,
  MonitorPlay,
  Phone,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import { AboutHeritageVector } from '../../components/SchoolIllustrations';
import { useLanguage } from '../../context/LanguageContext';
import {
  DISTINCTIONS,
  LEADERSHIP_PROFILES,
  SCHOOL_HISTORY_MILESTONES,
  SCHOOL_INFO,
} from '../../data/schoolData';

const VISION_STATEMENT =
  'To encourage every student to become a confident, knowledgeable and responsible individual who is prepared to contribute positively to society.';

const MISSION_BULLETS = [
  'Promote meaningful and concept-based learning.',
  'Encourage discipline, creativity and independent thinking.',
  'Support students in developing confidence and communication skills.',
  'Create opportunities for academic and extracurricular development.',
  'Build a positive and supportive learning environment.',
];

const EDUCATIONAL_ENVIRONMENT = [
  {
    title: 'Smart Classrooms',
    desc: 'Interactive digital displays and multimedia instructional modules supporting conceptual clarity across grades.',
    icon: MonitorPlay,
    badgeClass: 'bg-blue-50 text-school-blue',
  },
  {
    title: 'Science and STEM Lab',
    desc: 'Supervised workstations for hands-on Physics, Chemistry, and Biology demonstrations and model building.',
    icon: FlaskConical,
    badgeClass: 'bg-orange-50 text-school-orange',
  },
  {
    title: 'Sports Arena',
    desc: 'Dedicated outdoor campus courts and grounds for athletics, cricket, volleyball, kho-kho, kabaddi, and daily PET.',
    icon: Trophy,
    badgeClass: 'bg-amber-50 text-amber-600',
  },
  {
    title: 'CCTV-supported campus',
    desc: 'Continuous 24×7 CCTV monitoring across classrooms, hallways, gates, and common student areas.',
    icon: Camera,
    badgeClass: 'bg-red-50 text-school-red',
  },
  {
    title: 'RO Drinking Water',
    desc: 'Multi-stage RO purified clean drinking water stations maintained across school wings.',
    icon: Droplets,
    badgeClass: 'bg-emerald-50 text-school-green',
  },
];

const SCHOOL_IDENTITY_ROWS = [
  { label: 'Established', value: '2017' },
  { label: 'Location', value: 'Pendurthi, Visakhapatnam' },
  { label: 'Medium', value: 'English' },
  { label: 'Classes', value: 'Nursery to Class 10' },
  { label: 'Board', value: 'State Board (AP SSC / BSEAP)' },
];

export default function AboutPage() {
  const { t, tr } = useLanguage();
  const [searchParams] = useSearchParams();
  const sectionTab = searchParams.get('tab');
  const leaders = [LEADERSHIP_PROFILES.principal, LEADERSHIP_PROFILES.vp];

  useEffect(() => {
    const sectionMap = {
      profile: 'about-story',
      vision: 'about-vision-mission',
      leadership: 'about-leadership',
      infra: 'about-environment',
      disclosures: 'about-disclosures',
    };
    const targetId = sectionTab ? sectionMap[sectionTab] : null;
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }
    }
  }, [sectionTab]);

  const jumpTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <PublicLayout>
      <section className="container mx-auto px-4 sm:px-6 max-w-7xl py-10 sm:py-14 space-y-12">
        {/* Section 1: About Sri Vidya */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-8 border-b border-black/10">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-brand-accent font-bold">
              ABOUT SRI VIDYA EM HIGH SCHOOL
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark">
              {t('A Place Where Learning Builds the Future')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed">
              {tr(
                'Sri Vidya EM High School, established in 2017, is an English-medium educational institution located in Pendurthi, Visakhapatnam. The school focuses on providing students with an educational foundation that supports academic development, discipline, creativity and personal growth.',
                '2017లో స్థాపించబడిన శ్రీ విద్యా ఈ.ఎం హై స్కూల్ విశాఖపట్నంలోని పెందుర్తిలో ఉన్న ఆంగ్ల మాధ్యమ విద్యా సంస్థ. విద్యా పురోగతి, క్రమశిక్షణ, సృజనాత్మకత మరియు వ్యక్తిగత వికాసానికి బలమైన పునాది వేయడంపై పాఠశాల దృష్టి సారిస్తుంది.',
                '2017 में स्थापित श्री विद्या ई.एम. हाई स्कूल पेंदुर्ती, विशाखापत्तनम में स्थित एक अंग्रेज़ी-माध्यम शैक्षणिक संस्थान है। यह विद्यालय शैक्षणिक विकास, अनुशासन, रचनात्मकता और व्यक्तिगत विकास की सुदृढ़ नींव प्रदान करने पर केंद्रित है।'
              )}
            </p>

            {/* Quick Section Jump Pills */}
            <div className="flex flex-wrap gap-2 pt-2">
              {[
                { id: 'about-story', label: 'Our Story' },
                { id: 'about-vision-mission', label: 'Vision & Mission' },
                { id: 'about-leadership', label: 'Our Leadership' },
                { id: 'about-environment', label: 'Educational Environment' },
                { id: 'about-identity', label: 'School Identity' },
                { id: 'about-disclosures', label: 'Mandatory Disclosures' },
              ].map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => jumpTo(nav.id)}
                  className="px-3.5 py-2 rounded-full bg-surface-tint border border-black/10 text-xs font-bold text-brand-dark hover:bg-brand-dark hover:text-white transition-colors"
                >
                  {t(nav.label)}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <AboutHeritageVector className="w-full max-w-xs sm:max-w-sm h-auto" />
          </div>
        </div>

        {/* Section 2: Our Story */}
        <div id="about-story" className="grid grid-cols-1 lg:grid-cols-12 gap-5 scroll-mt-24">
          <div className="lg:col-span-7 bg-surface-obsidian text-white rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui mb-2">
                {t('Our Story').toUpperCase()}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-3">
                {t('Growing with a Vision for Education')}
              </h2>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed mb-6">
                {tr(
                  'Since its establishment in 2017, Sri Vidya EM High School has focused on creating meaningful learning experiences for students. The school aims to support students throughout their educational journey, from foundational learning to secondary education.',
                  '2017లో స్థాపన నుండి శ్రీ విద్యా ఈ.ఎం హై స్కూల్ విద్యార్థులకు అర్థవంతమైన అభ్యాస అనుభవాలను అందించడంపై దృష్టి పెట్టింది. ప్రాథమిక అభ్యాసం నుండి సెకండరీ విద్య వరకు విద్యార్థుల విద్యా ప్రయాణానికి పూర్తి మద్దతును అందిస్తుంది.',
                  '2017 में स्थापना के बाद से, श्री विद्या ई.एम. हाई स्कूल छात्रों के लिए सार्थक शिक्षण अनुभव बनाने पर केंद्रित रहा है और प्रारंभिक शिक्षा से माध्यमिक शिक्षा तक प्रत्येक छात्र का मार्गदर्शन करता है।'
                )}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SCHOOL_HISTORY_MILESTONES.map((m) => (
                  <div
                    key={m.year}
                    className="rounded-2xl bg-white/[0.06] border border-white/10 p-4"
                  >
                    <div className="font-mono text-[10px] font-bold text-accent-dark-ui">
                      {m.year}
                    </div>
                    <div className="text-xs font-bold text-white mt-0.5">{t(m.title)}</div>
                    <p className="text-[11px] text-white/70 leading-relaxed mt-1">{t(m.desc)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-2">
                KEY BENCHMARKS
              </div>
              <h3 className="text-lg font-bold tracking-tight text-brand-dark mb-4">
                Institutional Standards Since 2017
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {DISTINCTIONS.map((d) => (
                  <div key={d.label} className="rounded-2xl bg-surface-tint border border-black/5 p-4">
                    <div className="text-2xl font-bold font-mono tabular-nums text-brand-dark">
                      {d.value}
                    </div>
                    <div className="text-[11px] font-medium text-ink-muted mt-1">{t(d.label)}</div>
                  </div>
                ))}
              </div>
            </div>
            <Link
              to="/admissions?tab=apply"
              className="self-start inline-flex items-center gap-2 rounded-full bg-brand-accent text-white px-5 py-2.5 text-xs font-bold hover:bg-accent-gold-ink transition-colors"
            >
              <span>{t('Apply for Admission')}</span>
            </Link>
          </div>
        </div>

        {/* Section 3: Vision and Mission (Open Editorial Layout) */}
        <div id="about-vision-mission" className="space-y-6 pb-10 border-b border-black/10 scroll-mt-24">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
              {t('Vision & Mission').toUpperCase()}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
              {t('Vision & Mission')}
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 border-l-2 border-brand-accent pl-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold">
                <Compass className="w-3.5 h-3.5" />
                <span>{t('Our Vision')}</span>
              </div>
              <p className="text-base sm:text-lg font-bold tracking-tight text-brand-dark leading-relaxed">
                {VISION_STATEMENT}
              </p>
              <div className="pt-2 text-[11px] font-mono text-ink-muted">
                Vidyathe Vijayam • Knowledge Brings Victory
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{t('Our Mission')}</span>
              </div>
              <ul className="divide-y divide-black/10 border-y border-black/10">
                {MISSION_BULLETS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 py-3 text-xs sm:text-sm font-medium text-brand-dark"
                  >
                    <CheckCircle2 className="w-4 h-4 text-school-green shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Section 4: Our Leadership */}
        <div id="about-leadership" className="space-y-5 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
                EXECUTIVE STEWARDSHIP
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
                {t('Our Leadership')}
              </h2>
            </div>
            <Link
              to="/appointments"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-accent hover:underline"
            >
              <span>{t('Book Appointment')}</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {leaders.map((leader) => (
              <div
                key={leader.id}
                className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <img
                      src={leader.photo}
                      onError={(e) => {
                        e.currentTarget.src = '/assets/images/school-logo.jpg';
                      }}
                      alt={leader.name}
                      className="w-24 h-24 rounded-2xl object-cover border border-black/10 shrink-0"
                    />
                    <div>
                      <span className="inline-block px-3 py-1 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] uppercase tracking-wider font-bold mb-1.5">
                        {leader.id === 'principal'
                          ? 'Principal'
                          : 'Vice Principal and HOD Mathematics'}
                      </span>
                      <h3 className="text-xl font-bold tracking-tight text-brand-dark">
                        {leader.name}
                      </h3>
                      <div className="text-xs font-semibold text-ink-muted mt-0.5">
                        {leader.qualification}
                      </div>
                    </div>
                  </div>

                  <blockquote className="text-sm font-semibold italic text-brand-dark border-l-[3px] border-brand-accent pl-3.5 py-0.5">
                    “{t(leader.quote)}”
                  </blockquote>

                  <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-ink-body/80">
                    {leader.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-black/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <a
                    href={`tel:${leader.phone}`}
                    className="inline-flex items-center gap-1.5 font-mono font-bold text-brand-dark hover:text-brand-accent"
                  >
                    <Phone className="w-3.5 h-3.5 text-brand-accent" />
                    <span>+91 {leader.phone}</span>
                  </a>
                  <Link
                    to="/appointments"
                    className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold hover:bg-navy-hover transition-colors"
                  >
                    Schedule Meeting
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 5: Our Educational Environment (Open Hairline Grid) */}
        <div id="about-environment" className="space-y-6 pb-10 border-b border-black/10 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
                SAFE &amp; MODERN LEARNING SPACES
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
                {t('Our Educational Environment')}
              </h2>
            </div>
            <Link
              to="/facilities"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-accent hover:underline"
            >
              <span>{t('View All Facilities')}</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {EDUCATIONAL_ENVIRONMENT.map((env) => {
              const Icon = env.icon;
              return (
                <div key={env.title} className="space-y-2 border-l-2 border-black/10 pl-4">
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center ${env.badgeClass}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <h3 className="text-sm font-bold text-brand-dark">{t(env.title)}</h3>
                  <p className="text-xs text-ink-body/75 leading-relaxed">{env.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 6: School Identity + Mandatory Public Disclosures */}
        <div id="about-identity" className="space-y-8 scroll-mt-24">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
                  INSTITUTIONAL PROFILE
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-brand-dark">
                  {t('School Identity')}
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-ink-muted">
                <Building2 className="w-3.5 h-3.5 text-brand-accent" />
                <span>{SCHOOL_INFO.name}</span>
              </span>
            </div>

            <div className="border-y border-black/10 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              {SCHOOL_IDENTITY_ROWS.map((row) => (
                <div key={row.label}>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                    {row.label}
                  </div>
                  <div className="text-sm font-bold text-brand-dark mt-1">{row.value}</div>
                </div>
              ))}
            </div>
          </div>

          <div
            id="about-disclosures"
            className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] overflow-hidden scroll-mt-24"
          >
            <div className="p-6 border-b border-black/10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold">
                  STATUTORY TRANSPARENCY RECORD
                </div>
                <h2 className="text-lg font-bold text-brand-dark mt-0.5">
                  Mandatory Public Disclosures (AP State Board)
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified 2026–27
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <tbody>
                  {[
                    ['Name of School', SCHOOL_INFO.name],
                    ['Recognition Status', SCHOOL_INFO.govtRecognition],
                    ['Registration / Affiliation Code', SCHOOL_INFO.recognitionCode],
                    ['U-DISE+ Code', SCHOOL_INFO.udiseCode],
                    ['Board Affiliation', SCHOOL_INFO.board],
                    ['Complete Campus Address', SCHOOL_INFO.address],
                    ['Principal & Correspondent', 'Smt. Gorle Varalakshmi (M.A., B.Ed.)'],
                    ['Vice Principal & HOD Mathematics', 'Sri Navva Anand (M.Sc., B.Ed.)'],
                    ['Official Contact & Email', `${SCHOOL_INFO.phones.principal} / ${SCHOOL_INFO.email}`],
                    ['Campus Safety & Facilities', 'CCTV Monitoring, RO Drinking Water, Fire NOC, Separate Sanitized Restrooms'],
                  ].map(([k, v]) => (
                    <tr key={k} className="border-b border-black/5">
                      <td className="py-3.5 px-5 font-bold text-brand-dark w-1/3">{k}</td>
                      <td className="py-3.5 px-5 text-ink-body/80">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
