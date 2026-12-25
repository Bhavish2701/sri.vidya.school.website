import React, { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  BadgeCheck,
  Edit3,
  FilePlus2,
  Hash,
  Printer,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import BottomSheetModal from '../BottomSheetModal';
import { api } from '../../lib/api';
import { formatClassLabel, formatCurrencyInr } from '../../lib/format';

const DOSSIER_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'personal', label: 'Personal' },
  { key: 'parents', label: 'Parents & Guardians' },
  { key: 'admission', label: 'Admission' },
  { key: 'enrolment', label: 'Enrolment History' },
  { key: 'documents', label: 'Documents' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'performance', label: 'Performance' },
  { key: 'results', label: 'Results' },
  { key: 'fees', label: 'Fees' },
  { key: 'transport', label: 'Transport' },
  { key: 'discipline', label: 'Discipline' },
  { key: 'communication', label: 'Communication' },
  { key: 'audit', label: 'TC & Audit' },
];

export default function StudentDossierModal({
  student,
  open,
  onClose,
  onReload,
  onEditStudent,
  onAllocateClass,
  onManageStatus,
  onManageAdmNo,
  onUploadDoc,
  onRequestTc,
}) {
  const [tab, setTab] = useState('overview');
  const [liveStudent, setLiveStudent] = useState(null);
  const [docs, setDocs] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [tcNotice, setTcNotice] = useState('');
  const [tcReason, setTcReason] = useState('Parent Job Transfer / Relocation');
  const [docActionMsg, setDocActionMsg] = useState('');

  useEffect(() => {
    if (!open || !student?._id) return;
    setTab('overview');
    setTcNotice('');
    setDocActionMsg('');
    setLiveStudent(student);
    setLoadingDetail(true);
    Promise.allSettled([api.getStudent(student._id), api.getStudentDocuments(student._id)])
      .then(([stuRes, docRes]) => {
        if (stuRes.status === 'fulfilled') {
          const full = stuRes.value?.data?.student || stuRes.value?.data;
          if (full) setLiveStudent(full);
        }
        if (docRes.status === 'fulfilled') {
          const list = docRes.value?.data?.documents || docRes.value?.data || [];
          setDocs(Array.isArray(list) ? list : []);
        } else {
          setDocs([]);
        }
      })
      .finally(() => setLoadingDetail(false));
  }, [open, student]);

  if (!student) return null;

  const s = liveStudent || student;
  const fullName =
    s.fullName || `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Student';
  const admNo = s.admissionNo || s.admissionNumber || s.rollNo || s.rollNumber || 'N/A';
  const metrics = s.dossierMetrics || {};
  const att = metrics.attendance || {};
  const acad = metrics.academic || {};
  const fee = metrics.fee || {};
  const tr = metrics.transport || {};
  const gd = s.guardianDetails || {};
  const ec = s.emergencyContact || {};
  const enrolmentHistory = Array.isArray(s.enrolmentHistory) ? s.enrolmentHistory : [];
  const examResults = s.examResults || { exams: [] };
  const comm = s.communication || { dispatches: [], ptmRecords: [] };
  const activeDocs = docs.length > 0 ? docs : Array.isArray(s.documents) ? s.documents : [];

  async function handleDocStatus(docId, nextStatus) {
    setDocActionMsg('');
    try {
      await api.verifyStudentDocument(docId, nextStatus, `Reviewed in student dossier (${nextStatus})`);
      setDocs((prev) => prev.map((d) => (d._id === docId || d.id === docId ? { ...d, status: nextStatus } : d)));
      setDocActionMsg(`Document marked as ${nextStatus}.`);
      onReload?.();
    } catch (err) {
      setDocActionMsg(err.message || 'Could not update document status.');
    }
  }

  async function handleQuickTcSubmit() {
    setTcNotice('');
    try {
      await api.createTransfer({
        studentRef: s._id,
        admissionNo: s.admissionNo,
        studentName: fullName,
        class: s.class,
        section: s.section || 'A',
        exitType: 'Transfer Certificate',
        reasonForLeaving: tcReason,
        parentVerification: {
          requesterName: gd.name || s.parentName || 'Parent / Guardian',
          relationship: gd.relation || 'Parent',
          phone: gd.phone || s.parentPhone || s.phone || '',
        },
      });
      setTcNotice('Transfer Certificate request created and routed for clearance & approval.');
      onReload?.();
    } catch (err) {
      setTcNotice(err.message || 'Unable to submit TC request.');
    }
  }

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={fullName}
      subtitle={`${admNo} • ${formatClassLabel(s.class)} ${s.section ? `Section ${s.section}` : ''} • Roll #${s.rollNo || '—'} • ${s.status || 'ACTIVE'}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex flex-wrap gap-1.5">
            {onEditStudent && (
              <button
                type="button"
                onClick={() => onEditStudent(s)}
                className="rounded-full bg-brand-dark text-white px-3.5 py-2 text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Details
              </button>
            )}
            {onAllocateClass && (
              <button
                type="button"
                onClick={() => onAllocateClass(s)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" /> Class &amp; Section
              </button>
            )}
            {onManageAdmNo && (
              <button
                type="button"
                onClick={() => onManageAdmNo(s)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                <Hash className="w-3.5 h-3.5" /> Adm No
              </button>
            )}
            {onManageStatus && (
              <button
                type="button"
                onClick={() => onManageStatus(s)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                <ShieldAlert className="w-3.5 h-3.5" /> Status
              </button>
            )}
            {onUploadDoc && (
              <button
                type="button"
                onClick={() => onUploadDoc(s)}
                className="rounded-full bg-surface-tint border border-black/10 px-3.5 py-2 text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                <FilePlus2 className="w-3.5 h-3.5" /> Upload Doc
              </button>
            )}
            {onRequestTc && (
              <button
                type="button"
                onClick={() => onRequestTc(s)}
                className="rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-900 px-3.5 py-2 text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                Request TC
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-[11px] font-bold inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print Dossier
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {DOSSIER_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors ${
                tab === t.key
                  ? 'bg-brand-dark text-white'
                  : 'bg-surface-tint text-brand-dark/70 hover:text-brand-dark'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loadingDetail && (
          <div className="font-mono text-[10px] uppercase text-brand-dark/50">
            Syncing latest MongoDB dossier metrics...
          </div>
        )}

        <div className="rounded-2xl bg-surface-tint border border-black/5 p-4 text-xs space-y-3">
          {tab === 'overview' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                  <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Admission No</div>
                  <div className="font-mono font-bold mt-0.5 text-brand-dark">{admNo}</div>
                </div>
                <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                  <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Class &amp; Roll</div>
                  <div className="font-bold mt-0.5">
                    {formatClassLabel(s.class)}-{s.section || 'A'} (#{s.rollNo || '—'})
                  </div>
                </div>
                <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                  <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Attendance</div>
                  <div className="font-mono font-bold mt-0.5">
                    {att.percentage !== null && att.percentage !== undefined ? `${att.percentage}%` : 'N/A'}
                  </div>
                </div>
                <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                  <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Fee Status</div>
                  <div className="font-bold mt-0.5">{fee.status || s.feeStatus || 'Pending'}</div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-brand-dark/50">Student Status:</span>{' '}
                  <strong className="font-mono uppercase">{s.status || 'ACTIVE'}</strong>
                </div>
                <div>
                  <span className="text-brand-dark/50">Academic Year:</span>{' '}
                  <strong className="font-mono">{s.academicYear || '2026-2027'}</strong>
                </div>
                <div>
                  <span className="text-brand-dark/50">Primary Guardian:</span>{' '}
                  <strong>{gd.name || s.parentName || 'Not recorded'}</strong>
                </div>
                <div>
                  <span className="text-brand-dark/50">Guardian Phone:</span>{' '}
                  <strong className="font-mono">{gd.phone || s.parentPhone || s.phone || 'Not recorded'}</strong>
                </div>
              </div>
            </div>
          )}

          {tab === 'personal' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><span className="text-brand-dark/50">Full Legal Name:</span> <strong>{fullName}</strong></div>
              <div><span className="text-brand-dark/50">Student ID:</span> <strong className="font-mono">{s.studentId || `STU-${admNo}`}</strong></div>
              <div><span className="text-brand-dark/50">Gender:</span> <strong className="capitalize">{s.gender || 'N/A'}</strong></div>
              <div><span className="text-brand-dark/50">DOB:</span> <strong className="font-mono">{s.dob ? String(s.dob).slice(0, 10) : 'N/A'}</strong></div>
              <div><span className="text-brand-dark/50">Blood Group:</span> <strong>{s.bloodGroup || 'Not recorded'}</strong></div>
              <div><span className="text-brand-dark/50">Mother Tongue:</span> <strong>{s.motherTongue || 'Not recorded'}</strong></div>
              <div><span className="text-brand-dark/50">Nationality:</span> <strong>{s.nationality || 'Indian'}</strong></div>
              <div><span className="text-brand-dark/50">Email:</span> <strong>{s.email || 'Not recorded'}</strong></div>
              <div className="sm:col-span-2"><span className="text-brand-dark/50">Address:</span> <strong>{s.address || 'Not recorded'}</strong></div>
              {s.supportInfo && (
                <div className="sm:col-span-2 rounded-xl bg-surface-card border border-black/10 p-2.5">
                  <span className="text-brand-dark/50">Support / Accessibility Note:</span> {s.supportInfo}
                </div>
              )}
            </div>
          )}

          {tab === 'parents' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-surface-card border border-black/10 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div><span className="text-brand-dark/50">Primary Guardian:</span> <strong>{gd.name || s.parentName || 'N/A'}</strong></div>
                <div><span className="text-brand-dark/50">Relationship:</span> <strong>{gd.relation || 'Parent'}</strong></div>
                <div><span className="text-brand-dark/50">Primary Phone:</span> <strong className="font-mono">{gd.phone || s.parentPhone || s.phone || 'N/A'}</strong></div>
                <div><span className="text-brand-dark/50">Email:</span> <strong>{gd.email || s.email || 'N/A'}</strong></div>
                <div><span className="text-brand-dark/50">KYC Verification:</span> <strong className="inline-flex items-center gap-1 text-emerald-700"><BadgeCheck className="w-3.5 h-3.5" /> {gd.isVerified !== false ? 'Verified' : 'Pending'}</strong></div>
                <div><span className="text-brand-dark/50">Portal Account:</span> <strong>{s.parentUser ? 'Linked' : 'Not Linked'}</strong></div>
              </div>
              <div className="rounded-xl bg-surface-card border border-black/10 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div><span className="text-brand-dark/50">Emergency Contact:</span> <strong>{ec.name || 'Not set'}</strong></div>
                <div><span className="text-brand-dark/50">Relation:</span> <strong>{ec.relation || '—'}</strong></div>
                <div><span className="text-brand-dark/50">Phone:</span> <strong className="font-mono">{ec.phone || '—'}</strong></div>
              </div>
            </div>
          )}

          {tab === 'admission' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><span className="text-brand-dark/50">Admission No:</span> <strong className="font-mono">{admNo}</strong></div>
              <div><span className="text-brand-dark/50">Application Ref:</span> <strong className="font-mono">{s.applicationNumber || 'Direct Intake'}</strong></div>
              <div><span className="text-brand-dark/50">Admission Date:</span> <strong className="font-mono">{s.admissionDate || (s.createdAt ? String(s.createdAt).slice(0, 10) : '—')}</strong></div>
              <div><span className="text-brand-dark/50">Entry Class:</span> <strong>{formatClassLabel(s.admissionClass || s.class)}</strong></div>
              <div><span className="text-brand-dark/50">Admission Category:</span> <strong>{s.admissionCategory || 'General Merit'}</strong></div>
              <div><span className="text-brand-dark/50">Fee Category:</span> <strong>{s.feeCategory || 'Standard Board Fee'}</strong></div>
              <div className="sm:col-span-2"><span className="text-brand-dark/50">Previous School:</span> <strong>{s.previousSchool || 'Direct Entry'}</strong></div>
            </div>
          )}

          {tab === 'enrolment' && (
            <div className="space-y-2">
              {enrolmentHistory.length === 0 ? (
                <div>
                  Enrolled in <strong>{formatClassLabel(s.class)} Section {s.section || 'A'}</strong> ({s.academicYear || '2026-2027'})
                </div>
              ) : (
                enrolmentHistory.map((h, i) => (
                  <div key={i} className="rounded-xl bg-surface-card border border-black/10 p-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold">
                        {formatClassLabel(h.class)} • Section {h.section || 'A'}
                      </div>
                      <div className="font-mono text-[10px] text-brand-dark/55">
                        AY {h.academicYear} {h.classTeacher ? `• Class Teacher: ${h.classTeacher}` : ''}
                      </div>
                    </div>
                    <span className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                      {h.finalStanding || (h.isCurrent ? 'Current Active' : 'Promoted')}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'documents' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">Uploaded Student Documents ({activeDocs.length})</span>
                {onUploadDoc && (
                  <button
                    type="button"
                    onClick={() => onUploadDoc(s)}
                    className="rounded-full bg-brand-dark text-white px-3.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" /> Upload Document
                  </button>
                )}
              </div>
              {docActionMsg && <div className="text-brand-accent font-semibold">{docActionMsg}</div>}
              {activeDocs.length === 0 ? (
                <div className="text-brand-dark/60 py-2">No uploaded verification documents on record yet.</div>
              ) : (
                activeDocs.map((d, idx) => {
                  const docId = d._id || d.id;
                  return (
                    <div key={docId || idx} className="flex flex-wrap items-center justify-between gap-2 bg-surface-card rounded-xl px-3 py-2.5 border border-black/10">
                      <div>
                        <div className="font-bold">{d.title || d.docName || d.docType || 'Document'}</div>
                        <div className="font-mono text-[10px] text-brand-dark/55">
                          {d.docType || d.category} {d.docNumber ? `• ${d.docNumber}` : ''} {d.fileName ? `• ${d.fileName}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-surface-tint border border-black/10">
                          {d.status || 'Pending Verification'}
                        </span>
                        {d.fileUrl && (
                          <a
                            href={d.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full bg-surface-tint border border-black/10 px-2.5 py-1 text-[10px] font-bold"
                          >
                            View
                          </a>
                        )}
                        {docId && d.status !== 'Verified' && (
                          <button
                            type="button"
                            onClick={() => handleDocStatus(docId, 'Verified')}
                            className="rounded-full bg-emerald-600 text-white px-2.5 py-1 text-[10px] font-bold inline-flex items-center gap-1"
                          >
                            <UserCheck className="w-3 h-3" /> Verify
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'attendance' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Working Days</div>
                <div className="font-mono font-bold text-base mt-0.5">{att.totalWorkingDays ?? 0}</div>
              </div>
              <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Present</div>
                <div className="font-mono font-bold text-base mt-0.5">{att.presentDays ?? 0}</div>
              </div>
              <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Absent</div>
                <div className="font-mono font-bold text-base mt-0.5">{att.absent ?? 0}</div>
              </div>
              <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Attendance %</div>
                <div className="font-mono font-bold text-base mt-0.5">
                  {att.percentage !== null && att.percentage !== undefined ? `${att.percentage}%` : 'N/A'}
                </div>
              </div>
            </div>
          )}

          {tab === 'performance' && (
            <div className="space-y-1.5">
              <div>Cumulative GPA: <strong className="font-mono">{acad.gpa !== null && acad.gpa !== undefined ? `${acad.gpa} / 10.0` : 'N/A'}</strong></div>
              <div>Evaluated Exams: <strong className="font-mono">{acad.examsCount ?? 0}</strong></div>
              <div className="text-brand-dark/60">Linked to Examinations &amp; Marks ledger for {formatClassLabel(s.class)}.</div>
            </div>
          )}

          {tab === 'results' && (
            <div className="space-y-2">
              {(!examResults.exams || examResults.exams.length === 0) ? (
                <div className="text-brand-dark/60">No exam results recorded yet.</div>
              ) : (
                examResults.exams.map((ex, i) => (
                  <div key={ex.examId || i} className="rounded-xl bg-surface-card border border-black/10 p-3 flex flex-wrap justify-between gap-2">
                    <div>
                      <div className="font-bold">{ex.examName}</div>
                      <div className="font-mono text-[10px] text-brand-dark/55">
                        AY {ex.academicYear} • {ex.approvalStatus}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-bold">{ex.hasMarks ? `${ex.percentage}% (${ex.standing})` : 'Marks Pending'}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'fees' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Total Fee</div>
                <div className="font-mono font-bold mt-0.5">{formatCurrencyInr(fee.totalPayable ?? 0)}</div>
              </div>
              <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Paid</div>
                <div className="font-mono font-bold mt-0.5">{formatCurrencyInr(fee.totalPaid ?? 0)}</div>
              </div>
              <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Due Balance</div>
                <div className="font-mono font-bold mt-0.5">{formatCurrencyInr(fee.outstandingBalance ?? 0)}</div>
              </div>
              <div className="rounded-xl bg-surface-card border border-black/10 p-3">
                <div className="font-mono text-[9.5px] uppercase text-brand-dark/50">Status</div>
                <div className="font-bold mt-0.5">{fee.status || s.feeStatus || 'Pending'}</div>
              </div>
            </div>
          )}

          {tab === 'transport' && (
            <div className="space-y-1.5">
              <div>Transport Allocated: <strong>{tr.isAssigned ? tr.route : 'Self Commute / Not Assigned'}</strong></div>
              {tr.busNumber && <div>Bus No: <strong className="font-mono">{tr.busNumber}</strong></div>}
              {tr.pickupStop && <div>Pickup Stop: <strong>{tr.pickupStop}</strong></div>}
            </div>
          )}

          {tab === 'discipline' && (
            <div className="space-y-1.5">
              <div>Conduct Record: <strong>Clean Disciplinary Standing</strong></div>
              <div>Current Status: <strong className="font-mono uppercase">{s.status || 'ACTIVE'}</strong></div>
            </div>
          )}

          {tab === 'communication' && (
            <div className="space-y-2">
              <div>Parent Notification Phone: <strong className="font-mono">{gd.phone || s.parentPhone || s.phone || 'Not recorded'}</strong></div>
              <div className="text-brand-dark/60">
                SMS Logs: {(comm.dispatches || []).length} • PTM Records: {(comm.ptmRecords || []).length}
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="space-y-3">
              <div className="font-bold">Transfer Certificate (TC) Request</div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={tcReason}
                  onChange={(e) => setTcReason(e.target.value)}
                  placeholder="Reason for Transfer Certificate"
                  className="flex-1 min-w-0 rounded-full bg-surface-card border border-black/10 px-4 py-2 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={handleQuickTcSubmit}
                  className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold shrink-0"
                >
                  Submit TC Request
                </button>
                <a
                  href={`/tc?studentId=${s._id || ''}`}
                  className="rounded-full bg-surface-card border border-black/10 px-4 py-2 text-xs font-bold text-center shrink-0"
                >
                  Open Printable TC
                </a>
              </div>
              {tcNotice && <div className="text-brand-accent font-semibold">{tcNotice}</div>}
              {s.tcNumber && (
                <div className="font-mono text-[11px]">
                  Issued TC Number: <strong>{s.tcNumber}</strong>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </BottomSheetModal>
  );
}
