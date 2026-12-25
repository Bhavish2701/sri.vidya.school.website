const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { Student } = require('../src/models/student.model');
const { Admission } = require('../src/models/admission.model');
const { AttendanceRecord } = require('../src/models/attendance.model');
const { StaffAttendance } = require('../src/models/staffAttendance.model');
const { Exam, ExamMark } = require('../src/models/exam.model');
const Fee = require('../src/models/fee.model');
const { Leave } = require('../src/models/leave.model');
const { TransportRoute } = require('../src/models/transportRoute.model');
const { TransportVehicle } = require('../src/models/transportVehicle.model');
const { AuditLog } = require('../src/models/auditLog.model');
const { StaffTask } = require('../src/models/staffTask.model');
const { SchoolNotice } = require('../src/models/schoolNotice.model');

describe('30 - Sub Admin Reports & Analytics Suite', () => {
  let fixtures;

  beforeAll(async () => {
    await resetCollections(
      Admission,
      AttendanceRecord,
      StaffAttendance,
      Exam,
      ExamMark,
      Fee,
      Leave,
      TransportRoute,
      TransportVehicle,
      StaffTask,
      SchoolNotice
    );
    fixtures = await seedBaseUsers();

    const s1 = fixtures.students.studentDoc1;
    await Student.updateOne(
      { _id: s1._id },
      {
        $set: {
          transportDetails: {
            isApplicable: true,
            assignedRoute: 'Route 1 — Madhurawada Express',
            busNumber: 'AP31TE1001',
          },
        },
      }
    );

    await Admission.create({
      applicationNumber: 'APP-2026-RPT-1',
      studentName: 'Kiran Sai',
      dob: new Date('2015-05-10'),
      gender: 'Male',
      applyingClass: '6',
      academicYear: '2026-2027',
      parentName: 'Srinivas Sai',
      phone: '9876543299',
      address: 'MVP Colony, Visakhapatnam',
      status: 'APPROVED',
      admissionSource: 'ONLINE',
    });

    await AttendanceRecord.create({
      student: s1._id,
      class: s1.class,
      section: s1.section,
      academicYear: '2026-2027',
      date: new Date(),
      status: 'PRESENT',
      markedBy: fixtures.users.teacher1User._id,
    });

    await StaffAttendance.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      department: 'Science',
      date: new Date(),
      status: 'LATE',
      markedBy: fixtures.users.office._id,
    });

    const exam = await Exam.create({
      name: 'Half Yearly Examination',
      examType: 'HALF_YEARLY',
      academicYear: '2026-2027',
      startDate: new Date(),
      endDate: new Date(Date.now() + 5 * 86400000),
      resultsPublished: true,
      createdBy: fixtures.users.office._id,
    });

    await ExamMark.create({
      student: s1._id,
      exam: exam._id,
      class: s1.class,
      section: s1.section,
      academicYear: '2026-2027',
      totalMaxMarks: 100,
      totalMarksObtained: 86,
      percentage: 86,
      overallGrade: 'A',
      resultStatus: 'PASSED',
      verificationStatus: 'VERIFIED',
    });

    await Fee.create({
      student: s1._id,
      academicYear: '2026-2027',
      term: 'Term 1',
      totalAmount: 20000,
      concessionAmount: 0,
      paidAmount: 15000,
      dueAmount: 5000,
      dueDate: new Date(Date.now() + 15 * 86400000),
      status: 'Partial',
      payments: [
        {
          transactionId: 'TXN-RPT-01',
          amount: 15000,
          method: 'UPI',
          receiptNumber: 'RCPT-RPT-01',
        },
      ],
    });

    await Leave.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      leaveType: 'CASUAL',
      startDate: new Date(),
      endDate: new Date(Date.now() + 86400000),
      daysCount: 2,
      reason: 'Family function',
      status: 'APPROVED',
    });

    const vehicle = await TransportVehicle.create({
      vehicleCode: 'VEH-RPT-01',
      busNumber: 'AP31TE1001',
      capacity: 40,
      driverName: 'Ramesh Babu',
      driverPhone: '9876543255',
      status: 'ACTIVE',
    });

    await TransportRoute.create({
      routeCode: 'RT-01',
      routeName: 'Route 1 — Madhurawada Express',
      vehicle: vehicle._id,
      busNumber: 'AP31TE1001',
      status: 'ACTIVE',
      annualFee: 14000,
      stops: [{ stopName: 'Madhurawada Junction', sequenceOrder: 1 }],
    });

    await AuditLog.create({
      user: 'Office Sub Admin',
      userId: fixtures.users.office._id,
      role: 'OFFICE',
      action: 'UPDATED_FEE_LEDGER',
      module: 'FEES',
      recordReference: 'FEE-RPT-01',
      reason: 'Recorded Term 1 UPI fee installment',
      result: 'SUCCESS',
    });

    await StaffTask.create({
      taskCode: 'TSK-RPT-01',
      title: 'Verify Admission Dossiers',
      assignedToName: 'Admissions Clerk',
      deadline: new Date(Date.now() + 3 * 86400000),
      status: 'COMPLETED',
    });
  });

  it('Sub Admin (OFFICE) retrieves aggregated reports and analytics across all 9 dimensions', async () => {
    const res = await request(app)
      .get('/api/v1/management/reports-analytics?days=30')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);

    expect(res.status).toBe(200);
    const data = res.body.data;

    expect(data.studentStrength.activeTotal).toBeGreaterThanOrEqual(2);
    expect(data.admissionStats.total).toBe(1);
    expect(data.admissionStats.conversionRate).toBe(100);
    expect(data.attendanceAnalytics.attendanceRate).toBe(100);
    expect(data.staffAttendanceAnalytics.lateArrivals).toBe(1);
    expect(data.academicPerformance.passRate).toBe(100);
    expect(data.academicPerformance.averagePercentage).toBe(86);
    expect(data.feeCollection.totalCollected).toBe(15000);
    expect(data.feeCollection.totalPending).toBe(5000);
    expect(data.feeCollection.collectionRate).toBe(75);
    expect(data.leaveStats.approvedDays).toBe(2);
    expect(data.transportAllocation.allocatedStudents).toBe(1);
    expect(data.transportAllocation.totalCapacity).toBe(40);
    expect(data.adminActivity.auditEventsCount).toBeGreaterThanOrEqual(1);
    expect(data.adminActivity.tasksSummary.COMPLETED).toBe(1);
  });

  it('Restricts reports-analytics access from non-admin roles like TEACHER', async () => {
    const denied = await request(app)
      .get('/api/v1/management/reports-analytics')
      .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);

    expect(denied.status).toBe(403);
  });
});
