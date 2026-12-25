const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { StaffTask } = require('../src/models/staffTask.model');

describe('32 - Sub Admin My Profile Suite', () => {
  let fixtures;

  beforeAll(async () => {
    await resetCollections(StaffTask);
    fixtures = await seedBaseUsers();

    await StaffTask.create({
      taskCode: 'TSK-PRF-01',
      title: 'Compile Monthly Attendance Summary',
      assignedToUser: fixtures.users.office._id,
      assignedToName: fixtures.users.office.fullName,
      deadline: new Date(Date.now() + 3 * 86400000),
      status: 'IN_PROGRESS',
      progressPercent: 50,
    });
  });

  it('Retrieves Sub Admin profile with employee ID, designation, department, responsibilities, and delegated tasks', async () => {
    const res = await request(app)
      .get('/api/v1/management/profile')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);

    expect(res.status).toBe(200);
    const p = res.body.data.profile;
    expect(p.fullName).toBe(fixtures.users.office.fullName);
    expect(p.employeeId).toMatch(/^EMP-/);
    expect(p.designation).toContain('Office Administrator');
    expect(p.department).toBe('School Administration');
    expect(Array.isArray(p.responsibilities)).toBe(true);
    expect(p.responsibilities.length).toBeGreaterThanOrEqual(3);
    expect(p.assignedTasks.some((t) => t.taskCode === 'TSK-PRF-01')).toBe(true);
  });

  it('Updates contact information and profile photograph while protecting HR fields from self-modification', async () => {
    const patchRes = await request(app)
      .patch('/api/v1/management/profile')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({
        fullName: 'Ramesh Nair (Sub Admin)',
        phone: '9876500112',
        alternateEmail: 'ramesh.desk@srividya.edu.in',
        address: 'Sector 7, Seethammadhara',
        city: 'Visakhapatnam',
        state: 'Andhra Pradesh',
        pincode: '530013',
        emergencyContact: 'Lakshmi Nair',
        emergencyPhone: '9876500999',
        avatarUrl: '/uploads/avatars/office-admin.png',
        employeeId: 'EMP-HACKED-999',
        designation: 'Chief Executive Officer',
      });

    expect(patchRes.status).toBe(200);
    const updated = patchRes.body.data.profile;
    expect(updated.fullName).toBe('Ramesh Nair (Sub Admin)');
    expect(updated.phone).toBe('9876500112');
    expect(updated.city).toBe('Visakhapatnam');
    expect(updated.avatarUrl).toBe('/uploads/avatars/office-admin.png');
    expect(updated.employeeId).not.toBe('EMP-HACKED-999');
    expect(updated.designation).not.toBe('Chief Executive Officer');
  });

  it('Allows leadership roles to update their own HR fields and blocks non-admin access', async () => {
    const hrRes = await request(app)
      .patch('/api/v1/management/profile')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({
        employeeId: 'EMP-PRIN-001',
        designation: 'Principal & Academic Head',
        department: 'Executive Directorate',
        responsibilities: ['Statutory Academic Oversight', 'Board Governance'],
      });

    expect(hrRes.status).toBe(200);
    expect(hrRes.body.data.profile.employeeId).toBe('EMP-PRIN-001');
    expect(hrRes.body.data.profile.designation).toBe('Principal & Academic Head');
    expect(hrRes.body.data.profile.department).toBe('Executive Directorate');
    expect(hrRes.body.data.profile.responsibilities).toContain('Statutory Academic Oversight');

    const denied = await request(app)
      .get('/api/v1/management/profile')
      .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
    expect(denied.status).toBe(403);
  });
});
