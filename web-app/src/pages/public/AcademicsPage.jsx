import React, { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Download,
  GraduationCap,
  MonitorPlay,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import { useLanguage } from '../../context/LanguageContext';
import { SmartAcademicsVector } from '../../components/SchoolIllustrations';
import { ACADEMIC_CALENDAR_2026_27 } from '../../data/schoolData';

const CLASSES_OFFERED = [
  {
    stage: 'STAGE 01',
    title: 'Pre-Primary',
    grades: 'Nursery, LKG and UKG',
    desc: 'Building foundational learning through early educational experiences.',
    badgeClass: 'bg-blue-50 text-school-blue',
  },
  {
    stage: 'STAGE 02',
    title: 'Primary School',
    grades: 'Classes 1–5',
    desc: 'Developing literacy, numeracy and essential learning skills.',
    badgeClass: 'bg-orange-50 text-school-orange',
  },
  {
    stage: 'STAGE 03',
    title: 'Middle School',
    grades: 'Classes 6–8',
    desc: 'Strengthening subject understanding and independent thinking.',
    badgeClass: 'bg-emerald-50 text-school-green',
  },
  {
    stage: 'STAGE 04',
    title: 'Secondary School',
    grades: 'Classes 9–10',
    desc: 'Preparing students for higher academic expectations and board examinations.',
    badgeClass: 'bg-amber-50 text-amber-600',
  },
];

const CURRICULUM_GUIDE_SUBJECTS = [
  { name: 'Telugu', note: 'First Language • Reading, Composition & Literature', accent: 'bg-orange-50 text-school-orange' },
  { name: 'Hindi', note: 'Second Language • Functional Grammar & Communication', accent: 'bg-red-50 text-school-red' },
  { name: 'English', note: 'Medium of Instruction • Fluency, Comprehension & Expression', accent: 'bg-blue-50 text-school-blue' },
  { name: 'Mathematics', note: 'Arithmetic, Algebra, Geometry & Analytical Reasoning', accent: 'bg-amber-50 text-amber-600' },
  { name: 'General Science', note: 'Physical, Biological & Hands-On Laboratory Inquiry', accent: 'bg-emerald-50 text-school-green' },
  { name: 'Social Studies', note: 'History, Geography, Civics & Civic Awareness', accent: 'bg-blue-50 text-school-blue' },
];

const FOUR_PILLARS = [
  {
    num: '01',
    title: 'Personal Mentorship',
    desc: 'Supporting students through individual attention and guidance.',
    icon: Users,
    badgeClass: 'bg-blue-50 text-school-blue',
  },
  {
    num: '02',
    title: 'Concept Mastery',
    desc: 'Building understanding rather than relying only on memorisation.',
    icon: Compass,
    badgeClass: 'bg-orange-50 text-school-orange',
  },
  {
    num: '03',
    title: 'Digital and Visual Learning',
    desc: 'Supporting classroom learning through digital and visual resources.',
    icon: MonitorPlay,
    badgeClass: 'bg-emerald-50 text-school-green',
  },
  {
    num: '04',
    title: 'Continuous Evaluation',
    desc: 'Monitoring student learning through assessments and academic feedback.',
    icon: ClipboardCheck,
    badgeClass: 'bg-amber-50 text-amber-600',
  },
];

const CALENDAR_COMPONENTS = [
  {
    title: 'School Reopening',
    detail: 'Session commencement, welcome assembly, textbook distribution, and baseline diagnostics.',
    icon: Sun,
  },
  {
    title: 'Academic Terms',
    detail: 'Structured Term 1 and Term 2 instructional calendars balanced across Nursery to Class 10.',
    icon: Clock,
  },
  {
    title: 'Examination Schedules',
    detail: 'Formative Assessments (FA-1 to FA-4), Summative Assessments (SA-1 & SA-2), and SSC Pre-Boards.',
    icon: ClipboardCheck,
  },
  {
    title: 'Holidays',
    detail: 'Scheduled public, Dasara, Sankranti, and summer vacations aligned with AP Directorate norms.',
    icon: CalendarDays,
  },
  {
    title: 'Important School Activities',
    detail: "Investiture ceremony, Teachers' Day, Science Exhibition, Sports Meet, and Mathematics Day.",
    icon: Sparkles,
  },
  {
    title: 'Results and Academic Milestones',
    detail: 'Timely PTM progress reviews, merit recognitions, and AP SSC Board certification outcomes.',
    icon: Award,
  },
];

export default function AcademicsPage() {
  const { t, tr } = useLanguage();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');

  useEffect(() => {
    const map = {
      classes: 'academics-classes',
      curriculum: 'academics-curriculum',
      downloads: 'academics-downloads',
      approach: 'academics-approach',
      calendar: 'academics-calendar',
    };
    const id = tabParam ? map[tabParam] : null;
    if (id) {
      const el = document.getElementById(id);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  }, [tabParam]);

  const jumpTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <PublicLayout>
      <section className="container mx-auto px-4 sm:px-6 max-w-7xl py-10 sm:py-14 space-y-12">
        {/* Section 1: Academic Excellence */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-8 border-b border-black/10">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-brand-accent font-bold">
              ACADEMIC EXCELLENCE
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark">
              {t('Learning That Builds Strong Foundations')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed max-w-2xl">
              {tr(
                'At Sri Vidya EM High School, academic learning is designed to support students at different stages of their educational journey. Our academic programme focuses on building subject knowledge, understanding concepts and developing the skills required for future learning.',
                'శ్రీ విద్యా ఈ.ఎం హై స్కూల్‌లో విద్యాభ్యాసం విద్యార్థుల వివిధ దశలకు అనుగుణంగా రూపొందించబడింది. విషయ పరిజ్ఞానం, భావనల అవగాహన మరియు భవిష్యత్తు నైపుణ్యాలను పెంపొందించడంపై మా కార్యక్రమం దృష్టి పెడుతుంది.',
                'श्री विद्या ई.एम. हाई स्कूल में शैक्षणिक कार्यक्रम छात्रों की विभिन्न शैक्षिक अवस्थाओं के अनुरूप बनाया गया है, जो विषय ज्ञान, अवधारणा की समझ और भविष्य के कौशल विकसित करने पर केंद्रित है।'
              )}
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {[
                { id: 'academics-classes', label: 'Classes Offered' },
                { id: 'academics-curriculum', label: 'Curriculum' },
                { id: 'academics-approach', label: 'Our Teaching Approach' },
                { id: 'academics-calendar', label: 'Academic Calendar' },
                { id: 'academics-downloads', label: 'Downloads' },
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
            <SmartAcademicsVector className="w-full max-w-sm h-auto" />
          </div>
        </div>

        {/* Section 2: Classes Offered */}
        <div id="academics-classes" className="space-y-5 scroll-mt-24">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
              NURSERY TO CLASS 10
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
              {t('Classes Offered')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CLASSES_OFFERED.map((cls) => (
              <div
                key={cls.title}
                className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-6 flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono text-[10px] font-bold text-ink-muted">
                      {cls.stage}
                    </span>
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${cls.badgeClass}`}
                    >
                      <GraduationCap className="w-4 h-4" />
                    </span>
                  </div>
                  <h3 className="text-lg font-bold tracking-tight text-brand-dark">{cls.title}</h3>
                  <div className="inline-block px-3 py-1 rounded-full bg-accent-soft text-accent-gold-ink text-xs font-bold my-2.5">
                    {cls.grades}
                  </div>
                  <p className="text-xs leading-relaxed text-ink-body/80">{cls.desc}</p>
                </div>
                <Link
                  to="/admissions?tab=apply"
                  className="text-xs font-bold text-brand-accent hover:underline inline-flex items-center gap-1"
                >
                  <span>Apply for {cls.title}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Curriculum (Clean Open List) */}
        <div id="academics-curriculum" className="space-y-6 pb-10 border-b border-black/10 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
                CORE SUBJECTS
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
                {t('Curriculum')}
              </h2>
            </div>
            <a
              href="/downloads/Sri_Vidya_Curriculum_Syllabus_2025.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="self-start inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-black/15 px-4 py-2 text-xs font-bold text-brand-dark hover:bg-surface-tint"
            >
              <Download className="w-3.5 h-3.5 text-brand-accent" />
              <span>Syllabus &amp; Subject Guide (PDF)</span>
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
            {CURRICULUM_GUIDE_SUBJECTS.map((subj) => (
              <div key={subj.name} className="flex items-start gap-3.5 border-l-2 border-black/10 pl-4">
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${subj.accent}`}
                >
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-brand-dark">{subj.name}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed mt-1">{subj.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 4: Our Teaching Approach (Open Pillars) */}
        <div id="academics-approach" className="space-y-6 pb-10 border-b border-black/10 scroll-mt-24">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
              FOUR LEARNING PILLARS
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
              {t('Our Teaching Approach')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FOUR_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.num} className="space-y-2.5 border-l-2 border-brand-accent/60 pl-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-accent-gold-ink">
                      {pillar.num}
                    </span>
                    <Icon className="w-4 h-4 text-brand-dark" />
                  </div>
                  <h3 className="text-base font-bold text-brand-dark">{t(pillar.title)}</h3>
                  <p className="text-xs leading-relaxed text-ink-body/80">{pillar.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 5: Academic Calendar */}
        <div id="academics-calendar" className="space-y-6 scroll-mt-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
                SESSION STRUCTURE
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
                {t('Academic Calendar')}
              </h2>
            </div>
            <a
              href="/downloads/Academic_Calendar_2025-26.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="self-start inline-flex items-center gap-2 rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-navy-hover"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Download Calendar PDF')}</span>
            </a>
          </div>

          {/* 6 Core Academic Calendar Components (Clean Open List) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 py-2">
            {CALENDAR_COMPONENTS.map((comp) => {
              const Icon = comp.icon;
              return (
                <div key={comp.title} className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-full bg-accent-soft text-accent-gold-ink flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-brand-dark">{comp.title}</h3>
                    <p className="text-xs text-ink-body/75 leading-relaxed mt-0.5">{comp.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Provisional Schedule Table Pending Official School Confirmation */}
          <div className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-black/10 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-brand-dark">
                  Proposed Academic Session 2026–2027 Milestones
                </h3>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Subject to formal confirmation and circular ratification by School Administration.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-mono text-[10px] font-bold uppercase">
                Pending Final Confirmation
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/10 bg-surface-tint font-mono text-[10px] uppercase tracking-wider text-brand-dark/60">
                    <th className="py-3 px-5">Month</th>
                    <th className="py-3 px-5">Key Academic Events &amp; Milestones</th>
                    <th className="py-3 px-5">Assessment Schedule</th>
                    <th className="py-3 px-5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {ACADEMIC_CALENDAR_2026_27.map((row) => (
                    <tr key={row.month} className="border-b border-black/5">
                      <td className="py-3 px-5 font-bold whitespace-nowrap">{row.month}</td>
                      <td className="py-3 px-5 text-brand-dark/80">{row.event}</td>
                      <td className="py-3 px-5 font-medium">{row.exam}</td>
                      <td className="py-3 px-5">
                        <span className="px-2.5 py-0.5 rounded-full bg-surface-tint border border-black/10 font-mono text-[10px] uppercase">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Academic Downloads Links */}
          <div id="academics-downloads" className="border-t border-black/10 pt-5 flex flex-wrap gap-3 scroll-mt-24">
            {[
              {
                title: 'Prescribed Book List',
                href: '/downloads/Prescribed_Book_List_2025.pdf',
              },
              {
                title: 'SA-1 Examination & Portions',
                href: '/downloads/SA1_Timetable_Portions_2025.pdf',
              },
              {
                title: 'Fee Policy & Installment Terms',
                href: '/fee-policy',
              },
            ].map((dl) => (
              <a
                key={dl.title}
                href={dl.href}
                target={dl.href.endsWith('.pdf') ? '_blank' : undefined}
                rel={dl.href.endsWith('.pdf') ? 'noopener noreferrer' : undefined}
                className="inline-flex items-center gap-2 rounded-full bg-surface-card border border-black/15 px-4 py-2 text-xs font-bold text-brand-dark hover:border-brand-accent/60 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-brand-accent shrink-0" />
                <span>{dl.title}</span>
              </a>
            ))}
          </div>
        </div>

        {/* Section 6: Academic Enquiry (Open Canvas Callout) */}
        <div className="border-t border-black/10 pt-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent font-bold">
              ACADEMIC COUNSELLING
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
              {t('Find the Right Learning Stage for Your Child')}
            </h2>
            <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed">
              Explore the academic programmes at Sri Vidya EM High School.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/admissions?tab=apply"
              className="inline-flex items-center gap-2 rounded-full bg-brand-accent text-white px-6 py-3 text-xs font-bold hover:bg-accent-gold-ink transition-colors"
            >
              <span>{t('Enquire About Academics')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/appointments"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 text-white px-5 py-3 text-xs font-bold hover:bg-white/15 transition-colors"
            >
              <span>{t('Schedule Campus Visit')}</span>
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
