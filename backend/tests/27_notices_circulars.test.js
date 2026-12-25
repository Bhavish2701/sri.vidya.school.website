const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { SchoolNotice } = require('../src/models/schoolNotice.model');
const { Notification } = require('../src/models/notification.model');

describe('27 - Sub Admin Notices & Circulars Suite', () => {
  let fixtures;
  let publishedNoticeId;
  let scheduledCircularId;

  beforeAll(async () => {
    await resetCollections(SchoolNotice, Notification);
    fixtures = await seedBaseUsers();
  });

  describe('1. Create Notices, Publish Circulars, Class & Role Targeting, Attachments', () => {
    it('Sub Admin (OFFICE) publishes a class-targeted Notice with document attachment and mirrors portal notification', async () => {
      const res = await request(app)
        .post('/api/v1/notices')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          category: 'NOTICE',
          title: 'Class 9 & 10 Pre-Board Timetable',
          message: 'Please review attached timetable PDF for Classes 9 and 10.',
          priority: 'IMPORTANT',
          targetAudiences: ['PARENTS', 'TEACHERS'],
          targetAllClasses: false,
          targetClasses: ['9', '10'],
          publicationStatus: 'PUBLISHED',
          attachments: [
            { title: 'Pre-Board Schedule PDF', fileName: 'preboard-2027.pdf', fileUrl: '/downloads/preboard-2027.pdf' },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.notice.referenceNo).toMatch(/^NTC-/);
      expect(res.body.data.notice.publicationStatus).toBe('PUBLISHED');
      expect(res.body.data.notice.targetClasses).toEqual(['9', '10']);
      expect(res.body.data.notice.attachments.length).toBe(1);
      publishedNoticeId = res.body.data.notice._id;

      const notifCount = await Notification.countDocuments({ 'metadata.noticeId': publishedNoticeId });
      expect(notifCount).toBe(2); // PARENT & TEACHER roles
    });

    it('Schedules a future Circular, keeps it hidden from teachers until published, then publishes and tracks read receipts', async () => {
      const futureDate = new Date(Date.now() + 3 * 86400000).toISOString();
      const schRes = await request(app)
        .post('/api/v1/notices')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          category: 'CIRCULAR',
          title: 'Annual Sports Day Dress Code',
          message: 'Houses & reporting timings for Annual Sports Day.',
          targetAudiences: ['TEACHERS', 'PARENTS'],
          targetAllClasses: true,
          publicationStatus: 'SCHEDULED',
          scheduledAt: futureDate,
        });

      expect(schRes.status).toBe(201);
      expect(schRes.body.data.notice.referenceNo).toMatch(/^CIR-/);
      expect(schRes.body.data.notice.publicationStatus).toBe('SCHEDULED');
      scheduledCircularId = schRes.body.data.notice._id;

      // Teacher listing excludes SCHEDULED circular
      const teacherViewBefore = await request(app)
        .get('/api/v1/notices')
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
      expect(teacherViewBefore.status).toBe(200);
      expect(teacherViewBefore.body.data.notices.some((n) => n._id === scheduledCircularId)).toBe(false);

      // Sub Admin publishes immediately
      const pubRes = await request(app)
        .post(`/api/v1/notices/${scheduledCircularId}/publish`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.notice.publicationStatus).toBe('PUBLISHED');

      // Teacher & Parent mark notice as read -> tracks read receipts
      const r1 = await request(app)
        .post(`/api/v1/notices/${publishedNoticeId}/read`)
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`);
      expect(r1.status).toBe(200);
      expect(r1.body.data.readCount).toBe(1);

      const r2 = await request(app)
        .post(`/api/v1/notices/${publishedNoticeId}/read`)
        .set('Authorization', `Bearer ${fixtures.tokens.parent1}`);
      expect(r2.status).toBe(200);
      expect(r2.body.data.readCount).toBe(2);

      // Verify summary & read rate in Sub Admin listing
      const listRes = await request(app)
        .get('/api/v1/notices')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.summary.published).toBe(2);
      expect(listRes.body.data.summary.totalReadReceipts).toBe(2);
    });
  });
});
