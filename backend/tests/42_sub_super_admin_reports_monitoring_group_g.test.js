const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections, generateToken } = require('./helpers/testFixtures');
const { User } = require('../src/models/user.model');
const { SubAdminPermission } = require('../src/models/subAdminPermission.model');
const { ReportExportPolicy } = require('../src/models/reportExportPolicy.model');
const { Leave } = require('../src/models/leave.model');
const { StaffAttendance } = require('../src/models/staffAttendance.model');
const { StaffTask } = require('../src/models/staffTask.model');
const { AuditLog } = require('../src/models/auditLog.model');
const Fee = require('../src/models/fee.model');

describe('42 - Sub Super Admin Group G: Reports & Monitoring (22-24)', () => {
  let fixtures;
  let vpUser;
  let vpToken;
  let ssaUser;
  let ssaToken;
  let seededAuditId;

  beforeAll(async () => {
    await resetCollections(
      SubAdminPermission,
      ReportExportPolicy,
      Leave,
      StaffAttendance,
      StaffTask,
      Fee
    );
    fixtures = await seedBaseUsers();

    // Give office user an employeeId for Employee ID oversight display test
    await User.updateOne(
      { _id: fixtures.users.office._id },
      { $set: { employeeId: 'EMP-OFF-401' } }
    );

    vpUser = await User.create({
      username: 'vp_group_g_test',
      email: 'vp_group_g_test@srividya.edu.in',
      password: 'Test@1234',
      employeeId: 'VP-201',
      fullName: 'Dr. Kavita Rao (Vice Principal)',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    ssaUser = await User.create({
      username: 'ssa_group_g_test',
      email: 'ssa_group_g_test@srividya.edu.in',
      password: 'Test@1234',
      employeeId: 'SSA-202',
      fullName: 'Raghavendra Iyer (Sub Super Admin)',
      role: 'SUB_SUPER_ADMIN',
    });
    ssaToken = generateToken(ssaUser);

    const t1 = fixtures.teachers.teacherDoc1;
    await Leave.create({
      teacher: t1._id,
      user: fixtures.users.teacher1User._id,
      employeeId: t1.employeeId,
      employeeName: t1.fullName,
      department: t1.department || 'Mathematics',
      leaveType: 'CASUAL',
      startDate: new Date(),
      endDate: new Date(Date.now() + 86400000),
      daysCount: 2,
      reason: 'Family function attendance',
      status: 'APPROVED',
      reviewedByName: 'Principal Srividya',
    });

    await StaffAttendance.create({
      teacher: t1._id,
      employeeId: t1.employeeId,
      employeeName: t1.fullName,
      department: t1.department || 'Mathematics',
      date: new Date(),
      status: 'PRESENT',
      markedBy: fixtures.users.office._id,
    });

    await StaffTask.create({
      taskCode: 'TSK-OVR-01',
      title: 'Overdue Attendance Audit Task',
      assignedToName: 'Office Admin Staff',
      assignedByName: 'Principal Srividya',
      priority: 'HIGH',
      status: 'PENDING',
      deadline: new Date(Date.now() - 2 * 86400000),
    });

    await Fee.create({
      student: fixtures.students.studentDoc1._id,
      academicYear: '2026-2027',
      term: 'Term 1',
      totalAmount: 15000,
      paidAmount: 10000,
      dueAmount: 5000,
      dueDate: new Date(Date.now() + 10 * 86400000),
      status: 'Partial',
    });

    const auditDoc = await AuditLog.create({
      user: 'Office Admin Staff',
      userId: fixtures.users.office._id,
      role: 'OFFICE',
      action: 'ATTEMPTED_FEE_EXPORT',
      module: 'FEES',
      recordReference: 'FEE-TERM1-BATCH',
      reason: 'Attempted export prior to explicit authorization',
      result: 'DENIED',
    });
    seededAuditId = auditDoc._id.toString();
  });

  describe('22. Reports & Analytics — Academic Year, Class, Section, Department & Date Range Filters', () => {
    it('Sub Super Admin retrieves all 9 pillars and filters cleanly by section, department, and date range', async () => {
      const todayStr = new Date().toISOString().slice(0, 10);
      const fromStr = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

      const res = await request(app)
        .get(
          `/api/v1/management/reports-analytics?academicYear=2026-2027&class=10&section=A&department=Mathematics&fromDate=${fromStr}&toDate=${todayStr}`
        )
        .set('Authorization', `Bearer ${ssaToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.filters.section).toBe('A');
      expect(res.body.data.filters.department).toBe('Mathematics');
      expect(res.body.data.filters.fromDate).toBe(fromStr);
      expect(res.body.data.filters.toDate).toBe(todayStr);

      // Verify all 9 analytics keys present
      expect(res.body.data.studentStrength).toBeDefined();
      expect(res.body.data.admissionStats).toBeDefined();
      expect(res.body.data.attendanceAnalytics).toBeDefined();
      expect(res.body.data.staffAttendanceAnalytics).toBeDefined();
      expect(res.body.data.academicPerformance).toBeDefined();
      expect(res.body.data.feeCollection).toBeDefined();
      expect(res.body.data.leaveStats).toBeDefined();
      expect(res.body.data.transportAllocation).toBeDefined();
      expect(res.body.data.adminActivity).toBeDefined();

      // Section B has 0 seeded students while Section A has >= 1
      const secBRes = await request(app)
        .get('/api/v1/management/reports-analytics?class=10&section=Z')
        .set('Authorization', `Bearer ${vpToken}`);
      expect(secBRes.status).toBe(200);
      expect(secBRes.body.data.studentStrength.activeTotal).toBe(0);
    });
  });

  describe('23. Reports & Exports — Leave & Administrative Reports + Explicit Fee Export Permission', () => {
    it('Generates and exports LEAVES and ADMINISTRATIVE reports in CSV, EXCEL, and PDF', async () => {
      const leaveRes = await request(app)
        .get('/api/v1/management/reports-exports?type=LEAVES')
        .set('Authorization', `Bearer ${ssaToken}`);
      expect(leaveRes.status).toBe(200);
      expect(leaveRes.body.data.rows.length).toBeGreaterThanOrEqual(1);
      expect(leaveRes.body.data.rows[0].employeeId).toBeTruthy();

      const leavePdf = await request(app)
        .get('/api/v1/management/reports-exports/download?type=LEAVES&format=PDF')
        .set('Authorization', `Bearer ${vpToken}`);
      expect(leavePdf.status).toBe(200);
      expect(leavePdf.headers['content-type']).toContain('application/pdf');

      const adminCsv = await request(app)
        .get('/api/v1/management/reports-exports/download?type=ADMINISTRATIVE&format=CSV')
        .set('Authorization', `Bearer ${ssaToken}`);
      expect(adminCsv.status).toBe(200);
      expect(adminCsv.text).toContain('Employee ID');
      expect(adminCsv.text).toContain('ATTEMPTED_FEE_EXPORT');
    });

    it('Requires explicit export permission for FEES even for SUB_SUPER_ADMIN / VICE_PRINCIPAL until granted by Principal', async () => {
      // Blocked initially without explicit policy or fees.export permission
      const vpDenied = await request(app)
        .get('/api/v1/management/reports-exports/download?type=FEES&format=CSV')
        .set('Authorization', `Bearer ${vpToken}`);
      expect(vpDenied.status).toBe(403);

      const ssaDenied = await request(app)
        .get('/api/v1/management/reports-exports/download?type=FEES&format=EXCEL')
        .set('Authorization', `Bearer ${ssaToken}`);
      expect(ssaDenied.status).toBe(403);

      // Sub Super Admin cannot self-grant FEES export policy
      const selfGrantBlocked = await request(app)
        .patch('/api/v1/management/reports-exports/permissions')
        .set('Authorization', `Bearer ${ssaToken}`)
        .send({
          reportType: 'FEES',
          allowedRoles: ['SUPER_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'],
        });
      expect(selfGrantBlocked.status).toBe(403);

      // Principal explicitly grants SubAdminPermission fees.export = true to SUB_SUPER_ADMIN
      await SubAdminPermission.create({
        user: ssaUser._id,
        subAdminCategory: 'MANAGEMENT_STAFF',
        recordScope: 'ALL_RECORDS',
        modulePermissions: {
          fees: { view: true, export: true },
          reports: { view: true, export: true },
        },
      });

      const ssaAllowed = await request(app)
        .get('/api/v1/management/reports-exports/download?type=FEES&format=CSV')
        .set('Authorization', `Bearer ${ssaToken}`);
      expect(ssaAllowed.status).toBe(200);
      expect(ssaAllowed.text).toContain('Paid (INR)');
    });
  });

  describe('24. Administrative Activity — Oversight Display, Employee ID, Unusual Work & Read-Only Guarantee', () => {
    it('Returns enriched audit logs with Employee ID, Module, Action, Reference, Result, and unusual/incomplete alerts', async () => {
      const res = await request(app)
        .get('/api/v1/management/admin-activity?days=30')
        .set('Authorization', `Bearer ${vpToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.readOnlyOversight).toBe(true);
      expect(res.body.data.oversightAlerts.overdueTasksCount).toBeGreaterThanOrEqual(1);
      expect(res.body.data.oversightAlerts.deniedEventsCount).toBeGreaterThanOrEqual(1);

      const entry = res.body.data.logs.find((l) => String(l._id) === seededAuditId);
      expect(entry).toBeTruthy();
      expect(entry.user).toBe('Office Admin Staff');
      expect(entry.employeeId).toBe('EMP-OFF-401');
      expect(entry.module).toBe('FEES');
      expect(entry.action).toBe('ATTEMPTED_FEE_EXPORT');
      expect(entry.recordReference).toBe('FEE-TERM1-BATCH');
      expect(entry.result).toBe('DENIED');
      expect(entry.createdAt).toBeTruthy();
    });

    it('Blocks Sub Admin (OFFICE) from oversight view and blocks any attempt to alter or delete audit records', async () => {
      const officeBlocked = await request(app)
        .get('/api/v1/management/admin-activity')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(officeBlocked.status).toBe(403);

      const deleteAttempt = await request(app)
        .delete(`/api/v1/management/admin-activity/${seededAuditId}`)
        .set('Authorization', `Bearer ${vpToken}`);
      expect(deleteAttempt.status).toBe(403);
      expect(deleteAttempt.body.code).toBe('AUDIT_LOG_IMMUTABLE');

      const patchAttempt = await request(app)
        .patch(`/api/v1/management/admin-activity/${seededAuditId}`)
        .set('Authorization', `Bearer ${ssaToken}`)
        .send({ result: 'SUCCESS' });
      expect(patchAttempt.status).toBe(403);
      expect(patchAttempt.body.code).toBe('AUDIT_LOG_IMMUTABLE');
    });
  });
});
