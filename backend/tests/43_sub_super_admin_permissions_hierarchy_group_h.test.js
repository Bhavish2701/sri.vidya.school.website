const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections, generateToken } = require('./helpers/testFixtures');
const { User } = require('../src/models/user.model');
const { SubAdminPermission } = require('../src/models/subAdminPermission.model');

describe('43 - Sub Super Admin Group H: Permissions & Hierarchy (25)', () => {
  let fixtures;
  let vpUser;
  let vpToken;
  let ssaUser;
  let ssaToken;

  beforeAll(async () => {
    await resetCollections(SubAdminPermission);
    fixtures = await seedBaseUsers();

    await User.updateOne(
      { _id: fixtures.users.office._id },
      {
        $set: {
          employeeId: 'EMP-OFF-301',
          designation: 'Front Office Coordinator',
          department: 'Admissions & Office',
        },
      }
    );

    vpUser = await User.create({
      username: 'vp_perm_h_test',
      email: 'vp_perm_h_test@srividya.edu.in',
      password: 'Test@1234',
      employeeId: 'VP-301',
      designation: 'Vice Principal',
      department: 'Executive Administration',
      fullName: 'Dr. Kavita Rao (Vice Principal)',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    ssaUser = await User.create({
      username: 'ssa_perm_h_test',
      email: 'ssa_perm_h_test@srividya.edu.in',
      password: 'Test@1234',
      employeeId: 'SSA-302',
      designation: 'Sub Super Admin',
      department: 'Academic Governance',
      fullName: 'Raghavendra Iyer (Sub Super Admin)',
      role: 'SUB_SUPER_ADMIN',
    });
    ssaToken = generateToken(ssaUser);
  });

  it('A & B: Views 3-tier hierarchy, 8 actions, 4 scopes, 3 presets, and enriched Sub Admin designations & departments', async () => {
    const dirRes = await request(app)
      .get('/api/v1/management/permissions/users')
      .set('Authorization', `Bearer ${ssaToken}`);

    expect(dirRes.status).toBe(200);
    expect(dirRes.body.data.callerTier).toBe('SUB_SUPER_ADMIN');
    expect(dirRes.body.data.hierarchyTiers).toHaveLength(3);
    expect(dirRes.body.data.actionsCatalog).toHaveLength(8);
    expect(dirRes.body.data.recordScopes).toEqual([
      'ALL_RECORDS',
      'ASSIGNED_CLASSES',
      'ASSIGNED_DEPARTMENT',
      'OWN_RECORDS',
    ]);
    expect(Object.keys(dirRes.body.data.presets)).toEqual(
      expect.arrayContaining(['MANAGEMENT_STAFF', 'FACULTY_COORDINATOR', 'OFFICE_STAFF'])
    );

    const officeEntry = dirRes.body.data.users.find(
      (u) => String(u.user._id) === String(fixtures.users.office._id)
    );
    expect(officeEntry).toBeTruthy();
    expect(officeEntry.canConfigure).toBe(true);
    expect(officeEntry.user.employeeId).toBe('EMP-OFF-301');
    expect(officeEntry.user.designation).toBe('Front Office Coordinator');
    expect(officeEntry.user.department).toBe('Admissions & Office');
  });

  it('B: Applies presets, configures scopes, suspends/revokes/restores delegated access, and logs history', async () => {
    // 1. Apply Faculty Coordinator preset with ASSIGNED_DEPARTMENT scope
    const presetRes = await request(app)
      .post(`/api/v1/management/permissions/users/${fixtures.users.office._id}/apply-preset`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({
        subAdminCategory: 'FACULTY_COORDINATOR',
        recordScope: 'ASSIGNED_DEPARTMENT',
        assignedClasses: ['10'],
        assignedDepartments: ['Science'],
      });
    expect(presetRes.status).toBe(200);
    expect(presetRes.body.data.subAdminCategory).toBe('FACULTY_COORDINATOR');
    expect(presetRes.body.data.recordScope).toBe('ASSIGNED_DEPARTMENT');
    expect(presetRes.body.data.modules.students.view).toBe(true);

    // Sub Admin can view students while ACTIVE
    const stuBefore = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(stuBefore.status).toBe(200);

    // 2. Suspend delegated access -> immediate 403 DELEGATION_SUSPENDED
    const susRes = await request(app)
      .patch(`/api/v1/management/permissions/users/${fixtures.users.office._id}/delegation-status`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ status: 'SUSPENDED', reason: 'Temporary leave handover' });
    expect(susRes.status).toBe(200);
    expect(susRes.body.data.delegationStatus).toBe('SUSPENDED');

    const stuSuspended = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(stuSuspended.status).toBe(403);

    // 3. Restore access -> works again
    const resRestore = await request(app)
      .patch(`/api/v1/management/permissions/users/${fixtures.users.office._id}/delegation-status`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ status: 'ACTIVE', reason: 'Resumed duties' });
    expect(resRestore.status).toBe(200);
    expect(resRestore.body.data.delegationStatus).toBe('ACTIVE');

    const stuRestored = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(stuRestored.status).toBe(200);

    // 4. Revoke delegated access -> blocked again
    const revokeRes = await request(app)
      .patch(`/api/v1/management/permissions/users/${fixtures.users.office._id}/delegation-status`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ status: 'REVOKED', reason: 'Role reassigned' });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.delegationStatus).toBe('REVOKED');

    const stuRevoked = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(stuRevoked.status).toBe(403);

    // 5. Permission change history includes preset, suspend, restore, and revoke audit records
    const histRes = await request(app)
      .get(`/api/v1/management/permissions/history?userId=${fixtures.users.office._id}`)
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(histRes.status).toBe(200);
    const actions = histRes.body.data.history.map((h) => h.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'APPLIED_PRESET_FACULTY_COORDINATOR',
        'SUSPENDED_DELEGATED_ACCESS',
        'RESTORED_DELEGATED_ACCESS',
        'REVOKED_DELEGATED_ACCESS',
      ])
    );
  });

  it('Restrictions: Blocks self-escalation, Platform Admin access, higher-tier changes, and Principal delegation ceiling breaches', async () => {
    // 1. Sub Super Admin cannot access Platform Administration
    const platBlocked = await request(app)
      .get('/api/v1/platform/users')
      .set('Authorization', `Bearer ${ssaToken}`);
    expect(platBlocked.status).toBe(403);

    // 2. Sub Super Admin cannot modify themselves or Principal or another Sub Super Admin
    const selfBlocked = await request(app)
      .put(`/api/v1/management/permissions/users/${ssaUser._id}`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ subAdminCategory: 'MANAGEMENT_STAFF' });
    expect(selfBlocked.status).toBe(403);

    const peerBlocked = await request(app)
      .put(`/api/v1/management/permissions/users/${vpUser._id}`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ subAdminCategory: 'MANAGEMENT_STAFF' });
    expect(peerBlocked.status).toBe(403);

    const principalBlocked = await request(app)
      .put(`/api/v1/management/permissions/users/${fixtures.users.principal._id}`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ subAdminCategory: 'MANAGEMENT_STAFF' });
    expect(principalBlocked.status).toBe(403);

    // 3. Cannot grant Platform Admin access to a Sub Admin
    const grantPlatBlocked = await request(app)
      .put(`/api/v1/management/permissions/users/${fixtures.users.office._id}`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({
        subAdminCategory: 'MANAGEMENT_STAFF',
        modulePermissions: { platform_admin: { manage: true } },
      });
    expect(grantPlatBlocked.status).toBe(403);

    // 4. Delegation ceiling: Principal restricts examinations.publish = false on ssaUser;
    //    ssaUser cannot grant examinations.publish = true to Sub Admin (403 DELEGATION_SCOPE_EXCEEDED)
    await SubAdminPermission.findOneAndUpdate(
      { user: ssaUser._id },
      {
        $set: {
          user: ssaUser._id,
          subAdminCategory: 'MANAGEMENT_STAFF',
          modulePermissions: {
            examinations: { view: true, create: true, edit: true, approve: true, publish: false },
          },
        },
      },
      { upsert: true }
    );

    const exceedBlocked = await request(app)
      .put(`/api/v1/management/permissions/users/${fixtures.users.office._id}`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({
        subAdminCategory: 'MANAGEMENT_STAFF',
        recordScope: 'ALL_RECORDS',
        modulePermissions: {
          examinations: { view: true, publish: true },
        },
      });
    expect(exceedBlocked.status).toBe(403);
    expect(exceedBlocked.body.code).toBe('DELEGATION_SCOPE_EXCEEDED');

    // Preset application also respects caller delegation ceiling (clamps examinations.publish to false)
    const presetClamped = await request(app)
      .post(`/api/v1/management/permissions/users/${fixtures.users.office._id}/apply-preset`)
      .set('Authorization', `Bearer ${ssaToken}`)
      .send({ subAdminCategory: 'MANAGEMENT_STAFF' });
    expect(presetClamped.status).toBe(200);
    expect(presetClamped.body.data.modules.examinations.publish).toBe(false);
  });
});
