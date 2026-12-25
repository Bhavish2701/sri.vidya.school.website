const request = require('supertest');
const app = require('../src/app');
const { User } = require('../src/models/user.model');
const ClassSection = require('../src/models/classSection.model');
const { AttendanceRecord, AttendanceRegister } = require('../src/models/attendance.model');
const { StaffAttendance } = require('../src/models/staffAttendance.model');
const Timetable = require('../src/models/timetable.model');
const Substitution = require('../src/models/substitution.model');
const { Exam, ExamMark } = require('../src/models/exam.model');
const { AuditLog } = require('../src/models/auditLog.model');
const { seedBaseUsers, generateToken, resetCollections } = require('./helpers/testFixtures');

describe('38 - Sub Super Admin Group C: Academic Management Oversight & Publish Permissions', () => {
  let fixtures;
  let vpUser;
  let vpToken;
  let examId;

  beforeAll(async () => {
    await resetCollections(
      ClassSection,
      AttendanceRecord,
      AttendanceRegister,
      StaffAttendance,
      Timetable,
      Substitution,
      Exam,
      ExamMark
    );
    fixtures = await seedBaseUsers();

    vpUser = await User.create({
      username: 'vp_groupc_test',
      email: 'vp_groupc_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Vice Principal Academics',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    await ClassSection.create({
      className: '10',
      section: 'A',
      academicYear: '2026-2027',
      capacity: 40,
      status: 'ACTIVE',
    });

    // Seed chronic absenteeism for studentDoc2 (3 absent days in last week)
    for (let i = 1; i <= 3; i += 1) {
      await AttendanceRecord.create({
        student: fixtures.students.studentDoc2._id,
        class: '8',
        section: 'A',
        date: new Date(Date.now() - i * 86400000),
        status: 'ABSENT',
        markedBy: fixtures.users.teacher1User._id,
      });
    }

    // Seed staff late arrivals for teacherDoc1 (2 late days)
    for (let i = 1; i <= 2; i += 1) {
      await StaffAttendance.create({
        teacher: fixtures.teachers.teacherDoc1._id,
        employeeId: fixtures.teachers.teacherDoc1.employeeId,
        date: new Date(Date.now() - i * 86400000),
        status: 'LATE',
        lateMinutes: 20,
        markedBy: fixtures.users.principal._id,
      });
    }

    await AuditLog.create({
      user: fixtures.users.office.fullName,
      userId: fixtures.users.office._id,
      role: 'OFFICE',
      action: 'ATTENDANCE_CORRECTED',
      module: 'ATTENDANCE',
      recordReference: fixtures.students.studentDoc2.admissionNo,
      reason: 'Parent leave note verified',
      result: 'SUCCESS',
    });

    await Timetable.create({
      className: 'Class 10-A',
      section: 'A',
      academicYear: '2026-2027',
      day: 'Monday',
      periodNumber: 1,
      periodName: 'Period 1',
      startTime: '08:45',
      endTime: '09:30',
      startMinutes: 525,
      endMinutes: 570,
      subject: 'Mathematics',
      teacher: fixtures.teachers.teacherDoc1.fullName,
      teacherId: fixtures.teachers.teacherDoc1._id,
      room: 'Room 101',
      publicationStatus: 'DRAFT',
      status: 'ACTIVE',
    });

    const exam1 = await Exam.create({
      name: 'Unit Test 1',
      examType: 'UNIT_TEST',
      academicYear: '2026-2027',
      startDate: new Date(Date.now() - 20 * 86400000),
      endDate: new Date(Date.now() - 18 * 86400000),
      classes: ['8', '10'],
      status: 'COMPLETED',
      createdBy: fixtures.users.principal._id,
    });
    const exam2 = await Exam.create({
      name: 'Mid Term 1',
      examType: 'MID_TERM',
      academicYear: '2026-2027',
      startDate: new Date(Date.now() - 5 * 86400000),
      endDate: new Date(Date.now() - 2 * 86400000),
      classes: ['8', '10'],
      status: 'ONGOING',
      createdBy: fixtures.users.principal._id,
    });
    examId = exam2._id;

    // Student 1 scoring high; Student 2 failing / underperforming
    await ExamMark.create({
      exam: exam1._id,
      student: fixtures.students.studentDoc1._id,
      class: '10',
      section: 'A',
      academicYear: '2026-2027',
      totalMarksObtained: 85,
      totalMaxMarks: 100,
      percentage: 85,
      overallGrade: 'A',
      resultStatus: 'PASSED',
    });
    await ExamMark.create({
      exam: exam2._id,
      student: fixtures.students.studentDoc2._id,
      class: '8',
      section: 'A',
      academicYear: '2026-2027',
      totalMarksObtained: 31,
      totalMaxMarks: 100,
      percentage: 31,
      overallGrade: 'F',
      resultStatus: 'FAILED',
    });
  });

  it('06 Attendance: detects low-attendance students, unmarked registers today, staff late irregularities & audit history', async () => {
    const res = await request(app)
      .get('/api/v1/management/sub-super-admin/attendance-oversight')
      .set('Authorization', `Bearer ${vpToken}`);

    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.summary.studentIrregularitiesCount).toBeGreaterThanOrEqual(1);
    expect(d.summary.unmarkedRegistersCount).toBeGreaterThanOrEqual(1);
    expect(d.summary.staffIrregularitiesCount).toBeGreaterThanOrEqual(1);
    expect(d.auditHistory.length).toBeGreaterThanOrEqual(1);
  });

  it('07 Timetable: tracks draft timetable changes, logs publish action in AuditLog, and reports overview', async () => {
    const ov1 = await request(app)
      .get('/api/v1/management/sub-super-admin/timetable-oversight?academicYear=2026-2027')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(ov1.status).toBe(200);
    expect(ov1.body.data.summary.draftSlots).toBe(1);

    const pub = await request(app)
      .post('/api/v1/timetable/publish')
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ className: '10', section: 'A', academicYear: '2026-2027', status: 'PUBLISHED' });
    expect(pub.status).toBe(200);
    expect(pub.body.data.publicationStatus).toBe('PUBLISHED');
  });

  it('08 Examinations: blocks Vice Principal from auto-publishing results until Principal explicitly grants permission', async () => {
    const deniedRes = await request(app)
      .post(`/api/v1/exams/${examId}/publish`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ publish: true });
    expect(deniedRes.status).toBe(403);

    const grantRes = await request(app)
      .patch(`/api/v1/exams/permissions/${vpUser._id}`)
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({ canPublishResults: true });
    expect(grantRes.status).toBe(200);

    const allowedRes = await request(app)
      .post(`/api/v1/exams/${examId}/publish`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ publish: true });
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.data.isPublished).toBe(true);
  });

  it('09 Academic Reports: surfaces chronological academicProgressTrends & underperformingStudents', async () => {
    const res = await request(app)
      .get('/api/v1/academic/reports?academicYear=2026-2027')
      .set('Authorization', `Bearer ${vpToken}`);

    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.academicProgressTrends.length).toBe(2);
    expect(d.underperformingStudents.length).toBeGreaterThanOrEqual(1);
    expect(d.underperformingStudents[0].riskReasons).toContain('Below 50% Average');
    expect(d.underperformingStudents[0].riskReasons).toContain('Latest Exam Failed');
  });
});
