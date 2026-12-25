const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers } = require('./helpers/testFixtures');
const { Exam, ExamSchedule, ExamMark } = require('../src/models/exam.model');
const { ReportCard } = require('../src/models/reportCard.model');

describe('17 - Sub Admin Examinations, Marks, Verification, Permissioned Publication & Report Cards', () => {
  let fixtures;
  let examId;
  let student1Id;

  beforeAll(async () => {
    await Exam.deleteMany({});
    await ExamSchedule.deleteMany({});
    await ExamMark.deleteMany({});
    await ReportCard.deleteMany({});
    fixtures = await seedBaseUsers();
    student1Id = fixtures.students.studentDoc1._id.toString();
  });

  describe('Exam Categories, Class-Wise Setup & Schedule Creation', () => {
    it('allows Sub Admin (OFFICE) to create FA-1 exam, configure class setup, and schedule subjects', async () => {
      const createRes = await request(app)
        .post('/api/v1/exams')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          name: 'Formative Assessment 1 (2026-27)',
          examType: 'FORMATIVE_1',
          category: 'Formative Assessment',
          weightage: 25,
          academicYear: '2026-2027',
          startDate: '2026-08-10',
          endDate: '2026-08-15',
          classes: ['Class 10', 'Class 9'],
        });

      expect(createRes.status).toBe(201);
      examId = createRes.body.data.exam._id;
      expect(createRes.body.data.exam.examType).toBe('FORMATIVE_1');
      expect(createRes.body.data.exam.weightage).toBe(25);

      const setupRes = await request(app)
        .patch(`/api/v1/exams/${examId}/class-setup`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          classes: ['10', '9', '8'],
          classConfigs: [
            { className: '10', section: 'ALL', maxMarks: 50, passMarks: 18, subjects: ['Mathematics', 'Science'] },
          ],
        });

      expect(setupRes.status).toBe(200);
      expect(setupRes.body.data.exam.classes).toContain('8');

      const schedRes = await request(app)
        .post(`/api/v1/exams/${examId}/schedule`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          class: 'Class 10',
          section: 'A',
          subject: 'Mathematics',
          examDate: '2026-08-10',
          startTime: '09:30 AM',
          endTime: '11:00 AM',
          roomNumber: 'Hall A',
          maxMarks: 50,
          passMarks: 18,
          syllabus: 'Chapters 1-3',
        });

      expect(schedRes.status).toBe(201);
      expect(schedRes.body.data.schedule.maxMarks).toBe(50);
      expect(schedRes.body.data.schedule.roomNumber).toBe('Hall A');
    });
  });

  describe('Subject-Wise Marks Entry, Verification, Results & Report Cards', () => {
    it('loads subject marks sheet, enters marks, verifies them, calculates ranks, and generates report cards', async () => {
      const sheetRes = await request(app)
        .get(`/api/v1/exams/${examId}/marks-sheet?class=Class%2010&section=A&subject=Mathematics`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(sheetRes.status).toBe(200);
      expect(sheetRes.body.data.maxMarks).toBe(50);
      expect(sheetRes.body.data.students.some((s) => String(s.studentId) === student1Id)).toBe(true);

      const enterRes = await request(app)
        .post(`/api/v1/exams/${examId}/marks`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          class: 'Class 10',
          section: 'A',
          subject: 'Mathematics',
          marks: [{ studentId: student1Id, marksObtained: 46, remarks: 'Strong problem solving' }],
        });

      expect(enterRes.status).toBe(201);

      const verifyRes = await request(app)
        .post(`/api/v1/exams/${examId}/verify-marks`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ className: '10', section: 'A', decision: 'VERIFIED', remarks: 'Audited by Sub Admin' });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.verificationStatus).toBe('VERIFIED');
      expect(verifyRes.body.data.marks[0].verificationStatus).toBe('VERIFIED');

      const calcRes = await request(app)
        .post(`/api/v1/exams/${examId}/calculate-results?class=10&section=A`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(calcRes.status).toBe(200);
      expect(calcRes.body.data.passPercentage).toBe(100);
      expect(calcRes.body.data.ranks[0].rank).toBe(1);

      const rcRes = await request(app)
        .post(`/api/v1/exams/${examId}/report-cards`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ className: '10', section: 'A' });

      expect(rcRes.status).toBe(200);
      expect(rcRes.body.data.totalGenerated).toBe(1);
      expect(rcRes.body.data.reportCards[0].overallPercentage).toBe(92);
      expect(rcRes.body.data.reportCards[0].overallGrade).toBe('A+');
    });
  });

  describe('Permissioned Result Publication & Previous Examination Records', () => {
    it('blocks Sub Admin publication until explicitly permitted, then publishes and shows in archive', async () => {
      // Sub Admin without canPublishResults is rejected (403)
      const deniedRes = await request(app)
        .post(`/api/v1/exams/${examId}/publish`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(deniedRes.status).toBe(403);

      // Principal grants PUBLISH_RESULTS permission to OFFICE user
      const grantRes = await request(app)
        .patch(`/api/v1/exams/permissions/${fixtures.users.office._id}`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ canPublishResults: true });
      expect(grantRes.status).toBe(200);
      expect(grantRes.body.data.user.permissions.canPublishResults).toBe(true);

      // Now Sub Admin can publish results cleanly
      const pubRes = await request(app)
        .post(`/api/v1/exams/${examId}/publish`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.isPublished).toBe(true);

      // Previous examination records archive lists published exam with metrics
      const archRes = await request(app)
        .get('/api/v1/exams/archive/previous?academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(archRes.status).toBe(200);
      expect(archRes.body.data.exams.length).toBeGreaterThanOrEqual(1);
      expect(archRes.body.data.exams[0].studentsEvaluated).toBe(1);
      expect(archRes.body.data.exams[0].passPercentage).toBe(100);
    });
  });
});
