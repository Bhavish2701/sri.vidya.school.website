const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const { seedBaseUsers } = require('./helpers/testFixtures');

describe('04 - Teachers Module API Test Suite', () => {
  let fixtures;

  beforeAll(async () => {
    fixtures = await seedBaseUsers();
  });

  describe('POST /api/v1/teachers', () => {
    it('should successfully create a new teacher profile when authorized (201)', async () => {
      const res = await request(app)
        .post('/api/v1/teachers')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          employeeId: 'EMP-T3003',
          fullName: 'Ramesh Varma',
          gender: 'male',
          email: 'ramesh.varma@srividya.edu.in',
          phone: '9876599999',
          qualification: 'M.Sc Physics, B.Ed',
          specialization: 'Physics',
          assignedClasses: [
            { class: '10', section: 'A', subject: 'Physics' },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const teacherObj = res.body.data.teacher || res.body.data;
      expect(teacherObj.employeeId).toBe('EMP-T3003');
    });

    it('should fail with 422 validation error when required teacher fields are missing', async () => {
      const res = await request(app)
        .post('/api/v1/teachers')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          qualification: 'B.Ed',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.errors).toBeDefined();
    });

    it('should fail with 409 conflict when duplicate employee ID is submitted', async () => {
      const res = await request(app)
        .post('/api/v1/teachers')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          employeeId: 'EMP-T3003',
          fullName: 'Duplicate Ramesh',
          gender: 'male',
          email: 'dup.ramesh@srividya.edu.in',
          phone: '9876599998',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('should forbid STUDENT from creating a teacher (403)', async () => {
      const res = await request(app)
        .post('/api/v1/teachers')
        .set('Authorization', `Bearer ${fixtures.tokens.student1}`)
        .send({
          employeeId: 'EMP-HACK',
          fullName: 'Unauthorized Teacher',
          gender: 'male',
          email: 'hack@school.com',
          phone: '9876599997',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/teachers and GET /api/v1/teachers/:id', () => {
    it('should return teacher directory list (200)', async () => {
      const res = await request(app)
        .get('/api/v1/teachers')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should return individual teacher details by ID (200)', async () => {
      const teacherId = fixtures.teachers.teacherDoc1._id.toString();
      const res = await request(app)
        .get(`/api/v1/teachers/${teacherId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const teacherObj = res.body.data.teacher || res.body.data;
      expect(teacherObj._id).toBe(teacherId);
    });

    it('should return 404 for non-existent teacher ID', async () => {
      const nonExistentId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .get(`/api/v1/teachers/${nonExistentId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Teacher Self-Service & Leave Management', () => {
    it('teacher should be able to view their own profile (200)', async () => {
      const res = await request(app)
        .get('/api/v1/teachers/me')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('teacher should be able to submit a leave application (201)', async () => {
      const res = await request(app)
        .post('/api/v1/teachers/leaves')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({
          leaveType: 'CASUAL',
          startDate: '2026-10-01',
          endDate: '2026-10-02',
          reason: 'Family function in hometown',
        });

      expect([200, 201]).toContain(res.status);
      expect(res.body.success).toBe(true);
    });

    it('should fail with 422 when leave request has missing fields', async () => {
      const res = await request(app)
        .post('/api/v1/teachers/leaves')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Sub Admin (OFFICE) Faculty & Staff Operations & Account/Permission RBAC', () => {
    it('should allow Sub Admin to preview/check employee ID, create faculty without account, update profile, allocations, employee ID, and status', async () => {
      const nextRes = await request(app)
        .get('/api/v1/teachers/employee-ids/next')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(nextRes.status).toBe(200);
      expect(nextRes.body.data.nextEmployeeId).toMatch(/^SV-TEA-\d{3,}$/);

      const createRes = await request(app)
        .post('/api/v1/teachers')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          employeeId: 'SV-TEA-701',
          fullName: 'K. Hymavathi',
          gender: 'female',
          designation: 'Senior PGT Faculty',
          department: 'Mathematics',
          employmentType: 'Permanent',
          qualification: 'M.Sc, B.Ed',
          experienceYears: 8,
          specialization: 'Mathematics',
          assignedSubjects: ['Mathematics', 'Vedic Math'],
          email: 'hymavathi.subadmin@srividya.edu.in',
          phone: '9848077701',
        });

      expect(createRes.status).toBe(201);
      const teacher = createRes.body.data.teacher;
      expect(teacher.employeeId).toBe('SV-TEA-701');
      expect(teacher.accountStatus).toBe('PENDING_PROVISIONING');
      expect(teacher.user).toBeUndefined();

      const empRes = await request(app)
        .patch(`/api/v1/teachers/${teacher._id}/employee-id`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ employeeId: 'SV-TEA-702', reason: 'Corrected HR serial' });

      expect(empRes.status).toBe(200);
      expect(empRes.body.data.teacher.employeeId).toBe('SV-TEA-702');

      const allocRes = await request(app)
        .patch(`/api/v1/teachers/${teacher._id}/allocations`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          assignedSubjects: ['Mathematics', 'Statistics'],
          assignedClasses: [{ class: '9', section: 'A', subject: 'Mathematics', isClassTeacher: true }],
          reason: 'Class 9-A Class Teacher allocation',
        });

      expect(allocRes.status).toBe(200);
      expect(allocRes.body.data.teacher.assignedSubjects).toContain('Statistics');
      expect(allocRes.body.data.teacher.assignedClasses[0].isClassTeacher).toBe(true);

      const editRes = await request(app)
        .patch(`/api/v1/teachers/${teacher._id}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          designation: 'Head of Department (HOD)',
          department: 'Mathematics',
          phone: '9848077702',
          emergencyContact: { name: 'K. Rao', relation: 'Spouse', phone: '9848099900' },
          auditReason: 'Updated HOD designation and emergency contact',
        });

      expect(editRes.status).toBe(200);
      expect(editRes.body.data.teacher.designation).toBe('Head of Department (HOD)');

      const statusRes = await request(app)
        .patch(`/api/v1/teachers/${teacher._id}/status`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'ON_LEAVE', reason: 'Approved maternity leave' });

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.teacher.status).toBe('ON_LEAVE');
    });

    it('should forbid Sub Admin (OFFICE) from account creation and permission assignment (403)', async () => {
      const targetId = fixtures.teachers.teacherDoc1._id.toString();

      const createWithAcc = await request(app)
        .post('/api/v1/teachers')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          employeeId: 'SV-TEA-799',
          fullName: 'Restricted Account Attempt',
          gender: 'male',
          email: 'restricted.attempt@srividya.edu.in',
          phone: '9848077799',
          createAccount: true,
        });
      expect(createWithAcc.status).toBe(403);

      const provRes = await request(app)
        .post(`/api/v1/teachers/${targetId}/account`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ isActive: true });
      expect(provRes.status).toBe(403);

      const permRes = await request(app)
        .patch(`/api/v1/teachers/${targetId}/permissions`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ permissions: { canCreateExams: true } });
      expect(permRes.status).toBe(403);

      const patchPermsRes = await request(app)
        .patch(`/api/v1/teachers/${targetId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ permissions: { canCreateExams: true } });
      expect(patchPermsRes.status).toBe(403);
    });

    it('should allow Principal to provision account and assign permissions (200)', async () => {
      const targetId = fixtures.teachers.teacherDoc1._id.toString();

      const provRes = await request(app)
        .post(`/api/v1/teachers/${targetId}/account`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ isActive: true });
      expect(provRes.status).toBe(200);
      expect(provRes.body.data.teacher.accountStatus).toBe('ACTIVE');

      const permRes = await request(app)
        .patch(`/api/v1/teachers/${targetId}/permissions`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ permissions: { canCreateExams: true, canEnterMarks: true }, reason: 'Exam coordinator duty' });
      expect(permRes.status).toBe(200);
      expect(permRes.body.data.teacher.permissions.canCreateExams).toBe(true);
    });
  });
});
