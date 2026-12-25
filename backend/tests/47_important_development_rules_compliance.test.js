const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections, generateToken } = require('./helpers/testFixtures');
const { User } = require('../src/models/user.model');
const { SubAdminPermission } = require('../src/models/subAdminPermission.model');
const { Leave } = require('../src/models/leave.model');
const { AuditLog } = require('../src/models/auditLog.model');

describe('47 - Important Development Rules Compliance (Rules 1-10)', () => {
  let fixtures;
  let ssaUser;
  let ssaToken;
  let leaveDoc;

  beforeAll(async () => {
    await resetCollections(SubAdminPermission, Leave);
    fixtures = await seedBaseUsers();

    ssaUser = await User.create({
      username: 'ssa_rules_test',
      email: 'ssa_rules_test@srividya.edu.in',
      password: 'Test@1234',
      employeeId: 'VP-RULES-01',
      fullName: 'Dr. Anand Kumar (Vice Principal)',
      role: 'SUB_SUPER_ADMIN',
    });
    ssaToken = generateToken(ssaUser);

    leaveDoc = await Leave.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      employeeName: fixtures.teachers.teacherDoc1.fullName,
      leaveType: 'CASUAL',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 2 * 86400000),
      daysCount: 1,
      reason: 'Personal leave',
      status: 'PENDING',
    });
  });

  it('Rules 1, 2, 3, 7: Unified login accepts SUB_SUPER_ADMIN mapped to Vice Principal and blocks Platform Admin', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      identifier: 'ssa_rules_test',
      password: 'Test@1234',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe('SUB_SUPER_ADMIN');

    const profileRes = await request(app)
      .get('/api/v1/management/profile')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.profile.designation).toBe('Vice Principal');

    const myPermRes = await request(app)
      .get('/api/v1/management/permissions/my')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(myPermRes.status).toBe(200);
    expect(myPermRes.body.data.hierarchyTier).toBe('SUB_SUPER_ADMIN');
    expect(myPermRes.body.data.platformAdminAccess).toBe(false);
    expect(myPermRes.body.data.modules.platform_admin.view).toBe(false);

    // Platform Admin strictly returns 403
    const platRes = await request(app)
      .get('/api/v1/platform/users')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(platRes.status).toBe(403);
  });

  it('Rules 4, 6, 9, 10: Reflects delegated permissions, configures Sub Admin presets, logs changes, and returns live DB dashboard counts', async () => {
    const dashBefore = await request(app)
      .get('/api/v1/management/sub-super-admin/dashboard')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(dashBefore.status).toBe(200);
    expect(dashBefore.body.data.totalStudents.total).toBeGreaterThanOrEqual(2);
    expect(dashBefore.body.data.totalFacultyAndStaff.total).toBeGreaterThanOrEqual(2);
    expect(dashBefore.body.data.approvals.pendingLeaves).toBeGreaterThanOrEqual(1);

    // Configure Sub Admin preset via Vice Principal
    const presetRes = await request(app)
      .post(`/api/v1/management/permissions/users/${fixtures.users.office._id}/apply-preset`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ subAdminCategory: 'FACULTY_COORDINATOR', assignedClasses: ['10'] });
    expect(presetRes.status).toBe(200);

    // Verify AuditLog recorded permission change
    const permAudit = await AuditLog.findOne({
      module: 'PERMISSIONS',
      recordReference: String(fixtures.users.office._id),
    }).lean();
    expect(permAudit).toBeTruthy();

    // Principal restricts fees.view = false on SUB_SUPER_ADMIN -> reflected in /permissions/my & /fees/pending
    await SubAdminPermission.create({
      user: ssaUser._id,
      subAdminCategory: 'MANAGEMENT_STAFF',
      modulePermissions: { fees: { view: false } },
    });
    const permCheck = await request(app)
      .get('/api/v1/management/permissions/my')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(permCheck.body.data.modules.fees.view).toBe(false);

    const feesBlocked = await request(app)
      .get('/api/v1/fees/pending')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(feesBlocked.status).toBe(403);
  });

  it('Rules 5, 8, 9: Blocks Vice Principal from overriding Principal final approval decisions and records audit logs', async () => {
    // Principal approves the leave first
    const prinApprove = await request(app)
      .post(`/api/v1/management/approvals/centre/LEAVE/${leaveDoc._id}/action`)
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({ action: 'APPROVE', remarks: 'Final Principal sanction' });
    expect(prinApprove.status).toBe(200);

    // Vice Principal tries to reject/override Principal's approved leave -> 403 PRINCIPAL_AUTHORITY_OVERRIDE_DENIED
    const vpOverrideDenied = await request(app)
      .post(`/api/v1/management/approvals/centre/LEAVE/${leaveDoc._id}/action`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ action: 'REJECT', remarks: 'Attempting override' });
    expect(vpOverrideDenied.status).toBe(403);
    expect(vpOverrideDenied.body.code).toBe('PRINCIPAL_AUTHORITY_OVERRIDE_DENIED');

    // Verify Approval AuditLog and Denied Override AuditLog both exist
    const overrideAudit = await AuditLog.findOne({
      action: 'DENIED_OVERRIDE_PRINCIPAL_LEAVE',
      result: 'DENIED',
    }).lean();
    expect(overrideAudit).toBeTruthy();
  });
});
