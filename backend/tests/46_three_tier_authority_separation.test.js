const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections, generateToken } = require('./helpers/testFixtures');
const { User } = require('../src/models/user.model');
const { SubAdminPermission } = require('../src/models/subAdminPermission.model');
const { Exam } = require('../src/models/exam.model');
const Fee = require('../src/models/fee.model');
const { FeeApprovalRequest } = require('../src/models/feeApprovalRequest.model');
const { Leave } = require('../src/models/leave.model');
const { LeaveApprovalPolicy } = require('../src/models/leaveApprovalPolicy.model');
const { CertificateRecord } = require('../src/models/certificateRecord.model');
const { CertificatePermission } = require('../src/models/certificatePermission.model');
const { AuditLog } = require('../src/models/auditLog.model');

describe('46 - Three-Tier Management Authority Separation (Principal vs Vice Principal vs Sub Admin)', () => {
  let fixtures;
  let ssaUser;
  let ssaToken;
  let examDoc;
  let refundReqDoc;
  let leaveDoc;
  let certDoc;

  beforeAll(async () => {
    await resetCollections(
      SubAdminPermission,
      Exam,
      Fee,
      FeeApprovalRequest,
      Leave,
      LeaveApprovalPolicy,
      CertificateRecord,
      CertificatePermission
    );
    fixtures = await seedBaseUsers();

    ssaUser = await User.create({
      username: 'ssa_tier_test',
      email: 'ssa_tier_test@srividya.edu.in',
      password: 'Test@1234',
      employeeId: 'VP-TIER-01',
      fullName: 'Raghavendra Iyer (Vice Principal)',
      role: 'SUB_SUPER_ADMIN',
    });
    ssaToken = generateToken(ssaUser);

    examDoc = await Exam.create({
      name: 'Term 2 Authority Check Exam',
      examType: 'ANNUAL',
      academicYear: '2026-2027',
      startDate: new Date(Date.now() - 2 * 86400000),
      endDate: new Date(Date.now() - 86400000),
      classes: ['10'],
      status: 'COMPLETED',
      isPublished: false,
      createdBy: fixtures.users.principal._id,
    });

    const feeDoc = await Fee.create({
      student: fixtures.students.studentDoc1._id,
      academicYear: '2026-2027',
      term: 'Term 1',
      totalAmount: 20000,
      paidAmount: 20000,
      dueAmount: 0,
      dueDate: new Date(Date.now() + 10 * 86400000),
      status: 'Paid',
    });

    refundReqDoc = await FeeApprovalRequest.create({
      requestId: 'FAPR-TIER-01',
      requestType: 'REFUND',
      student: fixtures.students.studentDoc1._id,
      fee: feeDoc._id,
      amount: 1000,
      adjustmentType: 'REFUND',
      reason: 'Double fee deposit',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
      requestedByName: fixtures.users.office.fullName,
    });

    leaveDoc = await Leave.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      employeeName: fixtures.teachers.teacherDoc1.fullName,
      leaveType: 'CASUAL',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 2 * 86400000),
      daysCount: 1,
      reason: 'Family commitment',
      status: 'PENDING',
    });

    certDoc = await CertificateRecord.create({
      requestId: 'CERT-TIER-01',
      certificateType: 'TRANSFER',
      student: fixtures.students.studentDoc1._id,
      studentName: fixtures.students.studentDoc1.fullName,
      admissionNo: fixtures.students.studentDoc1.admissionNo,
      class: '10',
      section: 'A',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
    });

    await AuditLog.create({
      user: fixtures.users.office.fullName,
      userId: fixtures.users.office._id,
      role: 'OFFICE',
      action: 'UPDATED_STUDENT_SECTION',
      module: 'STUDENTS',
      recordReference: fixtures.students.studentDoc1.admissionNo,
      reason: 'Sub Admin own activity record',
      result: 'SUCCESS',
    });

    await AuditLog.create({
      user: fixtures.users.principal.fullName,
      userId: fixtures.users.principal._id,
      role: 'PRINCIPAL',
      action: 'PRINCIPAL_EXECUTIVE_POLICY_CHANGE',
      module: 'PERMISSIONS',
      recordReference: 'SYS-POLICY',
      reason: 'Principal executive log entry',
      result: 'SUCCESS',
    });
  });

  it('Returns the 11-row Authority Comparison Matrix across permissions endpoints', async () => {
    const res = await request(app)
      .get('/api/v1/management/permissions/my')
      .set('Authorization', `Bearer ${ssaToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.authorityMatrix)).toBe(true);
    expect(res.body.data.authorityMatrix).toHaveLength(11);
    expect(res.body.data.authorityMatrix[0].responsibility).toBe('Overall school administration');
  });

  it('Separates Examination Publication, Fee Refunds, Staff Leave Approvals, and Certificate Issuance across tiers', async () => {
    // 1. Examination Publication: SUB_SUPER_ADMIN and SUB_ADMIN blocked until explicitly delegated
    const ssaPubDenied = await request(app)
      .post(`/api/v1/exams/${examDoc._id}/publish`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ publish: true });
    expect(ssaPubDenied.status).toBe(403);

    const officePubDenied = await request(app)
      .post(`/api/v1/exams/${examDoc._id}/publish`)
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({ publish: true });
    expect(officePubDenied.status).toBe(403);

    // Principal grants explicit publication delegation to SUB_SUPER_ADMIN -> succeeds
    const grantPub = await request(app)
      .patch(`/api/v1/exams/permissions/${ssaUser._id}`)
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({ canPublishResults: true });
    expect(grantPub.status).toBe(200);

    const ssaPubOk = await request(app)
      .post(`/api/v1/exams/${examDoc._id}/publish`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ publish: true });
    expect(ssaPubOk.status).toBe(200);

    // 2. Fee Refunds & Leave Approvals & Certificate Issuance respect SubAdminPermission delegation when restricted
    await SubAdminPermission.create({
      user: ssaUser._id,
      subAdminCategory: 'MANAGEMENT_STAFF',
      modulePermissions: {
        fees: { view: true, approve: false },
        leaves: { view: true, approve: false },
        certificates: { view: true, approve: false },
      },
    });

    const feeDenied = await request(app)
      .post(`/api/v1/management/approvals/centre/FEE/${refundReqDoc._id}/action`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ action: 'APPROVE' });
    expect(feeDenied.status).toBe(403);

    const leaveDenied = await request(app)
      .post(`/api/v1/management/approvals/centre/LEAVE/${leaveDoc._id}/action`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ action: 'APPROVE' });
    expect(leaveDenied.status).toBe(403);

    const certDenied = await request(app)
      .post(`/api/v1/certificates/${certDoc._id}/issue`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ conductRemarks: 'Good' });
    expect(certDenied.status).toBe(403);

    // Principal enables those delegations -> SUB_SUPER_ADMIN approves & issues cleanly
    await SubAdminPermission.findOneAndUpdate(
      { user: ssaUser._id },
      {
        $set: {
          'modulePermissions.fees.approve': true,
          'modulePermissions.leaves.approve': true,
          'modulePermissions.certificates.approve': true,
        },
      }
    );

    const feeOk = await request(app)
      .post(`/api/v1/management/approvals/centre/FEE/${refundReqDoc._id}/action`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ action: 'APPROVE', remarks: 'Delegated refund cleared' });
    expect(feeOk.status).toBe(200);

    const certOk = await request(app)
      .post(`/api/v1/certificates/${certDoc._id}/issue`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ conductRemarks: 'Exemplary conduct' });
    expect(certOk.status).toBe(200);

    // Sub Admin (OFFICE) cannot approve leaves without policy or issue TRANSFER certificates
    const officeLeaveDenied = await request(app)
      .patch(`/api/v1/leaves/requests/${leaveDoc._id}/review`)
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({ status: 'APPROVED' });
    expect(officeLeaveDenied.status).toBe(403);
  });

  it('Enforces Platform Administration isolation and scoped Audit Oversight across the 3 tiers', async () => {
    // Super Admin accesses Platform Admin
    const superPlat = await request(app)
      .get('/api/v1/platform/users')
      .set('Authorization', `Bearer ${fixtures.tokens.superAdmin}`);
    expect(superPlat.status).toBe(200);

    // Sub Super Admin & Sub Admin have zero Platform Admin access
    const ssaPlat = await request(app)
      .get('/api/v1/platform/users')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(ssaPlat.status).toBe(403);

    const officePlat = await request(app)
      .get('/api/v1/platform/users')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(officePlat.status).toBe(403);

    // Audit Oversight: Executive oversight vs Sub Admin own/assigned activity
    const ssaAudit = await request(app)
      .get('/api/v1/management/admin-activity')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(ssaAudit.status).toBe(200);
    expect(ssaAudit.body.data.logs.some((l) => l.action === 'PRINCIPAL_EXECUTIVE_POLICY_CHANGE')).toBe(true);

    const officeExecAuditDenied = await request(app)
      .get('/api/v1/management/admin-activity')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(officeExecAuditDenied.status).toBe(403);

    const officeOwnAudit = await request(app)
      .get('/api/v1/management/admin-activity/my')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(officeOwnAudit.status).toBe(200);
    expect(officeOwnAudit.body.data.scope).toBe('OWN_ASSIGNED_ACTIVITY');
    expect(officeOwnAudit.body.data.logs.some((l) => l.action === 'UPDATED_STUDENT_SECTION')).toBe(true);
    expect(officeOwnAudit.body.data.logs.some((l) => l.action === 'PRINCIPAL_EXECUTIVE_POLICY_CHANGE')).toBe(false);
  });
});
