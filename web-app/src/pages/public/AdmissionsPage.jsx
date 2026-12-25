import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  GraduationCap,
  HelpCircle,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import MinimalSelect from '../../components/MinimalSelect';
import { useLanguage } from '../../context/LanguageContext';
import { AdmissionsJourneyVector } from '../../components/SchoolIllustrations';
import { api } from '../../lib/api';
import { CLASS_OPTIONS, SCHOOL_INFO } from '../../data/schoolData';

const AVAILABLE_CLASSES = [
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
];

const ADMISSION_PROCESS_STEPS = [
  {
    step: '01',
    title: 'Submit an Enquiry',
    desc: 'Parents submit their basic information and details about the class they are interested in.',
  },
  {
    step: '02',
    title: 'Connect with the School',
    desc: 'The admissions team contacts parents and provides relevant admission information.',
  },
  {
    step: '03',
    title: 'Visit the Campus',
    desc: "Parents can arrange a campus visit and understand the school's learning environment.",
  },
  {
    step: '04',
    title: 'Complete the Application',
    desc: 'Submit the admission application and required documents for school verification.',
  },
  {
    step: '05',
    title: 'Admission Confirmation',
    desc: 'The school communicates the admission decision and further instructions.',
  },
];

const GUIDE_REQUIRED_DOCUMENTS = [
  {
    docType: 'BIRTH_CERTIFICATE',
    title: "Student's Birth Certificate",
    badge: 'Mandatory',
  },
  {
    docType: 'AADHAAR_CARD',
    title: 'Student and parent Aadhaar details',
    badge: 'Mandatory',
  },
  {
    docType: 'TRANSFER_CERTIFICATE',
    title: 'Previous school Transfer Certificate, where applicable',
    badge: 'Class 2 – Class 10',
  },
  {
    docType: 'PREVIOUS_MARKSHEET',
    title: 'Previous academic marksheet, where applicable',
    badge: 'Class 1 – Class 10',
  },
  {
    docType: 'PASSPORT_PHOTO',
    title: 'Passport-size photographs',
    badge: 'Mandatory',
  },
  {
    docType: 'CASTE_CERTIFICATE',
    title: 'Community/Income Certificate, where applicable',
    badge: 'RTE / Scholarship',
  },
];

const ADMISSION_FAQS = [
  {
    q: 'Which classes are available?',
    a: 'Admissions are open across all grades from Pre-Primary (Nursery, LKG, UKG) through Class 1 to Class 10 under the Andhra Pradesh State Board (AP SSC / BSEAP).',
  },
  {
    q: 'What documents are required?',
    a: "Parents need to provide the student's Birth Certificate, student and parent Aadhaar details, passport-size photographs, previous school Transfer Certificate (where applicable), previous academic marksheet (where applicable), and Community/Income Certificate (where applicable).",
  },
  {
    q: 'How can parents apply online?',
    a: 'Fill out the Online Admission Application form right on this page with student, parent/guardian, address, and document uploads, accept the declaration, and submit to receive an instant Application Reference Number.',
  },
  {
    q: 'Can parents visit the campus?',
    a: 'Yes. Parents can visit the Pendurthi campus Monday through Saturday between 8:30 AM and 5:30 PM, or book a dedicated meeting slot through the Campus Appointments page.',
  },
  {
    q: 'How can parents check application status?',
    a: 'Use the Track Application section on this page by entering your Application Reference Number (for example SV202600001) along with your registered mobile number.',
  },
  {
    q: 'How can parents contact the admissions team?',
    a: `Call Admissions Direct at ${SCHOOL_INFO.phones.admissions}, Principal Office at 0${SCHOOL_INFO.phones.principal}, or email ${SCHOOL_INFO.email}.`,
  },
];

const INITIAL_FORM = {
  studentName: '',
  dob: '',
  gender: 'Male',
  applyingClass: 'Class 1',
  quotaCategory: 'GENERAL',
  previousSchool: '',
  parentName: '',
  parentRelationship: 'Father',
  phone: '',
  email: '',
  address: '',
  documents: [],
  declarationAccepted: false,
};

export default function AdmissionsPage() {
  const { t, tr } = useLanguage();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');

  const [admForm, setAdmForm] = useState(INITIAL_FORM);
  const [docUploadType, setDocUploadType] = useState('BIRTH_CERTIFICATE');
  const [uploadError, setUploadError] = useState('');
  const [admSubmitting, setAdmSubmitting] = useState(false);
  const [admResult, setAdmResult] = useState(null);
  const [admError, setAdmError] = useState('');

  const [statusRef, setStatusRef] = useState('');
  const [statusPhone, setStatusPhone] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusData, setStatusData] = useState(null);
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    const map = {
      classes: 'admissions-classes',
      process: 'admissions-process',
      documents: 'admissions-documents',
      apply: 'admissions-apply',
      status: 'admissions-status',
      faqs: 'admissions-faqs',
      rte: 'admissions-rte',
      eligibility: 'admissions-classes',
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

  function handleSelectClassForApplication(cls, quota = 'GENERAL') {
    setAdmForm((prev) => ({
      ...prev,
      applyingClass: cls === 'Class 10' ? 'Class 10' : cls,
      quotaCategory: quota,
    }));
    jumpTo('admissions-apply');
  }

  function handleFileAttach(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setUploadError('');
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Each uploaded file must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setAdmForm((prev) => {
        const filtered = prev.documents.filter((d) => d.docType !== docUploadType);
        return {
          ...prev,
          documents: [
            ...filtered,
            {
              docType: docUploadType,
              docName: file.name,
              docUrl: dataUrl,
            },
          ],
        };
      });
    };
    reader.readAsDataURL(file);
  }

  function removeDocument(docType) {
    setAdmForm((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.docType !== docType),
    }));
  }

  async function handleAdmissionSubmit(e) {
    e.preventDefault();
    setAdmError('');
    setAdmResult(null);

    if (!admForm.declarationAccepted) {
      setAdmError('Please confirm the declaration and parental consent before submitting.');
      return;
    }

    setAdmSubmitting(true);
    try {
      const payload = {
        studentName: admForm.studentName,
        dob: admForm.dob,
        gender: admForm.gender,
        applyingClass: admForm.applyingClass,
        quotaCategory: admForm.quotaCategory,
        academicYear: '2026-2027',
        prevSchool: admForm.previousSchool,
        parentName: admForm.parentName,
        parentRelationship: admForm.parentRelationship,
        phone: admForm.phone,
        email: admForm.email,
        address: admForm.address,
        documents: admForm.documents,
        declarationAccepted: admForm.declarationAccepted,
      };
      const res = await api.submitAdmission(payload);
      const d = res?.data || res;
      const appNo = d.applicationNumber || d.application?.applicationNumber || 'SV2026-SUBMITTED';
      setAdmResult({
        applicationNumber: appNo,
        studentName: admForm.studentName,
        applyingClass: admForm.applyingClass,
        quotaCategory: admForm.quotaCategory,
        docsCount: admForm.documents.length,
        status: d.status || 'SUBMITTED',
      });
      setStatusRef(appNo);
      setStatusPhone(admForm.phone);
      setAdmForm(INITIAL_FORM);
    } catch (err) {
      setAdmError(err.message || 'Could not submit application. Check required fields.');
    } finally {
      setAdmSubmitting(false);
    }
  }

  async function handleCheckStatus(e) {
    e.preventDefault();
    setStatusError('');
    setStatusData(null);
    setStatusLoading(true);
    try {
      const res = await api.checkAdmissionStatus(statusRef.trim(), statusPhone.trim());
      setStatusData(res?.data || res);
    } catch (err) {
      setStatusError(err.message || 'No matching application found for those credentials.');
    } finally {
      setStatusLoading(false);
    }
  }

  return (
    <PublicLayout>
      <section className="container mx-auto px-4 sm:px-6 max-w-7xl py-10 sm:py-14 space-y-12">
        {/* Section 1: Admission Introduction */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-8 border-b border-black/10">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-brand-accent font-bold">
              ADMISSIONS GATEWAY (NURSERY – CLASS 10)
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-brand-dark">
              {t("Begin Your Child's Learning Journey with Sri Vidya")}
            </h1>
            <p className="text-sm sm:text-base text-ink-body/80 leading-relaxed max-w-2xl">
              {tr(
                'Choosing the right school is an important decision for every family. At Sri Vidya EM High School, we welcome parents to explore our educational environment and learn more about the admission process.',
                'ప్రతి కుటుంబానికి సరైన పాఠశాలను ఎంచుకోవడం ఒక ముఖ్యమైన నిర్ణయం. శ్రీ విద్యా ఈ.ఎం హై స్కూల్ విద్యా వాతావరణం మరియు ప్రవేశ ప్రక్రియ గురించి తెలుసుకోవడానికి తల్లిదండ్రులను ఆహ్వానిస్తున్నాము.',
                'हर परिवार के लिए सही विद्यालय चुनना एक महत्वपूर्ण निर्णय है। श्री विद्या ई.एम. हाई स्कूल में हम अभिभावकों को अपने शैक्षिक वातावरण और प्रवेश प्रक्रिया को जानने के लिए आमंत्रित करते हैं।'
              )}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => jumpTo('admissions-apply')}
                className="inline-flex items-center gap-2 rounded-full bg-brand-accent text-white px-6 py-3 text-xs font-bold shadow-[0_6px_16px_rgba(180,131,39,0.28)] hover:bg-accent-gold-ink transition-colors"
              >
                <span>{t('Start Application')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpTo('admissions-process')}
                className="inline-flex items-center gap-2 rounded-full bg-brand-dark text-white px-6 py-3 text-xs font-bold hover:bg-navy-hover transition-colors"
              >
                <span>{t('Enquire Now')}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {[
                { id: 'admissions-classes', label: 'Classes Offered' },
                { id: 'admissions-process', label: 'Admission Process' },
                { id: 'admissions-documents', label: 'Required Documents' },
                { id: 'admissions-apply', label: 'Online Admission Application' },
                { id: 'admissions-status', label: 'Track Application' },
                { id: 'admissions-faqs', label: 'Frequently Asked Questions' },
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
            <AdmissionsJourneyVector className="w-full max-w-xs sm:max-w-sm h-auto" />
          </div>
        </div>

        {/* Section 2: Classes Available for Admission + RTE 25% Quota Transparency */}
        <div id="admissions-classes" className="space-y-6 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
                PRE-PRIMARY THROUGH HIGH SCHOOL
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
                {t('Classes Available for Admission')}
              </h2>
            </div>
            <span className="text-xs font-medium text-ink-muted">
              Click any class to pre-select it in the online application form
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-3">
            {AVAILABLE_CLASSES.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => handleSelectClassForApplication(cls)}
                className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-2xl p-4 text-left hover:border-brand-accent hover:bg-accent-soft/40 transition-colors group"
              >
                <GraduationCap className="w-4 h-4 text-brand-accent mb-2" />
                <div className="text-sm font-bold text-brand-dark group-hover:text-accent-gold-ink">
                  {cls}
                </div>
                <div className="font-mono text-[10px] text-ink-muted mt-0.5">Select &amp; Apply →</div>
              </button>
            ))}
          </div>

          {/* RTE 25% Quota Statutory Transparency Strip */}
          <div
            id="admissions-rte"
            className="bg-surface-obsidian text-white rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 scroll-mt-24"
          >
            <div className="space-y-1.5 max-w-3xl">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-accent-dark-ui">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>RIGHT TO EDUCATION (RTE ACT, 2009 • SECTION 12(1)(c))</span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold">
                {t('25% EWS & Disadvantaged Group Quota Transparency')}
              </h3>
              <p className="text-xs text-white/75 leading-relaxed">
                25% of entry-level seats (Nursery / LKG / Class 1) are reserved for eligible EWS and Disadvantaged Group families with ₹0 capitation/screening fee, verified via AP MeeSeva Income or Caste/Category certificates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectClassForApplication('Nursery', 'RTE_25')}
              className="self-start md:self-center inline-flex items-center gap-2 rounded-full bg-accent-dark-ui text-brand-dark px-5 py-2.5 text-xs font-bold hover:opacity-90 shrink-0"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>{t('Apply Under RTE 25% Quota')}</span>
            </button>
          </div>
        </div>

        {/* Section 3: Admission Process (Clean Numbered Steps Row) */}
        <div id="admissions-process" className="space-y-6 pb-8 border-b border-black/10 scroll-mt-24">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
              STEP-BY-STEP INTAKE
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
              {t('Admission Process')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {ADMISSION_PROCESS_STEPS.map((st) => (
              <div key={st.step} className="border-l-2 border-brand-accent/60 pl-4 space-y-1.5">
                <div className="font-mono text-xs font-bold text-accent-gold-ink">
                  STEP {st.step}
                </div>
                <h3 className="text-sm font-bold text-brand-dark">{st.title}</h3>
                <p className="text-xs text-ink-body/75 leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Section 4: Required Documents (Clean Verification List) */}
        <div id="admissions-documents" className="space-y-5 pb-8 border-b border-black/10 scroll-mt-24">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
              VERIFICATION CHECKLIST
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
              {t('Required Documents')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
            {GUIDE_REQUIRED_DOCUMENTS.map((doc) => (
              <div
                key={doc.docType}
                className="flex items-start justify-between gap-4 py-3 border-b border-black/10"
              >
                <div className="flex items-start gap-3">
                  <FileText className="w-4 h-4 text-brand-accent shrink-0 mt-0.5" />
                  <span className="text-xs sm:text-sm font-semibold text-brand-dark leading-snug">
                    {doc.title}
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-accent-soft text-accent-gold-ink font-mono text-[10px] font-semibold uppercase shrink-0">
                  {doc.badge}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Section 5: Online Admission Application */}
        <div
          id="admissions-apply"
          className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 lg:p-10 scroll-mt-24"
        >
          <div className="w-full space-y-6">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
                SUBMIT INTO ADMISSIONS INTAKE PIPELINE
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-brand-dark">
                {t('Online Admission Application')}
              </h2>
              <p className="text-xs sm:text-sm text-ink-muted mt-1">
                Complete all student, parent/guardian, document, and consent details below. You will receive an immediate Application Reference Number upon submission.
              </p>
            </div>

            {admResult && (
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                  <CheckCircle2 className="w-5 h-5 text-school-green shrink-0" />
                  <span>
                    Application Submitted Successfully • Reference Number:{' '}
                    <span className="font-mono">{admResult.applicationNumber}</span>
                  </span>
                </div>
                <div>
                  Student: <strong>{admResult.studentName}</strong> ({admResult.applyingClass}) •
                  Category:{' '}
                  {admResult.quotaCategory === 'RTE_25' ? 'RTE 25% Quota' : 'General Admission'} •
                  Uploaded Documents: {admResult.docsCount} • Status:{' '}
                  <span className="font-mono font-bold">{admResult.status}</span>
                </div>
                <button
                  type="button"
                  onClick={() => jumpTo('admissions-status')}
                  className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold"
                >
                  Track Application Status Below
                </button>
              </div>
            )}

            {admError && (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {admError}
              </div>
            )}

            <form onSubmit={handleAdmissionSubmit} className="space-y-5">
              {/* Row 1: Student Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Student&apos;s Full Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={admForm.studentName}
                    onChange={(e) => setAdmForm({ ...admForm, studentName: e.target.value })}
                    placeholder="As per Birth Certificate"
                    className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Date of Birth *</label>
                  <input
                    required
                    type="date"
                    value={admForm.dob}
                    onChange={(e) => setAdmForm({ ...admForm, dob: e.target.value })}
                    className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Gender *</label>
                  <MinimalSelect
                    value={admForm.gender}
                    onChange={(v) => setAdmForm({ ...admForm, gender: v })}
                    label="Select Gender"
                    options={[
                      { value: 'Male', label: 'Male' },
                      { value: 'Female', label: 'Female' },
                      { value: 'Other', label: 'Other' },
                    ]}
                  />
                </div>
              </div>

              {/* Row 2: Class, Category & Previous School */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Applying Class *</label>
                  <MinimalSelect
                    value={admForm.applyingClass}
                    onChange={(v) => setAdmForm({ ...admForm, applyingClass: v })}
                    label="Select Class"
                    options={CLASS_OPTIONS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Admission Category *
                  </label>
                  <MinimalSelect
                    value={admForm.quotaCategory}
                    onChange={(v) => setAdmForm({ ...admForm, quotaCategory: v })}
                    label="Select Quota"
                    options={[
                      { value: 'GENERAL', label: 'General / Open Admission' },
                      { value: 'RTE_25', label: 'RTE 25% Quota (EWS / DG)' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Previous School</label>
                  <input
                    type="text"
                    value={admForm.previousSchool}
                    onChange={(e) => setAdmForm({ ...admForm, previousSchool: e.target.value })}
                    placeholder="Optional for Nursery / LKG"
                    className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Parent/Guardian, Relationship, Mobile, Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Parent / Guardian Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={admForm.parentName}
                    onChange={(e) => setAdmForm({ ...admForm, parentName: e.target.value })}
                    placeholder="Full Legal Name"
                    className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Relationship with Student *
                  </label>
                  <MinimalSelect
                    value={admForm.parentRelationship}
                    onChange={(v) => setAdmForm({ ...admForm, parentRelationship: v })}
                    label="Relationship"
                    options={[
                      { value: 'Father', label: 'Father' },
                      { value: 'Mother', label: 'Mother' },
                      { value: 'Legal Guardian', label: 'Legal Guardian' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Mobile Number *</label>
                  <input
                    required
                    type="tel"
                    value={admForm.phone}
                    onChange={(e) => setAdmForm({ ...admForm, phone: e.target.value })}
                    placeholder="10-digit mobile number"
                    className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Email Address</label>
                  <input
                    type="email"
                    value={admForm.email}
                    onChange={(e) => setAdmForm({ ...admForm, email: e.target.value })}
                    placeholder="parent@example.com"
                    className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              {/* Row 4: Residential Address */}
              <div>
                <label className="block text-xs font-semibold mb-1.5">Residential Address *</label>
                <input
                  required
                  type="text"
                  value={admForm.address}
                  onChange={(e) => setAdmForm({ ...admForm, address: e.target.value })}
                  placeholder="House No, Street, Pendurthi / Chinnamushidiwada, Visakhapatnam"
                  className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
                />
              </div>

              {/* Row 5: Required Document Uploads */}
              <div className="rounded-2xl bg-brand-cream/85 border border-border-sand/80 p-4 sm:p-5 space-y-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-bold">
                  Required Document Uploads (PDF or Image, max 2 MB per file)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-6">
                    <label className="block text-xs font-semibold mb-1.5">Document Type</label>
                    <MinimalSelect
                      value={docUploadType}
                      onChange={setDocUploadType}
                      label="Choose Document"
                      options={GUIDE_REQUIRED_DOCUMENTS.map((d) => ({
                        value: d.docType,
                        label: d.title,
                      }))}
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="cursor-pointer w-full min-h-[42px] rounded-full bg-surface-card border border-brand-dark/25 px-4 py-2 text-xs font-bold text-brand-dark hover:bg-surface-tint inline-flex items-center justify-center gap-2 transition-colors">
                      <Upload className="w-3.5 h-3.5 text-brand-accent" />
                      <span>Upload Selected Document</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={handleFileAttach}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {uploadError && (
                  <div className="text-xs font-semibold text-red-700">{uploadError}</div>
                )}

                {admForm.documents.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {admForm.documents.map((doc) => (
                      <span
                        key={doc.docType}
                        className="inline-flex items-center gap-2 rounded-full bg-white border border-black/10 px-3 py-1.5 text-xs font-medium text-brand-dark"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-school-green shrink-0" />
                        <span className="truncate max-w-[200px]">
                          {doc.docType}: {doc.docName}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeDocument(doc.docType)}
                          aria-label={`Remove ${doc.docName}`}
                          className="text-ink-muted hover:text-school-red"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Row 6: Declaration and Consent */}
              <label className="flex items-start gap-3 rounded-2xl bg-surface-tint/70 border border-black/10 p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={admForm.declarationAccepted}
                  onChange={(e) =>
                    setAdmForm({ ...admForm, declarationAccepted: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 accent-[#13294B] shrink-0"
                />
                <span className="text-xs text-ink-body/85 leading-relaxed">
                  <strong className="text-brand-dark">Declaration and Consent:</strong> I hereby
                  declare that all student and guardian details submitted in this admission
                  application are true and correct. I consent to Sri Vidya EM High School processing
                  this information in accordance with the Institutional Privacy Policy (DPDP Act
                  2023) for admission review.
                </span>
              </label>

              <button
                type="submit"
                disabled={admSubmitting}
                className="rounded-full bg-brand-dark text-white px-7 py-3.5 text-xs font-bold hover:bg-navy-hover disabled:opacity-60 transition-colors"
              >
                {admSubmitting ? 'Submitting Application...' : 'Submit Admission Application'}
              </button>
            </form>
          </div>
        </div>

        {/* Section 6: Track Application */}
        <div
          id="admissions-status"
          className="bg-surface-card border border-black/10 border-t-[3px] border-t-brand-accent rounded-[1.5rem] lg:rounded-[1.75rem] p-6 sm:p-8 w-full scroll-mt-24"
        >
          <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
            LIVE ADMISSION LOOKUP
          </div>
          <h2 className="text-xl font-bold tracking-tight text-brand-dark mb-1">
            {t('Track Application')}
          </h2>
          <p className="text-xs text-ink-muted mb-5">
            Enter your Application Number (e.g. SV202600001) and registered mobile number to check
            live status.
          </p>
          <form onSubmit={handleCheckStatus} className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <input
              required
              type="text"
              value={statusRef}
              onChange={(e) => setStatusRef(e.target.value)}
              placeholder="Application Number"
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
            />
            <input
              required
              type="tel"
              value={statusPhone}
              onChange={(e) => setStatusPhone(e.target.value)}
              placeholder="Registered Mobile Number"
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={statusLoading}
              className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-navy-hover"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{statusLoading ? 'Checking...' : 'Check Status'}</span>
            </button>
          </form>

          {statusError && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {statusError}
            </div>
          )}

          {statusData && (
            <div className="p-4 rounded-2xl bg-surface-tint border border-black/10 text-xs space-y-1.5">
              <div className="font-bold text-sm text-brand-dark">
                {statusData.studentName || statusData.application?.studentName || 'Applicant'}
              </div>
              <div>
                Application Reference:{' '}
                <span className="font-mono font-bold">
                  {statusData.applicationNumber || statusData.application?.applicationNumber}
                </span>
              </div>
              {(statusData.applyingClass || statusData.application?.applyingClass) && (
                <div>
                  Applying Class:{' '}
                  <span className="font-semibold">
                    {statusData.applyingClass || statusData.application?.applyingClass}
                  </span>
                </div>
              )}
              <div>
                Current Status:{' '}
                <span className="font-mono font-bold text-accent-gold-ink">
                  {statusData.status || statusData.application?.status}
                </span>
              </div>
              {(statusData.reviewerRemarks || statusData.application?.reviewerRemarks) && (
                <div className="text-ink-muted pt-1">
                  {statusData.reviewerRemarks || statusData.application?.reviewerRemarks}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Section 7: Frequently Asked Questions */}
        <div id="admissions-faqs" className="space-y-5 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-gold-ink font-semibold mb-1">
                PARENT HELP GUIDE
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-brand-dark">
                {t('Frequently Asked Questions')}
              </h2>
            </div>
            <Link
              to="/contact"
              className="text-xs font-bold text-brand-accent hover:underline"
            >
              Contact Admissions Team →
            </Link>
          </div>

          <div className="divide-y divide-black/10 border-y border-black/10">
            {ADMISSION_FAQS.map((item) => (
              <div key={item.q} className="py-5 space-y-1.5">
                <div className="flex items-start gap-2.5 font-bold text-sm sm:text-base text-brand-dark">
                  <HelpCircle className="w-4 h-4 text-brand-accent shrink-0 mt-1" />
                  <span>{item.q}</span>
                </div>
                <p className="text-xs sm:text-sm text-ink-body/80 leading-relaxed pl-6.5 max-w-4xl">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
