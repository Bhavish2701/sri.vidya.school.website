import React, { useState } from 'react';
import { CalendarDays, Download, Printer, ShieldCheck } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import MinimalSelect from '../../components/MinimalSelect';
import { useLanguage } from '../../context/LanguageContext';

const YEAR_OPTIONS = [
  { value: '2026-27', label: 'Academic Year 2026–2027 (Provisional)' },
  { value: '2025-26', label: 'Academic Year 2025–2026 (Archive)' },
];

const CALENDAR_CATEGORIES = [
  'All',
  'School Reopening',
  'Term Schedules',
  'Examination Dates',
  'Holidays',
  'Parent-Teacher Meetings',
  'Academic Activities',
  'Results Publication',
];

const CALENDAR_DATA = {
  '2026-27': [
    {
      date: 'June 12, 2026',
      category: 'School Reopening',
      title: 'School Reopening & Orientation Assembly',
      detail: 'Welcome assembly, textbook kit distribution, and baseline assessment briefing for Nursery–Class 10.',
      status: 'Tentative',
    },
    {
      date: 'June 15 – September 30, 2026',
      category: 'Term Schedules',
      title: 'Term I Instructional Schedule',
      detail: 'First academic term covering core foundational units, notebook checks, and remedial support.',
      status: 'Provisional',
    },
    {
      date: 'July 20 – July 25, 2026',
      category: 'Examination Dates',
      title: 'Formative Assessment 1 (FA-1)',
      detail: 'Written & activity-based evaluation across Classes 1–10 (English, Telugu, Hindi, Math, Science, Social).',
      status: 'Provisional',
    },
    {
      date: 'September 5, 2026',
      category: 'Academic Activities',
      title: "Teachers' Day & Annual Science Exhibition",
      detail: 'Hands-on Science & STEM model demonstrations organized by subject departments.',
      status: 'Scheduled',
    },
    {
      date: 'October 12 – October 21, 2026',
      category: 'Holidays',
      title: 'Dasara Festival Vacation',
      detail: 'Mid-term Dasara break as per AP State Education Department holiday notifications.',
      status: 'Tentative',
    },
    {
      date: 'October 26 – November 4, 2026',
      category: 'Examination Dates',
      title: 'Summative Assessment 1 (SA-1) Half-Yearly Exams',
      detail: 'Half-yearly comprehensive examination for Nursery–Class 10.',
      status: 'Provisional',
    },
    {
      date: 'November 14, 2026',
      category: 'Parent-Teacher Meetings',
      title: 'Term I Progress Card PTM',
      detail: 'Individual parent-teacher consultations to review SA-1 answer scripts and attendance.',
      status: 'Provisional',
    },
    {
      date: 'January 11 – January 17, 2027',
      category: 'Holidays',
      title: 'Sankranti Festival Holidays',
      detail: 'Mid-January Pongal/Sankranti recess ahead of final term revision.',
      status: 'Tentative',
    },
    {
      date: 'February – March 2027',
      category: 'Examination Dates',
      title: 'SA-2 Annual Examinations & Class 10 Pre-Boards',
      detail: 'Final term examinations aligned with BSEAP AP SSC public examination timetable.',
      status: 'Provisional',
    },
    {
      date: 'April 2027',
      category: 'Results Publication',
      title: 'Annual Progress Report & Promotion Results',
      detail: 'Publication of annual marksheets, promotion circulars, and next session book distribution.',
      status: 'Provisional',
    },
  ],
  '2025-26': [
    {
      date: 'June 12, 2025',
      category: 'School Reopening',
      title: 'Academic Session 2025–26 Opening Day',
      detail: 'Commencement of regular classes for Pre-Primary, Primary, Middle, and Secondary wings.',
      status: 'Completed',
    },
    {
      date: 'October 2025',
      category: 'Examination Dates',
      title: 'Summative Assessment 1 (SA-1)',
      detail: 'First term formal examination cycle concluded cleanly across all sections.',
      status: 'Completed',
    },
    {
      date: 'November 15, 2025',
      category: 'Parent-Teacher Meetings',
      title: 'November Parent-Teacher Consultation',
      detail: 'Half-yearly academic review with guardians (matching downloadable PTM circular).',
      status: 'Completed',
    },
    {
      date: 'March – April 2026',
      category: 'Results Publication',
      title: 'Annual Results & AP SSC Cohort Completion',
      detail: 'Academic session 2025–26 summative marksheets issued across Classes 1–9.',
      status: 'Completed',
    },
  ],
};

export default function AcademicCalendarPage() {
  const { t } = useLanguage();
  const [selectedYear, setSelectedYear] = useState('2026-27');
  const [category, setCategory] = useState('All');

  const entries = CALENDAR_DATA[selectedYear] || [];
  const filteredEntries =
    category === 'All' ? entries : entries.filter((e) => e.category === category);

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-10">
        {/* Header */}
        <section className="pb-8 border-b border-black/10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-accent">
              TERM DATES, EXAMS, HOLIDAYS &amp; PTMS
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t('Stay Updated With the Academic Year')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed">
              View school reopening dates, term schedules, examinations, public holidays,
              parent-teacher meetings, academic activities, and result publication windows.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-64">
              <MinimalSelect
                value={selectedYear}
                onChange={setSelectedYear}
                label="Academic Year"
                options={YEAR_OPTIONS}
              />
            </div>
            <a
              href="/downloads/Academic_Calendar_2025-26.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-brand-navy-deep transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Download Calendar PDF')}</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-full bg-surface-card border border-black/15 px-4 py-2.5 text-xs font-bold text-brand-dark hover:bg-surface-tint"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </section>

        {/* Provisional Confirmation Banner */}
        <section className="rounded-[1.5rem] bg-accent-gold-bg/65 border border-brand-accent/30 p-4 sm:p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-accent shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-ink-body/85 leading-relaxed">
            <strong>Calendar Confirmation Note:</strong> 2026–2027 dates follow the AP SCERT
            framework and are subject to final circular confirmation by school management and BSEAP
            notifications.
          </p>
        </section>

        {/* Category Filters */}
        <section className="flex flex-wrap gap-2">
          {CALENDAR_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors ${
                category === cat
                  ? 'bg-brand-dark text-white'
                  : 'bg-surface-card border border-black/10 text-brand-dark/75 hover:border-brand-accent/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </section>

        {/* Schedule Table */}
        <section className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-black/10 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 font-bold text-base text-brand-dark">
              <CalendarDays className="w-4 h-4 text-brand-accent" />
              <span>
                {selectedYear === '2026-27'
                  ? 'Academic Session 2026–2027 Schedule'
                  : 'Academic Session 2025–2026 Archive'}
              </span>
            </div>
            <span className="px-3 py-1 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-bold uppercase">
              {filteredEntries.length} Milestones
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-black/10 bg-surface-tint font-mono text-[10px] uppercase tracking-wider text-brand-dark/60">
                  <th className="py-3.5 px-5">Date / Window</th>
                  <th className="py-3.5 px-5">Category</th>
                  <th className="py-3.5 px-5">Milestone &amp; Details</th>
                  <th className="py-3.5 px-5">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((row) => (
                  <tr key={`${row.date}-${row.title}`} className="border-b border-black/5">
                    <td className="py-4 px-5 font-mono text-xs font-bold whitespace-nowrap text-brand-dark align-top">
                      {row.date}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap align-top">
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-tint border border-black/10 text-xs font-semibold text-brand-dark">
                        {row.category}
                      </span>
                    </td>
                    <td className="py-4 px-5 align-top">
                      <div className="font-bold text-brand-dark">{row.title}</div>
                      <div className="text-xs text-ink-body/75 mt-1 leading-relaxed">
                        {row.detail}
                      </div>
                    </td>
                    <td className="py-4 px-5 align-top whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-semibold uppercase">
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
