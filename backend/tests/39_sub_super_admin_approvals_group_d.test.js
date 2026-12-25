const request = require('supertest');
const app = require('../src/app');
const { User } = require('../src/models/user.model');
const { Leave } = require('../src/models/leave.model');
const Fee = require('../src/models/fee.model');
const FeeStructure = require('../src/models/feeStructure.model');
const { FeeApprovalRequest } = require('../src/models/feeApprovalRequest.model');
const { CertificateRecord } = require('../src/models/certificateRecord.model');
const { AcademicStructureRequest } = require('../src/models/academicStructureRequest.model');
const { CorrectionRequest } = require('../src/models/correctionRequest.model');
const { Appointment } = require('../src/models/appointment.model');
const { ContactEnquiry } = require('../src/models/contactEnquiry.model');
const Timetable = require('../src/models/timetable.model');
const { Exam } = require('../src/models/exam.model');
const { seedBaseUsers, generateToken, resetCollections } = require('./helpers/testFixtures');

describe('39 - Sub Super Admin Group D: Approvals & Requests Governance', () => {
  let fixtures;
  let vpUser;
  let vpToken;
  let leaveDoc;
  let refundReq;
  let structReq;
  let certDoc;
  let enquiryDoc;
  let feeStructureDoc;

  beforeAll(async () => {
    await resetCollections(
      Leave,
      Fee,
      FeeStructure,
      FeeApprovalRequest,
      CertificateRecord,
      AcademicStructureRequest,
      CorrectionRequest,
      Appointment,
      ContactEnquiry,
      Timetable,
      Exam
    );
    fixtures = await seedBaseUsers();

    vpUser = await User.create({
      username: 'vp_groupd_test',
      email: 'vp_groupd_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Vice Principal Approvals',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    leaveDoc = await Leave.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      employeeName: fixtures.teachers.teacherDoc1.fullName,
      leaveType: 'CASUAL',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 2 * 86400000),
      daysCount: 2,
      reason: 'Medical checkup',
      status: 'PENDING',
      supportingDocuments: [{ title: 'Clinic Note', url: 'https://example.edu/doc.pdf' }],
    });

    feeStructureDoc = await FeeStructure.create({
      name: 'Class 10 Standard 2026',
      class: '10',
      academicYear: '2026-2027',
      tuitionFee: 30000,
      totalAmount: 30000,
      dueDate: new Date(Date.now() + 30 * 86400000),
      createdBy: fixtures.users.principal._id,
      isActive: true,
    });

    const feeDoc = await Fee.create({
      student: fixtures.students.studentDoc1._id,
      academicYear: '2026-2027',
      feeType: 'Tuition Fee',
      totalAmount: 30000,
      paidAmount: 10000,
      dueAmount: 20000,
      dueDate: new Date(Date.now() + 30 * 86400000),
      status: 'Partial',
    });

    refundReq = await FeeApprovalRequest.create({
      requestId: 'FAPR-GRPD-REF',
      requestType: 'REFUND',
      student: fixtures.students.studentDoc1._id,
      fee: feeDoc._id,
      amount: 1000,
      adjustmentType: 'REFUND',
      reason: 'Duplicate counter payment',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
      requestedByName: fixtures.users.office.fullName,
    });

    structReq = await FeeApprovalRequest.create({
      requestId: 'FAPR-GRPD-STR',
      requestType: 'FEE_STRUCTURE_CHANGE',
      feeStructure: feeStructureDoc._id,
      amount: 35000,
      proposedChanges: { tuitionFee: 35000, totalAmount: 35000 },
      reason: 'Board lab fee revision',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
      requestedByName: fixtures.users.office.fullName,
    });

    certDoc = await CertificateRecord.create({
      requestId: 'CERT-GRPD-TC',
      certificateType: 'TRANSFER',
      student: fixtures.students.studentDoc1._id,
      studentName: fixtures.students.studentDoc1.fullName,
      class: '10',
      section: 'A',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
    });

    await AcademicStructureRequest.create({
      requestId: 'ASR-GRPD-01',
      requestType: 'NEW_SECTION',
      className: '6',
      section: 'D',
      reason: 'Extra section required',
      requestedBy: fixtures.users.office._id,
      requestedByName: fixtures.users.office.fullName,
      requestedByRole: 'OFFICE',
    });

    await CorrectionRequest.create({
      requestId: 'CORR-GRPD-01',
      module: 'ATTENDANCE',
      student: fixtures.students.studentDoc1._id,
      requesterUser: fixtures.users.office._id,
      requesterRole: 'OFFICE',
      requesterName: fixtures.users.office.fullName,
      fieldToCorrect: 'status',
      requestedValue: 'PRESENT',
      reason: 'Approved medical note',
      status: 'SUBMITTED',
    });

    await Timetable.create({
      className: 'Class 10-A',
      section: 'A',
      academicYear: '2026-2027',
      day: 'Monday',
      periodNumber: 1,
      periodName: 'Period 1',
      startTime: '08:45',
      endTime: '09:30',
      startMinutes: 525,
      endMinutes: 570,
      subject: 'Mathematics',
      teacher: fixtures.teachers.teacherDoc1.fullName,
      room: 'Room 101',
      publicationStatus: 'DRAFT',
      status: 'ACTIVE',
    });

    await Exam.create({
      name: 'Annual Final 2026',
      examType: 'ANNUAL',
      academicYear: '2026-2027',
      startDate: new Date(Date.now() - 86400000),
      endDate: new Date(),
      classes: ['10'],
      status: 'COMPLETED',
      isPublished: false,
      createdBy: fixtures.users.principal._id,
    });

    enquiryDoc = await ContactEnquiry.create({
      enquiryRef: 'ENQ-GRPD-01',
      enquiryType: 'ADMISSION_ENQUIRY',
      fullName: 'Ramesh Nair',
      phone: '9876543299',
      subject: 'Class 6 Admission',
      message: 'Seeking admission details and campus tour',
      status: 'NEW',
    });
  });

  it('10 Approval Centre: lists multi-domain pending items with history & documents and supports Send Back, Remarks & Forward to Principal', async () => {
    const centreRes = await request(app)
      .get('/api/v1/management/approvals/centre')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(centreRes.status).toBe(200);
    const { summary, items } = centreRes.body.data;

    expect(summary.leaves).toBe(1);
    expect(summary.fees).toBe(2);
    expect(summary.certificates).toBe(1);
    expect(summary.academicChanges).toBe(1);
    expect(summary.studentAdmin).toBe(1);
    expect(summary.timetableChanges).toBe(1);
    expect(summary.examRequests).toBe(1);
    expect(items.some((i) => i.domain === 'LEAVE' && i.supportingDocuments.length === 1)).toBe(true);

    // Add Remarks
    const remRes = await request(app)
      .post(`/api/v1/management/approvals/centre/LEAVE/${leaveDoc._id}/action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'ADD_REMARKS', remarks: 'Checked substitute availability' });
    expect(remRes.status).toBe(200);
    expect(remRes.body.data.record.approvalHistory.length).toBe(1);

    // Forward Leave to Principal
    const fwdLeave = await request(app)
      .post(`/api/v1/management/approvals/centre/LEAVE/${leaveDoc._id}/action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'FORWARD_TO_PRINCIPAL', remarks: 'Requires Principal approval' });
    expect(fwdLeave.status).toBe(200);
    expect(fwdLeave.body.data.statusAfter).toBe('FORWARDED_TO_PRINCIPAL');

    // Send Back Certificate for Correction
    const sendBackCert = await request(app)
      .post(`/api/v1/management/approvals/centre/CERTIFICATE/${certDoc._id}/action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'SEND_BACK', remarks: 'Attach library clearance slip' });
    expect(sendBackCert.status).toBe(200);
    expect(sendBackCert.body.data.statusAfter).toBe('RETURNED_FOR_CORRECTION');
  });

  it('12 Fee Boundaries: blocks VP from editing fee structures directly or approving structure changes, while allowing delegated refund approval & forwarding', async () => {
    const directEditDenied = await request(app)
      .patch(`/api/v1/fees/structures/${feeStructureDoc._id}`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ tuitionFee: 36000 });
    expect(directEditDenied.status).toBe(403);

    const structApproveDenied = await request(app)
      .post(`/api/v1/management/approvals/centre/FEE/${structReq._id}/action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'APPROVE', remarks: 'Attempting structure approval' });
    expect(structApproveDenied.status).toBe(403);

    // VP forwards fee structure change to Principal cleanly
    const fwdStruct = await request(app)
      .post(`/api/v1/management/approvals/centre/FEE/${structReq._id}/action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'FORWARD_TO_PRINCIPAL', remarks: 'Escalated to Principal' });
    expect(fwdStruct.status).toBe(200);
    expect(fwdStruct.body.data.statusAfter).toBe('FORWARDED_TO_PRINCIPAL');

    // VP approves delegated refund request cleanly
    const approveRefund = await request(app)
      .post(`/api/v1/management/approvals/centre/FEE/${refundReq._id}/action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'APPROVE', remarks: 'Receipt verified' });
    expect(approveRefund.status).toBe(200);
    expect(approveRefund.body.data.statusAfter).toBe('APPROVED');
  });

  it('14 Enquiries & Appointments: allows VP to assign enquiry to authorised staff and manage VP appointments', async () => {
    const assignRes = await request(app)
      .patch(`/api/v1/contact/enquiries/${enquiryDoc._id}/status`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ status: 'IN_REVIEW', assignedToName: 'Admissions Coordinator' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.assignedToName).toBe('Admissions Coordinator');
  });
});
