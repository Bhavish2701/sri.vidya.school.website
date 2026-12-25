import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CalendarRange, Clock, Download, MapPin } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import MinimalSelect from '../../components/MinimalSelect';
import { useLanguage } from '../../context/LanguageContext';

const SCHOOL_EVENTS = [
  {
    id: 'ev-past-annual',
    name: 'Annual Sankranti Cultural & Heritage Showcase',
    isoDate: '2026-01-10',
    displayDate: 'January 10, 2026',
    time: '09:30 AM – 01:00 PM',
    location: 'Sri Vidya Main Courtyard',
    category: 'Cultural',
    timeline: 'Past',
    photo: '/assets/images/cultural-fest.jpg',
    description:
      'Traditional Rangoli artistry, classical performances, and multilingual speeches celebrating harvest traditions.',
  },
  {
    id: 'ev-reopening',
    name: 'School Reopening & Orientation Assembly',
    isoDate: '2026-06-12',
    displayDate: 'June 12, 2026',
    time: '08:45 AM – 11:00 AM',
    location: 'Main Campus Assembly Yard',
    category: 'Academic',
    timeline: 'Past',
    photo: '/assets/images/campus.jpg',
    description:
      'Welcome assembly for students and families, textbook kit check, and Nursery–Class 10 class section briefing.',
  },
  {
    id: 'ev-independence',
    name: 'Independence Day Flag Hoisting & Cultural Parade',
    isoDate: '2026-08-15',
    displayDate: 'August 15, 2026',
    time: '08:00 AM – 11:30 AM',
    location: 'Campus Flag Arena',
    category: 'Cultural',
    timeline: 'Past',
    photo: '/assets/images/independence-day.jpg',
    description:
      'Ceremonial flag hoisting, student house march-past, patriotic choruses, and cultural drama.',
  },
  {
    id: 'ev-teachers-day',
    name: "Teachers' Day & Annual Science / STEM Exhibition",
    isoDate: '2026-09-05',
    displayDate: 'September 5, 2026',
    time: '09:30 AM – 03:30 PM',
    location: 'STEM Wing & Seminar Hall',
    category: 'Academic',
    timeline: 'Past',
    photo: '/assets/images/science-lab.jpg',
    description:
      'Interactive science working models presented by Primary through High School student teams.',
  },
  {
    id: 'ev-ptm-nov',
    name: "Children's Day & Term I Parent-Teacher Meeting",
    isoDate: '2026-11-14',
    displayDate: 'November 14, 2026',
    time: '09:00 AM – 01:30 PM',
    location: 'Respective Homerooms',
    category: 'PTM',
    timeline: 'Past',
    photo: '/assets/images/smart-classroom.jpg',
    description:
      'One-on-one Term I academic review between parents and class teachers along with Children’s Day activities.',
  },
  {
    id: 'ev-sports-meet',
    name: 'Annual Sports Meet & Ramanujan Mathematics Day',
    isoDate: '2026-12-22',
    displayDate: 'December 22, 2026',
    time: '08:30 AM – 04:00 PM',
    location: 'Pendurthi Sports Arena',
    category: 'Sports',
    timeline: 'Upcoming',
    photo: '/assets/images/sports.jpg',
    description:
      'Track relays, Kho-Kho, Kabaddi inter-house matches paired with Vedic Math mental arithmetic contests.',
  },
  {
    id: 'ev-republic-day',
    name: 'Republic Day Celebration & Annual Cultural Programme',
    isoDate: '2027-01-26',
    displayDate: 'January 26, 2027',
    time: '08:00 AM – 12:30 PM',
    location: 'Sri Vidya Main Stage',
    category: 'Cultural',
    timeline: 'Upcoming',
    photo: '/assets/images/cultural-dance.jpg',
    description:
      'Ceremonial flag salute, classical dance presentations, and community assembly for parents and students.',
  },
];

const CALENDAR_MONTHS = [
  { value: '2026-12', label: 'December 2026', year: 2026, monthIndex: 11 },
  { value: '2027-01', label: 'January 2027', year: 2027, monthIndex: 0 },
  { value: '2026-11', label: 'November 2026', year: 2026, monthIndex: 10 },
  { value: '2026-09', label: 'September 2026', year: 2026, monthIndex: 8 },
  { value: '2026-08', label: 'August 2026', year: 2026, monthIndex: 7 },
  { value: '2026-06', label: 'June 2026', year: 2026, monthIndex: 5 },
];

export default function EventsCalendarPage() {
  const { t } = useLanguage();
  const [selectedMonth, setSelectedMonth] = useState('2026-12');
  const [timelineFilter, setTimelineFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [highlightedEventId, setHighlightedEventId] = useState('ev-sports-meet');

  const monthConfig =
    CALENDAR_MONTHS.find((m) => m.value === selectedMonth) || CALENDAR_MONTHS[0];

  const calendarDays = useMemo(() => {
    const firstDay = new Date(monthConfig.year, monthConfig.monthIndex, 1).getDay();
    const totalDays = new Date(monthConfig.year, monthConfig.monthIndex + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      const mm = String(monthConfig.monthIndex + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const iso = `${monthConfig.year}-${mm}-${dd}`;
      const matchedEvent = SCHOOL_EVENTS.find((e) => e.isoDate === iso);
      cells.push({ day: d, iso, event: matchedEvent });
    }
    return cells;
  }, [monthConfig]);

  const monthEvents = SCHOOL_EVENTS.filter((e) => e.isoDate.startsWith(monthConfig.value));

  const visibleEvents = SCHOOL_EVENTS.filter((ev) => {
    const okTimeline = timelineFilter === 'All' || ev.timeline === timelineFilter;
    const okCategory = categoryFilter === 'All' || ev.category === categoryFilter;
    return okTimeline && okCategory;
  });

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-10">
        {/* Header */}
        <section className="pb-8 border-b border-black/10 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="max-w-2xl space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-accent">
              SCHOOL EVENTS, CULTURAL FESTIVALS &amp; PTMS
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t('Every Event Creates an Opportunity to Learn')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed">
              Explore upcoming and past campus events across cultural celebrations, STEM fairs,
              sports meets, and parent-teacher consultations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href="/downloads/PTM_Schedule_November_2025.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark text-white px-4 py-2.5 text-xs font-bold hover:bg-brand-navy-deep"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PTM Circular PDF</span>
            </a>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-black/15 px-4 py-2.5 text-xs font-bold text-brand-dark hover:bg-surface-tint"
            >
              <span>{t('View Event Photos')}</span>
            </Link>
          </div>
        </section>

        {/* Interactive Monthly Calendar View */}
        <section className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-bold text-lg text-brand-dark">
                <CalendarDays className="w-5 h-5 text-brand-accent" />
                <span>Monthly Calendar View</span>
              </div>
              <div className="w-52">
                <MinimalSelect
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  label="Select Month"
                  options={CALENDAR_MONTHS.map((m) => ({ value: m.value, label: m.label }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-[10px] uppercase tracking-wider text-ink-muted pt-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1.5">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell) {
                  return <div key={`blank-${idx}`} className="h-11 sm:h-12 rounded-xl" />;
                }
                const hasEvent = Boolean(cell.event);
                const isSelected = hasEvent && cell.event.id === highlightedEventId;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={!hasEvent}
                    onClick={() => cell.event && setHighlightedEventId(cell.event.id)}
                    className={`h-11 sm:h-12 rounded-xl flex flex-col items-center justify-center text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-brand-dark text-white ring-2 ring-brand-accent'
                        : hasEvent
                        ? 'bg-accent-gold-bg text-brand-dark border border-brand-accent/40 hover:bg-brand-accent hover:text-white cursor-pointer'
                        : 'bg-surface-tint/60 text-ink-muted/80 cursor-default'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {hasEvent && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                          isSelected ? 'bg-accent-dark-ui' : 'bg-brand-accent'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface-tint rounded-2xl border border-black/10 p-5 space-y-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-brand-accent">
              EVENTS IN {monthConfig.label.toUpperCase()}
            </div>
            {monthEvents.length === 0 ? (
              <p className="text-xs text-ink-muted">No featured events scheduled for this month.</p>
            ) : (
              <div className="space-y-3">
                {monthEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl bg-surface-card border border-black/10 p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-brand-accent uppercase">
                        {ev.displayDate}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[9.5px] font-bold uppercase">
                        {ev.timeline}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-brand-dark">{ev.name}</div>
                    <div className="text-xs text-ink-body/75">{ev.description}</div>
                    <div className="text-[11px] font-mono text-ink-muted pt-1">
                      {ev.time} • {ev.location}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Event Filters + Cards List */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {['All', 'Upcoming', 'Past'].map((tl) => (
                <button
                  key={tl}
                  type="button"
                  onClick={() => setTimelineFilter(tl)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-colors ${
                    timelineFilter === tl
                      ? 'bg-brand-dark text-white'
                      : 'bg-surface-card border border-black/10 text-brand-dark/75'
                  }`}
                >
                  {tl === 'All' ? 'All Events' : `${tl} Events`}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['All', 'Academic', 'Cultural', 'Sports', 'PTM'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    categoryFilter === cat
                      ? 'bg-brand-accent text-white'
                      : 'bg-surface-tint text-brand-dark/75 hover:bg-black/5'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleEvents.map((ev) => (
              <article
                key={ev.id}
                className={`bg-surface-card border rounded-[1.5rem] overflow-hidden flex flex-col justify-between transition-colors ${
                  ev.id === highlightedEventId
                    ? 'border-brand-accent border-t-[3px]'
                    : 'border-black/10 border-t-[3px] border-t-brand-accent'
                }`}
              >
                <div>
                  <div className="aspect-[16/10] bg-surface-tint overflow-hidden">
                    <img
                      src={ev.photo}
                      alt={ev.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 sm:p-6 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-bold uppercase">
                        {ev.category}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase ${
                          ev.timeline === 'Upcoming'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-surface-tint text-ink-muted'
                        }`}
                      >
                        {ev.timeline}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-brand-dark leading-snug">{ev.name}</h2>
                    <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed">
                      {ev.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 sm:px-6 py-4 border-t border-black/10 bg-surface-tint/40 space-y-1.5 text-[11px] font-mono text-ink-muted">
                  <div className="flex items-center gap-1.5">
                    <CalendarRange className="w-3.5 h-3.5 text-brand-accent shrink-0" />
                    <span>{ev.displayDate}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-brand-accent shrink-0" />
                    <span>{ev.time}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-brand-accent shrink-0" />
                    <span>{ev.location}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
