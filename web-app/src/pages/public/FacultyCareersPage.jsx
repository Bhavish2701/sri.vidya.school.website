import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import MinimalSelect from '../../components/MinimalSelect';
import { useLanguage } from '../../context/LanguageContext';
import { SmartAcademicsVector } from '../../components/SchoolIllustrations';
import { LEADERSHIP_PROFILES } from '../../data/schoolData';
import { api } from '../../lib/api';

const DEPARTMENT_WINGS = [
  {
    name: 'Department of Mathematics',
    specialisation: 'Core Mathematics, Logical Reasoning & Vedic Math',
    philosophy: 'Step-by-step concept clarity that removes math anxiety from early primary to AP SSC.',
    responsibility: 'Curriculum pacing, diagnostic worksheets, and Olympiad readiness.',
  },
  {
    name: 'Sciences & STEM Wing',
    specialisation: 'General Science, Physics, Chemistry & Biology',
    philosophy: 'Connecting classroom theory to laboratory observation and everyday scientific inquiry.',
    responsibility: 'STEM Lab practicals, working project models, and science fair mentorship.',
  },
  {
    name: 'Trilingual Languages Wing',
    specialisation: 'English, Telugu & Hindi',
    philosophy: 'Building confident English communication alongside strong regional and national literacy.',
    responsibility: 'Reading clubs, phonics, debate forums, and expressive writing assessments.',
  },
  {
    name: 'Pre-Primary & Primary Educators',
    specialisation: 'Nursery, LKG, UKG & Classes 1–5',
    philosophy: 'Warm, structured early care combining sensory learning kits, storytelling, and values.',
    responsibility: 'Foundational literacy, numeracy milestones, and parent progress feedback.',
  },
];

const TEACHING_PHILOSOPHY_PILLARS = [
  '15:1 personalized student mentorship that notices every learner early.',
  'Concept mastery and structured practice rather than mechanical rote learning.',
  'Respectful discipline anchored in encouragement, curiosity, and ethical values.',
  'Continuous parent-teacher collaboration across Formative and Summative cycles.',
];

const WHY_WORK_WITH_US = [
  {
    title: 'Supportive Academic Leadership',
    desc: 'Work closely with experienced academic heads who mentor teachers on lesson design and pedagogy.',
  },
  {
    title: 'Small 15:1 Section Ratios',
    desc: 'Manageable classroom strength allows meaningful individual attention rather than overcrowded lecture halls.',
  },
  {
    title: 'Structured Teaching Resources',
    desc: 'Access smart classroom visual displays, Science & STEM lab equipment, and guided CCE planners.',
  },
];

const APPROVED_OPENINGS = [
  {
    role: 'High School Mathematics & Science Faculty (Class 6–10)',
    type: 'Teaching Opportunity • Full-Time',
    eligibility: 'B.Sc. / M.Sc. with B.Ed. and strong English-medium classroom communication.',
  },
  {
    role: 'Primary School Teacher (Class 1–5)',
    type: 'Teaching Opportunity • Full-Time',
    eligibility: 'Graduate with D.Ed. / B.Ed., confident in child-centered English-medium instruction.',
  },
  {
    role: 'Pre-Primary / Montessori Educator (Nursery – UKG)',
    type: 'Teaching Opportunity • Morning Shift',
    eligibility: 'Graduate / Intermediate with PPTTC or Montessori certification and phonics skills.',
  },
  {
    role: 'Front Office & Admissions Coordinator',
    type: 'Administrative Opportunity • Full-Time',
    eligibility: 'Graduate with computer literacy, bilingual fluency (English & Telugu), and parent-desk experience.',
  },
];

const POSITION_OPTIONS = [
  { value: 'High School Mathematics & Science Faculty (Class 6–10)', label: 'High School Math & Science Faculty' },
  { value: 'Primary School Teacher (Class 1–5)', label: 'Primary School Teacher (Class 1–5)' },
  { value: 'Pre-Primary / Montessori Educator (Nursery – UKG)', label: 'Pre-Primary Educator (Nursery–UKG)' },
  { value: 'Language Faculty (English / Telugu / Hindi)', label: 'Language Faculty (English/Telugu/Hindi)' },
  { value: 'Front Office & Admissions Coordinator', label: 'Front Office & Admissions Coordinator' },
  { value: 'General Teaching / Staff Application', label: 'Other Teaching / Administrative Role' },
];

const INITIAL_CAREER_FORM = {
  applicantName: '',
  phone: '',
  email: '',
  position: POSITION_OPTIONS[0].value,
  qualification: '',
  teachingExperience: '',
  subjects: '',
  coverLetter: '',
  declarationAccepted: false,
};

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });
}

export default function FacultyCareersPage({ mode = 'combined' }) {
  const { t } = useLanguage();
  const [form, setForm] = useState(INITIAL_CAREER_FORM);
  const [resumeFile, setResumeFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState(null);

  const isCareersOnly = mode === 'careers';
  const isFacultyOnly = mode === 'faculty';

  const kicker = isCareersOnly
    ? 'CAREERS AT SRI VIDYA • PENDURTHI'
    : 'OUR EDUCATORS & LEADERSHIP • EST. 2017';
  const headline = isCareersOnly
    ? 'Build Your Career. Shape Young Futures.'
    : 'Meet the People Behind Every Learning Journey';
  const introText = isCareersOnly
    ? 'Sri Vidya EM High School welcomes passionate and dedicated professionals who are interested in contributing to education and student development.'
    : 'Our teachers and academic team play an important role in guiding students, supporting their learning and encouraging their development.';

  async function handleResumeChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('Resume file exceeds the 3 MB limit. Please upload a smaller PDF or document.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setErrorMsg('');
      setResumeFile({
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        sizeBytes: file.size,
        dataUrl,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to attach resume file');
    }
  }

  async function handleCareerSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    if (!form.declarationAccepted) {
      setErrorMsg('Please confirm the applicant declaration checkbox before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitCareerApplication({
        ...form,
        resumeFile: resumeFile || undefined,
      });
      setReceipt(res?.data || { ...form, applicationRef: 'CAR-2026-RECEIVED' });
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to submit application right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-12 sm:space-y-16">
        {/* Header / Intro */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-8 border-b border-black/10">
          <div className="lg:col-span-7 space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-accent">
              {kicker}
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t(headline)}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed max-w-2xl">
              {introText}
            </p>
          </div>
          <div className="lg:col-span-5 flex justify-center">
            <SmartAcademicsVector className="w-full max-w-xs sm:max-w-sm h-auto" />
          </div>
        </section>

        {/* FACULTY VIEW */}
        {!isCareersOnly && (
          <>
            {/* Verification Policy Banner */}
            <section className="rounded-[1.5rem] bg-accent-gold-bg/65 border border-brand-accent/30 p-5 sm:p-6 flex items-start gap-3.5">
              <ShieldCheck className="w-5 h-5 text-brand-accent shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm text-ink-body/85 leading-relaxed">
                <div className="font-bold text-brand-dark">Verified Faculty Publication Notice</div>
                <p>
                  Only verified employee profiles and management-approved official photographs are
                  displayed below. Individual classroom teacher directories are published after
                  official HR verification.
                </p>
              </div>
            </section>

            {/* Principal & Vice Principal Verified Profiles */}
            <section className="space-y-5">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-brand-dark">
                Academic Leadership &amp; Faculty Profiles
              </h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {[LEADERSHIP_PROFILES.principal, LEADERSHIP_PROFILES.vp].map((leader) => (
                  <article
                    key={leader.id}
                    className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-7 space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row gap-5 items-start">
                      <img
                        src={leader.photo}
                        alt={leader.name}
                        className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border border-black/10 shrink-0"
                      />
                      <div className="space-y-1.5">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-bold uppercase">
                          {leader.roleTag}
                        </span>
                        <h3 className="text-xl font-bold text-brand-dark">{leader.name}</h3>
                        <div className="text-xs font-semibold text-ink-body">
                          {leader.qualification}
                        </div>
                        <div className="text-[11px] font-mono text-ink-muted">{leader.tenure}</div>
                      </div>
                    </div>

                    <blockquote className="border-l-[3px] border-brand-accent pl-3.5 text-xs sm:text-sm italic text-brand-dark/85">
                      "{leader.quote}"
                    </blockquote>

                    <div className="space-y-2 text-xs sm:text-sm text-ink-body/80 leading-relaxed">
                      {leader.paragraphs.slice(0, 2).map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Subject Specialisations & Teaching Responsibilities (Open Hairline Grid) */}
            <section className="space-y-6 pb-10 border-b border-black/10">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-brand-dark">
                  {t('Academic Wings & Departments')}
                </h2>
                <p className="text-xs sm:text-sm text-ink-muted mt-1">
                  Subject specialisations and academic responsibilities across Pre-Primary to SSC.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {DEPARTMENT_WINGS.map((dept) => (
                  <div
                    key={dept.name}
                    className="border-l-2 border-brand-accent/60 pl-4 space-y-2.5"
                  >
                    <GraduationCap className="w-5 h-5 text-brand-accent" />
                    <div>
                      <h3 className="text-sm font-bold text-brand-dark">{dept.name}</h3>
                      <div className="text-[11px] font-semibold text-accent-gold-ink mt-1">
                        {dept.specialisation}
                      </div>
                    </div>
                    <p className="text-xs text-ink-body/80 leading-relaxed">{dept.philosophy}</p>
                    <div className="pt-1 text-[11px] text-ink-muted">
                      <strong>Responsibilities:</strong> {dept.responsibility}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Teaching Philosophy (Open Split) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-2">
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-accent">
                  <BookOpen className="w-4 h-4" />
                  <span>SHARED FACULTY ETHOS</span>
                </div>
                <h2 className="text-2xl font-bold text-brand-dark">Our Teaching Philosophy</h2>
                <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed">
                  Every educator at Sri Vidya serves as both subject instructor and character
                  mentor, ensuring steady conceptual confidence for each student.
                </p>
              </div>
              <div className="lg:col-span-7 divide-y divide-black/10 border-y border-black/10">
                {TEACHING_PHILOSOPHY_PILLARS.map((item) => (
                  <div
                    key={item}
                    className="py-3.5 text-xs sm:text-sm text-brand-dark flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-school-green shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* CAREERS VIEW */}
        {!isFacultyOnly && (
          <>
            {/* Why Work With Us (Open Hairline Strip) */}
            <section className="space-y-5 pb-10 border-b border-black/10">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-brand-dark">
                Why Work With Us
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {WHY_WORK_WITH_US.map((card) => (
                  <div
                    key={card.title}
                    className="border-l-2 border-brand-accent/60 pl-4 space-y-1.5"
                  >
                    <Users className="w-4 h-4 text-brand-accent" />
                    <h3 className="text-base font-bold text-brand-dark">{card.title}</h3>
                    <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Current Openings + Eligibility & Application Process */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-5">
                <div className="space-y-3">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-brand-dark">
                      {t('Current Openings')}
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Vacancies displayed reflect management-approved roles for the 2026–27 hiring
                      cycle. Final availability is confirmed by the Principal’s office.
                    </p>
                  </div>
                  {APPROVED_OPENINGS.map((job) => (
                    <div
                      key={job.role}
                      className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 space-y-2"
                    >
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-bold">
                        <Briefcase className="w-3 h-3" /> {job.type}
                      </span>
                      <h3 className="text-sm font-bold text-brand-dark">{job.role}</h3>
                      <p className="text-xs text-ink-body/75 leading-relaxed">
                        <strong>Eligibility:</strong> {job.eligibility}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="bg-surface-tint border border-black/10 rounded-[1.5rem] p-5 space-y-3">
                  <div className="flex items-center gap-2 font-bold text-sm text-brand-dark">
                    <ClipboardCheck className="w-4 h-4 text-brand-accent" />
                    <span>Hiring &amp; Selection Process</span>
                  </div>
                  <ol className="space-y-2 text-xs text-ink-body/80 list-decimal list-inside">
                    <li>Submit online job application with qualification &amp; resume upload.</li>
                    <li>Shortlisted candidates are invited for a subject demonstration class.</li>
                    <li>Final interview with Principal Smt. Gorle Varalakshmi &amp; HOD.</li>
                    <li>Document &amp; testimonial verification prior to appointment letter.</li>
                  </ol>
                </div>
              </div>

              {/* Online Job Application Form */}
              <div className="lg:col-span-7 bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8">
                <div className="mb-5">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-accent mb-1">
                    <Award className="w-3.5 h-3.5" />
                    <span>ONLINE JOB APPLICATION</span>
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-brand-dark">
                    {t('Submit Teaching Application')}
                  </h2>
                  <p className="text-xs text-ink-muted mt-1">
                    Apply directly for approved Teaching or Administrative positions.
                  </p>
                </div>

                {receipt ? (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 text-xs sm:text-sm text-emerald-950 space-y-3">
                    <div className="font-bold flex items-center gap-2 text-emerald-700">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Career Application Received</span>
                    </div>
                    <div className="font-mono text-xs bg-white/85 border border-emerald-200 rounded-xl px-4 py-2 inline-block">
                      Reference ID: <strong>{receipt.applicationRef}</strong>
                    </div>
                    <p>
                      Thank you, <strong>{receipt.applicantName || form.applicantName}</strong>.
                      Your application for <strong>{receipt.position || form.position}</strong> has
                      been recorded for HR review.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setReceipt(null);
                        setForm(INITIAL_CAREER_FORM);
                        setResumeFile(null);
                      }}
                      className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold"
                    >
                      Submit Another Application
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleCareerSubmit} className="space-y-4">
                    {errorMsg && (
                      <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
                        {errorMsg}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-brand-dark">
                          Applicant Name <span className="text-red-600">*</span>
                        </label>
                        <input
                          required
                          value={form.applicantName}
                          onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
                          placeholder="Full Legal Name"
                          className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-brand-dark">
                          Mobile Number <span className="text-red-600">*</span>
                        </label>
                        <input
                          required
                          type="tel"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          placeholder="10-digit mobile number"
                          className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-brand-dark">
                          Email Address <span className="text-red-600">*</span>
                        </label>
                        <input
                          required
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder="applicant@example.com"
                          className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-brand-dark">
                          Position Applying For <span className="text-red-600">*</span>
                        </label>
                        <MinimalSelect
                          value={form.position}
                          onChange={(val) => setForm({ ...form, position: val })}
                          label="Position Applying For"
                          options={POSITION_OPTIONS}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-brand-dark">
                          Qualification <span className="text-red-600">*</span>
                        </label>
                        <input
                          required
                          value={form.qualification}
                          onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                          placeholder="e.g. M.Sc., B.Ed. / D.Ed."
                          className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-brand-dark">
                          Teaching Experience <span className="text-red-600">*</span>
                        </label>
                        <input
                          required
                          value={form.teachingExperience}
                          onChange={(e) => setForm({ ...form, teachingExperience: e.target.value })}
                          placeholder="e.g. 3 Years (Fresher Welcome)"
                          className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-brand-dark">
                        Subjects / Specialisation <span className="text-red-600">*</span>
                      </label>
                      <input
                        required
                        value={form.subjects}
                        onChange={(e) => setForm({ ...form, subjects: e.target.value })}
                        placeholder="e.g. Mathematics & Physical Science (Classes 6–10)"
                        className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-brand-dark">
                        Resume Upload (PDF / DOC / DOCX • Max 3 MB)
                      </label>
                      <label className="flex items-center justify-between gap-3 rounded-2xl bg-surface-tint border border-dashed border-black/20 px-4 py-3 text-xs cursor-pointer hover:border-brand-accent transition-colors">
                        <span className="inline-flex items-center gap-2 text-ink-body truncate">
                          <Upload className="w-4 h-4 text-brand-accent shrink-0" />
                          <span>
                            {resumeFile
                              ? `${resumeFile.fileName} (${Math.max(1, Math.round(resumeFile.sizeBytes / 1024))} KB)`
                              : 'Attach Resume / CV'}
                          </span>
                        </span>
                        <span className="px-3 py-1 rounded-full bg-brand-dark text-white font-semibold shrink-0">
                          Choose File
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,application/pdf"
                          onChange={handleResumeChange}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-brand-dark">
                        Cover Letter
                      </label>
                      <textarea
                        rows={3}
                        value={form.coverLetter}
                        onChange={(e) => setForm({ ...form, coverLetter: e.target.value })}
                        placeholder="Briefly highlight your teaching approach, classroom strengths, or availability..."
                        className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-3 text-sm outline-none focus:border-brand-accent resize-y"
                      />
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-ink-body/85 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={form.declarationAccepted}
                        onChange={(e) =>
                          setForm({ ...form, declarationAccepted: e.target.checked })
                        }
                        className="mt-0.5 rounded border-black/20 text-brand-dark focus:ring-brand-accent"
                      />
                      <span>
                        <strong>Declaration:</strong> I hereby declare that all educational
                        qualifications and experience details furnished above are accurate to the
                        best of my knowledge.
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-full bg-brand-dark hover:bg-brand-navy-deep disabled:opacity-60 text-white px-7 py-3 text-xs sm:text-sm font-bold transition-colors"
                    >
                      {submitting ? 'Submitting Application...' : 'Submit Job Application'}
                    </button>
                  </form>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
