const request = require('supertest');
const app = require('../src/app');
const { User } = require('../src/models/user.model');
const { AttendanceRecord } = require('../src/models/attendance.model');
const { StaffAttendance } = require('../src/models/staffAttendance.model');
const { Exam, ExamMark } = require('../src/models/exam.model');
const { Leave } = require('../src/models/leave.model');
const { FeeApprovalRequest } = require('../src/models/feeApprovalRequest.model');
const { CertificateRecord } = require('../src/models/certificateRecord.model');
const { Admission } = require('../src/models/admission.model');
const { SchoolEvent } = require('../src/models/event.model');
const { AuditLog } = require('../src/models/auditLog.model');
const { Notification } = require('../src/models/notification.model');
const { seedBaseUsers, generateToken, resetCollections } = require('./helpers/testFixtures');

describe('36 - Sub Super Admin Executive Dashboard', () => {
  let fixtures;
  let vpToken;

  beforeAll(async () => {
    await resetCollections(
      AttendanceRecord,
      StaffAttendance,
      Exam,
      ExamMark,
      Leave,
      FeeApprovalRequest,
      CertificateRecord,
      Admission,
      SchoolEvent,
      Notification
    );
    fixtures = await seedBaseUsers();

    const vpUser = await User.create({
      username: 'vp_dashboard_test',
      email: 'vp_dashboard_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Vice Principal Governance',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    await AttendanceRecord.create({
      student: fixtures.students.studentDoc1._id,
      class: '8',
      section: 'A',
      date: new Date(),
      status: 'PRESENT',
      markedBy: fixtures.users.teacher1User._id,
    });

    await StaffAttendance.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      date: new Date(),
      status: 'PRESENT',
      markedBy: fixtures.users.principal._id,
    });

    const exam = await Exam.create({
      name: 'Annual Terminal Exam',
      examType: 'ANNUAL',
      academicYear: '2026-2027',
      startDate: new Date(Date.now() + 5 * 86400000),
      endDate: new Date(Date.now() + 12 * 86400000),
      classes: ['8', '9', '10'],
      status: 'UPCOMING',
      createdBy: fixtures.users.principal._id,
    });

    await ExamMark.create({
      exam: exam._id,
      student: fixtures.students.studentDoc1._id,
      class: '8',
      section: 'A',
      academicYear: '2026-2027',
      totalMarksObtained: 86,
      totalMaxMarks: 100,
      percentage: 86,
      resultStatus: 'PASSED',
    });

    await Leave.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      employeeName: fixtures.teachers.teacherDoc1.fullName,
      leaveType: 'CASUAL',
      startDate: new Date(Date.now() + 86400000),
      endDate: new Date(Date.now() + 86400000),
      daysCount: 1,
      reason: 'Family duty',
      status: 'PENDING',
    });

    await FeeApprovalRequest.create({
      requestId: 'FAPR-DASH-01',
      requestType: 'REFUND',
      student: fixtures.students.studentDoc1._id,
      amount: 2000,
      adjustmentType: 'REFUND',
      reason: 'Merit sibling concession',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
      requestedByName: fixtures.users.office.fullName,
    });

    await CertificateRecord.create({
      requestId: 'CERT-DASH-01',
      certificateType: 'BONAFIDE',
      student: fixtures.students.studentDoc1._id,
      studentName: fixtures.students.studentDoc1.fullName,
      class: '8',
      section: 'A',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
    });

    await SchoolEvent.create({
      title: 'Annual Science Expo',
      category: 'Science & STEM',
      startDate: new Date(Date.now() + 10 * 86400000),
      venue: 'Auditorium',
      status: 'UPCOMING',
    });

    await AuditLog.create({
      user: fixtures.users.principal.fullName,
      userId: fixtures.users.principal._id,
      role: 'PRINCIPAL',
      action: 'UPDATE_PERMISSIONS',
      module: 'PERMISSIONS',
      recordReference: 'SUBADMIN-01',
      reason: 'Configured coordinator view access',
      result: 'SUCCESS',
    });

    await Notification.create({
      title: 'Approval Queue Alert',
      message: 'Fee and certificate requests pending Vice Principal review.',
      recipient: vpUser._id,
    });
  });

  it('Rejects non-executive Sub Admin (OFFICE) and Teacher roles with 403', async () => {
    const officeRes = await request(app)
      .get('/api/v1/management/sub-super-admin/dashboard')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(officeRes.status).toBe(403);

    const teacherRes = await request(app)
      .get('/api/v1/management/sub-super-admin/dashboard')
      .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
    expect(teacherRes.status).toBe(403);
  });

  it('Returns all 14 school-wide monitoring & approval dashboard sections for Vice Principal / Sub Super Admin', async () => {
    const res = await request(app)
      .get('/api/v1/management/sub-super-admin/dashboard')
      .set('Authorization', `Bearer ${vpToken}`);

    expect(res.status).toBe(200);
    const d = res.body.data;

    expect(d.totalStudents.total).toBeGreaterThanOrEqual(2);
    expect(d.totalFacultyAndStaff.total).toBeGreaterThanOrEqual(1);
    expect(d.classSectionStrength.totalClasses).toBeGreaterThanOrEqual(1);
    expect(d.studentAttendanceToday.marked).toBe(1);
    expect(d.studentAttendanceToday.percentage).toBe(100);
    expect(d.staffAttendanceSummary.present).toBe(1);
    expect(d.academicPerformance.passRate).toBe(100);
    expect(d.academicPerformance.averagePercentage).toBe(86);
    expect(d.upcomingExams.length).toBeGreaterThanOrEqual(1);

    expect(d.approvals.pendingLeaves).toBe(1);
    expect(d.approvals.feeApprovalRequests).toBe(1);
    expect(d.approvals.certificateRequests).toBe(1);
    expect(d.approvals.totalPending).toBe(3);
    expect(d.approvals.queue.length).toBe(3);

    expect(d.upcomingEvents.length).toBeGreaterThanOrEqual(1);
    expect(d.recentAdminActivities.length).toBeGreaterThanOrEqual(1);
    expect(d.importantNotifications.length).toBeGreaterThanOrEqual(1);
  });
});
