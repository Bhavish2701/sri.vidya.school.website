const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, generateToken } = require('./helpers/testFixtures');
const { User } = require('../src/models/user.model');

describe('48 - Super Admin Principal Portal: User, Platform, Backup & Config Governance', () => {
  let fixtures;
  let ssaUser;
  let ssaToken;
  let createdUserId;

  beforeAll(async () => {
    fixtures = await seedBaseUsers();
    ssaUser = await User.create({
      username: 'ssa_super_nav_test',
      email: 'ssa_super_nav_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Vice Principal Nav Check',
      role: 'SUB_SUPER_ADMIN',
    });
    ssaToken = generateToken(ssaUser);
  });

  it('Allows Principal and Super Admin to manage users, platform overview, backups, and system configuration', async () => {
    const listRes = await request(app)
      .get('/api/v1/management/super-admin/users')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.total).toBeGreaterThanOrEqual(4);

    // Principal cannot create SUPER_ADMIN account (403), while SUPER_ADMIN can
    const prinEscDenied = await request(app)
      .post('/api/v1/management/super-admin/users')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({
        fullName: 'Blocked Escalation',
        username: 'blocked_sa_99',
        email: 'blocked_sa_99@srividya.edu.in',
        password: 'Password@123',
        role: 'SUPER_ADMIN',
      });
    expect(prinEscDenied.status).toBe(403);

    // Principal provisions a new SUB_ADMIN account cleanly
    const createRes = await request(app)
      .post('/api/v1/management/super-admin/users')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({
        fullName: 'Sita Devi',
        username: 'sita_subadmin_48',
        email: 'sita48@srividya.edu.in',
        password: 'Password@123',
        role: 'SUB_ADMIN',
        employeeId: 'EMP-4801',
        designation: 'Admissions Coordinator',
        department: 'Admissions',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.user.role).toBe('SUB_ADMIN');
    createdUserId = createRes.body.data.user._id;

    // Suspend & reactivate user
    const suspendRes = await request(app)
      .patch(`/api/v1/management/super-admin/users/${createdUserId}/status`)
      .set('Authorization', `Bearer ${fixtures.tokens.superAdmin}`)
      .send({ accountStatus: 'Suspended' });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.user.isActive).toBe(false);

    const activateRes = await request(app)
      .patch(`/api/v1/management/super-admin/users/${createdUserId}/status`)
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({ accountStatus: 'Active' });
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.user.isActive).toBe(true);

    // Platform overview + Backups + School Config
    const platOv = await request(app)
      .get('/api/v1/management/super-admin/platform-overview')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`);
    expect(platOv.status).toBe(200);
    expect(platOv.body.data.totalUsers).toBeGreaterThanOrEqual(5);

    const bkpRes = await request(app)
      .get('/api/v1/backups')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`);
    expect(bkpRes.status).toBe(200);

    const cfgRes = await request(app)
      .get('/api/v1/schools/config/INST-001')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`);
    expect(cfgRes.status).toBe(200);
  });

  it('Strictly blocks Sub Super Admin (Vice Principal) and Sub Admin (OFFICE) from Super Admin user, platform & backup modules', async () => {
    for (const tok of [ssaToken, fixtures.tokens.office]) {
      const uRes = await request(app)
        .get('/api/v1/management/super-admin/users')
        .set('Authorization', `Bearer ${tok}`);
      expect(uRes.status).toBe(403);

      const pRes = await request(app)
        .get('/api/v1/management/super-admin/platform-overview')
        .set('Authorization', `Bearer ${tok}`);
      expect(pRes.status).toBe(403);

      const bRes = await request(app)
        .get('/api/v1/backups')
        .set('Authorization', `Bearer ${tok}`);
      expect(bRes.status).toBe(403);
    }
  });
});
