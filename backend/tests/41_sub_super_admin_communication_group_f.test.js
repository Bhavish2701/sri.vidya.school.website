const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections, generateToken } = require('./helpers/testFixtures');
const { User } = require('../src/models/user.model');
const { SubAdminPermission } = require('../src/models/subAdminPermission.model');
const { SchoolNotice } = require('../src/models/schoolNotice.model');
const { SchoolEvent } = require('../src/models/event.model');
const { Notification } = require('../src/models/notification.model');
const Message = require('../src/models/message.model');

describe('41 - Sub Super Admin Group F: Communication (19-21)', () => {
  let fixtures;
  let vpUser;
  let vpToken;
  let ssaUser;
  let ssaToken;

  beforeAll(async () => {
    await resetCollections(SubAdminPermission, SchoolNotice, SchoolEvent, Notification, Message);
    fixtures = await seedBaseUsers();

    vpUser = await User.create({
      username: 'vp_comm_test',
      email: 'vp_comm_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Dr. Kavita Rao (Vice Principal)',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    ssaUser = await User.create({
      username: 'ssa_comm_test',
      email: 'ssa_comm_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Raghavendra Iyer (Sub Super Admin)',
      role: 'SUB_SUPER_ADMIN',
    });
    ssaToken = generateToken(ssaUser);
  });

  describe('19. Notices & Circulars — Permission-Controlled Publish, Targeting & Read Receipts', () => {
    let draftCircularId;

    it('Respects SubAdminPermission when notices.publish is explicitly restricted for VICE_PRINCIPAL', async () => {
      await SubAdminPermission.create({
        user: vpUser._id,
        subAdminCategory: 'MANAGEMENT_STAFF',
        recordScope: 'ALL_RECORDS',
        modulePermissions: {
          notices: { view: true, create: true, edit: true, publish: false, manage: true },
        },
      });

      const deniedRes = await request(app)
        .post('/api/v1/notices')
        .set('Authorization', `Bearer ${vpToken}`)
        .send({
          category: 'CIRCULAR',
          title: 'Unauthorised Immediate Publish Test',
          message: 'Should be blocked when notices.publish is false.',
          targetAudiences: ['PARENTS'],
          publicationStatus: 'PUBLISHED',
        });

      expect(deniedRes.status).toBe(403);
      expect(deniedRes.body.error?.code || deniedRes.body.code).toBe('MODULE_PERMISSION_DENIED');

      // Can still create a scheduled circular targeting STAFF & PARENTS for Class 10
      const schRes = await request(app)
        .post('/api/v1/notices')
        .set('Authorization', `Bearer ${vpToken}`)
        .send({
          category: 'CIRCULAR',
          title: 'Parent-Teacher & Staff Review Schedule',
          message: 'Scheduled circular awaiting publishing permission.',
          priority: 'IMPORTANT',
          targetAudiences: ['STAFF', 'PARENTS', 'TEACHERS'],
          targetAllClasses: false,
          targetClasses: ['10'],
          publicationStatus: 'SCHEDULED',
          scheduledAt: new Date(Date.now() + 2 * 86400000).toISOString(),
          attachments: [
            { title: 'PTM Guidelines', fileName: 'ptm-guidelines.pdf', fileUrl: '/downloads/ptm.pdf' },
          ],
        });

      expect(schRes.status).toBe(201);
      draftCircularId = schRes.body.data.notice._id;
      expect(schRes.body.data.notice.publicationStatus).toBe('SCHEDULED');

      const pubBlocked = await request(app)
        .post(`/api/v1/notices/${draftCircularId}/publish`)
        .set('Authorization', `Bearer ${vpToken}`);
      expect(pubBlocked.status).toBe(403);
    });

    it('Allows publish once notices.publish is granted and monitors read receipts', async () => {
      await SubAdminPermission.findOneAndUpdate(
        { user: vpUser._id },
        { $set: { 'modulePermissions.notices.publish': true } }
      );

      const pubRes = await request(app)
        .post(`/api/v1/notices/${draftCircularId}/publish`)
        .set('Authorization', `Bearer ${vpToken}`);

      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.notice.publicationStatus).toBe('PUBLISHED');

      // Teacher acknowledges read receipt
      const readRes = await request(app)
        .post(`/api/v1/notices/${draftCircularId}/read`)
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
      expect(readRes.status).toBe(200);

      // VP checks read receipt tracking on notice list
      const listRes = await request(app)
        .get('/api/v1/notices')
        .set('Authorization', `Bearer ${vpToken}`);
      expect(listRes.status).toBe(200);
      const matched = listRes.body.data.notices.find((n) => n._id === draftCircularId);
      expect(matched).toBeTruthy();
      expect(matched.readCount).toBeGreaterThanOrEqual(1);
      expect((matched.readBy || []).length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('20. Events Management — Event Proposals Review, Schedules, Announcements & Past Records', () => {
    let proposalApproveId;
    let proposalRejectId;

    it('Accepts PROPOSED events and reports summary.proposed accurately', async () => {
      const start1 = new Date(Date.now() + 10 * 86400000).toISOString();
      const res1 = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Inter-School Mathematics Olympiad',
          category: 'Academic',
          status: 'PROPOSED',
          startDate: start1,
          endDate: start1,
          venue: 'Main Campus Auditorium',
          proposedByName: 'Math Coordinator',
          proposalNotes: 'Proposed for Classes 6-10 with regional school invites.',
        });
      expect(res1.status).toBe(201);
      expect(res1.body.data.event.status).toBe('PROPOSED');
      proposalApproveId = res1.body.data.event._id;

      const res2 = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Mid-Term Picnic Excursion',
          category: 'Community',
          status: 'PROPOSED',
          startDate: start1,
          endDate: start1,
          venue: 'Botanical Gardens',
          proposedByName: 'Cultural Committee',
          proposalNotes: 'Overlaps with pre-board timetable.',
        });
      expect(res2.status).toBe(201);
      proposalRejectId = res2.body.data.event._id;

      const listRes = await request(app)
        .get('/api/v1/events')
        .set('Authorization', `Bearer ${ssaToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.summary.proposed).toBe(2);
    });

    it('Allows SUB_SUPER_ADMIN / VICE_PRINCIPAL to approve and reject event proposals while blocking non-review roles', async () => {
      const teacherBlocked = await request(app)
        .patch(`/api/v1/events/${proposalApproveId}/review-proposal`)
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({ decision: 'APPROVED' });
      expect(teacherBlocked.status).toBe(403);

      const appRes = await request(app)
        .patch(`/api/v1/events/${proposalApproveId}/review-proposal`)
        .set('Authorization', `Bearer ${ssaToken}`)
        .send({
          decision: 'APPROVED',
          remarks: 'Approved for school calendar with House Captains coordinating.',
        });
      expect(appRes.status).toBe(200);
      expect(appRes.body.data.event.status).toBe('UPCOMING');
      expect(appRes.body.data.event.reviewedByName).toContain('Raghavendra Iyer');
      expect(appRes.body.data.event.reviewRemarks).toContain('Approved for school calendar');

      const rejRes = await request(app)
        .patch(`/api/v1/events/${proposalRejectId}/review-proposal`)
        .set('Authorization', `Bearer ${vpToken}`)
        .send({
          decision: 'REJECTED',
          remarks: 'Conflicts with pre-board revision week.',
        });
      expect(rejRes.status).toBe(200);
      expect(rejRes.body.data.event.status).toBe('REJECTED');

      // Publish event announcement & mark past record verification
      const annRes = await request(app)
        .post(`/api/v1/events/${proposalApproveId}/announcements`)
        .set('Authorization', `Bearer ${vpToken}`)
        .send({
          title: 'Registration Open for Olympiad',
          message: 'Section representatives may enroll top 5 students per section.',
          targetRole: 'ALL',
        });
      expect(annRes.status).toBe(201);
      expect(annRes.body.data.event.announcements.length).toBe(1);
    });
  });

  describe('21. Messages & Communication — Internal Management Channel & Reply Status', () => {
    it('Vice Principal sends INTERNAL_ADMIN message to Principal, Principal replies, and thread updates status', async () => {
      const dirRes = await request(app)
        .get('/api/v1/management/communication/directory')
        .set('Authorization', `Bearer ${ssaToken}`);
      expect(dirRes.status).toBe(200);
      expect(dirRes.body.data.internalAdmins.some((u) => u._id === fixtures.users.principal._id.toString())).toBe(true);

      const sendRes = await request(app)
        .post('/api/v1/management/messages')
        .set('Authorization', `Bearer ${vpToken}`)
        .send({
          recipientId: fixtures.users.principal._id,
          channelType: 'INTERNAL_ADMIN',
          priority: 'IMPORTANT',
          subject: 'Term 2 Examination Schedule Sign-Off',
          body: 'Submitted finalised Term 2 exam supervision roster for Principal concurrence.',
        });

      expect(sendRes.status).toBe(201);
      expect(sendRes.body.data.message.channelType).toBe('INTERNAL_ADMIN');
      expect(sendRes.body.data.message.status).toBe('SENT');
      const msgId = sendRes.body.data.message._id;

      // Principal replies through internal admin channel
      const replyRes = await request(app)
        .post(`/api/v1/management/messages/${msgId}/reply`)
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ body: 'Reviewed and cleared. Please instruct exam cell to proceed.' });

      expect(replyRes.status).toBe(200);
      expect(replyRes.body.data.message.status).toBe('REPLIED');
      expect(replyRes.body.data.message.isRead).toBe(true);
      expect(replyRes.body.data.message.replies.length).toBe(1);

      // Verify history query returns INTERNAL_ADMIN message
      const historyRes = await request(app)
        .get('/api/v1/management/messages?channelType=INTERNAL_ADMIN')
        .set('Authorization', `Bearer ${vpToken}`);
      expect(historyRes.status).toBe(200);
      const found = historyRes.body.data.messages.find((m) => m._id === msgId);
      expect(found).toBeTruthy();
      expect(found.status).toBe('REPLIED');
    });
  });
});
