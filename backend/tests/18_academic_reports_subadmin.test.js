const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers } = require('./helpers/testFixtures');
const { Exam, ExamMark } = require('../src/models/exam.model');
const { Subject } = require('../src/models/subject.model');
const { SyllabusPlan } = require('../src/models/syllabusPlan.model');
const ClassSection = require('../src/models/classSection.model');

describe('18 - Sub Admin Comprehensive Academic Reports API Suite', () => {
  let fixtures;
  let student1Id;

  beforeAll(async () => {
    await Exam.deleteMany({});
    await ExamMark.deleteMany({});
    await Subject.deleteMany({});
    await SyllabusPlan.deleteMany({});
    await ClassSection.deleteMany({});

    fixtures = await seedBaseUsers();
    student1Id = fixtures.students.studentDoc1._id.toString();

    await ClassSection.create({
      className: '10',
      section: 'A',
      academicYear: '2026-2027',
      roomNumber: 'Room 201',
      capacity: 40,
      classTeacher: fixtures.teachers.teacherDoc1._id,
      status: 'ACTIVE',
    });

    const mathSub = await Subject.create({
      code: 'MAT-RPT-101',
      name: 'Mathematics',
      type: 'CORE',
      department: 'Mathematics',
      weeklyPeriods: 6,
      applicableClasses: ['10'],
      status: 'ACTIVE',
    });

    await SyllabusPlan.create({
      subject: mathSub._id,
      subjectCode: mathSub.code,
      subjectName: mathSub.name,
      className: '10',
      section: 'A',
      academicYear: '2026-2027',
      teacher: fixtures.teachers.teacherDoc1._id,
      chapters: [
        { chapterNumber: 1, title: 'Real Numbers', plannedPeriods: 8, status: 'COMPLETED' },
        { chapterNumber: 2, title: 'Polynomials', plannedPeriods: 8, status: 'IN_PROGRESS', completionPercentage: 50 },
      ],
    });

    const ex1 = await Exam.create({
      name: 'FA-1 Report Exam',
      examType: 'FORMATIVE_1',
      academicYear: '2026-2027',
      startDate: new Date('2026-08-01'),
      endDate: new Date('2026-08-05'),
      classes: ['10'],
      isPublished: true,
      createdBy: fixtures.users.principal._id,
    });

    const ex2 = await Exam.create({
      name: 'SA-1 Report Exam',
      examType: 'SUMMATIVE_1',
      academicYear: '2026-2027',
      startDate: new Date('2026-10-10'),
      endDate: new Date('2026-10-15'),
      classes: ['10'],
      isPublished: true,
      createdBy: fixtures.users.principal._id,
    });

    await ExamMark.create({
      exam: ex1._id,
      student: student1Id,
      class: '10',
      section: 'A',
      academicYear: '2026-2027',
      subjectMarks: [
        {
          subject: 'Mathematics',
          marksObtained: 70,
          maxMarks: 100,
          passMarks: 35,
          grade: 'B1',
          gradePoint: 8,
          enteredBy: fixtures.users.office._id,
        },
      ],
      totalMarksObtained: 70,
      totalMaxMarks: 100,
      percentage: 70,
      gpa: 8,
      overallGrade: 'B+',
      resultStatus: 'PASSED',
      rankInClass: 1,
      isPublished: true,
    });

    await ExamMark.create({
      exam: ex2._id,
      student: student1Id,
      class: '10',
      section: 'A',
      academicYear: '2026-2027',
      subjectMarks: [
        {
          subject: 'Mathematics',
          marksObtained: 90,
          maxMarks: 100,
          passMarks: 35,
          grade: 'A2',
          gradePoint: 9,
          enteredBy: fixtures.users.office._id,
        },
      ],
      totalMarksObtained: 90,
      totalMaxMarks: 100,
      percentage: 90,
      gpa: 9,
      overallGrade: 'A+',
      resultStatus: 'PASSED',
      rankInClass: 1,
      isPublished: true,
    });
  });

  it('returns all 7 comprehensive academic report datasets for Sub Admin (OFFICE)', async () => {
    const res = await request(app)
      .get('/api/v1/academic/reports?academicYear=2026-2027')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data.summary.examsEvaluatedCount).toBe(2);
    expect(data.summary.overallMeanPercentage).toBe(80);
    expect(data.summary.overallPassRate).toBe(100);
    expect(data.summary.meanSyllabusCompletion).toBe(75);

    // 1. Student Academic Reports
    const stuRpt = data.studentReports.find((r) => String(r.studentId) === student1Id);
    expect(stuRpt).toBeDefined();
    expect(stuRpt.examsTaken).toBe(2);
    expect(stuRpt.averagePercentage).toBe(80);
    expect(stuRpt.latestPercentage).toBe(90);

    // 2. Subject-Wise Performance
    const mathPerf = data.subjectPerformance.find((s) => s.subject === 'Mathematics');
    expect(mathPerf).toBeDefined();
    expect(mathPerf.averagePercentage).toBe(80);
    expect(mathPerf.highestPercentage).toBe(90);
    expect(mathPerf.lowestPercentage).toBe(70);

    // 3. Class-Wise Performance
    const cls10A = data.classPerformance.find((c) => c.className === '10' && c.section === 'A');
    expect(cls10A).toBeDefined();
    expect(cls10A.averagePercentage).toBe(80);
    expect(cls10A.syllabusCompletion).toBe(75);

    // 4. Examination Analysis
    expect(data.examinationAnalysis.length).toBe(2);
    expect(data.examinationAnalysis[1].topper.percentage).toBe(90);

    // 5. Syllabus Completion
    expect(data.syllabusCompletion.summary.averageCompletion).toBe(75);

    // 6. Student Progress Summaries
    const prog = data.studentProgressSummaries.find((p) => String(p.studentId) === student1Id);
    expect(prog.baselinePercentage).toBe(70);
    expect(prog.latestPercentage).toBe(90);
    expect(prog.delta).toBe(20);
    expect(prog.trend).toBe('IMPROVING');

    // 7. Teacher Academic Reports
    const teacherRpt = data.teacherReports.find(
      (t) => String(t.teacherId) === String(fixtures.teachers.teacherDoc1._id)
    );
    expect(teacherRpt).toBeDefined();
    expect(teacherRpt.meanSyllabusCompletion).toBe(75);
    expect(teacherRpt.subjectMeanScore).toBe(80);
    expect(teacherRpt.subjectPassRate).toBe(100);
  });

  it('blocks unauthorized roles (STUDENT, TEACHER) from accessing Sub Admin reports endpoint (403)', async () => {
    const r1 = await request(app)
      .get('/api/v1/academic/reports')
      .set('Authorization', `Bearer ${fixtures.tokens.student1}`);
    expect(r1.status).toBe(403);

    const r2 = await request(app)
      .get('/api/v1/academic/reports')
      .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
    expect(r2.status).toBe(403);
  });
});
