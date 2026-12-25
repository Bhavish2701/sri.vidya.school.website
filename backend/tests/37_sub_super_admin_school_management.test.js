const request = require('supertest');
const app = require('../src/app');
const { User } = require('../src/models/user.model');
const { Student } = require('../src/models/student.model');
const ClassSection = require('../src/models/classSection.model');
const { StaffAttendance } = require('../src/models/staffAttendance.model');
const { Subject } = require('../src/models/subject.model');
const { SyllabusPlan } = require('../src/models/syllabusPlan.model');
const { AcademicStructureRequest } = require('../src/models/academicStructureRequest.model');
const { DisciplineIncident } = require('../src/models/discipline.model');
const { CorrectionRequest } = require('../src/models/correctionRequest.model');
const { CertificateRecord } = require('../src/models/certificateRecord.model');
const { AuditLog } = require('../src/models/auditLog.model');
const { seedBaseUsers, generateToken, resetCollections } = require('./helpers/testFixtures');

describe('37 - Sub Super Admin Group B: School Management Oversight & Restrictions', () => {
  let fixtures;
  let vpUser;
  let vpToken;

  beforeAll(async () => {
    await resetCollections(
      ClassSection,
      StaffAttendance,
      Subject,
      SyllabusPlan,
      AcademicStructureRequest,
      DisciplineIncident,
      CorrectionRequest,
      CertificateRecord
    );
    fixtures = await seedBaseUsers();

    vpUser = await User.create({
      username: 'vp_groupb_test',
      email: 'vp_groupb_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Vice Principal School Ops',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    await Student.findByIdAndUpdate(fixtures.students.studentDoc2._id, { status: 'SUSPENDED' });

    await CertificateRecord.create({
      requestId: 'TC-GRPB-01',
      certificateType: 'TRANSFER',
      student: fixtures.students.studentDoc2._id,
      studentName: fixtures.students.studentDoc2.fullName,
      class: '8',
      section: 'A',
      status: 'PENDING_APPROVAL',
      requestedBy: fixtures.users.office._id,
    });

    await DisciplineIncident.create({
      recordType: 'DISCIPLINE',
      student: fixtures.students.studentDoc1._id,
      admissionNo: fixtures.students.studentDoc1.admissionNo,
      studentName: fixtures.students.studentDoc1.fullName,
      class: '10',
      section: 'A',
      category: 'Classroom Conduct',
      severity: 'MEDIUM',
      description: 'Lab conduct review needed',
      reportedBy: fixtures.teachers.teacherDoc1.fullName,
      status: 'OPEN',
    });

    await CorrectionRequest.create({
      requestId: 'CORR-GRPB-01',
      module: 'STUDENT_RECORD',
      student: fixtures.students.studentDoc1._id,
      requesterUser: fixtures.users.office._id,
      requesterRole: 'OFFICE',
      requesterName: fixtures.users.office.fullName,
      fieldToCorrect: 'parentPhone',
      requestedValue: '9876500011',
      reason: 'Update parent guardian contact record',
      status: 'SUBMITTED',
    });

    await AuditLog.create({
      user: fixtures.users.office.fullName,
      userId: fixtures.users.office._id,
      role: 'OFFICE',
      action: 'STUDENT_STATUS_UPDATED',
      module: 'STUDENTS',
      recordReference: fixtures.students.studentDoc2.admissionNo,
      reason: 'Temporary suspension review',
      result: 'SUCCESS',
    });

    await StaffAttendance.create({
      teacher: fixtures.teachers.teacherDoc1._id,
      employeeId: fixtures.teachers.teacherDoc1.employeeId,
      date: new Date(),
      status: 'PRESENT',
      markedBy: fixtures.users.principal._id,
    });

    const subject = await Subject.create({
      code: 'MAT-10B',
      name: 'Mathematics',
      type: 'CORE',
      department: 'Mathematics',
      applicableClasses: ['10'],
    });

    await SyllabusPlan.create({
      subject: subject._id,
      className: '10',
      section: 'A',
      academicYear: '2026-2027',
      teacher: fixtures.teachers.teacherDoc1._id,
      chapters: [
        {
          chapterNumber: 1,
          title: 'Real Numbers',
          plannedPeriods: 6,
          completedPeriods: 6,
          status: 'COMPLETED',
        },
        {
          chapterNumber: 2,
          title: 'Polynomials',
          plannedPeriods: 8,
          completedPeriods: 2,
          targetDate: new Date(Date.now() - 4 * 86400000),
          status: 'IN_PROGRESS',
        },
      ],
    });
  });

  it('02 Student Management: loads status changes, non-active students, TC requests & admin issues for VP and denies Sub Admin', async () => {
    const denied = await request(app)
      .get('/api/v1/management/sub-super-admin/students-oversight')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(denied.status).toBe(403);

    const res = await request(app)
      .get('/api/v1/management/sub-super-admin/students-oversight')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.summary.nonActiveCount).toBeGreaterThanOrEqual(1);
    expect(d.summary.pendingTcRequests).toBeGreaterThanOrEqual(1);
    expect(d.summary.openAdminIssuesCount).toBeGreaterThanOrEqual(2);
    expect(d.statusChanges.length).toBeGreaterThanOrEqual(1);
    expect(d.administrativeIssues.some((i) => i.issueType === 'DISCIPLINE')).toBe(true);
    expect(d.administrativeIssues.some((i) => i.issueType === 'CORRECTION')).toBe(true);
  });

  it('03 Faculty & Staff: returns live availability for VP while restricting account creation & privileged permissions to Super Admin', async () => {
    const supRes = await request(app)
      .get('/api/v1/management/sub-super-admin/faculty-supervision')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(supRes.status).toBe(200);
    expect(supRes.body.data.canManagePrivilegedAccounts).toBe(false);
    expect(supRes.body.data.availabilitySummary.presentToday).toBe(1);
    expect(supRes.body.data.staff.length).toBeGreaterThanOrEqual(2);

    // VP cannot create teacher with account provisioning or call privileged account/permission endpoints
    const createWithAcc = await request(app)
      .post('/api/v1/teachers')
      .set('Authorization', `Bearer ${vpToken}`)
      .send({
        employeeId: 'SV-TEA-VP99',
        fullName: 'Privileged Attempt',
        email: 'vp_attempt@srividya.edu.in',
        phone: '9876543288',
        createAccount: true,
      });
    expect(createWithAcc.status).toBe(403);

    const accProvDenied = await request(app)
      .post(`/api/v1/teachers/${fixtures.teachers.teacherDoc2._id}/account`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ isActive: true });
    expect(accProvDenied.status).toBe(403);

    const permDenied = await request(app)
      .patch(`/api/v1/teachers/${fixtures.teachers.teacherDoc2._id}/permissions`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ permissions: { canCreateExams: true } });
    expect(permDenied.status).toBe(403);

    // Principal (Super Admin tier) remains authorized to provision accounts
    const principalOk = await request(app)
      .post(`/api/v1/teachers/${fixtures.teachers.teacherDoc2._id}/account`)
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({ isActive: true });
    expect(principalOk.status).toBe(200);
  });

  it('04 Classes & Sections: accepts structure change request from Sub Admin and allows VP to approve and apply section', async () => {
    const createReq = await request(app)
      .post('/api/v1/management/academic-structure-requests')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({
        requestType: 'NEW_SECTION',
        className: '7',
        section: 'C',
        academicYear: '2026-2027',
        requestedChanges: { capacity: 42, roomNumber: 'Room 207' },
        reason: 'New admissions exceed Class 7 section A & B capacity',
      });
    expect(createReq.status).toBe(201);
    const reqId = createReq.body.data.request._id;

    // Office cannot self-approve structure changes
    const officeApproveDenied = await request(app)
      .patch(`/api/v1/management/academic-structure-requests/${reqId}/review`)
      .set('Authorization', `Bearer ${fixtures.tokens.office}`)
      .send({ status: 'APPROVED' });
    expect(officeApproveDenied.status).toBe(403);

    // Vice Principal reviews and approves; ClassSection 7-C is created cleanly
    const vpApprove = await request(app)
      .patch(`/api/v1/management/academic-structure-requests/${reqId}/review`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ status: 'APPROVED', reviewRemarks: 'Approved for 2026-2027 intake' });
    expect(vpApprove.status).toBe(200);
    expect(vpApprove.body.data.request.status).toBe('APPROVED');
    expect(vpApprove.body.data.appliedSection).toBeTruthy();
    expect(vpApprove.body.data.appliedSection.className).toBe('7');
    expect(vpApprove.body.data.appliedSection.section).toBe('C');
  });

  it('05 Subjects & Syllabus: surfaces delayed chapters, daysDelayed & class-wise progress for Vice Principal', async () => {
    const res = await request(app)
      .get('/api/v1/management/sub-super-admin/syllabus-oversight')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.overallSummary.totalPlans).toBe(1);
    expect(d.overallSummary.delayedChaptersCount).toBe(1);
    expect(d.delayedChapters[0].chapterTitle).toBe('Polynomials');
    expect(d.delayedChapters[0].daysDelayed).toBeGreaterThanOrEqual(4);
    expect(d.classWiseProgress.some((c) => c.className === '10')).toBe(true);
  });
});
