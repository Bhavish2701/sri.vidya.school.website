const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { SchoolEvent } = require('../src/models/event.model');
const { Student } = require('../src/models/student.model');
const { Notification } = require('../src/models/notification.model');

describe('28 - Sub Admin Events Management Suite', () => {
  let fixtures;
  let upcomingEventId;
  let pastEventId;
  let studentDoc;
  let participantSubId;

  beforeAll(async () => {
    await resetCollections(SchoolEvent, Notification);
    fixtures = await seedBaseUsers();
    studentDoc = await Student.create({
      admissionNo: 'SV2026-EVT-01',
      fullName: 'Ananya Verma',
      gender: 'female',
      class: '8',
      section: 'A',
      fatherName: 'Rajesh Verma',
      parentPhone: '9876543210',
    });
  });

  describe('1. Create, Update & Venue/Date/Category Management', () => {
    it('Sub Admin (OFFICE) creates a school event with date, time, venue, category, and description', async () => {
      const futureStart = new Date(Date.now() + 7 * 86400000).toISOString();
      const futureEnd = new Date(Date.now() + 8 * 86400000).toISOString();

      const res = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Annual Science & STEM Expo',
          category: 'Science & STEM',
          startDate: futureStart,
          endDate: futureEnd,
          startTime: '09:30',
          endTime: '15:30',
          venue: 'APJ Abdul Kalam Science Block',
          venueDetails: 'Labs 1-3 & Central Courtyard',
          organizer: 'Science Department',
          targetAudience: 'Classes 6-10 & Parents',
          description: 'Working robotics, eco-energy models, and quiz finals.',
          academicYear: '2026-2027',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.event.eventId).toMatch(/^EVT-/);
      expect(res.body.data.event.category).toBe('Science & STEM');
      expect(res.body.data.event.venue).toBe('APJ Abdul Kalam Science Block');
      expect(res.body.data.event.venueDetails).toBe('Labs 1-3 & Central Courtyard');
      expect(res.body.data.event.startTime).toBe('09:30');
      upcomingEventId = res.body.data.event._id;
    });

    it('Sub Admin updates event details and status via PATCH', async () => {
      const res = await request(app)
        .patch(`/api/v1/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          venueDetails: 'Labs 1-4 & Main Courtyard',
          status: 'ONGOING',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.event.venueDetails).toBe('Labs 1-4 & Main Courtyard');
      expect(res.body.data.event.status).toBe('ONGOING');
    });
  });

  describe('2. Student Participation & Awards Tracking', () => {
    it('Registers a directory student, prevents duplicates, updates award status, and supports removal', async () => {
      const addRes = await request(app)
        .post(`/api/v1/events/${upcomingEventId}/participants`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentId: studentDoc._id,
          roleOrActivity: 'Solar Rover Model',
          house: 'Emerald',
        });

      expect(addRes.status).toBe(201);
      expect(addRes.body.data.event.participants.length).toBe(1);
      expect(addRes.body.data.event.participants[0].admissionNo).toBe('SV2026-EVT-01');
      expect(addRes.body.data.event.participants[0].studentName).toBe('Ananya Verma');
      participantSubId = addRes.body.data.event.participants[0]._id;

      // Duplicate check
      const dupRes = await request(app)
        .post(`/api/v1/events/${upcomingEventId}/participants`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ admissionNo: 'SV2026-EVT-01' });
      expect(dupRes.status).toBe(409);

      // Update to AWARDED
      const awardRes = await request(app)
        .patch(`/api/v1/events/${upcomingEventId}/participants/${participantSubId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          attendanceStatus: 'AWARDED',
          awardOrNotes: '1st Prize — Best Innovation',
        });
      expect(awardRes.status).toBe(200);
      expect(awardRes.body.data.event.participants[0].attendanceStatus).toBe('AWARDED');
      expect(awardRes.body.data.event.participants[0].awardOrNotes).toBe('1st Prize — Best Innovation');

      // Add a second participant and remove it
      const addSecond = await request(app)
        .post(`/api/v1/events/${upcomingEventId}/participants`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentName: 'Rohan Kulkarni',
          class: '9',
          section: 'B',
          roleOrActivity: 'Quiz Team',
        });
      expect(addSecond.status).toBe(201);
      const secondId = addSecond.body.data.event.participants[1]._id;

      const delPartRes = await request(app)
        .delete(`/api/v1/events/${upcomingEventId}/participants/${secondId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(delPartRes.status).toBe(200);
      expect(delPartRes.body.data.event.participants.length).toBe(1);
    });
  });

  describe('3. Event Announcements & Past Event Records', () => {
    it('Publishes an event announcement and mirrors Notification to parents', async () => {
      const annRes = await request(app)
        .post(`/api/v1/events/${upcomingEventId}/announcements`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Science Expo Parent Invitation',
          message: 'Parents are invited between 10:30 AM and 1:00 PM at APJ Block.',
          targetRole: 'PARENT',
        });

      expect(annRes.status).toBe(201);
      expect(annRes.body.data.event.announcements.length).toBe(1);
      expect(annRes.body.data.notification.type).toBe('EVENT');
      expect(annRes.body.data.notification.recipientRole).toBe('PARENT');

      const notifCount = await Notification.countDocuments({
        'metadata.eventObjectId': String(upcomingEventId),
      });
      expect(notifCount).toBe(1);
    });

    it('Archives past events and filters UPCOMING vs PAST timelines cleanly', async () => {
      const pastStart = new Date(Date.now() - 12 * 86400000).toISOString();
      const pastRes = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Inter-House Athletics Meet',
          category: 'Sports',
          startDate: pastStart,
          endDate: pastStart,
          venue: 'School Athletics Ground',
          status: 'COMPLETED',
          highlightsSummary: 'Ruby House won the overall championship trophy with 14 gold medals.',
        });

      expect(pastRes.status).toBe(201);
      pastEventId = pastRes.body.data.event._id;
      expect(pastRes.body.data.event.completedAt).toBeTruthy();

      const pastQuery = await request(app)
        .get('/api/v1/events?timeline=PAST')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(pastQuery.status).toBe(200);
      expect(pastQuery.body.data.events.some((e) => e._id === pastEventId)).toBe(true);
      expect(pastQuery.body.data.events.some((e) => e._id === upcomingEventId)).toBe(false);
      expect(pastQuery.body.data.summary.pastCount).toBeGreaterThanOrEqual(1);
      expect(pastQuery.body.data.summary.totalParticipants).toBe(1);
      expect(pastQuery.body.data.summary.totalAnnouncements).toBe(1);

      const upcomingQuery = await request(app)
        .get('/api/v1/events?timeline=UPCOMING')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(upcomingQuery.status).toBe(200);
      expect(upcomingQuery.body.data.events.some((e) => e._id === upcomingEventId)).toBe(true);
      expect(upcomingQuery.body.data.events.some((e) => e._id === pastEventId)).toBe(false);
    });

    it('Restricts permanent event deletion from OFFICE while allowing PRINCIPAL/SUPER_ADMIN', async () => {
      const denied = await request(app)
        .delete(`/api/v1/events/${pastEventId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(denied.status).toBe(403);

      const allowed = await request(app)
        .delete(`/api/v1/events/${pastEventId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.superAdmin}`);
      expect(allowed.status).toBe(200);
    });
  });
});
