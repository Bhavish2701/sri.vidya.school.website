const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { CertificateRecord } = require('../src/models/certificateRecord.model');
const { CertificatePermission } = require('../src/models/certificatePermission.model');
const { StudentDocument } = require('../src/models/studentDocument.model');
const StudentExit = require('../src/models/studentExit.model');

describe('20 - Sub Admin Certificates & Documents Suite', () => {
  let fixtures;
  let student1Id;
  let student1AdmNo;
  let officeUserId;
  let bonafideReqId;
  let studyReqId;
  let meritCertId;
  let uploadedDocId;
  let tcExitId;

  beforeAll(async () => {
    await resetCollections(CertificateRecord, CertificatePermission, StudentDocument, StudentExit);
    fixtures = await seedBaseUsers();
    student1Id = fixtures.students.studentDoc1._id.toString();
    student1AdmNo = fixtures.students.studentDoc1.admissionNo;
    officeUserId = fixtures.users.office._id.toString();
  });

  describe('1. Explicit Issuance Permission Controls', () => {
    it('Loads default issuance permission matrix and blocks non-signatory from modifying rules (403)', async () => {
      const getRes = await request(app)
        .get('/api/v1/certificates/permissions')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.policies.length).toBeGreaterThanOrEqual(5);

      const attemptRes = await request(app)
        .put('/api/v1/certificates/permissions/BONAFIDE')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ allowDirectGenerationBySubAdmin: true });

      expect(attemptRes.status).toBe(403);
    });

    it('Rejects delegating Transfer Certificate issuance even by Principal (400)', async () => {
      const badTcDelegate = await request(app)
        .put('/api/v1/certificates/permissions/TRANSFER')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ allowDirectGenerationBySubAdmin: true });

      expect(badTcDelegate.status).toBe(400);
    });
  });

  describe('2. Bonafide, Study & Merit Requests + Controlled Generation & History', () => {
    it('Sub Admin can log Bonafide & Study requests, but CANNOT issue without explicit grant (403)', async () => {
      const bonRes = await request(app)
        .post('/api/v1/certificates')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentId: student1Id,
          certificateType: 'BONAFIDE',
          purpose: 'Passport Verification',
        });

      expect(bonRes.status).toBe(201);
      expect(bonRes.body.data.record.status).toBe('PENDING_APPROVAL');
      bonafideReqId = bonRes.body.data.record._id;

      const stdRes = await request(app)
        .post('/api/v1/certificates')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentId: student1Id,
          certificateType: 'STUDY',
          purpose: 'State Scholarship Portal',
        });

      expect(stdRes.status).toBe(201);
      studyReqId = stdRes.body.data.record._id;

      // Attempting immediate issuance by OFFICE without grant -> 403
      const blockedDirect = await request(app)
        .post('/api/v1/certificates')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentId: student1Id,
          certificateType: 'MERIT',
          meritTitle: 'Math Topper',
          purpose: 'Annual Day Recognition',
          issueImmediately: true,
        });
      expect(blockedDirect.status).toBe(403);
      expect(blockedDirect.body.code).toBe('ISSUANCE_PERMISSION_REQUIRED');

      const blockedIssue = await request(app)
        .post(`/api/v1/certificates/${studyReqId}/issue`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({});
      expect(blockedIssue.status).toBe(403);
    });

    it('Principal reviews & issues Study Certificate and Merit Certificate; explicit grant enables Sub Admin Bonafide issuance', async () => {
      const revRes = await request(app)
        .patch(`/api/v1/certificates/${studyReqId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ decision: 'APPROVED', remarks: 'Verified records' });
      expect(revRes.status).toBe(200);
      expect(revRes.body.data.record.status).toBe('APPROVED');

      const issStudy = await request(app)
        .post(`/api/v1/certificates/${studyReqId}/issue`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({});
      expect(issStudy.status).toBe(200);
      expect(issStudy.body.data.record.status).toBe('ISSUED');
      expect(issStudy.body.data.certificateNumber).toMatch(/^SV-STD-/);

      // Principal generates Merit Certificate directly
      const meritRes = await request(app)
        .post('/api/v1/certificates')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          studentId: student1Id,
          certificateType: 'MERIT',
          meritTitle: 'Gold Medalist - State Science Fair',
          meritCategory: 'Science & Innovation',
          purpose: 'State Science Olympiad Distinction',
          issueImmediately: true,
        });
      expect(meritRes.status).toBe(201);
      expect(meritRes.body.data.record.status).toBe('ISSUED');
      expect(meritRes.body.data.certificateNumber).toMatch(/^SV-MRT-/);
      meritCertId = meritRes.body.data.record._id;

      // Principal grants explicit BONAFIDE issuance permission to this Sub Admin user
      const grantRes = await request(app)
        .put('/api/v1/certificates/permissions/BONAFIDE')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          authorizedUsers: [officeUserId],
          allowDirectGenerationBySubAdmin: true,
        });
      expect(grantRes.status).toBe(200);

      // Now Sub Admin CAN issue the Bonafide certificate!
      const subIssueRes = await request(app)
        .post(`/api/v1/certificates/${bonafideReqId}/issue`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({});
      expect(subIssueRes.status).toBe(200);
      expect(subIssueRes.body.data.record.status).toBe('ISSUED');
      expect(subIssueRes.body.data.certificateNumber).toMatch(/^SV-BNF-/);
    });

    it('Issuance history lists issued certificates and restricts revocation to Signatory authorities', async () => {
      const histRes = await request(app)
        .get('/api/v1/certificates?status=ISSUED')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(histRes.status).toBe(200);
      expect(histRes.body.data.records.length).toBeGreaterThanOrEqual(3);

      const subRevoke = await request(app)
        .patch(`/api/v1/certificates/${meritCertId}/revoke`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ reason: 'Unauthorized attempt' });
      expect(subRevoke.status).toBe(403);

      const prinRevoke = await request(app)
        .patch(`/api/v1/certificates/${meritCertId}/revoke`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ reason: 'Typographical correction required before reissue' });
      expect(prinRevoke.status).toBe(200);
      expect(prinRevoke.body.data.record.status).toBe('REVOKED');
    });
  });

  describe('3. Transfer Certificate Requests & Document Verification', () => {
    it('Sub Admin initiates TC request & clears accounts; Principal approves & issues TC', async () => {
      const tcCreate = await request(app)
        .post('/api/v1/transfers')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          admissionNo: student1AdmNo,
          reason: 'Parent Relocation',
          detailedExplanation: 'Family transferring to Vijayawada',
          proposedLastDate: new Date().toISOString().split('T')[0],
        });

      expect(tcCreate.status).toBe(201);
      tcExitId = tcCreate.body.data.record._id;

      // Sub Admin marks accounts clearance
      const clrRes = await request(app)
        .put(`/api/v1/transfers/${tcExitId}/clearance`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ deptKey: 'accounts', status: 'Cleared', remarks: 'Zero dues' });
      expect(clrRes.status).toBe(200);

      // Sub Admin CANNOT approve or issue TC -> 403
      const subTcIssue = await request(app)
        .post(`/api/v1/transfers/${tcExitId}/issue-tc`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({});
      expect(subTcIssue.status).toBe(403);

      // Principal approves and issues TC
      const decRes = await request(app)
        .put(`/api/v1/transfers/${tcExitId}/principal-decision`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ decision: 'Approved', remarks: 'Clearances reviewed' });
      expect(decRes.status).toBe(200);

      const issRes = await request(app)
        .post(`/api/v1/transfers/${tcExitId}/issue-tc`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ conduct: 'Excellent' });
      expect(issRes.status).toBe(200);
      expect(issRes.body.data.record.transferCertificate.tcNumber).toBeTruthy();
    });

    it('Sub Admin uploads & verifies student identity documents', async () => {
      const upRes = await request(app)
        .post(`/api/v1/documents/student/${student1Id}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          docType: 'Birth Certificate',
          title: 'Municipal Birth Record',
          docNumber: 'BC-2026-8821',
          status: 'Pending Verification',
        });
      expect(upRes.status).toBe(201);
      uploadedDocId = upRes.body.data.document._id;

      const verRes = await request(app)
        .patch(`/api/v1/documents/${uploadedDocId}/status`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'Verified', remarks: 'Original verified at office counter' });
      expect(verRes.status).toBe(200);
      expect(verRes.body.data.document.status).toBe('Verified');
    });
  });
});
