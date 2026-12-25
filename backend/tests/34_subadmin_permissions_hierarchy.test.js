const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { SubAdminPermission } = require('../src/models/subAdminPermission.model');
const { SchoolNotice } = require('../src/models/schoolNotice.model');

describe('34 - Sub Admin Permissions & Hierarchy (PBAC)', () => {
  let fixtures;

  beforeAll(async () => {
    await resetCollections(SubAdminPermission, SchoolNotice);
    fixtures = await seedBaseUsers();
  });

  it('Reports accurate 3-tier hierarchy privileges for Super Admin, Sub Super Admin, and Sub Admin', async () => {
    const superRes = await request(app)
      .get('/api/v1/management/permissions/my')
      .set('Authorization', `Bearer ${fixtures.tokens.superAdmin}`);
    expect(superRes.status).toBe(200);
    expect(superRes.body.data.hierarchyTier).toBe('SUPER_ADMIN');
    expect(superRes.body.data.canManageHierarchy).toBe(true);
    expect(superRes.body.data.platformAdminAccess).toBe(true);

    const subSuperRes = await request(app)
      .get('/api/v1/management/permissions/my')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`); // Principal = Tier 1, Vice Principal = Tier 2
    expect(subSuperRes.status).toBe(200);

    // Explicitly create a VICE_PRINCIPAL / SUB_SUPER_ADMIN check using superAdmin directory
    const dirRes = await request(app)
      .get('/api/v1/management/permissions/users')
      .set('Authorization', `Bearer ${fixtures.tokens.superAdmin}`);
    expect(dirRes.status).toBe(200);
    expect(dirRes.body.data.modulesCatalog.length).toBe(24);
    expect(dirRes.body.data.hierarchyTiers.length).toBe(3);

    // Sub Admin (OFFICE) has canManageHierarchy = false and no Platform Admin access
    const subRes = await request(app)
      .get('/api/v1/management/permissions/my')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(subRes.status).toBe(200);
    expect(subRes.body.data.hierarchyTier).toBe('SUB_ADMIN');
    expect(subRes.body.data.canManageHierarchy).toBe(false);
    expect(subRes.body.data.platformAdminAccess).toBe(false);
    expect(subRes.body.data.modules.platform_admin.view).toBe(false);
  });

  it('Enforces Faculty Coordinator preset (assigned access, draft notices, no Fees access by default)', async () => {
    const applyRes = await request(app)
      .post(`/api/v1/management/permissions/users/${fixtures.users.office._id}/apply-preset`)
      .set('Authorization', `Bearer ${fixtures.tokens.superAdmin}`)
      .send({
        subAdminCategory: 'FACULTY_COORDINATOR',
        assignedClasses: ['10'],
        assignedDepartments: ['Science'],
      });

    expect(applyRes.status).toBe(200);
    expect(applyRes.body.data.subAdminCategory).toBe('FACULTY_COORDINATOR');
    expect(applyRes.body.data.modules.fees.view).toBe(false);
    expect(applyRes.body.data.modules.students.view).toBe(true);
    expect(applyRes.body.data.modules.students.create).toBe(false);
    expect(applyRes.body.data.modules.notices.create).toBe(true);
    expect(applyRes.body.data.modules.notices.publish).toBe(false);

    // 1) Fees endpoint is blocked (403)
    const feesBlocked = await request(app)
      .get('/api/v1/fees/pending')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(feesBlocked.status).toBe(403);

    // 2) Student list view allowed (200) with PII masked for read-only coordinator, Student creation blocked (403)
    const stuView = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(stuView.status).toBe(200);
    expect(stuView.body.data.students.length).toBeGreaterThanOrEqual(1);
    expect(stuView.body.data.students[0].parentPhone).toMatch(/^\*+\d{4}$/);

    // 2b) Platform admin routes strictly return 403 for Sub Admin, and parent email hidden in directory
    const platDenied = await request(app)
      .get('/api/v1/platform/users')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(platDenied.status).toBe(403);

    const dirCall = await request(app)
      .get('/api/v1/management/communication/directory')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(dirCall.status).toBe(200);
    expect(dirCall.body.data.parents.every((p) => p.email === '')).toBe(true);

    const stuCreateBlocked = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({
        admissionNo: 'ADM-BLOCKED-1',
        fullName: 'Blocked Student',
        gender: 'male',
        class: '10',
        section: 'A',
      });
    expect(stuCreateBlocked.status).toBe(403);

    // 3) Notice draft creation allowed (201), direct Publish blocked (403)
    const draftOk = await request(app)
      .post('/api/v1/notices')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({
        category: 'NOTICE',
        title: 'Coordinator Draft Schedule',
        message: 'Pending executive review before broadcast.',
        publicationStatus: 'DRAFT',
      });
    expect(draftOk.status).toBe(201);

    const publishBlocked = await request(app)
      .post('/api/v1/notices')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({
        category: 'NOTICE',
        title: 'Unauthorized Instant Publish',
        message: 'Should be blocked.',
        publicationStatus: 'PUBLISHED',
      });
    expect(publishBlocked.status).toBe(403);
  });

  it('Enforces hierarchy protections and supports custom granular permission updates', async () => {
    // Sub Admin cannot access hierarchy admin endpoints
    const subDenied = await request(app)
      .get('/api/v1/management/permissions/users')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(subDenied.status).toBe(403);

    // Cannot grant platform_admin access to Sub Admin
    const platformAttempt = await request(app)
      .put(`/api/v1/management/permissions/users/${fixtures.users.office._id}`)
      .set('Authorization', `Bearer ${fixtures.tokens.superAdmin}`)
      .send({
        subAdminCategory: 'MANAGEMENT_STAFF',
        platformAdminAccess: true,
        modulePermissions: { platform_admin: { view: true } },
      });
    expect(platformAttempt.status).toBe(403);

    // Grant fees.view via custom matrix update -> /api/v1/fees/pending now succeeds (200)
    const customGrant = await request(app)
      .put(`/api/v1/management/permissions/users/${fixtures.users.office._id}`)
      .set('Authorization', `Bearer ${fixtures.tokens.superAdmin}`)
      .send({
        subAdminCategory: 'MANAGEMENT_STAFF',
        recordScope: 'ALL_RECORDS',
        modulePermissions: {
          fees: { view: true, create: true, edit: false, delete: false, approve: false, publish: false, export: false, manage: false },
          students: { view: true, create: true, edit: true, delete: false, approve: false, publish: false, export: true, manage: true },
        },
      });
    expect(customGrant.status).toBe(200);
    expect(customGrant.body.data.modules.fees.view).toBe(true);

    const feesNowAllowed = await request(app)
      .get('/api/v1/fees/pending')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(feesNowAllowed.status).toBe(200);
  });
});
