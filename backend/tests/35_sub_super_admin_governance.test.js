const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { Leave } = require('../src/models/leave.model');
const { FeeApprovalRequest } = require('../src/models/feeApprovalRequest.model');
const { CertificateRecord } = require('../src/models/certificateRecord.model');
const { Admission } = require('../src/models/admission.model');

describe('35 - Sub Super Admin Governance (Approval Centre, History, Admin Activity)', () => {
  let fixtures;
  let leaveDoc;

  beforeAll(async () => {
    await resetCollections(Leave, FeeApprovalRequest, CertificateRecord, Admission);
    fixtures = await seedBaseUsers();

    leaveDoc = await Leave.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      employeeName: fixtures.teachers.teacherDoc1.fullName,
      leaveType: 'CASUAL',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 2 * 86400000),
      daysCount: 2,
      reason: 'Medical appointment',
      status: 'PENDING',
    });

    await FeeApprovalRequest.create({
      requestId: 'FAPR-GOV-01',
      requestType: 'REFUND',
      student: fixtures.students.studentDoc1._id,
      amount: 1500,
      adjustmentType: 'REFUND',
      reason: 'Duplicate counter payment refund',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
      requestedByName: fixtures.users.office.fullName,
    });

    await Admission.create({
      applicationNumber: 'APP-2026-GOV-1',
      studentName: 'Divya Sharma',
      dob: new Date('2015-08-22'),
      gender: 'Female',
      applyingClass: '6',
      academicYear: '2026-2027',
      parentName: 'Manoj Sharma',
      phone: '9876543277',
      address: 'MVP Colony, Visakhapatnam',
      status: 'SUBMITTED',
    });
  });

  it('Loads aggregated pending items in Approval Centre for Vice Principal / Principal while denying Sub Admin', async () => {
    const denied = await request(app)
      .get('/api/v1/management/approvals/centre')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(denied.status).toBe(403);

    const okRes = await request(app)
      .get('/api/v1/management/approvals/centre')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.summary.leaves).toBe(1);
    expect(okRes.body.data.summary.fees).toBe(1);
    expect(okRes.body.data.summary.admissions).toBe(1);
    expect(okRes.body.data.summary.totalPending).toBeGreaterThanOrEqual(3);
  });

  it('Approves a pending leave and surfaces decision in Approval History and Admin Activity', async () => {
    const decRes = await request(app)
      .patch(`/api/v1/leaves/requests/${leaveDoc._id}/review`)
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({ status: 'APPROVED', reviewRemarks: 'Approved by Vice Principal' });
    expect(decRes.status).toBe(200);

    const histRes = await request(app)
      .get('/api/v1/management/approvals/history?domain=LEAVE&status=APPROVED')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.history.some((h) => String(h.id) === String(leaveDoc._id))).toBe(true);

    const actDenied = await request(app)
      .get('/api/v1/management/admin-activity')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(actDenied.status).toBe(403);

    const actRes = await request(app)
      .get('/api/v1/management/admin-activity?days=30')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`);
    expect(actRes.status).toBe(200);
    expect(Array.isArray(actRes.body.data.logs)).toBe(true);
  });
});
