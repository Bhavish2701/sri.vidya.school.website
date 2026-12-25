const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { Leave } = require('../src/models/leave.model');
const { LeaveCategory } = require('../src/models/leaveCategory.model');
const { LeaveApprovalPolicy } = require('../src/models/leaveApprovalPolicy.model');

describe('23 - Sub Admin Leave Management Suite', () => {
  let fixtures;
  let teacher1Id;
  let officeUserId;
  let casualLeaveId;
  let longLeaveId;
  let customCatId;

  beforeAll(async () => {
    await resetCollections(Leave, LeaveCategory, LeaveApprovalPolicy);
    fixtures = await seedBaseUsers();
    teacher1Id = fixtures.teachers.teacherDoc1._id.toString();
    officeUserId = fixtures.users.office._id.toString();
  });

  describe('1. Leave Categories & Balances', () => {
    it('Auto-seeds default leave categories and allows Sub Admin (OFFICE) to create/edit categories while blocking delete', async () => {
      const listRes = await request(app)
        .get('/api/v1/leaves/categories')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.categories.length).toBeGreaterThanOrEqual(5);

      const createRes = await request(app)
        .post('/api/v1/leaves/categories')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          code: 'BEREAVEMENT',
          name: 'Bereavement / Compassionate Leave',
          maxDaysPerYear: 5,
          isPaid: true,
        });
      expect(createRes.status).toBe(201);
      customCatId = createRes.body.data.category._id;

      const delBlocked = await request(app)
        .delete(`/api/v1/leaves/categories/${customCatId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(delBlocked.status).toBe(403);
    });

    it('Retrieves staff leave balances and restricts manual adjustments to Senior Authorities', async () => {
      const balRes = await request(app)
        .get('/api/v1/leaves/balances')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(balRes.status).toBe(200);
      expect(balRes.body.data.balances.length).toBeGreaterThanOrEqual(2);

      const adjBlocked = await request(app)
        .patch(`/api/v1/leaves/balances/${teacher1Id}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ casual: 20 });
      expect(adjBlocked.status).toBe(403);
    });
  });

  describe('2. Request Review, Explicit Approval Governance, History & Reports', () => {
    it('Logs employee leave requests and lets Sub Admin record a review recommendation, while blocking unauthorized approval (403)', async () => {
      // 1-day casual leave
      const req1 = await request(app)
        .post('/api/v1/leaves/requests')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({
          leaveType: 'CASUAL',
          startDate: '2026-12-28',
          endDate: '2026-12-28',
          reason: 'Attending bank verification appointment',
        });
      expect(req1.status).toBe(201);
      casualLeaveId = req1.body.data.leave._id;

      // 5-day earned leave
      const req2 = await request(app)
        .post('/api/v1/leaves/requests')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({
          leaveType: 'EARNED',
          startDate: '2027-01-05',
          endDate: '2027-01-09',
          reason: 'Outstation family travel for 5 days',
        });
      expect(req2.status).toBe(201);
      longLeaveId = req2.body.data.leave._id;

      // Sub Admin CAN record a review recommendation
      const recRes = await request(app)
        .patch(`/api/v1/leaves/requests/${casualLeaveId}/recommend`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ recommendation: 'Substitute teacher arranged for Class 10-A.' });
      expect(recRes.status).toBe(200);
      expect(recRes.body.data.leave.status).toBe('UNDER_REVIEW');

      // By default, Sub Admin does NOT have approval rights -> 403
      const blockedApprove = await request(app)
        .patch(`/api/v1/leaves/requests/${casualLeaveId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'APPROVED', reviewRemarks: 'Attempting direct approval' });
      expect(blockedApprove.status).toBe(403);
      expect(blockedApprove.body.code).toBe('LEAVE_APPROVAL_NOT_PERMITTED');

      // Also blocked via /api/v1/teachers/leaves/:id/status -> 403
      const blockedLegacy = await request(app)
        .patch(`/api/v1/teachers/leaves/${casualLeaveId}/status`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'APPROVED', reviewRemarks: 'Legacy route check' });
      expect(blockedLegacy.status).toBe(403);
    });

    it('Principal grants scoped approval (max 2 days, teaching allowed) to this Sub Admin; Sub Admin approves 1-day leave, 5-day still blocked, Principal approves 5-day', async () => {
      // Sub Admin cannot change policy -> 403
      const polBlocked = await request(app)
        .put('/api/v1/leaves/policy')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ subAdminCanApproveAll: true });
      expect(polBlocked.status).toBe(403);

      // Principal grants scoped approval up to 2 days for this Sub Admin
      const polGrant = await request(app)
        .put('/api/v1/leaves/policy')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          authorizedSubAdminUsers: [officeUserId],
          allowTeachingStaffApproval: true,
          maxDaysSubAdminCanApprove: 2,
        });
      expect(polGrant.status).toBe(200);

      // Now Sub Admin CAN approve the 1-day casual leave
      const subOk = await request(app)
        .patch(`/api/v1/leaves/requests/${casualLeaveId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'APPROVED', reviewRemarks: 'Approved within 2-day scoped grant' });
      expect(subOk.status).toBe(200);
      expect(subOk.body.data.leave.status).toBe('APPROVED');

      // 5-day leave still exceeds Sub Admin's 2-day scope -> 403
      const subExceeds = await request(app)
        .patch(`/api/v1/leaves/requests/${longLeaveId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'APPROVED', reviewRemarks: 'Attempting 5-day approval' });
      expect(subExceeds.status).toBe(403);

      // Principal approves the 5-day leave
      const prinOk = await request(app)
        .patch(`/api/v1/leaves/requests/${longLeaveId}/review`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ status: 'APPROVED', reviewRemarks: 'Principal approved extended EL' });
      expect(prinOk.status).toBe(200);

      // Verify leave balance deduction & Staff Leave Report
      const repRes = await request(app)
        .get('/api/v1/leaves/reports')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(repRes.status).toBe(200);
      expect(repRes.body.data.summary.approvedRequests).toBe(2);
      expect(repRes.body.data.summary.totalApprovedDays).toBe(6);

      const t1Bal = repRes.body.data.staffBalances.find((b) => b.teacherId === teacher1Id);
      expect(t1Bal.remaining.casual).toBe(11);
      expect(t1Bal.remaining.earned).toBe(10);
    });
  });
});
