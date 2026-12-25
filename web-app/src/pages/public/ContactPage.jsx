import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bus,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import MinimalSelect from '../../components/MinimalSelect';
import { useLanguage } from '../../context/LanguageContext';
import { PendurthiCampusRouteVector } from '../../components/SchoolIllustrations';
import { SCHOOL_INFO, TRANSPORT_ROUTES } from '../../data/schoolData';
import { api } from '../../lib/api';

const ENQUIRY_CATEGORY_OPTIONS = [
  { value: 'General Enquiry', label: 'General Enquiry' },
  { value: 'Admission Enquiry', label: 'Admission Enquiry' },
  { value: 'Academic Enquiry', label: 'Academic Enquiry' },
  { value: 'Campus Visit', label: 'Campus Visit' },
  { value: 'Career Enquiry', label: 'Career Enquiry' },
  { value: 'Other', label: 'Other' },
];

const VISITOR_INSTRUCTIONS = [
  'Carry a valid government-issued Photo ID when visiting campus during school hours.',
  'Register your arrival, purpose of visit, and contact number at the Main Security Gate Desk.',
  'For Principal or Vice Principal consultations, confirm a time slot via the Campus Appointments page or reception.',
  'Classroom wing access is restricted during instructional periods to protect student safety and focus.',
];

const INITIAL_FORM = {
  fullName: '',
  phone: '',
  email: '',
  category: 'General Enquiry',
  subject: '',
  message: '',
};

export default function ContactPage() {
  const { t } = useLanguage();
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedReceipt, setSubmittedReceipt] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await api.submitContactEnquiry(form);
      setSubmittedReceipt(res?.data || { ...form, enquiryRef: 'ENQ-2026-RECEIVED' });
    } catch (err) {
      setSubmitError(err?.message || 'Unable to submit enquiry right now. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-12 sm:space-y-16">
        {/* SECTION 1: Contact Introduction */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-8 border-b border-black/10">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-brand-accent">
              OFFICIAL CONTACT &amp; ENQUIRY DESK • PENDURTHI
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t('We Are Here to Help')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed max-w-2xl">
              Whether you are a parent looking for admission information, a visitor planning to visit
              our campus or an applicant interested in joining our team, we welcome your enquiry.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#contact-enquiry"
                className="inline-flex items-center gap-2 rounded-full bg-brand-dark hover:bg-brand-navy-deep text-white px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('Send an Enquiry')}</span>
              </a>
              <a
                href="#find-campus"
                className="inline-flex items-center gap-2 rounded-full bg-surface-card border-[1.5px] border-brand-dark text-brand-dark px-5 py-2.5 text-xs sm:text-sm font-bold hover:bg-surface-tint transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{t('Find Our Campus')}</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <PendurthiCampusRouteVector className="w-full max-w-xs sm:max-w-sm h-auto" />
          </div>
        </section>

        {/* SECTION 2 & 3: School Contact Information + Send an Enquiry */}
        <section id="contact-enquiry" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* SECTION 2: School Contact Information */}
          <div className="lg:col-span-5 bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-7 space-y-5">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-brand-accent mb-1.5">
                {t('School Contact Information')}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-brand-dark">
                Sri Vidya E.M. High School
              </h2>
              <p className="text-xs sm:text-sm text-ink-body/75 leading-relaxed mt-2 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-brand-accent shrink-0 mt-0.5" />
                <span>Near Sai Nagar, Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam.</span>
              </p>
            </div>

            <div className="space-y-3 pt-2 border-t border-black/10">
              <a
                href="tel:+919398578584"
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface-tint/70 hover:bg-surface-tint border border-black/10 px-4 py-3 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-brand-dark text-white flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      School Office Desk
                    </div>
                    <div className="font-mono text-sm font-bold text-brand-dark">+91 93985 78584</div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-brand-accent shrink-0" />
              </a>

              <a
                href="tel:8106636230"
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface-tint/70 hover:bg-surface-tint border border-black/10 px-4 py-3 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-accent-gold-bg text-accent-gold-ink flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Principal • Smt. Gorle Varalakshmi
                    </div>
                    <div className="font-mono text-sm font-bold text-brand-dark">81066 36230</div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-brand-accent shrink-0" />
              </a>

              <a
                href="tel:9966422096"
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface-tint/70 hover:bg-surface-tint border border-black/10 px-4 py-3 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-accent-gold-bg text-accent-gold-ink flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Vice Principal • Sri Navva Anand
                    </div>
                    <div className="font-mono text-sm font-bold text-brand-dark">99664 22096</div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-brand-accent shrink-0" />
              </a>

              <a
                href={`mailto:${SCHOOL_INFO.email}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface-tint/70 hover:bg-surface-tint border border-black/10 px-4 py-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-brand-dark/10 text-brand-dark flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Official Email
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-brand-dark truncate">
                      {SCHOOL_INFO.email}
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-brand-accent shrink-0" />
              </a>
            </div>

            <div className="rounded-2xl bg-accent-gold-bg/60 border border-brand-accent/25 px-4 py-3 text-[11.5px] leading-relaxed text-ink-body/85">
              Telephone contacts listed above are taken from the official School User Guide. Kindly
              confirm directly with school reception prior to formal correspondence.
            </div>
          </div>

          {/* SECTION 3: Send an Enquiry */}
          <div className="lg:col-span-7 bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8">
            <div className="mb-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-brand-accent mb-1.5">
                ONLINE ENQUIRY FORM
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-brand-dark">
                {t('Send an Enquiry')}
              </h2>
              <p className="text-xs sm:text-sm text-ink-body/70 mt-1">
                Share your details below and our school office team will respond promptly.
              </p>
            </div>

            {submittedReceipt ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 space-y-3 text-emerald-950">
                <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Enquiry Submitted Successfully</span>
                </div>
                <div className="font-mono text-xs bg-white/80 border border-emerald-200 rounded-xl px-4 py-2.5 inline-block">
                  Reference ID: <strong>{submittedReceipt.enquiryRef}</strong>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed">
                  Thank you, <strong>{submittedReceipt.fullName || form.fullName}</strong>. Your{' '}
                  <strong>{submittedReceipt.category || form.category}</strong> regarding{' '}
                  <strong>{submittedReceipt.subject || form.subject}</strong> has been logged for review.
                  Our office desk will reach out at <strong>{form.phone}</strong>.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedReceipt(null);
                      setForm(INITIAL_FORM);
                    }}
                    className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-brand-navy-deep transition-colors"
                  >
                    Send Another Enquiry
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {submitError && (
                  <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
                    {submitError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-brand-dark">
                      Full Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      required
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Parent / Visitor / Applicant Name"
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
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="name@example.com"
                      className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-brand-dark">
                      Enquiry Category <span className="text-red-600">*</span>
                    </label>
                    <MinimalSelect
                      value={form.category}
                      onChange={(val) => setForm({ ...form, category: val })}
                      label="Enquiry Category"
                      options={ENQUIRY_CATEGORY_OPTIONS}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-brand-dark">
                    Subject <span className="text-red-600">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="Brief summary of your enquiry"
                    className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-brand-dark">
                    Message <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Write your question, class of interest, campus visit request, or career message..."
                    className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-3 text-sm outline-none focus:border-brand-accent resize-y"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-brand-dark hover:bg-brand-navy-deep disabled:opacity-60 text-white px-7 py-3 text-xs sm:text-sm font-bold transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Submitting Enquiry...' : t('Send Enquiry')}</span>
                </button>
              </form>
            )}
          </div>
        </section>

        {/* SECTION 4: Find Our Campus */}
        <section id="find-campus" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-brand-accent mb-1.5">
                GOOGLE MAPS &amp; CAMPUS TRANSPORT
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
                {t('Find Our Campus')}
              </h2>
              <p className="text-xs sm:text-sm text-ink-body/75 mt-1">
                Near Sai Nagar, Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam (17.819940° N,
                83.203886° E)
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${SCHOOL_INFO.coordinates.lat},${SCHOOL_INFO.coordinates.lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark hover:bg-brand-navy-deep text-white px-5 py-2.5 text-xs font-bold transition-colors"
              >
                <span>{t('Get Directions')}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${SCHOOL_INFO.coordinates.lat},${SCHOOL_INFO.coordinates.lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border-[1.5px] border-brand-dark text-brand-dark px-5 py-2.5 text-xs font-bold hover:bg-surface-tint transition-colors"
              >
                <span>{t('Open Maps')}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="overflow-hidden rounded-[1.5rem] lg:rounded-[1.75rem] border border-black/10 bg-surface-tint shadow-sm">
            <iframe
              title="Sri Vidya E.M. High School Location"
              src="https://maps.google.com/maps?q=17.819940,83.203886&z=17&output=embed"
              className="w-full h-[360px] sm:h-[420px] border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bus className="w-4 h-4 text-brand-accent" />
                <h3 className="text-base sm:text-lg font-bold text-brand-dark">
                  {t('Transport Information')}
                </h3>
              </div>
              <span className="font-mono text-[10.5px] uppercase tracking-wider text-ink-muted">
                Subject to final confirmation by School Transport Desk
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {TRANSPORT_ROUTES.map((r) => (
                <div
                  key={r.code}
                  className="bg-surface-card border border-black/10 rounded-[1.5rem] p-5 text-xs space-y-1.5"
                >
                  <div className="font-mono text-[10px] uppercase text-brand-accent">
                    {r.code} • BUS CORRIDOR
                  </div>
                  <div className="font-bold text-sm text-brand-dark">{r.route}</div>
                  <div className="text-ink-body/70">
                    {r.driver} • {r.stops}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: Office Information */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2 text-brand-accent">
              <Clock className="w-4 h-4" />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                TIMINGS &amp; WORKING DAYS
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-brand-dark">
              {t('Office Information')}
            </h2>
            <div className="space-y-3 text-xs sm:text-sm text-ink-body/85">
              <div className="rounded-2xl bg-surface-tint/70 border border-black/10 p-4 space-y-1">
                <div className="font-bold text-brand-dark">School Working Days</div>
                <div>Monday to Saturday (Closed on Sundays &amp; Gazetted Holidays)</div>
              </div>
              <div className="rounded-2xl bg-surface-tint/70 border border-black/10 p-4 space-y-1">
                <div className="font-bold text-brand-dark">Office &amp; Admissions Counter</div>
                <div>{SCHOOL_INFO.hours.office}</div>
              </div>
              <div className="rounded-2xl bg-surface-tint/70 border border-black/10 p-4 space-y-1">
                <div className="font-bold text-brand-dark">Classroom Academic Hours</div>
                <div>{SCHOOL_INFO.hours.academic}</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface-card border border-black/10 border-t-[3px] border-t-brand-dark rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-brand-dark">
                <ShieldCheck className="w-4 h-4 text-brand-accent" />
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-brand-accent">
                  CAMPUS VISITOR PROTOCOL
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold tracking-tight text-brand-dark">
                Visitor Instructions &amp; Campus Access
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm text-ink-body/85">
                {VISITOR_INSTRUCTIONS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-accent shrink-0 mt-2" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-black/10">
              <span className="text-[11.5px] text-ink-muted">
                Specific meeting hours &amp; holiday circulars are confirmed by school management.
              </span>
              <Link
                to="/appointments"
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-tint hover:bg-black/5 border border-black/10 px-4 py-2 text-xs font-bold text-brand-dark transition-colors"
              >
                <span>Schedule Campus Appointment</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
