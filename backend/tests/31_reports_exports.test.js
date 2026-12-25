const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { Admission } = require('../src/models/admission.model');
const { AttendanceRecord } = require('../src/models/attendance.model');
const { Exam, ExamMark } = require('../src/models/exam.model');
const Fee = require('../src/models/fee.model');
const { ReportExportPolicy } = require('../src/models/reportExportPolicy.model');

describe('31 - Sub Admin Reports & Exports Suite', () => {
  let fixtures;

  beforeAll(async () => {
    await resetCollections(Admission, AttendanceRecord, Exam, ExamMark, Fee, ReportExportPolicy);
    fixtures = await seedBaseUsers();

    const s1 = fixtures.students.studentDoc1;
    await Admission.create({
      applicationNumber: 'APP-2026-EXP-1',
      studentName: 'Meera Nair',
      dob: new Date('2016-03-14'),
      gender: 'Female',
      applyingClass: '5',
      academicYear: '2026-2027',
      parentName: 'Suresh Nair',
      phone: '9876543288',
      address: 'Gajuwaka, Visakhapatnam',
      status: 'APPROVED',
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

    const exam = await Exam.create({
      name: 'Annual Assessment',
      examType: 'ANNUAL',
      academicYear: '2026-2027',
      startDate: new Date(),
      endDate: new Date(Date.now() + 3 * 86400000),
      createdBy: fixtures.users.office._id,
    });

    await ExamMark.create({
      student: s1._id,
      exam: exam._id,
      class: s1.class,
      section: s1.section,
      academicYear: '2026-2027',
      totalMaxMarks: 100,
      totalMarksObtained: 92,
      percentage: 92,
      overallGrade: 'A+',
      resultStatus: 'PASSED',
      verificationStatus: 'VERIFIED',
    });

    await Fee.create({
      student: s1._id,
      academicYear: '2026-2027',
      term: 'Term 1',
      totalAmount: 18000,
      concessionAmount: 0,
      paidAmount: 18000,
      dueAmount: 0,
      dueDate: new Date(),
      status: 'Paid',
    });
  });

  it('Retrieves all 6 report datasets (Students, Attendance, Examinations, Fees, Faculty, Admissions)', async () => {
    const types = ['STUDENTS', 'ATTENDANCE', 'EXAMINATIONS', 'FEES', 'FACULTY', 'ADMISSIONS'];
    for (const type of types) {
      const res = await request(app)
        .get(`/api/v1/management/reports-exports?type=${type}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(res.status).toBe(200);
      expect(res.body.data.reportType).toBe(type);
      expect(res.body.data.columns.length).toBeGreaterThan(3);
      expect(res.body.data.rows.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('Exports authorised reports to CSV, Excel (.xls), and PDF (%PDF-1.4)', async () => {
    const csvRes = await request(app)
      .get('/api/v1/management/reports-exports/download?type=STUDENTS&format=CSV')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Admission No,Student Name');

    const xlsRes = await request(app)
      .get('/api/v1/management/reports-exports/download?type=FACULTY&format=EXCEL')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(xlsRes.status).toBe(200);
    expect(xlsRes.headers['content-type']).toContain('application/vnd.ms-excel');
    expect(xlsRes.text).toContain('<Workbook');

    const pdfRes = await request(app)
      .get('/api/v1/management/reports-exports/download?type=ADMISSIONS&format=PDF')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.isBuffer(pdfRes.body) ? pdfRes.body.toString('utf8') : pdfRes.text).toMatch(/^%PDF-1\.4/);
  });

  it('Enforces export authorization on sensitive FEE exports until Principal grants explicit access', async () => {
    // OFFICE cannot export FEES initially
    const deniedFee = await request(app)
      .get('/api/v1/management/reports-exports/download?type=FEES&format=EXCEL')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(deniedFee.status).toBe(403);

    // PRINCIPAL can always export FEES
    const principalFee = await request(app)
      .get('/api/v1/management/reports-exports/download?type=FEES&format=CSV')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`);
    expect(principalFee.status).toBe(200);

    // TEACHER cannot access management reports-exports
    const teacherDenied = await request(app)
      .get('/api/v1/management/reports-exports?type=STUDENTS')
      .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
    expect(teacherDenied.status).toBe(403);

    // PRINCIPAL authorizes OFFICE for FEES export
    const grantRes = await request(app)
      .patch('/api/v1/management/reports-exports/permissions')
      .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
      .send({
        reportType: 'FEES',
        allowedRoles: ['SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN'],
        allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
      });
    expect(grantRes.status).toBe(200);

    // Now OFFICE can export FEES
    const officeAllowed = await request(app)
      .get('/api/v1/management/reports-exports/download?type=FEES&format=CSV')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(officeAllowed.status).toBe(200);
    expect(officeAllowed.text).toContain('Paid (INR)');
  });
});
