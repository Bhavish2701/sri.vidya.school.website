const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers } = require('./helpers/testFixtures');
const { Student } = require('../src/models/student.model');
const { Teacher } = require('../src/models/teacher.model');
const ClassSection = require('../src/models/classSection.model');
const { SchoolClass } = require('../src/models/schoolClass.model');

describe('13 - Classes & Sections Sub Admin Management API Suite', () => {
  let fixtures;
  let lkgSectionCId;
  let nurserySectionAId;
  let class10SectionAId;
  let teacher1Id;
  let teacher2Id;
  let student1Id;

  beforeAll(async () => {
    await ClassSection.deleteMany({});
    await SchoolClass.deleteMany({});
    fixtures = await seedBaseUsers();

    // Ensure two clean teachers exist for Class Teacher assignment tests
    const t1 = await Teacher.create({
      employeeId: 'EMP-CLS-01',
      fullName: 'Smt. Lavanya Devi',
      gender: 'female',
      email: 'lavanya.cls01@srividya.edu.in',
      phone: '9876511001',
      designation: 'Pre-Primary Lead',
      department: 'Pre-Primary',
      qualification: 'B.A, NTT',
      specialization: 'Early Childhood',
      status: 'ACTIVE',
      isActive: true,
    });
    const t2 = await Teacher.create({
      employeeId: 'EMP-CLS-02',
      fullName: 'Sri Prakash Rao',
      gender: 'male',
      email: 'prakash.cls02@srividya.edu.in',
      phone: '9876511002',
      designation: 'Class Teacher',
      department: 'Languages',
      qualification: 'M.A, B.Ed',
      specialization: 'English',
      status: 'ACTIVE',
      isActive: true,
    });
    teacher1Id = t1._id.toString();
    teacher2Id = t2._id.toString();

    const s1 = await Student.create({
      admissionNo: 'SV-CLS-101',
      fullName: 'Ananya Reddy',
      gender: 'female',
      class: 'Nursery',
      section: 'A',
      status: 'ACTIVE',
      parentGuardian: {
        fatherName: 'Venkat Reddy',
        primaryPhone: '9876511223',
      },
    });
    student1Id = s1._id.toString();
  });

  describe('Nursery to Class 10 + LKG & UKG Structure & Initialization', () => {
    it('allows Sub Admin (OFFICE) to seed default Sections A & B across Nursery, LKG, UKG, Class 1–10', async () => {
      const res = await request(app)
        .post('/api/v1/academic/classes/seed-defaults')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ academicYear: '2026-2027', sections: ['A', 'B'], capacity: 40 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const classes = res.body.data.classes;
      expect(Array.isArray(classes)).toBe(true);

      const classNames = new Set(classes.map((c) => c.className));
      expect(classNames.has('Nursery')).toBe(true);
      expect(classNames.has('LKG')).toBe(true);
      expect(classNames.has('UKG')).toBe(true);
      for (let i = 1; i <= 10; i++) {
        expect(classNames.has(String(i))).toBe(true);
      }

      const nurseryA = classes.find((c) => c.className === 'Nursery' && c.section === 'A');
      const class10A = classes.find((c) => c.className === '10' && c.section === 'A');
      expect(nurseryA).toBeDefined();
      expect(nurseryA.enrolledCount).toBeGreaterThanOrEqual(1);
      expect(class10A).toBeDefined();

      nurserySectionAId = nurseryA._id;
      class10SectionAId = class10A._id;
    });
  });

  describe('Add & Edit Classes / Sections', () => {
    it('allows Sub Admin (OFFICE) to create a custom section for LKG with capacity & room', async () => {
      const res = await request(app)
        .post('/api/v1/academic/classes')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          className: 'LKG',
          section: 'C',
          academicYear: '2026-2027',
          roomNumber: 'Pre-Primary 103',
          capacity: 30,
          status: 'ACTIVE',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const cls = res.body.data.class;
      expect(cls.className).toBe('LKG');
      expect(cls.section).toBe('C');
      expect(cls.capacity).toBe(30);
      expect(cls.roomNumber).toBe('Pre-Primary 103');
      expect(cls.status).toBe('ACTIVE');
      lkgSectionCId = cls._id;
    });

    it('normalizes "Class 9" to "9" and rejects duplicate (className, section, academicYear) with 409', async () => {
      const res = await request(app)
        .post('/api/v1/academic/classes')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          className: 'Class 9',
          section: 'A',
          academicYear: '2026-2027',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('allows Sub Admin to edit roomNumber and capacity on a class section', async () => {
      const res = await request(app)
        .patch(`/api/v1/academic/classes/${lkgSectionCId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          roomNumber: 'PP-Wing-105',
          capacity: 35,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.class.roomNumber).toBe('PP-Wing-105');
      expect(res.body.data.class.capacity).toBe(35);
    });

    it('blocks non-admin teacher from creating or editing class sections (403)', async () => {
      const res = await request(app)
        .post('/api/v1/academic/classes')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({
          className: 'UKG',
          section: 'D',
          academicYear: '2026-2027',
        });

      expect(res.status).toBe(403);
    });
  });

  describe('Class Teacher Assignment', () => {
    it('assigns and updates Class Teacher cleanly, clearing previous class teacher flag', async () => {
      const res1 = await request(app)
        .post(`/api/v1/academic/classes/${lkgSectionCId}/assign-teacher`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ teacherId: teacher1Id, isClassTeacher: true });

      expect(res1.status).toBe(200);
      expect(res1.body.data.class.classTeacher._id).toBe(teacher1Id);

      const res2 = await request(app)
        .post(`/api/v1/academic/classes/${lkgSectionCId}/assign-teacher`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ teacherId: teacher2Id, isClassTeacher: true });

      expect(res2.status).toBe(200);
      expect(res2.body.data.class.classTeacher._id).toBe(teacher2Id);

      const prevTeacherDoc = await Teacher.findById(teacher1Id).lean();
      const prevFlag = (prevTeacherDoc.assignedClasses || []).find(
        (a) => a.class === 'LKG' && a.section === 'C'
      );
      expect(prevFlag ? prevFlag.isClassTeacher : false).toBe(false);
    });
  });

  describe('Student Allocation & Live Class Strength', () => {
    it('allocates a student from Nursery-A to LKG-C and updates classStrength on both sections', async () => {
      const res = await request(app)
        .post(`/api/v1/academic/classes/${lkgSectionCId}/allocate-students`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentIds: [student1Id],
          reason: 'Promoted to LKG Section C',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.class.enrolledCount).toBe(1);
      expect(res.body.data.class.availableSeats).toBe(34);
      expect(res.body.data.class.students.some((s) => s._id === student1Id)).toBe(true);

      const updatedStudent = await Student.findById(student1Id).lean();
      expect(updatedStudent.class).toBe('LKG');
      expect(updatedStudent.section).toBe('C');
    });
  });

  describe('Active / Inactive Sections Toggle & Guardrails', () => {
    it('marks a section INACTIVE, blocks student allocation while INACTIVE, and reactivates cleanly', async () => {
      const offRes = await request(app)
        .patch(`/api/v1/academic/classes/${class10SectionAId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'INACTIVE' });

      expect(offRes.status).toBe(200);
      expect(offRes.body.data.class.status).toBe('INACTIVE');

      const allocBlocked = await request(app)
        .post(`/api/v1/academic/classes/${class10SectionAId}/allocate-students`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ studentIds: [student1Id] });

      expect(allocBlocked.status).toBe(400);

      const onRes = await request(app)
        .patch(`/api/v1/academic/classes/${class10SectionAId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'ACTIVE' });

      expect(onRes.status).toBe(200);
      expect(onRes.body.data.class.status).toBe('ACTIVE');
    });
  });
});
