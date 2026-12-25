const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { DisciplineIncident } = require('../src/models/discipline.model');

describe('21 - Sub Admin Discipline & Merits Suite', () => {
  let fixtures;
  let student1Id;
  let officeUserId;
  let incidentId;
  let sensitiveId;

  beforeAll(async () => {
    await resetCollections(DisciplineIncident);
    fixtures = await seedBaseUsers();
    student1Id = fixtures.students.studentDoc1._id.toString();
    officeUserId = fixtures.users.office._id.toString();
  });

  describe('1. Incidents, Behaviour Reports, Merits & Appreciation', () => {
    it('Logs Discipline Incident, Behaviour Observation, Merit Award & Student Appreciation', async () => {
      const incRes = await request(app)
        .post('/api/v1/discipline')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          recordType: 'DISCIPLINE',
          studentId: student1Id,
          category: 'Attendance/Punctuality',
          severity: 'MEDIUM',
          description: 'Repeated late arrival during first assembly week',
          actionTaken: 'Verbal counseling at office desk',
        });
      expect(incRes.status).toBe(201);
      incidentId = incRes.body.data._id;

      const behRes = await request(app)
        .post('/api/v1/discipline')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          recordType: 'BEHAVIOUR',
          studentId: student1Id,
          category: 'Classroom Conduct',
          description: 'Demonstrated steady improvement in peer collaboration',
        });
      expect(behRes.status).toBe(201);

      const meritRes = await request(app)
        .post('/api/v1/discipline')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          recordType: 'MERIT',
          studentId: student1Id,
          category: 'Academic Excellence',
          meritPoints: 15,
          badgeTitle: 'Science Fair Distinction',
          description: 'Secured top rank in regional science project exhibition',
        });
      expect(meritRes.status).toBe(201);
      expect(meritRes.body.data.meritPoints).toBe(15);

      const appRes = await request(app)
        .post('/api/v1/discipline')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          recordType: 'APPRECIATION',
          studentId: student1Id,
          category: 'Leadership & Service',
          meritPoints: 10,
          badgeTitle: 'Peer Tutor Appreciation',
          description: 'Mentored junior section mathematics remedial group',
        });
      expect(appRes.status).toBe(201);
    });

    it('Records Disciplinary Follow-ups & Parent Communications and builds Behaviour Reports', async () => {
      const fuRes = await request(app)
        .post(`/api/v1/discipline/${incidentId}/follow-ups`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          note: 'Parent agreed on earlier morning bus pickup schedule',
          actionPlanned: 'Monitor arrival timing for 7 days',
          statusAfter: 'UNDER_REVIEW',
        });
      expect(fuRes.status).toBe(201);
      expect(fuRes.body.data.record.followUps.length).toBe(1);
      expect(fuRes.body.data.record.status).toBe('UNDER_REVIEW');

      const pcRes = await request(app)
        .post(`/api/v1/discipline/${incidentId}/parent-communications`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          channel: 'CALL',
          contactedTo: 'Father',
          phoneOrEmail: '9848011223',
          summary: 'Discussed morning assembly punctuality and shared action plan',
          outcome: 'Acknowledged positively',
        });
      expect(pcRes.status).toBe(201);
      expect(pcRes.body.data.record.parentNotified).toBe(true);
      expect(pcRes.body.data.record.parentCommunications.length).toBe(1);

      const repRes = await request(app)
        .get('/api/v1/discipline/behaviour-reports')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(repRes.status).toBe(200);
      expect(repRes.body.data.summary.totalVisibleRecords).toBe(4);
      expect(repRes.body.data.summary.totalMeritPoints).toBe(25);
      expect(repRes.body.data.byStudent.length).toBe(1);
    });
  });

  describe('2. Confidential / Sensitive Record Visibility Governance', () => {
    it('Hides confidential records from unauthorized users and blocks direct inspection/mutation (403)', async () => {
      const sensRes = await request(app)
        .post('/api/v1/discipline')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          recordType: 'DISCIPLINE',
          studentId: student1Id,
          category: 'Counseling & Wellbeing',
          severity: 'HIGH',
          confidentialityLevel: 'CONFIDENTIAL',
          isSensitive: true,
          description: 'Confidential family counseling and wellbeing escalation',
        });
      expect(sensRes.status).toBe(201);
      sensitiveId = sensRes.body.data._id;

      // Unauthorized OFFICE listing must NOT return the confidential record
      const officeList = await request(app)
        .get('/api/v1/discipline')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(officeList.status).toBe(200);
      expect(officeList.body.data.incidents.some((r) => r._id === sensitiveId)).toBe(false);

      // Direct view by OFFICE -> 403 SENSITIVE_RECORD_RESTRICTED
      const blockedView = await request(app)
        .get(`/api/v1/discipline/${sensitiveId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(blockedView.status).toBe(403);
      expect(blockedView.body.code).toBe('SENSITIVE_RECORD_RESTRICTED');

      // Direct follow-up by OFFICE -> 403
      const blockedFu = await request(app)
        .post(`/api/v1/discipline/${sensitiveId}/follow-ups`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ note: 'Unauthorized probe' });
      expect(blockedFu.status).toBe(403);

      // OFFICE cannot grant itself access -> 403
      const blockedAccessEdit = await request(app)
        .patch(`/api/v1/discipline/${sensitiveId}/access`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ authorizedUsers: [officeUserId] });
      expect(blockedAccessEdit.status).toBe(403);
    });

    it('Principal explicitly authorizes specific Sub Admin user to view confidential dossier while keeping Teacher restricted', async () => {
      const grantRes = await request(app)
        .patch(`/api/v1/discipline/${sensitiveId}/access`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          confidentialityLevel: 'CONFIDENTIAL',
          isSensitive: true,
          authorizedUsers: [officeUserId],
        });
      expect(grantRes.status).toBe(200);

      // Now authorized OFFICE CAN view & add follow-up
      const okView = await request(app)
        .get(`/api/v1/discipline/${sensitiveId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(okView.status).toBe(200);
      expect(okView.body.data.record._id).toBe(sensitiveId);

      // Unauthorized TEACHER still receives 403
      const teacherBlocked = await request(app)
        .get(`/api/v1/discipline/${sensitiveId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
      expect(teacherBlocked.status).toBe(403);
    });
  });
});
