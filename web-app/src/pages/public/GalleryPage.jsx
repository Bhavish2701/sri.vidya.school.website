import React, { useState } from 'react';
import { Film, ShieldCheck } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import BottomSheetModal from '../../components/BottomSheetModal';
import { useLanguage } from '../../context/LanguageContext';

const GALLERY_CATEGORIES = [
  'All',
  'Campus',
  'Classrooms',
  'Science and STEM Activities',
  'Sports',
  'Cultural Events',
  'Celebrations',
  'Student Activities',
  'School Functions',
];

const SCHOOL_MEDIA_ITEMS = [
  {
    id: 'g-campus',
    src: '/assets/images/campus.jpg',
    category: 'Campus',
    title: 'Sri Vidya Main Campus Entrance & Courtyard',
    caption: 'Supervised morning welcome gate and main campus block in Chinnamushidiwada, Pendurthi.',
  },
  {
    id: 'g-classrooms',
    src: '/assets/images/smart-classroom.jpg',
    category: 'Classrooms',
    title: 'Interactive Smart Classroom Instruction',
    caption: 'Students engaging with digital visual learning displays alongside faculty mentorship.',
  },
  {
    id: 'g-stem',
    src: '/assets/images/science-lab.jpg',
    category: 'Science and STEM Activities',
    title: 'Science & STEM Experimental Session',
    caption: 'Guided laboratory inquiry and working model exploration for Primary and High School learners.',
  },
  {
    id: 'g-sports',
    src: '/assets/images/sports.jpg',
    category: 'Sports',
    title: 'Campus Athletics & Outdoor Sports Arena',
    caption: 'Students participating in organized physical education drills, team relays, and outdoor games.',
  },
  {
    id: 'g-cultural',
    src: '/assets/images/cultural-dance.jpg',
    category: 'Cultural Events',
    title: 'Classical Dance & Dramatic Arts Showcase',
    caption: 'Annual cultural arts expression highlighting confidence and Indian heritage.',
  },
  {
    id: 'g-celebrations',
    src: '/assets/images/cultural-fest.jpg',
    category: 'Celebrations',
    title: 'Festival Rangoli & Community Celebration',
    caption: 'Festive rangoli patterns and student teamwork during traditional campus celebrations.',
  },
  {
    id: 'g-activities',
    src: '/assets/images/saraswati-pooja.jpg',
    category: 'Student Activities',
    title: 'Academic Prayers & Heritage Theme Day',
    caption: 'Students dressed in traditional attire celebrating cultural harmony and learning traditions.',
  },
  {
    id: 'g-functions',
    src: '/assets/images/independence-day.jpg',
    category: 'School Functions',
    title: 'Independence Day Flag Hoisting & Assembly',
    caption: 'Formal school assembly, patriotic chorus, and civic values address on the campus grounds.',
  },
];

export default function GalleryPage() {
  const { t } = useLanguage();
  const [filter, setFilter] = useState('All');
  const [lightboxItem, setLightboxItem] = useState(null);

  const visibleItems =
    filter === 'All'
      ? SCHOOL_MEDIA_ITEMS
      : SCHOOL_MEDIA_ITEMS.filter((item) => item.category === filter);

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-10">
        {/* Header */}
        <section className="pb-8 border-b border-black/10 space-y-5">
          <div className="max-w-2xl space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-accent">
              SCHOOL PHOTOGRAPHS &amp; CAMPUS MOMENTS
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t('Moments That Make School Life Special')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed">
              Browse approved school photographs showcasing campus spaces, smart classrooms, STEM
              activities, sports days, cultural events, and school functions.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {GALLERY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold transition-colors ${
                  filter === cat
                    ? 'bg-brand-dark text-white'
                    : 'bg-surface-card border border-black/10 text-brand-dark/75 hover:border-brand-accent/40'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Child-Safety Consent Notice */}
        <section className="rounded-[1.5rem] bg-accent-gold-bg/65 border border-brand-accent/30 p-4 sm:p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-accent shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-ink-body/85 leading-relaxed">
            <strong>Approved Photography Policy:</strong> Only school-approved photographs and
            activity frames cleared for institutional publication are featured in this gallery.
          </p>
        </section>

        {/* Photo Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {visibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="text-left group bg-surface-card border border-black/10 rounded-[1.5rem] overflow-hidden hover:border-brand-accent/50 transition-colors flex flex-col"
            >
              <div className="aspect-[4/3] overflow-hidden bg-surface-tint">
                <img
                  src={item.src}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                />
              </div>
              <div className="p-4 space-y-1.5 flex-1">
                <span className="inline-block font-mono text-[10px] uppercase tracking-wider text-brand-accent font-semibold">
                  {item.category}
                </span>
                <h2 className="text-xs sm:text-sm font-bold text-brand-dark leading-snug">
                  {item.title}
                </h2>
                <p className="text-[11.5px] text-ink-muted line-clamp-2">{item.caption}</p>
              </div>
            </button>
          ))}
        </section>

        {/* Campus Video Section (Open Editorial Layout) */}
        <section className="border-t border-black/10 pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-brand-accent">
              <Film className="w-4 h-4" />
              <span>CAMPUS VIDEO ARCHIVE</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-brand-dark">
              School Highlight Reels &amp; Activity Clips
            </h2>
            <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed">
              Verified event recaps, Independence Day assemblies, and Annual Day highlights are
              published in the Campus Video Reel after final parental &amp; management consent
              clearance.
            </p>
          </div>
          <div className="lg:col-span-7">
            <div className="rounded-2xl overflow-hidden border border-black/10 bg-surface-obsidian text-white p-6 flex flex-col sm:flex-row items-center gap-5">
              <img
                src="/assets/images/campus.jpg"
                alt="Campus video archive preview"
                className="w-full sm:w-48 h-32 object-cover rounded-xl shrink-0"
              />
              <div className="space-y-2 text-xs sm:text-sm">
                <div className="font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui">
                  MEDIA CONSENT VERIFICATION
                </div>
                <div className="font-bold text-white">
                  2026–27 Annual Campus Film (Awaiting Editorial Release)
                </div>
                <p className="text-white/75 leading-relaxed">
                  Visit the school campus reception or Campus Appointments desk to preview archived
                  event reels during your campus tour.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Accessible Lightbox Viewer */}
      <BottomSheetModal
        open={Boolean(lightboxItem)}
        onClose={() => setLightboxItem(null)}
        title={lightboxItem?.title || 'Campus Photo'}
        subtitle={lightboxItem?.category}
      >
        {lightboxItem && (
          <div className="space-y-3">
            <img
              src={lightboxItem.src}
              alt={lightboxItem.title}
              className="w-full rounded-2xl object-cover max-h-[65vh]"
            />
            <p className="text-xs sm:text-sm text-ink-body/80 leading-relaxed">
              {lightboxItem.caption}
            </p>
          </div>
        )}
      </BottomSheetModal>
    </PublicLayout>
  );
}
