const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers } = require('./helpers/testFixtures');
const { Subject } = require('../src/models/subject.model');
const { SyllabusPlan } = require('../src/models/syllabusPlan.model');
const AcademicYear = require('../src/models/academicYear.model');
const ClassSection = require('../src/models/classSection.model');
const { Teacher } = require('../src/models/teacher.model');

describe('14 - Subjects & Syllabus Sub Admin Management API Suite', () => {
  let fixtures;
  let customYearId;
  let subjectId;
  let teacherId;
  let classSectionId;
  let planId;
  let chapter1Id;
  let chapter2Id;
  let docId;
  let uploadedFileRelPath;

  beforeAll(async () => {
    await Subject.deleteMany({});
    await SyllabusPlan.deleteMany({});
    await AcademicYear.deleteMany({});
    await ClassSection.deleteMany({});
    fixtures = await seedBaseUsers();

    const t = await Teacher.create({
      employeeId: 'EMP-SUBJ-01',
      fullName: 'Sri B. Narayana',
      gender: 'male',
      email: 'narayana.subj@srividya.edu.in',
      phone: '9876540001',
      designation: 'Senior Mathematics Teacher',
      department: 'Mathematics',
      qualification: 'M.Sc, B.Ed',
      specialization: 'Mathematics',
      status: 'ACTIVE',
      isActive: true,
    });
    teacherId = t._id.toString();

    const cs = await ClassSection.create({
      className: '10',
      section: 'A',
      academicYear: '2026-2027',
      roomNumber: 'Room 201',
      capacity: 40,
      status: 'ACTIVE',
    });
    classSectionId = cs._id.toString();
  });

  afterAll(async () => {
    if (uploadedFileRelPath && uploadedFileRelPath.startsWith('/uploads/syllabus/')) {
      const diskPath = path.resolve(__dirname, '..', uploadedFileRelPath.replace(/^\//, ''));
      if (fs.existsSync(diskPath)) {
        try {
          fs.unlinkSync(diskPath);
        } catch (e) {}
      }
    }
  });

  describe('Academic Year Configuration', () => {
    it('auto-seeds default academic years and lets Sub Admin create, edit, and set current year', async () => {
      const listRes = await request(app)
        .get('/api/v1/academic/years')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.years.length).toBeGreaterThanOrEqual(3);

      const createRes = await request(app)
        .post('/api/v1/academic/years')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          name: '2028-2029',
          startDate: '2028-06-01',
          endDate: '2029-04-30',
          status: 'UPCOMING',
        });

      expect(createRes.status).toBe(201);
      customYearId = createRes.body.data.year._id;

      const patchRes = await request(app)
        .patch(`/api/v1/academic/years/${customYearId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'ACTIVE' });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.year.status).toBe('ACTIVE');

      // Re-activate 2026-2027 as current for subsequent tests
      const yr2627 = listRes.body.data.years.find((y) => y.name === '2026-2027');
      const setCurRes = await request(app)
        .patch(`/api/v1/academic/years/${yr2627._id}/set-current`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(setCurRes.status).toBe(200);
      expect(setCurRes.body.data.year.isCurrent).toBe(true);
    });
  });

  describe('Subject Directory Management', () => {
    it('initializes core subjects and lets Sub Admin create and update subjects', async () => {
      const seedRes = await request(app)
        .post('/api/v1/academic/subjects/seed-defaults')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({});

      expect(seedRes.status).toBe(200);
      expect(seedRes.body.data.createdCount).toBeGreaterThanOrEqual(5);

      const createRes = await request(app)
        .post('/api/v1/academic/subjects')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          code: 'ROB-111',
          name: 'Robotics & AI',
          type: 'LAB',
          department: 'STEM Labs',
          weeklyPeriods: 3,
          maxMarks: 100,
          passingMarks: 40,
          applicableClasses: ['Class 8', 'Class 9', 'Class 10'],
        });

      expect(createRes.status).toBe(201);
      const created = createRes.body.data.subject;
      expect(created.code).toBe('ROB-111');
      expect(created.applicableClasses).toEqual(['8', '9', '10']);
      subjectId = created._id;

      const patchRes = await request(app)
        .patch(`/api/v1/academic/subjects/${subjectId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ weeklyPeriods: 4, textbook: 'Practical Robotics Workbook' });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.subject.weeklyPeriods).toBe(4);
      expect(patchRes.body.data.subject.textbook).toBe('Practical Robotics Workbook');

      // Blocks non-admin teacher from creating subjects
      const forbidRes = await request(app)
        .post('/api/v1/academic/subjects')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({ code: 'BLK-999', name: 'Blocked', type: 'CORE' });
      expect(forbidRes.status).toBe(403);
    });
  });

  describe('Subject Allocation by Class & Teacher Assignment', () => {
    it('allocates Robotics & AI to Class 10 Section A with assigned teacher & weekly periods', async () => {
      const res = await request(app)
        .post('/api/v1/academic/subjects/allocate')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          subjectId,
          className: 'Class 10',
          section: 'A',
          academicYear: '2026-2027',
          teacherId,
          weeklyPeriods: 4,
          syllabusVersion: 'v2.0',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const plan = res.body.data.plan;
      expect(plan.className).toBe('10');
      expect(plan.section).toBe('A');
      expect(plan.teacher._id).toBe(teacherId);
      expect(plan.weeklyPeriods).toBe(4);
      planId = plan._id;

      const csDoc = await ClassSection.findById(classSectionId).lean();
      expect(csDoc.subjectAllocations.some((a) => String(a.subject) === subjectId)).toBe(true);

      const tDoc = await Teacher.findById(teacherId).lean();
      expect(
        tDoc.assignedClasses.some(
          (a) => a.class === '10' && a.section === 'A' && a.subject === 'Robotics & AI'
        )
      ).toBe(true);
    });
  });

  describe('Chapter Management & Syllabus Completion Tracking', () => {
    it('adds chapters and automatically computes syllabus completion percentages', async () => {
      const ch1Res = await request(app)
        .post(`/api/v1/academic/syllabus/${planId}/chapters`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          chapterNumber: 1,
          title: 'Sensors & Actuators',
          topics: 'IR Sensors, Servo Motors',
          plannedPeriods: 10,
          status: 'COMPLETED',
        });

      expect(ch1Res.status).toBe(201);
      expect(ch1Res.body.data.plan.totalChapters).toBe(1);
      expect(ch1Res.body.data.plan.completedChapters).toBe(1);
      expect(ch1Res.body.data.plan.completionPercentage).toBe(100);
      chapter1Id = ch1Res.body.data.plan.chapters[0]._id;

      const ch2Res = await request(app)
        .post(`/api/v1/academic/syllabus/${planId}/chapters`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          chapterNumber: 2,
          title: 'Microcontroller Programming',
          topics: ['GPIO', 'PWM'],
          plannedPeriods: 10,
          status: 'NOT_STARTED',
        });

      expect(ch2Res.status).toBe(201);
      expect(ch2Res.body.data.plan.totalChapters).toBe(2);
      expect(ch2Res.body.data.plan.completionPercentage).toBe(50);
      chapter2Id = ch2Res.body.data.plan.chapters[1]._id;

      const updRes = await request(app)
        .patch(`/api/v1/academic/syllabus/${planId}/chapters/${chapter2Id}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'IN_PROGRESS', completionPercentage: 50 });

      expect(updRes.status).toBe(200);
      expect(updRes.body.data.plan.completionPercentage).toBe(75);
    });
  });

  describe('Syllabus Uploads & Subject-Wise Progress Reports', () => {
    it('uploads a syllabus PDF document, computes class syllabusCompletion, and generates subject-wise progress reports', async () => {
      const samplePdfBase64 = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n').toString('base64');
      const upRes = await request(app)
        .post(`/api/v1/academic/syllabus/${planId}/documents`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Class 10 Robotics Curriculum PDF',
          version: 'v2.1',
          fileName: 'robotics-class10.pdf',
          dataUrl: `data:application/pdf;base64,${samplePdfBase64}`,
          notes: 'Board-aligned practical syllabus',
        });

      expect(upRes.status).toBe(201);
      const uploadedDocs = upRes.body.data.plan.documents;
      expect(uploadedDocs.length).toBe(1);
      expect(uploadedDocs[0].fileUrl).toMatch(/^\/uploads\/syllabus\/.+robotics-class10\.pdf$/);
      docId = uploadedDocs[0]._id;
      uploadedFileRelPath = uploadedDocs[0].fileUrl;

      const reportRes = await request(app)
        .get('/api/v1/academic/syllabus/reports?academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(reportRes.status).toBe(200);
      expect(reportRes.body.data.summary.totalPlans).toBe(1);
      expect(reportRes.body.data.summary.averageCompletion).toBe(75);
      expect(reportRes.body.data.subjectBreakdown[0].code || reportRes.body.data.subjectBreakdown[0].subjectCode).toBe('ROB-111');

      const delDocRes = await request(app)
        .delete(`/api/v1/academic/syllabus/${planId}/documents/${docId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(delDocRes.status).toBe(200);
      expect(delDocRes.body.data.plan.documents.length).toBe(0);
    });
  });
});
