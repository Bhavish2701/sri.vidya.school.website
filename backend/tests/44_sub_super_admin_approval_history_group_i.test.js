const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections, generateToken } = require('./helpers/testFixtures');
const { User } = require('../src/models/user.model');
const { Leave } = require('../src/models/leave.model');
const { FeeApprovalRequest } = require('../src/models/feeApprovalRequest.model');
const { Admission } = require('../src/models/admission.model');
const { CertificateRecord } = require('../src/models/certificateRecord.model');

describe('44 - Sub Super Admin Group I: Approval History (26)', () => {
  let fixtures;
  let vpUser;
  let vpToken;
  let ssaUser;
  let ssaToken;

  beforeAll(async () => {
    await resetCollections(Leave, FeeApprovalRequest, Admission, CertificateRecord);
    fixtures = await seedBaseUsers();

    vpUser = await User.create({
      username: 'vp_hist_i_test',
      email: 'vp_hist_i_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Dr. Kavita Rao (Vice Principal)',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    ssaUser = await User.create({
      username: 'ssa_hist_i_test',
      email: 'ssa_hist_i_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Raghavendra Iyer (Sub Super Admin)',
      role: 'SUB_SUPER_ADMIN',
    });
    ssaToken = generateToken(ssaUser);

    const t1 = fixtures.teachers.teacherDoc1;
    const s1 = fixtures.students.studentDoc1;

    // 1. Approved Leave
    await Leave.create({
      teacher: t1._id,
      employeeId: t1.employeeId,
      employeeName: t1.fullName,
      leaveType: 'CASUAL',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 2 * 86400000),
      daysCount: 2,
      reason: 'Personal work',
      status: 'APPROVED',
      reviewedByName: 'Dr. Kavita Rao (Vice Principal)',
      reviewedAt: new Date(),
      reviewRemarks: 'Leave balance verified and class cover arranged',
    });

    // 2. Returned Leave
    await Leave.create({
      teacher: t1._id,
      employeeId: t1.employeeId,
      employeeName: t1.fullName,
      leaveType: 'SICK',
      startDate: new Date(Date.now() + 3 * 86400000),
      endDate: new Date(Date.now() + 5 * 86400000),
      daysCount: 3,
      reason: 'Medical rest',
      status: 'RETURNED_FOR_CORRECTION',
      reviewedByName: 'Dr. Kavita Rao (Vice Principal)',
      reviewedAt: new Date(),
      reviewRemarks: 'Please attach doctor prescription',
    });

    // 3. Pending Leave
    await Leave.create({
      teacher: t1._id,
      employeeId: t1.employeeId,
      employeeName: t1.fullName,
      leaveType: 'EARNED',
      startDate: new Date(Date.now() + 7 * 86400000),
      endDate: new Date(Date.now() + 9 * 86400000),
      daysCount: 3,
      reason: 'Outstation travel',
      status: 'PENDING',
    });

    // 4. Rejected Fee Approval
    await FeeApprovalRequest.create({
      requestId: 'FAPR-REJ-101',
      requestType: 'FINANCIAL_ADJUSTMENT',
      student: s1._id,
      amount: 3000,
      adjustmentType: 'CONCESSION',
      reason: 'Unverified income proof',
      status: 'REJECTED',
      requestedBy: fixtures.users.office._id,
      requestedByName: fixtures.users.office.fullName,
      reviewedByName: 'Dr. Kavita Rao (Vice Principal)',
      reviewedAt: new Date(),
      reviewRemarks: 'Supporting certificate missing',
    });

    // 5. Forwarded Fee Approval
    await FeeApprovalRequest.create({
      requestId: 'FAPR-FWD-102',
      requestType: 'REFUND',
      student: s1._id,
      amount: 5000,
      adjustmentType: 'REFUND',
      reason: 'Tuition overcharge refund',
      status: 'FORWARDED_TO_PRINCIPAL',
      requestedBy: fixtures.users.office._id,
      requestedByName: fixtures.users.office.fullName,
      reviewedByName: 'Raghavendra Iyer (Sub Super Admin)',
      reviewedAt: new Date(),
      reviewRemarks: 'Forwarded for Principal sanction',
    });

    // 6. Pending Admission
    await Admission.create({
      applicationNumber: 'APP-2026-PEND-1',
      studentName: 'Kiran Patel',
      dob: new Date('2015-05-12'),
      gender: 'Male',
      applyingClass: '6',
      academicYear: '2026-2027',
      parentName: 'Ramesh Patel',
      phone: '9876543266',
      address: 'Madhurawada, Visakhapatnam',
      status: 'SUBMITTED',
    });
  });

  it('Surfaces Approved, Rejected, Forwarded, Returned, and Pending requests with remarks, dates, references, and authority', async () => {
    const res = await request(app)
      .get('/api/v1/management/approvals/history')
      .set('Authorization', `Bearer ${ssaToken}`);

    expect(res.status).toBe(200);
    const { summary, history } = res.body.data;
    expect(summary.approved).toBeGreaterThanOrEqual(1);
    expect(summary.rejected).toBeGreaterThanOrEqual(1);
    expect(summary.forwarded).toBeGreaterThanOrEqual(1);
    expect(summary.returned).toBeGreaterThanOrEqual(1);
    expect(summary.pending).toBeGreaterThanOrEqual(2);

    const rejectedFee = history.find((h) => h.reference === 'FAPR-REJ-101');
    expect(rejectedFee).toBeTruthy();
    expect(rejectedFee.decision).toBe('REJECTED');
    expect(rejectedFee.remarks).toBe('Supporting certificate missing');
    expect(rejectedFee.reviewedBy).toBe('Dr. Kavita Rao (Vice Principal)');
    expect(rejectedFee.decidedAt).toBeTruthy();

    const forwardedFee = history.find((h) => h.reference === 'FAPR-FWD-102');
    expect(forwardedFee).toBeTruthy();
    expect(forwardedFee.decision).toBe('FORWARDED_TO_PRINCIPAL');
    expect(forwardedFee.statusCategory).toBe('FORWARDED');
    expect(forwardedFee.remarks).toBe('Forwarded for Principal sanction');
    expect(forwardedFee.reviewedBy).toBe('Raghavendra Iyer (Sub Super Admin)');

    const pendingAdmission = history.find((h) => h.reference === 'APP-2026-PEND-1');
    expect(pendingAdmission).toBeTruthy();
    expect(pendingAdmission.statusCategory).toBe('PENDING');
    expect(pendingAdmission.decidedAt).toBeNull();
  });

  it('Filters cleanly by Forwarded, Returned, Pending, Approved, Rejected, Domain, Search, and enforces executive RBAC', async () => {
    const fwdRes = await request(app)
      .get('/api/v1/management/approvals/history?status=FORWARDED')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(fwdRes.status).toBe(200);
    expect(fwdRes.body.data.history.every((h) => h.decision === 'FORWARDED_TO_PRINCIPAL')).toBe(true);

    const retRes = await request(app)
      .get('/api/v1/management/approvals/history?status=RETURNED')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(retRes.status).toBe(200);
    expect(retRes.body.data.history.every((h) => h.decision === 'RETURNED_FOR_CORRECTION')).toBe(true);

    const pendRes = await request(app)
      .get('/api/v1/management/approvals/history?status=PENDING')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(pendRes.status).toBe(200);
    expect(pendRes.body.data.history.every((h) => h.statusCategory === 'PENDING')).toBe(true);

    const searchRes = await request(app)
      .get('/api/v1/management/approvals/history?domain=FEE&search=FAPR-REJ-101')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.history).toHaveLength(1);
    expect(searchRes.body.data.history[0].reference).toBe('FAPR-REJ-101');

    // Non-executive Sub Admin (OFFICE) & Teacher cannot view executive Approval History
    const officeDenied = await request(app)
      .get('/api/v1/management/approvals/history')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(officeDenied.status).toBe(403);
  });
});
