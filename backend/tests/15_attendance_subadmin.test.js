const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers } = require('./helpers/testFixtures');
const { Student } = require('../src/models/student.model');
const { AttendanceRecord, AttendanceRegister } = require('../src/models/attendance.model');
const { StaffAttendance } = require('../src/models/staffAttendance.model');
const { CorrectionRequest } = require('../src/models/correctionRequest.model');

describe('15 - Sub Admin Attendance Management API Suite', () => {
  let fixtures;
  let stu1Id;
  let stu2Id;
  let stu3Id;
  let teacher1Id;
  let teacher2Id;
  let corrReqId;
  let studentRecordId;
  let lateStaffRecordId;

  beforeAll(async () => {
    await AttendanceRecord.deleteMany({});
    await AttendanceRegister.deleteMany({});
    await StaffAttendance.deleteMany({});
    await CorrectionRequest.deleteMany({});
    fixtures = await seedBaseUsers();
    teacher1Id = fixtures.teachers.teacherDoc1._id.toString();
    teacher2Id = fixtures.teachers.teacherDoc2._id.toString();

    // Add two extra active students in Class 10-A so we test PRESENT, ABSENT, LEAVE together
    const s2 = await Student.create({
      admissionNo: 'ADM-ATT-1002',
      fullName: 'Meera Nair',
      gender: 'female',
      class: '10',
      section: 'A',
      rollNo: '1002',
      status: 'ACTIVE',
    });
    const s3 = await Student.create({
      admissionNo: 'ADM-ATT-1003',
      fullName: 'Kiran Verma',
      gender: 'male',
      class: '10',
      section: 'A',
      rollNo: '1003',
      status: 'ACTIVE',
    });

    stu1Id = fixtures.students.studentDoc1._id.toString();
    stu2Id = s2._id.toString();
    stu3Id = s3._id.toString();
  });

  describe('Class & Section Selection + Daily Sheet (Present, Absent, Leave)', () => {
    it('loads daily roster for Class 10 Section A and saves Present, Absent, and Leave statuses', async () => {
      const getRes = await request(app)
        .get('/api/v1/attendance/classes/Class%2010/A/students?date=2026-10-12')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.class).toBe('10');
      expect(getRes.body.data.section).toBe('A');
      expect(getRes.body.data.totalStudents).toBeGreaterThanOrEqual(3);

      const markRes = await request(app)
        .post('/api/v1/attendance/mark')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          class: 'Class 10',
          section: 'A',
          date: '2026-10-12',
          records: [
            { studentId: stu1Id, status: 'PRESENT', remarks: 'On time' },
            { studentId: stu2Id, status: 'ABSENT', remarks: 'Uninformed' },
            { studentId: stu3Id, status: 'LEAVE', remarks: 'Approved medical leave' },
          ],
        });

      expect(markRes.status).toBe(201);
      expect(markRes.body.data.presentCount).toBe(1);
      expect(markRes.body.data.absentCount).toBe(1);
      expect(markRes.body.data.leaveCount).toBe(1);

      const reloadRes = await request(app)
        .get('/api/v1/attendance/classes/10/A/students?date=2026-10-12')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(reloadRes.status).toBe(200);
      expect(reloadRes.body.data.isMarked).toBe(true);
      const stu3Entry = reloadRes.body.data.students.find((s) => String(s.studentId) === stu3Id);
      expect(stu3Entry.currentStatus).toBe('LEAVE');
      expect(stu3Entry.alreadyMarked).toBe(true);
    });
  });

  describe('Attendance Correction Requests', () => {
    it('submits an attendance correction request and applies approval to the daily register', async () => {
      const createRes = await request(app)
        .post('/api/v1/attendance/management/corrections')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentId: stu2Id,
          date: '2026-10-12',
          currentValue: 'ABSENT',
          requestedValue: 'LEAVE',
          reason: 'Parent submitted doctor certificate',
        });

      expect(createRes.status).toBe(201);
      corrReqId = createRes.body.data.request._id;

      const listRes = await request(app)
        .get('/api/v1/attendance/management/corrections')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.corrections.some((c) => c.requestObjectId === corrReqId)).toBe(true);

      const reviewRes = await request(app)
        .patch(`/api/v1/attendance/management/corrections/${corrReqId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ decision: 'APPROVED', remarks: 'Verified medical note' });

      expect(reviewRes.status).toBe(200);
      expect(reviewRes.body.data.request.status).toBe('APPROVED');

      const rosterRes = await request(app)
        .get('/api/v1/attendance/classes/10/A/students?date=2026-10-12')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      const stu2Updated = rosterRes.body.data.students.find((s) => String(s.studentId) === stu2Id);
      expect(stu2Updated.currentStatus).toBe('LEAVE');
      studentRecordId = stu2Updated.recordId;
      expect(rosterRes.body.data.summary.leaveCount).toBe(2);
      expect(rosterRes.body.data.summary.absentCount).toBe(0);
    });
  });

  describe('Staff Attendance, Late Arrivals & Monthly Staff Reports', () => {
    it('loads active employee roster and marks staff attendance with auto-detected late arrival', async () => {
      const dailyRes = await request(app)
        .get('/api/v1/attendance/staff/daily?date=2026-10-15')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(dailyRes.status).toBe(200);
      expect(dailyRes.body.data.staff.length).toBeGreaterThanOrEqual(2);

      const markRes = await request(app)
        .post('/api/v1/attendance/staff/mark')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          date: '2026-10-15',
          records: [
            { teacherId: teacher1Id, status: 'PRESENT', checkInTime: '08:30', remarks: 'On time' },
            { teacherId: teacher2Id, status: 'PRESENT', checkInTime: '09:10', remarks: 'Traffic delay' },
          ],
        });

      expect(markRes.status).toBe(201);
      expect(markRes.body.data.presentCount).toBe(1);
      expect(markRes.body.data.lateCount).toBe(1);

      const lateHistoryRes = await request(app)
        .get('/api/v1/attendance/staff/history?lateOnly=true')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(lateHistoryRes.status).toBe(200);
      expect(lateHistoryRes.body.data.records.length).toBe(1);
      expect(lateHistoryRes.body.data.records[0].lateMinutes).toBe(25);
      expect(lateHistoryRes.body.data.records[0].isLate).toBe(true);
      lateStaffRecordId = lateHistoryRes.body.data.records[0]._id;
    });

    it('generates monthly staff attendance report and allows authorised edit with audit log', async () => {
      const reportRes = await request(app)
        .get('/api/v1/attendance/staff/monthly-report?month=2026-10')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(reportRes.status).toBe(200);
      expect(reportRes.body.data.workingDays).toBe(1);
      expect(reportRes.body.data.totalLateArrivals).toBe(1);

      const corrRes = await request(app)
        .patch(`/api/v1/attendance/staff/records/${lateStaffRecordId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          status: 'PRESENT',
          checkInTime: '08:40',
          lateMinutes: 0,
          reason: 'Principal approved transport delay waiver',
        });

      expect(corrRes.status).toBe(200);
      expect(corrRes.body.data.record.status).toBe('PRESENT');
      expect(corrRes.body.data.record.correctionHistory.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Authorised Personnel Edit & Correction Enforcement', () => {
    it('blocks unauthorized roles (TEACHER, STUDENT, PARENT) from editing or correcting student or staff attendance (403)', async () => {
      const r1 = await request(app)
        .patch(`/api/v1/attendance/records/${studentRecordId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({ status: 'PRESENT', remarks: 'Unauthorized change' });
      expect(r1.status).toBe(403);

      const r2 = await request(app)
        .post('/api/v1/attendance/corrections')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({ recordId: studentRecordId, newStatus: 'ABSENT', reason: 'Unauthorized' });
      expect(r2.status).toBe(403);

      const r3 = await request(app)
        .patch(`/api/v1/attendance/management/corrections/${corrReqId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.parent1}`)
        .send({ decision: 'APPROVED' });
      expect(r3.status).toBe(403);

      const r4 = await request(app)
        .post('/api/v1/attendance/staff/mark')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({ date: '2026-10-16', records: [{ teacherId: teacher1Id, status: 'PRESENT' }] });
      expect(r4.status).toBe(403);

      const r5 = await request(app)
        .patch(`/api/v1/attendance/staff/records/${lateStaffRecordId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.student1}`)
        .send({ status: 'ABSENT', reason: 'Unauthorized' });
      expect(r5.status).toBe(403);
    });
  });

  describe('Monthly Attendance Reports', () => {
    it('returns student-wise and class-wise monthly attendance summary with Leave tracking', async () => {
      const res = await request(app)
        .get('/api/v1/attendance/management/monthly-summary?month=2026-10&class=10&section=A')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(res.status).toBe(200);
      expect(res.body.data.selectedMonth).toBe('2026-10');
      expect(res.body.data.workingDays).toBeGreaterThanOrEqual(1);

      const rows = res.body.data.studentRows;
      expect(Array.isArray(rows)).toBe(true);
      const r1 = rows.find((r) => String(r.studentId) === stu1Id);
      const r2 = rows.find((r) => String(r.studentId) === stu2Id);
      expect(r1.presentDays).toBe(1);
      expect(r2.leaveDays).toBe(1);
    });
  });
});
