import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, Calendar } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import BottomSheetModal from '../../components/BottomSheetModal';
import { useLanguage } from '../../context/LanguageContext';

const NEWS_CATEGORIES = [
  'All',
  'School Announcements',
  'Academic Updates',
  'Celebrations',
  'Competitions',
  'Sports Activities',
  'Cultural Programmes',
  'Parent Meetings',
  'Important Notices',
];

const NEWS_POSTS = [
  {
    id: 'news-admissions-2026',
    title: 'Admissions Open for Academic Session 2026–2027 (Nursery to Class 10)',
    date: 'Active Notification',
    category: 'School Announcements',
    photo: '/assets/images/campus.jpg',
    excerpt:
      'Parents seeking admission from Pre-Primary (Nursery, LKG, UKG) through Class 10 can submit applications online or visit the campus desk.',
    article: [
      'Sri Vidya E.M. High School is accepting online admission enquiries and applications for the 2026–2027 academic session across Nursery, LKG, UKG, and Classes 1 to 10.',
      'Parents are encouraged to explore campus facilities, review the required document checklist, and submit applications through our dedicated Online Admissions portal. Shortlisted families are invited for a friendly campus interaction with the Principal and academic team.',
    ],
    ctaLabel: 'Go to Online Admissions',
    ctaTo: '/admissions',
  },
  {
    id: 'news-academic-readiness',
    title: 'Classroom Concept Clinics & AP SSC Preparation Timetable',
    date: 'Academic Cycle 2026–27',
    category: 'Academic Updates',
    photo: '/assets/images/smart-classroom.jpg',
    excerpt:
      'Dedicated revision blocks, chapter diagnostics, and digital classroom visuals reinforce foundational mastery across Primary and Secondary grades.',
    article: [
      'As part of our Continuous Comprehensive Evaluation (CCE) cycle, faculty mentors run structured weekly review checkpoints covering English, Telugu, Hindi, Mathematics, Science, and Social Studies.',
      'High School learners in Classes 9 and 10 participate in guided writing practice and doubt-clearing clinics designed around AP SSC Board expectations.',
    ],
    ctaLabel: 'View Academic Programme',
    ctaTo: '/academics',
  },
  {
    id: 'news-independence-day',
    title: 'Independence Day & National Heritage Assembly',
    date: 'August 15, 2026',
    category: 'Celebrations',
    photo: '/assets/images/independence-day.jpg',
    excerpt:
      'Students, faculty, and parents gathered for the ceremonial flag hoisting, march-past, and inspiring civic speeches on campus.',
    article: [
      'The Independence Day morning assembly celebrated national unity and student leadership with disciplined parade formations led by our student house captains.',
      'Principal Smt. Gorle Varalakshmi addressed students on responsibility, integrity, and service to the community under our school motto "Vidyathe Vijayam".',
    ],
    ctaLabel: 'View Campus Gallery',
    ctaTo: '/gallery',
  },
  {
    id: 'news-stem-exhibition',
    title: 'Student Science, Mathematics & STEM Working Model Showcase',
    date: 'September 2026',
    category: 'Competitions',
    photo: '/assets/images/science-lab.jpg',
    excerpt:
      'Students from Primary through Class 10 demonstrated working models on clean water, solar power, and geometric proofs.',
    article: [
      'Our Science and STEM Lab competition encouraged students to convert theoretical concepts into practical working demonstrations.',
      'Participating teams presented their hypotheses and findings to teachers and visiting parents, building scientific communication skills alongside conceptual understanding.',
    ],
    ctaLabel: 'Explore Science & STEM Lab',
    ctaTo: '/facilities',
  },
  {
    id: 'news-sports-day',
    title: 'Annual Sports Meet & Inter-House Athletic Events',
    date: 'December 2026',
    category: 'Sports Activities',
    photo: '/assets/images/sports.jpg',
    excerpt:
      'Outdoor sprints, Kho-Kho, Kabaddi, and relay events promote physical wellness, perseverance, and team spirit across houses.',
    article: [
      'Physical fitness and teamwork are integral to holistic student growth at Sri Vidya E.M. High School.',
      'Throughout the Sports Meet and weekly physical education classes, students take part in age-appropriate track and team games supervised by campus coaches.',
    ],
    ctaLabel: 'View Upcoming Sports Events',
    ctaTo: '/events',
  },
  {
    id: 'news-cultural-fest',
    title: 'Traditional Arts, Rangoli & Cultural Expressions Day',
    date: 'Cultural Calendar',
    category: 'Cultural Programmes',
    photo: '/assets/images/cultural-dance.jpg',
    excerpt:
      'Student performers showcased classical dance, folk traditions, drama, and multilingual recitation across campus festivals.',
    article: [
      'Cultural Programmes provide every learner a welcoming stage to express creativity, public speaking confidence, and appreciation for Indian cultural heritage.',
      'Students prepare themed performances for Sankranti, Saraswati Pooja, Teachers’ Day, and Annual Day functions.',
    ],
    ctaLabel: 'Explore Cultural Gallery',
    ctaTo: '/gallery',
  },
  {
    id: 'news-ptm-schedule',
    title: 'Term-Wise Parent-Teacher Meetings & Progress Consultations',
    date: 'Academic Term Notice',
    category: 'Parent Meetings',
    photo: '/assets/images/cultural-fest.jpg',
    excerpt:
      'Structured PTM consultations enable parents and class teachers to review academic attendance, strengths, and home study support.',
    article: [
      'Regular Parent-Teacher Meetings are scheduled following Formative and Summative evaluation cycles so parents stay closely informed about every child’s growth.',
      'Parents needing individual consultations with the Principal or Vice Principal between PTMs can request a meeting via the Campus Appointments desk.',
    ],
    ctaLabel: 'Book Campus Appointment',
    ctaTo: '/appointments',
  },
  {
    id: 'news-verification-portal',
    title: 'Online Transfer Certificate (TC) & Merit Verification Notice',
    date: 'Office Circular',
    category: 'Important Notices',
    photo: '/assets/images/saraswati-pooja.jpg',
    excerpt:
      'Families and institutions can verify official Transfer Certificates and Merit Certificates online via the school verification registry.',
    article: [
      'For transparency and authenticity, Transfer Certificates (TC) and Merit Certificates issued by Sri Vidya E.M. High School can be verified online using official certificate serial details.',
      'For duplicate certificate requests or official attestation inquiries, please contact the school office during working hours (Monday–Saturday, 8:30 AM – 5:30 PM).',
    ],
    ctaLabel: 'Verify Certificate',
    ctaHref: '/tc',
  },
];

export default function NoticesPage() {
  const { t } = useLanguage();
  const [filter, setFilter] = useState('All');
  const [activeArticle, setActiveArticle] = useState(null);

  const visiblePosts =
    filter === 'All' ? NEWS_POSTS : NEWS_POSTS.filter((p) => p.category === filter);

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-10">
        {/* Header */}
        <section className="pb-8 border-b border-black/10 space-y-5">
          <div className="max-w-2xl space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-accent">
              SCHOOL NEWS &amp; OFFICIAL ANNOUNCEMENTS
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t("What's Happening at Sri Vidya")}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed">
              Latest school announcements, academic updates, student celebrations, competitions,
              sports events, parent meetings, and official notices.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {NEWS_CATEGORIES.map((cat) => (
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

        {/* Posts Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visiblePosts.map((post) => (
            <article
              key={post.id}
              className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[16/10] bg-surface-tint overflow-hidden">
                  <img
                    src={post.photo}
                    alt={post.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 sm:p-6 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-bold uppercase">
                      <Bell className="w-3 h-3" /> {post.category}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-muted">
                      <Calendar className="w-3 h-3" /> {post.date}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-brand-dark leading-snug">{post.title}</h2>
                  <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed">
                    {post.excerpt}
                  </p>
                </div>
              </div>

              <div className="px-5 sm:px-6 py-4 border-t border-black/10 flex items-center justify-between gap-3 bg-surface-tint/40">
                <button
                  type="button"
                  onClick={() => setActiveArticle(post)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-dark hover:text-brand-accent transition-colors"
                >
                  <span>Read Full Article</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </section>
      </div>

      {/* Full Article Modal */}
      <BottomSheetModal
        open={Boolean(activeArticle)}
        onClose={() => setActiveArticle(null)}
        title={activeArticle?.title || ''}
        subtitle={
          activeArticle ? `${activeArticle.category} • ${activeArticle.date}` : undefined
        }
      >
        {activeArticle && (
          <div className="space-y-4">
            <img
              src={activeArticle.photo}
              alt={activeArticle.title}
              className="w-full max-h-72 object-cover rounded-2xl border border-black/10"
            />
            <div className="space-y-3 text-sm text-ink-body/85 leading-relaxed">
              {activeArticle.article.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </div>
            <div className="pt-3 border-t border-black/10">
              {activeArticle.ctaTo ? (
                <Link
                  to={activeArticle.ctaTo}
                  onClick={() => setActiveArticle(null)}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-brand-navy-deep"
                >
                  <span>{activeArticle.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <a
                  href={activeArticle.ctaHref}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-brand-navy-deep"
                >
                  <span>{activeArticle.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}
      </BottomSheetModal>
    </PublicLayout>
  );
}
