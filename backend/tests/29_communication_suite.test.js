const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const Message = require('../src/models/message.model');
const { Notification } = require('../src/models/notification.model');
const ContactEnquiry = require('../src/models/contactEnquiry.model');

describe('29 - Sub Admin Messages & Communication Suite', () => {
  let fixtures;
  let teacherMsgId;
  let internalMsgId;
  let parentMsgId;

  beforeAll(async () => {
    await resetCollections(Message, Notification, ContactEnquiry);
    fixtures = await seedBaseUsers();
  });

  describe('1. Communication Directory & Teacher/Staff Messaging', () => {
    it('Sub Admin (OFFICE) retrieves grouped directory of teachers, staff, admins, and parents', async () => {
      const res = await request(app)
        .get('/api/v1/management/communication/directory')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(res.status).toBe(200);
      expect(res.body.data.teachers.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.internalAdmins.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.parents.length).toBeGreaterThanOrEqual(2);
    });

    it('Sub Admin sends message to a Teacher, Teacher replies, and communication status updates to REPLIED', async () => {
      const sendRes = await request(app)
        .post('/api/v1/management/messages')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          recipientId: fixtures.users.teacher1User._id,
          channelType: 'TEACHER_COMM',
          priority: 'IMPORTANT',
          subject: 'Class 10A Practical Schedule Confirmation',
          body: 'Please confirm lab timing availability for Friday.',
        });

      expect(sendRes.status).toBe(201);
      expect(sendRes.body.data.message.channelType).toBe('TEACHER_COMM');
      expect(sendRes.body.data.message.status).toBe('SENT');
      teacherMsgId = sendRes.body.data.message._id;

      // Teacher replies in thread
      const replyRes = await request(app)
        .post(`/api/v1/management/messages/${teacherMsgId}/reply`)
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({ body: 'Confirmed, Lab 2 is available from 10:30 AM.' });

      expect(replyRes.status).toBe(200);
      expect(replyRes.body.data.message.status).toBe('REPLIED');
      expect(replyRes.body.data.message.replies.length).toBe(1);
      expect(replyRes.body.data.message.isRead).toBe(true);
    });
  });

  describe('2. Parent Enquiries & Inbox Status Tracking', () => {
    it('Logs parent portal enquiry thread & staff parent enquiry desk item with status updates', async () => {
      const pMsgRes = await request(app)
        .post('/api/v1/management/messages')
        .set('Authorization', `Bearer ${fixtures.tokens.parent1}`)
        .send({
          recipientId: fixtures.users.office._id,
          studentId: fixtures.students.studentDoc1._id,
          channelType: 'PARENT_ENQUIRY',
          subject: 'Bus Stop Change Request',
          body: 'Kindly update our morning pickup stop from Sector 4 to Sector 7.',
        });

      expect(pMsgRes.status).toBe(201);
      expect(pMsgRes.body.data.message.channelType).toBe('PARENT_ENQUIRY');
      parentMsgId = pMsgRes.body.data.message._id;

      // Mark read explicitly via status endpoint
      const readRes = await request(app)
        .patch(`/api/v1/management/messages/${parentMsgId}/status`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'READ' });

      expect(readRes.status).toBe(200);
      expect(readRes.body.data.message.status).toBe('READ');
      expect(readRes.body.data.message.isRead).toBe(true);
      expect(readRes.body.data.message.readAt).toBeTruthy();

      // Desk parent enquiry log
      const enqRes = await request(app)
        .post('/api/v1/contact/enquiries/staff')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          enquiryType: 'PARENT_ENQUIRY',
          fullName: 'Mrs. Kavita Nair',
          phone: '9876543219',
          studentName: 'Aarav Nair',
          subject: 'Fee Receipt Duplicate Copy',
          message: 'Requested signed Q2 fee receipt copy.',
        });
      expect(enqRes.status).toBe(201);
      expect(enqRes.body.data.enquiryType).toBe('PARENT_ENQUIRY');
    });
  });

  describe('3. Internal Administrative Messages & Isolation', () => {
    it('Allows admin/sub-admin internal messages while blocking non-admin access & visibility', async () => {
      // Teacher cannot post INTERNAL_ADMIN
      const deniedPost = await request(app)
        .post('/api/v1/management/messages')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({
          recipientId: fixtures.users.principal._id,
          channelType: 'INTERNAL_ADMIN',
          subject: 'Unauthorized Internal Note',
          body: 'Should fail.',
        });
      expect(deniedPost.status).toBe(403);

      // OFFICE sends INTERNAL_ADMIN to PRINCIPAL
      const okPost = await request(app)
        .post('/api/v1/management/messages')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          recipientId: fixtures.users.principal._id,
          channelType: 'INTERNAL_ADMIN',
          priority: 'URGENT',
          subject: 'Inspection Readiness Audit Notes',
          body: 'Confidential compliance checklist ready for Principal review.',
        });
      expect(okPost.status).toBe(201);
      expect(okPost.body.data.message.channelType).toBe('INTERNAL_ADMIN');
      internalMsgId = okPost.body.data.message._id;

      // Teacher inbox does NOT expose internal admin messages
      const teacherList = await request(app)
        .get('/api/v1/management/messages')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
      expect(teacherList.status).toBe(200);
      expect(teacherList.body.data.messages.some((m) => m._id === internalMsgId)).toBe(false);

      // Teacher cannot reply to internal admin thread
      const deniedReply = await request(app)
        .post(`/api/v1/management/messages/${internalMsgId}/reply`)
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({ body: 'Attempted intrusion' });
      expect(deniedReply.status).toBe(403);

      // Sub Admin history & summary accurately include internal + external channels
      const adminHistory = await request(app)
        .get('/api/v1/management/messages')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(adminHistory.status).toBe(200);
      expect(adminHistory.body.data.messages.some((m) => m._id === internalMsgId)).toBe(true);
      expect(adminHistory.body.data.summary.internalAdmin).toBe(1);
      expect(adminHistory.body.data.summary.parentEnquiries).toBe(1);
      expect(adminHistory.body.data.summary.teacherComm).toBe(1);

      // Mark all remaining unread messages read
      const markAll = await request(app)
        .patch('/api/v1/management/messages/read-all')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(markAll.status).toBe(200);
    });
  });
});
