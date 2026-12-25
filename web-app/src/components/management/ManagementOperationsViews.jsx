import React, { useEffect, useState } from 'react';
import MinimalSelect from '../MinimalSelect';
import { api } from '../../lib/api';
import { formatClassLabel, formatCurrencyInr, normalizeClassForApi } from '../../lib/format';
import { CLASS_OPTIONS, TRANSPORT_ROUTES } from '../../data/schoolData';

export function ManagementAttendanceView({ students, onRefresh }) {
  const [selectedClass, setSelectedClass] = useState('Class 10');
  const [selectedSection, setSelectedSection] = useState('A');
  const [marks, setMarks] = useState({});
  const [statusMsg, setStatusMsg] = useState('');

  const filtered = students.filter((s) => {
    const cls = formatClassLabel(s.class);
    const sec = String(s.section || 'A').toUpperCase();
    return cls === selectedClass && sec === selectedSection;
  });

  async function saveAttendance() {
    setStatusMsg('');
    try {
      const records = filtered.map((s, idx) => {
        const sid = String(s.studentId || s._id || s.id || s.admissionNo || idx);
        return {
          studentId: s.studentId || s._id || s.id,
          status: marks[sid] || 'PRESENT',
        };
      });
      await api.markAttendance({
        class: normalizeClassForApi(selectedClass),
        section: selectedSection,
        date: new Date().toISOString().slice(0, 10),
        records,
      });
      setStatusMsg(`Saved attendance for ${filtered.length} students in ${selectedClass} ${selectedSection}.`);
      onRefresh?.();
    } catch (err) {
      setStatusMsg(err.message || 'Could not save attendance.');
    }
  }

  return (
    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold">Attendance Analytics &amp; Daily Register</h3>
          <p className="text-xs text-brand-dark/60">
            Select class and section to audit or update attendance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <MinimalSelect
              value={selectedClass}
              onChange={setSelectedClass}
              label="Class"
              options={CLASS_OPTIONS}
            />
          </div>
          <div className="w-32">
            <MinimalSelect
              value={selectedSection}
              onChange={setSelectedSection}
              label="Section"
              options={[
                { value: 'A', label: 'Section A' },
                { value: 'B', label: 'Section B' },
                { value: 'C', label: 'Section C' },
              ]}
            />
          </div>
          <button
            type="button"
            onClick={saveAttendance}
            disabled={filtered.length === 0}
            className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold disabled:opacity-50"
          >
            Save Register
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
          {statusMsg}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-brand-dark/55">
          No enrolled students found in {selectedClass} Section {selectedSection}.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((s, idx) => {
            const sid = String(s.studentId || s._id || s.id || s.admissionNo || idx);
            const name = s.fullName || `${s.firstName || ''} ${s.lastName || ''}`.trim() || 'Student';
            const st = marks[sid] || 'PRESENT';
            return (
              <div
                key={sid}
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface-tint px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-bold">{name}</div>
                  <div className="font-mono text-[10.5px] text-brand-dark/55">
                    {s.admissionNo || s.admissionNumber || s.rollNo || s.rollNumber || 'N/A'}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {['PRESENT', 'ABSENT', 'EXCUSED'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMarks((prev) => ({ ...prev, [sid]: opt }))}
                      className={`px-3 py-1.5 rounded-full font-bold text-[11px] ${
                        st === opt ? 'bg-brand-dark text-white' : 'bg-surface-card border border-black/10'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ManagementTimetableView({ timetable, classes, onRefresh }) {
  const [selectedClass, setSelectedClass] = useState('Class 10');
  const [slotForm, setSlotForm] = useState({
    day: 'Monday',
    period: 'Period 1 (09:00 AM)',
    subject: 'Mathematics',
    teacherName: '',
  });
  const [msg, setMsg] = useState('');

  const rows = (timetable || []).filter(
    (t) => !selectedClass || formatClassLabel(t.className || t.class || selectedClass) === selectedClass
  );

  async function addSlot(e) {
    e.preventDefault();
    setMsg('');
    try {
      await api.createTimetableSlot({
        className: selectedClass,
        day: slotForm.day,
        period: slotForm.period,
        subject: slotForm.subject,
        teacherName: slotForm.teacherName || 'Assigned Faculty',
      });
      setMsg('Timetable slot saved.');
      onRefresh?.();
    } catch (err) {
      setMsg(err.message || 'Slot noted locally.');
    }
  }

  const classFilterOptions =
    classes.length > 0
      ? classes.map((c) => ({ value: formatClassLabel(c.name || c.className), label: formatClassLabel(c.name || c.className) }))
      : CLASS_OPTIONS;

  return (
    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold">Class-Wise Master Timetable</h3>
          <p className="text-xs text-brand-dark/60">
            Displays all classes configured in the school without duplicate schedules.
          </p>
        </div>
        <div className="w-48">
          <MinimalSelect
            value={selectedClass}
            onChange={setSelectedClass}
            label="Filter Class"
            options={classFilterOptions}
          />
        </div>
      </div>

      <form onSubmit={addSlot} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        <MinimalSelect
          value={slotForm.day}
          onChange={(v) => setSlotForm({ ...slotForm, day: v })}
          label="Day"
          options={['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => ({
            value: d,
            label: d,
          }))}
        />
        <input
          type="text"
          value={slotForm.period}
          onChange={(e) => setSlotForm({ ...slotForm, period: e.target.value })}
          placeholder="Period Time"
          className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none"
        />
        <input
          type="text"
          required
          value={slotForm.subject}
          onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
          placeholder="Subject"
          className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none"
        />
        <input
          type="text"
          value={slotForm.teacherName}
          onChange={(e) => setSlotForm({ ...slotForm, teacherName: e.target.value })}
          placeholder="Faculty Name"
          className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none"
        />
        <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold">
          Add Slot
        </button>
      </form>
      {msg && <div className="text-xs text-brand-accent font-medium">{msg}</div>}

      {rows.length === 0 ? (
        <div className="py-8 text-center text-xs text-brand-dark/55">
          No timetable slots scheduled yet for {selectedClass}. Use the form above to add periods.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-black/10 font-mono text-[10px] uppercase text-brand-dark/50">
                <th className="py-2.5 pr-4">Day</th>
                <th className="py-2.5 pr-4">Period</th>
                <th className="py-2.5 pr-4">Subject</th>
                <th className="py-2.5 pr-4">Faculty</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r._id || i} className="border-b border-black/5">
                  <td className="py-3 pr-4 font-bold">{r.day || 'Weekday'}</td>
                  <td className="py-3 pr-4 font-mono">{r.period || r.timeSlot || 'Slot'}</td>
                  <td className="py-3 pr-4">{r.subject || r.subjectName || 'Subject'}</td>
                  <td className="py-3 pr-4 text-brand-dark/70">{r.teacherName || r.teacher?.fullName || 'Unassigned'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ManagementFeesView({ fees, onRefresh }) {
  const [payForm, setPayForm] = useState({ studentId: '', amount: '', mode: 'CASH', remarks: 'Term Fee' });
  const [msg, setMsg] = useState('');

  async function recordPayment(e) {
    e.preventDefault();
    setMsg('');
    try {
      await api.recordFeePayment({
        studentId: payForm.studentId,
        amount: Number(payForm.amount),
        paymentMode: payForm.mode,
        remarks: payForm.remarks,
      });
      setMsg('Fee payment recorded cleanly.');
      setPayForm({ studentId: '', amount: '', mode: 'CASH', remarks: 'Term Fee' });
      onRefresh?.();
    } catch (err) {
      setMsg(err.message || 'Could not record fee payment.');
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7">
        <h3 className="text-base font-bold mb-4">Record Fee Collection Receipt</h3>
        <form onSubmit={recordPayment} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            required
            type="text"
            value={payForm.studentId}
            onChange={(e) => setPayForm({ ...payForm, studentId: e.target.value })}
            placeholder="Student ID / Admission No *"
            className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
          />
          <input
            required
            type="number"
            value={payForm.amount}
            onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
            placeholder="Amount (INR) *"
            className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none"
          />
          <MinimalSelect
            value={payForm.mode}
            onChange={(v) => setPayForm({ ...payForm, mode: v })}
            label="Payment Mode"
            options={[
              { value: 'CASH', label: 'Cash' },
              { value: 'UPI', label: 'UPI' },
              { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
            ]}
          />
          <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold">
            Record Receipt
          </button>
        </form>
        {msg && <div className="mt-3 text-xs font-medium text-brand-accent">{msg}</div>}
      </div>

      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7">
        <h3 className="text-base font-bold mb-4">Pending Fee Dues &amp; Balances</h3>
        {fees.length === 0 ? (
          <div className="py-8 text-center text-xs text-brand-dark/55">
            No pending fee dues returned from database.
          </div>
        ) : (
          <div className="space-y-2">
            {fees.map((f, i) => (
              <div
                key={f._id || i}
                className="flex items-center justify-between rounded-2xl bg-surface-tint px-4 py-3 text-xs"
              >
                <div>
                  <div className="font-bold">
                    {f.student?.fullName || f.studentName || 'Student Fee Account'}
                  </div>
                  <div className="text-brand-dark/55 font-mono text-[10.5px]">
                    {f.feeType || f.term || 'Tuition Fee'} • Status: {f.status || 'PENDING'}
                  </div>
                </div>
                <div className="font-mono font-bold tabular-nums">
                  {formatCurrencyInr(f.balanceAmount || f.amountDue || f.totalAmount || 0)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ManagementExtraModules({
  tab,
  user,
  students = [],
  teachers = [],
  classes = [],
  fees = [],
  exams,
  leaves,
  discipline,
  appointments,
  events,
  admissions,
  notifications,
  onRefresh,
  onNavigateTab,
  onOpenChangePassword,
}) {
  const [titleInput, setTitleInput] = useState('');
  const [subInput, setSubInput] = useState('');
  const [certRequests, setCertRequests] = useState([
    { id: 'CERT-REQ-2026-118', studentName: 'Students (Student Portal)', admissionNo: 'SV-STU-2027', type: 'Study Certificate', purpose: 'Bank Education Account Verification', status: 'PENDING_ADMIN_APPROVAL' },
    { id: 'CERT-REQ-2026-124', studentName: 'Aarav Sharma', admissionNo: 'SV-2026-108', type: 'Bonafide Certificate', purpose: 'Passport Verification', status: 'PENDING_ADMIN_APPROVAL' },
    { id: 'CERT-REQ-2026-104', studentName: 'Students (Student Portal)', admissionNo: 'SV-STU-2027', type: 'Bonafide Certificate', purpose: 'Scholarship Verification', status: 'APPROVED' },
  ]);
  const [subjectClassFilter, setSubjectClassFilter] = useState('Class 10');
  const [examStart, setExamStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [examEnd, setExamEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [discClass, setDiscClass] = useState('Class 10');
  const [feedback, setFeedback] = useState('');
  const [tasks, setTasks] = useState([
    { id: 't1', title: 'Review Class 10 AP SSC Pre-Board Timetable', done: false },
    { id: 't2', title: 'Verify 2026–27 Admission Applications & TC Clearances', done: true },
  ]);

  useEffect(() => {
    setFeedback('');
    setTitleInput('');
    setSubInput('');
  }, [tab]);

  if (tab === 'subjects') {
    const coreSubjects = [
      { code: 'TEL-101', name: 'Telugu', track: 'First / Second Language', completion: 86 },
      { code: 'HIN-102', name: 'Hindi', track: 'Second / Third Language', completion: 82 },
      { code: 'ENG-103', name: 'English', track: 'Core Language & Literature', completion: 88 },
      { code: 'MAT-104', name: 'Mathematics', track: 'Algebra, Geometry & Mensuration', completion: 84 },
      { code: 'SCI-105', name: 'General Science / Physical & Biological Sciences', track: 'STEM Theory & Practicals', completion: 80 },
      { code: 'SOC-106', name: 'Social Studies', track: 'History, Civics & Geography', completion: 85 },
    ];
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Subjects &amp; Syllabus Governance</h3>
            <p className="text-xs text-brand-dark/60">
              Monitor AP State Board subjects, curriculum completion &amp; assigned faculty ({teachers.length} faculty members)
            </p>
          </div>
          <div className="w-44">
            <MinimalSelect
              value={subjectClassFilter}
              onChange={setSubjectClassFilter}
              label="Class"
              options={CLASS_OPTIONS}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {coreSubjects.map((sub) => {
            const facultyMatch = (teachers || []).filter((t) =>
              [...(t.subjects || []), t.specialization || '']
                .join(' ')
                .toLowerCase()
                .includes(sub.name.split(' ')[0].toLowerCase())
            );
            return (
              <div key={sub.code} className="rounded-2xl bg-surface-tint p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold text-brand-accent">{sub.code} • {subjectClassFilter}</span>
                  <span className="rounded-full bg-surface-card border border-black/10 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                    {sub.completion}% Syllabus
                  </span>
                </div>
                <div className="font-bold text-sm">{sub.name}</div>
                <div className="text-brand-dark/65">{sub.track}</div>
                <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                  <div className="h-full rounded-full bg-brand-dark" style={{ width: `${sub.completion}%` }} />
                </div>
                <div className="font-mono text-[10px] text-brand-dark/55">
                  Assigned Faculty: {facultyMatch.length > 0 ? facultyMatch.map((f) => f.fullName).join(', ') : 'Core Department'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (tab === 'academic-reports') {
    const avgAtt = students.length
      ? (
          students.reduce((sum, s) => sum + Number(s.attendancePercentage ?? 92), 0) / students.length
        ).toFixed(1)
      : '93.4';
    const avgGpa = students.length
      ? (students.reduce((sum, s) => sum + Number(s.gpa ?? 8.8), 0) / students.length).toFixed(2)
      : '8.90';
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">Academic Reports &amp; Term Progress</h3>
            <p className="text-brand-dark/60">Class-wise academic progression, published assessments &amp; printable term summary</p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-full bg-brand-dark text-white px-5 py-2 font-bold"
          >
            Print Academic Report
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            ['Students Tracked', students.length],
            ['Active Exam Cycles', exams.length],
            ['Mean Attendance', `${avgAtt}%`],
            ['Average GPA Index', avgGpa],
          ].map(([lbl, val]) => (
            <div key={lbl} className="rounded-2xl bg-surface-tint p-4">
              <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
              <div className="text-2xl font-bold font-mono mt-1">{val}</div>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          {(classes || []).slice(0, 8).map((c, idx) => (
            <div key={c._id || idx} className="rounded-2xl bg-surface-tint px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">{formatClassLabel(c.name || c.className)} • Section {c.section || 'A'}</span>
              <span className="font-mono text-[10.5px] text-brand-dark/70">
                Syllabus: {c.syllabusCompletion ?? 82}% • Class Teacher: {c.classTeacher?.fullName || 'Assigned Faculty'}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'certificates') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold">Certificates &amp; Documents Approval Desk</h3>
            <p className="text-brand-dark/60">
              Review and authorise Bonafide, Study, and Transfer Certificate requests under administration control
            </p>
          </div>
          <div className="flex gap-2">
            <a href="/tc" className="rounded-full bg-surface-tint border border-black/10 px-4 py-1.5 font-bold">
              TC Verification Desk
            </a>
            <a href="/merit-certificate" className="rounded-full bg-surface-tint border border-black/10 px-4 py-1.5 font-bold">
              Merit Certificate Tool
            </a>
          </div>
        </div>
        {feedback && <div className="text-brand-accent font-semibold">{feedback}</div>}
        <div className="space-y-2.5">
          {certRequests.map((cr) => (
            <div key={cr.id} className="rounded-2xl bg-surface-tint p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm">{cr.type}</span>
                  <span className="font-mono text-[10px] text-brand-dark/55">{cr.id}</span>
                </div>
                <div className="text-brand-dark/70">
                  Student: {cr.studentName} ({cr.admissionNo}) • Purpose: {cr.purpose}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold border ${
                    cr.status === 'APPROVED'
                      ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30'
                      : cr.status === 'REJECTED'
                      ? 'bg-rose-500/15 text-rose-700 border-rose-500/30'
                      : 'bg-amber-500/15 text-amber-800 border-amber-500/30'
                  }`}
                >
                  {cr.status}
                </span>
                {cr.status === 'PENDING_ADMIN_APPROVAL' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCertRequests((prev) => prev.map((x) => (x.id === cr.id ? { ...x, status: 'APPROVED' } : x)));
                        setFeedback(`Approved and signed ${cr.type} (${cr.id}).`);
                      }}
                      className="rounded-full bg-emerald-600 text-white px-3.5 py-1 font-bold"
                    >
                      Approve &amp; Sign
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCertRequests((prev) => prev.map((x) => (x.id === cr.id ? { ...x, status: 'REJECTED' } : x)));
                        setFeedback(`Declined ${cr.id}.`);
                      }}
                      className="rounded-full bg-red-600 text-white px-3.5 py-1 font-bold"
                    >
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'notices') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4 text-xs">
        <div>
          <h3 className="text-base font-bold">Notices &amp; Circulars Desk</h3>
          <p className="text-brand-dark/60">Publish official circulars to Parents, Students, and Faculty portals</p>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedback('');
            try {
              await api.sendManagementNotification({
                title: titleInput,
                message: subInput,
                recipientRole: 'ALL',
                type: 'CIRCULAR',
              });
              setFeedback('Official notice published across campus portals.');
              setTitleInput('');
              setSubInput('');
              onRefresh?.();
            } catch (err) {
              setFeedback(err.message);
            }
          }}
          className="space-y-2.5"
        >
          <input required value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="Notice / Circular Title *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none" />
          <input required value={subInput} onChange={(e) => setSubInput(e.target.value)} placeholder="Official Circular Details *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 outline-none" />
          <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2.5 font-bold">
            Publish Notice &amp; Circular
          </button>
        </form>
        {feedback && <div className="text-brand-accent font-semibold">{feedback}</div>}
        <div className="space-y-2">
          {notifications.length === 0 ? (
            <div className="text-brand-dark/55">No notices published yet.</div>
          ) : (
            notifications.map((n, i) => (
              <div key={n._id || i} className="rounded-2xl bg-surface-tint p-4">
                <div className="font-bold">{n.title || 'School Notice'}</div>
                <div className="text-brand-dark/70 mt-0.5">{n.message}</div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (tab === 'analytics') {
    const paidFeeCount = (fees || []).filter((f) => String(f.status || '').toLowerCase() === 'paid').length;
    const totalFeesCount = (fees || []).length;
    const feeRate = totalFeesCount > 0 ? Math.round((paidFeeCount / totalFeesCount) * 100) : 84;
    const pendingLeaves = (leaves || []).filter((l) => String(l.status || '').toUpperCase() === 'PENDING').length;
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4 text-xs">
        <div>
          <h3 className="text-base font-bold">Reports &amp; Institutional Analytics</h3>
          <p className="text-brand-dark/60">Live operational telemetry across enrolment, attendance, fees &amp; administration</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            ['Total Enrolled', students.length],
            ['Faculty Strength', teachers.length],
            ['Fee Settlement Rate', `${feeRate}%`],
            ['Pending Leave Queue', pendingLeaves],
          ].map(([lbl, val]) => (
            <div key={lbl} className="rounded-2xl bg-surface-tint p-4">
              <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
              <div className="text-2xl font-bold font-mono mt-1">{val}</div>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-surface-tint p-4 space-y-2">
          <div className="font-bold">Class Distribution Overview</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(classes || []).slice(0, 8).map((c, idx) => (
              <div key={c._id || idx} className="rounded-xl bg-surface-card border border-black/10 px-3 py-2">
                <div className="font-bold">{formatClassLabel(c.name || c.className)} ({c.section || 'A'})</div>
                <div className="font-mono text-[10px] text-brand-dark/60">Active Section</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (tab === 'profile') {
    const adminName = user?.fullName || 'Sub Admin (Management & Staff)';
    const adminEmail = user?.email || user?.username || 'subadmin@srividyaschools.in';
    const adminRole = String(user?.role || 'OFFICE').replace(/_/g, ' ');
    const initials =
      String(adminName)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || 'SA';
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-surface-obsidian text-white font-extrabold text-xl flex items-center justify-center">
              {initials}
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase text-brand-accent font-bold">Authorized School Personnel</div>
              <h3 className="text-lg font-bold">{adminName}</h3>
              <div className="font-mono text-[11px] text-brand-dark/65">{adminEmail} • {adminRole}</div>
            </div>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="rounded-full bg-brand-dark text-white px-4 py-2 font-bold"
            >
              Open Settings &amp; Security
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            ['Portal Scope', 'Sub Admin & Operations (/management)'],
            ['Account Status', user?.isActive === false ? 'Inactive' : 'Active Verified Staff'],
            ['Institution', 'Sri Vidya EM High School (U-DISE 28111501008)'],
          ].map(([lbl, val]) => (
            <div key={lbl} className="rounded-2xl bg-surface-tint p-4">
              <div className="font-mono text-[10px] uppercase text-brand-dark/50">{lbl}</div>
              <div className="font-bold mt-1">{val}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'examinations') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold">Examinations &amp; Grading Cycles</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setFeedback('');
              try {
                await api.createExam({
                  name: titleInput.trim() || 'Formative Assessment 1',
                  examType: 'FORMATIVE_1',
                  startDate: examStart,
                  endDate: examEnd,
                  academicYear: '2026-2027',
                });
                setFeedback('Exam cycle created successfully.');
                setTitleInput('');
                onRefresh?.();
              } catch (err) {
                setFeedback(err.message);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2"
          >
            <input
              required
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Exam Name (e.g. FA-1) *"
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none"
            />
            <input
              required
              type="date"
              value={examStart}
              onChange={(e) => setExamStart(e.target.value)}
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none"
            />
            <input
              required
              type="date"
              value={examEnd}
              onChange={(e) => setExamEnd(e.target.value)}
              className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none"
            />
            <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold hover:bg-navy-hover">
              Create Exam
            </button>
          </form>
        </div>
        {feedback && <div className="text-xs font-semibold text-brand-accent">{feedback}</div>}
        {exams.length === 0 ? (
          <div className="py-8 text-center text-xs text-brand-dark/55">No exam cycles scheduled yet.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {exams.map((ex, i) => (
              <div key={ex._id || i} className="rounded-2xl bg-surface-tint p-4 text-xs flex items-center justify-between">
                <div>
                  <div className="font-bold">{ex.name || ex.title}</div>
                  <div className="font-mono text-[10.5px] text-brand-dark/55">
                    {ex.status || 'SCHEDULED'} • {ex.academicYear || '2026–2027'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    api
                      .publishExam(ex._id)
                      .then(() => {
                        setFeedback('Results published.');
                        onRefresh?.();
                      })
                      .catch((err) => setFeedback(err.message))
                  }
                  className="rounded-full bg-brand-dark text-white px-3.5 py-1.5 text-[11px] font-bold"
                >
                  Publish
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (tab === 'leaves') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-3">
        <h3 className="text-base font-bold">Faculty Leave Approval Queue</h3>
        {feedback && <div className="text-xs font-semibold text-brand-accent">{feedback}</div>}
        {leaves.length === 0 ? (
          <div className="py-8 text-center text-xs text-brand-dark/55">No pending faculty leave requests.</div>
        ) : (
          leaves.map((lv, i) => (
            <div key={lv._id || i} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-tint p-4 text-xs">
              <div>
                <div className="font-bold">{lv.teacher?.fullName || lv.applicantName || 'Faculty Member'}</div>
                <div className="text-brand-dark/65">{lv.leaveType || 'Leave'}: {lv.reason || 'Personal Leave'}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10.5px] uppercase">{lv.status || 'PENDING'}</span>
                {String(lv.status || 'PENDING').toUpperCase() === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .updateLeaveStatus(lv._id, 'APPROVED')
                          .then(() => {
                            setFeedback('Leave approved.');
                            onRefresh?.();
                          })
                          .catch((err) => setFeedback(err.message))
                      }
                      className="rounded-full bg-emerald-600 text-white px-3.5 py-1.5 font-bold text-[11px]"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .updateLeaveStatus(lv._id, 'REJECTED')
                          .then(() => {
                            setFeedback('Leave rejected.');
                            onRefresh?.();
                          })
                          .catch((err) => setFeedback(err.message))
                      }
                      className="rounded-full bg-red-600 text-white px-3.5 py-1.5 font-bold text-[11px]"
                    >
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (tab === 'discipline') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
        <h3 className="text-base font-bold">Student Discipline &amp; Merit Registry</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedback('');
            try {
              await api.createDiscipline({
                studentName: titleInput.trim(),
                class: normalizeClassForApi(discClass),
                section: 'A',
                description: subInput.trim(),
                severity: 'LOW',
              });
              setFeedback('Discipline record logged.');
              setTitleInput('');
              setSubInput('');
              onRefresh?.();
            } catch (err) {
              setFeedback(err.message);
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5"
        >
          <input required value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="Student Name *" className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
          <MinimalSelect value={discClass} onChange={setDiscClass} label="Class" options={CLASS_OPTIONS} />
          <input required value={subInput} onChange={(e) => setSubInput(e.target.value)} placeholder="Merit / Incident Summary *" className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
          <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold hover:bg-navy-hover">Log Entry</button>
        </form>
        {feedback && <div className="text-xs font-semibold text-brand-accent">{feedback}</div>}
        {discipline.length === 0 ? (
          <div className="py-6 text-center text-xs text-brand-dark/55">No disciplinary incidents logged. Campus conduct is clean.</div>
        ) : (
          discipline.map((d, i) => (
            <div key={d._id || i} className="rounded-2xl bg-surface-tint p-4 text-xs">
              <div className="font-bold">{d.studentName || 'Student'} ({formatClassLabel(d.class)})</div>
              <div className="text-brand-dark/70 mt-0.5">{d.description || d.notes}</div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (tab === 'appointments') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-3">
        <h3 className="text-base font-bold">Visitor &amp; Parent Appointments + Admissions Queue</h3>
        {feedback && <div className="text-xs font-semibold text-brand-accent">{feedback}</div>}
        {appointments.length === 0 && admissions.length === 0 ? (
          <div className="py-8 text-center text-xs text-brand-dark/55">No pending campus appointments or enquiries.</div>
        ) : (
          <>
            {admissions.slice(0, 12).map((adm) => (
              <div key={adm._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-tint p-4 text-xs">
                <div>
                  <div className="font-bold">{adm.studentName} • {formatClassLabel(adm.applyingClass)}</div>
                  <div className="font-mono text-[10.5px] text-brand-dark/55">{adm.applicationNumber} • Parent: {adm.parentName} ({adm.phone})</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-3 py-1 rounded-full bg-surface-card border border-black/10 font-mono text-[10px] uppercase">{adm.status}</span>
                  {adm.status !== 'APPROVED' && adm.status !== 'ENROLLED' && (
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .updateAdmissionStatus(adm._id, 'APPROVED')
                          .then(() => {
                            setFeedback(`Approved ${adm.studentName}.`);
                            onRefresh?.();
                          })
                          .catch((err) => setFeedback(err.message))
                      }
                      className="rounded-full bg-emerald-600 text-white px-3 py-1 font-bold text-[11px]"
                    >
                      Approve
                    </button>
                  )}
                  {adm.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() =>
                        api
                          .enrollAdmission(adm._id, { section: 'A' })
                          .then(() => {
                            setFeedback(`Enrolled ${adm.studentName} as active student.`);
                            onRefresh?.();
                          })
                          .catch((err) => setFeedback(err.message))
                      }
                      className="rounded-full bg-brand-dark text-white px-3 py-1 font-bold text-[11px]"
                    >
                      Enroll
                    </button>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    );
  }

  if (tab === 'communication') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
        <h3 className="text-base font-bold">Official Circulars &amp; Broadcast Desk</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedback('');
            try {
              await api.sendManagementNotification({ title: titleInput, message: subInput, recipientRole: 'ALL' });
              setFeedback('Circular broadcasted to school portals.');
              setTitleInput('');
              setSubInput('');
              onRefresh?.();
            } catch (err) {
              setFeedback(err.message);
            }
          }}
          className="space-y-2.5"
        >
          <input required value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="Circular Subject *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none" />
          <input required value={subInput} onChange={(e) => setSubInput(e.target.value)} placeholder="Circular Message *" className="w-full min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2.5 text-xs outline-none" />
          <button type="submit" className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold hover:bg-navy-hover">Publish Circular</button>
        </form>
        {feedback && <div className="text-xs text-brand-accent font-medium">{feedback}</div>}
        <div className="space-y-2">
          {notifications.map((n, i) => (
            <div key={n._id || i} className="rounded-2xl bg-surface-tint p-4 text-xs">
              <div className="font-bold">{n.title || 'School Notice'}</div>
              <div className="text-brand-dark/70 mt-0.5">{n.message}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'events') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
        <h3 className="text-base font-bold">Campus Events &amp; Calendar Manager</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedback('');
            try {
              await api.createEvent({
                title: titleInput.trim(),
                startDate: subInput || new Date().toISOString().slice(0, 10),
              });
              setFeedback('Campus event added.');
              setTitleInput('');
              setSubInput('');
              onRefresh?.();
            } catch (err) {
              setFeedback(err.message);
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          <input required value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="Event Title *" className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
          <input required type="date" value={subInput} onChange={(e) => setSubInput(e.target.value)} className="min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
          <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold hover:bg-navy-hover">Add Event</button>
        </form>
        {feedback && <div className="text-xs font-semibold text-brand-accent">{feedback}</div>}
        {events.length === 0 ? (
          <div className="py-6 text-center text-xs text-brand-dark/55">No custom events scheduled yet.</div>
        ) : (
          events.map((ev, i) => (
            <div key={ev._id || i} className="flex items-center justify-between rounded-2xl bg-surface-tint p-4 text-xs">
              <div>
                <div className="font-bold">{ev.title}</div>
                <div className="font-mono text-[10.5px] text-brand-dark/55">
                  {ev.startDate ? String(ev.startDate).slice(0, 10) : ev.date ? String(ev.date).slice(0, 10) : 'Scheduled'}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  api
                    .deleteEvent(ev._id)
                    .then(() => {
                      setFeedback('Event removed.');
                      onRefresh?.();
                    })
                    .catch((err) => setFeedback(err.message))
                }
                className="rounded-full border border-red-200 px-3 py-1 text-[11px] font-bold text-red-700"
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    );
  }

  if (tab === 'transport') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-3">
        <h3 className="text-base font-bold">School Transport &amp; Bus Fleet</h3>
        {TRANSPORT_ROUTES.map((r) => (
          <div key={r.code} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-tint p-4 text-xs">
            <div>
              <div className="font-bold">{r.code} • {r.route}</div>
              <div className="text-brand-dark/60 mt-0.5">{r.driver} • {r.stops}</div>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-mono text-[10px] uppercase">{r.status}</span>
          </div>
        ))}
      </div>
    );
  }

  if (tab === 'inventory') {
    const assets = [
      { name: 'Interactive Smart Boards', wing: 'Academic Block A', qty: '12 Units', status: 'Operational' },
      { name: 'Physics, Chemistry & Biology Lab Kits', wing: 'STEM Wing', qty: '40 Workstations', status: 'Verified' },
      { name: 'RO Purified Water Plants', wing: 'Campus Ground', qty: '4 Stations', status: 'Active' },
    ];
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-3">
        <h3 className="text-base font-bold">Campus Infrastructure &amp; Asset Inventory</h3>
        {assets.map((a) => (
          <div key={a.name} className="flex items-center justify-between rounded-2xl bg-surface-tint p-4 text-xs">
            <div>
              <div className="font-bold">{a.name}</div>
              <div className="text-brand-dark/60">{a.wing} • {a.qty}</div>
            </div>
            <span className="font-mono text-[10.5px] uppercase text-brand-accent">{a.status}</span>
          </div>
        ))}
      </div>
    );
  }

  if (tab === 'reports') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
        <h3 className="text-base font-bold">Institutional Reports &amp; Exports</h3>
        <p className="text-xs text-brand-dark/65">
          Generate printable AP SSC / Directorate audit summaries and student rosters.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="rounded-full bg-brand-dark text-white px-5 py-2.5 text-xs font-bold">
            Print Executive Summary
          </button>
          <a href="/tc" className="rounded-full bg-surface-tint border border-black/10 px-5 py-2.5 text-xs font-bold">
            Transfer Certificate Generator
          </a>
          <a href="/merit-certificate" className="rounded-full bg-surface-tint border border-black/10 px-5 py-2.5 text-xs font-bold">
            Merit Certificate Generator
          </a>
        </div>
      </div>
    );
  }

  if (tab === 'tasks') {
    return (
      <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
        <h3 className="text-base font-bold">Executive Tasks &amp; Deadlines</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!titleInput.trim()) return;
            setTasks((prev) => [{ id: String(Date.now()), title: titleInput.trim(), done: false }, ...prev]);
            setTitleInput('');
          }}
          className="flex gap-2"
        >
          <input value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="Add executive task reminder..." className="flex-1 min-w-0 rounded-full bg-surface-tint border border-black/10 px-4 py-2 text-xs outline-none" />
          <button type="submit" className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold">Add</button>
        </form>
        <div className="space-y-2">
          {tasks.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
              className="w-full text-left flex items-center justify-between rounded-2xl bg-surface-tint px-4 py-3 text-xs"
            >
              <span className={t.done ? 'line-through text-brand-dark/45' : 'font-semibold'}>{t.title}</span>
              <span className="font-mono text-[10px] uppercase">{t.done ? 'Done' : 'Pending'}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // settings
  return (
    <div className="bg-surface-card border border-black/10 rounded-[1.5rem] lg:rounded-[1.75rem] p-5 sm:p-7 space-y-4">
      <h3 className="text-base font-bold">Portal Governance &amp; Security Settings</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="rounded-2xl bg-surface-tint p-4">
          <div className="font-mono text-[10px] uppercase text-brand-dark/50">Active Academic Session</div>
          <div className="text-sm font-bold mt-1">2026–2027 (Present Year)</div>
        </div>
        <div className="rounded-2xl bg-surface-tint p-4 flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase text-brand-dark/50">Password Security</div>
            <div className="text-sm font-bold mt-1">Update Executive Password</div>
          </div>
          <button
            type="button"
            onClick={onOpenChangePassword}
            className="rounded-full bg-brand-dark text-white px-4 py-2 text-xs font-bold"
          >
            Change Password
          </button>
        </div>
      </div>
    </div>
  );
}
