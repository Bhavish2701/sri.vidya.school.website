import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Flag,
  Medal,
  Palette,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import { useLanguage } from '../../context/LanguageContext';

const VERIFIED_CAMPUS_PILLARS = [
  { label: 'Founded', value: '2017', sub: 'Pendurthi Campus' },
  { label: 'Grades Served', value: 'Nursery – 10', sub: 'Pre-Primary to SSC' },
  { label: 'Recognition', value: 'AP SSC', sub: 'State Board Medium' },
  { label: 'Published Honours', value: 'Verified Only', sub: 'Management Audited' },
];

const ACHIEVEMENT_CATEGORIES = [
  {
    year: 'Annual Cohort • Pending Verification',
    category: 'Academic Achievements',
    icon: BookOpen,
    title: 'Subject Mastery & Classroom Academic Progress',
    desc: 'Continuous formative and summative evaluations track steady improvement across English, Telugu, Hindi, Mathematics, General Science, and Social Studies.',
    photo: '/assets/images/smart-classroom.jpg',
    docLabel: 'Verify Merit Certificate',
    docHref: '/merit-certificate',
  },
  {
    year: 'SSC Board Cycle • Pending Official Record',
    category: 'SSC Examination Results',
    icon: Award,
    title: 'AP SSC Class 10 Board Readiness & Outcomes',
    desc: 'Official class pass percentages, subject-wise grade distributions, and merit lists will be published strictly upon receipt of verified management records.',
    photo: '/assets/images/campus.jpg',
    docLabel: 'Academic Overview',
    docTo: '/academics',
  },
  {
    year: '2025–2026 • Record Under Management Review',
    category: 'Student Awards & Recognitions',
    icon: Medal,
    title: 'Annual Academic & Attendance Commendations',
    desc: 'Recognitions for consistent attendance, project excellence, and discipline. Individual student names and certificate serials are published only after management approval.',
    photo: '/assets/images/saraswati-pooja.jpg',
    docLabel: 'Verify Certificate Online',
    docHref: '/merit-certificate',
  },
  {
    year: 'Annual Sports Meet',
    category: 'Sports Achievements',
    icon: Trophy,
    title: 'Track Athletics, Kho-Kho & Campus Sports Spirit',
    desc: 'Regular physical education and inter-house athletic competitions build endurance, teamwork, and healthy competitive spirit across Primary and High School houses.',
    photo: '/assets/images/sports.jpg',
    docLabel: 'Explore Sports Photos',
    docTo: '/gallery',
  },
  {
    year: 'Seasonal Celebrations',
    category: 'Cultural Achievements',
    icon: Palette,
    title: 'Classical Dance, Elocution & Festival Showcases',
    desc: 'Students participate in Independence Day, Republic Day, Sankranti, and Annual Day stage performances highlighting Telugu, Hindi, and English expressive arts.',
    photo: '/assets/images/cultural-dance.jpg',
    docLabel: 'Explore Cultural Gallery',
    docTo: '/gallery',
  },
  {
    year: 'STEM & Co-Curricular',
    category: 'Competitions & Participation',
    icon: Sparkles,
    title: 'Science Exhibitions, Olympiads & Quiz Events',
    desc: 'Student teams design hands-on STEM working models, mathematics speed drills, and literary competitions that strengthen practical thinking beyond textbooks.',
    photo: '/assets/images/science-lab.jpg',
    docLabel: 'View Science Facilities',
    docTo: '/facilities',
  },
];

const SCHOOL_MILESTONES = [
  {
    year: '2017',
    title: 'Founding of Sri Vidya E.M. High School',
    desc: 'Established near Sai Nagar, Chinnamushidiwada, Pendurthi under the motto "Vidyathe Vijayam".',
  },
  {
    year: '2020',
    title: 'Expansion of Smart Classrooms & Science Lab',
    desc: 'Added digital visual boards and dedicated experimental STEM workspace for middle and secondary classes.',
  },
  {
    year: '2024',
    title: 'Strengthening Community & Parent Engagement',
    desc: 'Expanded structured Parent-Teacher Meetings (PTMs), sports events, and structured remedial mentorship.',
  },
  {
    year: '2026',
    title: 'Digital Portal & Online Certificate Verification',
    desc: 'Introduced transparent online TC verification, Merit Certificate checks, and online admissions workflows.',
  },
];

export default function AchievementsPage() {
  const { t } = useLanguage();

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-12 sm:space-y-14">
        {/* Header */}
        <section className="pb-8 border-b border-black/10 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="max-w-2xl space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-accent">
              EXCELLENCE &amp; MILESTONES • EST. 2017
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t('Celebrating Progress, Dedication and Excellence')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed">
              Highlights of academic growth, co-curricular participation, sports, cultural arts, and
              institutional milestones at Sri Vidya E.M. High School.
            </p>
          </div>
          <a
            href="/merit-certificate"
            className="self-start inline-flex items-center gap-2 rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-brand-navy-deep transition-colors"
          >
            <Trophy className="w-3.5 h-3.5 text-accent-dark-ui" />
            <span>{t('Verify Merit Certificate')}</span>
          </a>
        </section>

        {/* Transparency Policy Banner */}
        <section className="rounded-[1.5rem] bg-accent-gold-bg/65 border border-brand-accent/30 p-5 sm:p-6 flex items-start gap-3.5">
          <ShieldCheck className="w-5 h-5 text-brand-accent shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm text-ink-body/85 leading-relaxed">
            <div className="font-bold text-brand-dark">
              Verified Records Policy (No Unverified Rankings or Percentages Published)
            </div>
            <p>
              To protect accuracy and student privacy, official AP SSC pass percentages, student
              rankings, award titles, and individual student names are published strictly after
              formal verification and release by school management.
            </p>
          </div>
        </section>

        {/* Verified Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {VERIFIED_CAMPUS_PILLARS.map((item) => (
            <div
              key={item.label}
              className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 sm:p-6"
            >
              <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                {item.label}
              </div>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-brand-dark mt-2">
                {item.value}
              </div>
              <div className="text-xs font-medium text-ink-body/75 mt-1">{item.sub}</div>
            </div>
          ))}
        </section>

        {/* 6 Achievement Areas */}
        <section className="space-y-5">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-brand-dark">
            Student Growth, Co-Curricular &amp; Campus Recognitions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {ACHIEVEMENT_CATEGORIES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.category}
                  className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] bg-surface-tint overflow-hidden">
                      <img
                        src={item.photo}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-6 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-bold uppercase">
                          <Icon className="w-3 h-3" />
                          <span>{item.category}</span>
                        </span>
                      </div>
                      <div className="font-mono text-[10.5px] text-ink-muted">{item.year}</div>
                      <h3 className="text-base font-bold text-brand-dark">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                  <div className="px-6 py-4 border-t border-black/10 bg-surface-tint/40">
                    {item.docTo ? (
                      <Link
                        to={item.docTo}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-dark hover:text-brand-accent"
                      >
                        <span>{item.docLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    ) : (
                      <a
                        href={item.docHref}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-dark hover:text-brand-accent"
                      >
                        <span>{item.docLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* School Milestones */}
        <section className="bg-surface-obsidian text-white rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-accent-dark-ui" />
              <h2 className="text-lg sm:text-xl font-bold">School Milestones</h2>
            </div>
            <Link
              to="/admissions"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-dark-ui hover:underline"
            >
              <span>Explore Admissions 2026–27</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SCHOOL_MILESTONES.map((m) => (
              <div
                key={m.year}
                className="rounded-2xl bg-white/[0.05] border border-white/10 p-5 space-y-1.5"
              >
                <div className="font-mono text-xs font-bold text-accent-dark-ui">{m.year}</div>
                <h3 className="text-sm sm:text-base font-bold text-white">{m.title}</h3>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">{m.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
