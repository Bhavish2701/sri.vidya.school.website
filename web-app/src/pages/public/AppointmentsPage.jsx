import React, { useState } from 'react';
import { CalendarCheck, CheckCircle2, Clock } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import MinimalSelect from '../../components/MinimalSelect';
import { useLanguage } from '../../context/LanguageContext';
import { CampusAppointmentVector } from '../../components/SchoolIllustrations';
import { api } from '../../lib/api';
import { SCHOOL_OFFICIALS } from '../../data/schoolData';

const APPOINTMENT_CATEGORIES = [
  { value: 'Principal Meeting', label: 'Principal Meeting' },
  { value: 'Vice Principal Meeting', label: 'Vice Principal Meeting' },
  { value: 'Admission Discussion', label: 'Admission Discussion' },
  { value: 'Campus Visit', label: 'Campus Visit' },
  { value: 'General Enquiry', label: 'General Enquiry' },
];

const TIME_SLOTS = [
  { value: '10:00 AM – 11:30 AM', label: '10:00 AM – 11:30 AM' },
  { value: '11:30 AM – 01:00 PM', label: '11:30 AM – 01:00 PM' },
  { value: '02:00 PM – 03:30 PM', label: '02:00 PM – 03:30 PM' },
  { value: '03:30 PM – 05:00 PM', label: '03:30 PM – 05:00 PM' },
];

const INITIAL_APPOINTMENT_FORM = {
  visitorName: '',
  phone: '',
  email: '',
  official: SCHOOL_OFFICIALS[0].name,
  purpose: APPOINTMENT_CATEGORIES[0].value,
  preferredDate: '',
  timeSlot: TIME_SLOTS[0].value,
  notes: '',
};

export default function AppointmentsPage() {
  const { t } = useLanguage();
  const [aptForm, setAptForm] = useState(INITIAL_APPOINTMENT_FORM);
  const [aptReceipt, setAptReceipt] = useState(null);
  const [aptError, setAptError] = useState('');
  const [aptLoading, setAptLoading] = useState(false);

  async function handleAppointmentSubmit(e) {
    e.preventDefault();
    setAptError('');
    setAptLoading(true);
    try {
      const res = await api.submitAppointment(aptForm);
      setAptReceipt(
        res?.data || {
          ...aptForm,
          appointmentId: 'APT-2026-PENDING',
          status: 'PENDING_APPROVAL',
        }
      );
    } catch (err) {
      setAptError(
        err?.message || 'Unable to submit appointment request. Please check your details.'
      );
    } finally {
      setAptLoading(false);
    }
  }

  return (
    <PublicLayout>
      <div className="container mx-auto px-4 sm:px-6 max-w-6xl py-10 sm:py-14 space-y-10">
        {/* Header */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-8 border-b border-black/10">
          <div className="lg:col-span-7 space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-brand-accent">
              VISITOR SCHEDULING • MANAGEMENT &amp; ADMISSIONS DESK
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark leading-[1.1]">
              {t('Plan Your Visit to Sri Vidya')}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed max-w-2xl">
              Parents and visitors can request dedicated appointments with the Principal, Vice
              Principal, or Admissions Desk. Requests are reviewed by school office staff before
              confirmation.
            </p>
          </div>
          <div className="lg:col-span-5 flex justify-center">
            <CampusAppointmentVector className="w-full max-w-xs sm:max-w-sm h-auto" />
          </div>
        </section>

        {/* Officials + Request Form */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-3">
              {SCHOOL_OFFICIALS.map((off) => (
                <div
                  key={off.name}
                  className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] p-5 space-y-1.5"
                >
                  <div className="text-sm sm:text-base font-bold text-brand-dark">{off.name}</div>
                  <div className="text-xs font-semibold text-accent-gold-ink">{off.role}</div>
                  <p className="text-xs text-ink-body/75 leading-relaxed pt-1">{off.desc}</p>
                  <div className="font-mono text-[10.5px] text-ink-muted pt-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-brand-accent" />
                    <span>{off.hours}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-[1.5rem] bg-accent-gold-bg/65 border border-brand-accent/30 p-5 text-xs text-ink-body/85 leading-relaxed">
              <strong className="text-brand-dark block mb-1">
                Approval &amp; Confirmation Process
              </strong>
              Submitting this form registers your preferred schedule for review. The school office
              will verify staff availability and send confirmation after management approval.
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8">
            <div className="mb-5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-accent mb-1">
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>APPOINTMENT REQUEST FORM</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-brand-dark">
                {t('Request a Campus Meeting Pass')}
              </h2>
              <p className="text-xs text-ink-muted mt-1">
                Choose a category and preferred slot; our office desk will confirm once approved.
              </p>
            </div>

            {aptReceipt ? (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-6 text-xs sm:text-sm space-y-2.5 text-amber-950">
                <div className="flex items-center gap-2 font-mono text-xs uppercase font-bold text-amber-800">
                  <CheckCircle2 className="w-4 h-4 text-amber-700" />
                  <span>Request Received • Status: Pending Office Approval</span>
                </div>
                <div className="font-mono text-xs bg-white/85 border border-amber-200 rounded-xl px-4 py-2 inline-block">
                  Request ID: <strong>{aptReceipt.appointmentId}</strong>
                </div>
                <div className="text-base font-bold text-brand-dark">
                  {aptReceipt.visitorName || aptForm.visitorName}
                </div>
                <div>
                  <strong>Appointment With:</strong>{' '}
                  {aptReceipt.appointmentWith || aptForm.official}
                </div>
                <div>
                  <strong>Purpose:</strong> {aptReceipt.purpose || aptForm.purpose}
                </div>
                <div>
                  <strong>Requested Date &amp; Time:</strong>{' '}
                  {aptReceipt.preferredDate || aptForm.preferredDate} (
                  {aptReceipt.preferredTime || aptForm.timeSlot})
                </div>
                <p className="text-xs text-amber-900 pt-1 leading-relaxed">
                  Your request is queued for school administration review. The school office will
                  contact you at <strong>{aptForm.phone}</strong> once your time slot is approved
                  and confirmed.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAptReceipt(null);
                      setAptForm(INITIAL_APPOINTMENT_FORM);
                    }}
                    className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold"
                  >
                    Submit Another Request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAppointmentSubmit} className="space-y-4">
                {aptError && (
                  <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
                    {aptError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-brand-dark">
                      Visitor Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      required
                      type="text"
                      value={aptForm.visitorName}
                      onChange={(e) => setAptForm({ ...aptForm, visitorName: e.target.value })}
                      placeholder="Parent / Visitor Full Name"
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
                      value={aptForm.phone}
                      onChange={(e) => setAptForm({ ...aptForm, phone: e.target.value })}
                      placeholder="10-digit mobile number"
                      className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-brand-dark">Email</label>
                    <input
                      type="email"
                      value={aptForm.email}
                      onChange={(e) => setAptForm({ ...aptForm, email: e.target.value })}
                      placeholder="visitor@example.com"
                      className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-brand-dark">
                      Appointment With <span className="text-red-600">*</span>
                    </label>
                    <MinimalSelect
                      value={aptForm.official}
                      onChange={(v) => setAptForm({ ...aptForm, official: v })}
                      label="Appointment With"
                      options={SCHOOL_OFFICIALS.map((o) => ({ value: o.name, label: o.name }))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-brand-dark">
                      Purpose of Visit <span className="text-red-600">*</span>
                    </label>
                    <MinimalSelect
                      value={aptForm.purpose}
                      onChange={(v) => setAptForm({ ...aptForm, purpose: v })}
                      label="Purpose of Visit"
                      options={APPOINTMENT_CATEGORIES}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-brand-dark">
                      Preferred Date <span className="text-red-600">*</span>
                    </label>
                    <input
                      required
                      type="date"
                      value={aptForm.preferredDate}
                      onChange={(e) => setAptForm({ ...aptForm, preferredDate: e.target.value })}
                      className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none focus:border-brand-accent"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-brand-dark">
                      Preferred Time <span className="text-red-600">*</span>
                    </label>
                    <MinimalSelect
                      value={aptForm.timeSlot}
                      onChange={(v) => setAptForm({ ...aptForm, timeSlot: v })}
                      label="Preferred Time"
                      options={TIME_SLOTS}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-brand-dark">
                    Additional Message
                  </label>
                  <textarea
                    rows={3}
                    value={aptForm.notes}
                    onChange={(e) => setAptForm({ ...aptForm, notes: e.target.value })}
                    placeholder="Optional details: student class, child's age, or questions for the meeting..."
                    className="w-full min-w-0 rounded-2xl bg-surface-tint border border-black/10 px-4 py-3 text-sm outline-none focus:border-brand-accent resize-y"
                  />
                </div>

                <button
                  type="submit"
                  disabled={aptLoading}
                  className="rounded-full bg-brand-dark hover:bg-brand-navy-deep disabled:opacity-60 text-white px-7 py-3 text-xs sm:text-sm font-bold transition-colors"
                >
                  {aptLoading ? 'Submitting Request...' : 'Request Appointment'}
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
