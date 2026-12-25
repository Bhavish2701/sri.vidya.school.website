const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers } = require('./helpers/testFixtures');
const Timetable = require('../src/models/timetable.model');
const { PeriodTiming } = require('../src/models/periodTiming.model');

describe('16 - Sub Admin Timetable Management API Suite', () => {
  let fixtures;
  let teacher1Id;
  let teacher2Id;
  let slot1Id;

  beforeAll(async () => {
    await Timetable.deleteMany({});
    await PeriodTiming.deleteMany({});
    fixtures = await seedBaseUsers();
    teacher1Id = fixtures.teachers.teacherDoc1._id.toString();
    teacher2Id = fixtures.teachers.teacherDoc2._id.toString();
  });

  describe('Period Timings Configuration', () => {
    it('auto-seeds default bell timings and allows Sub Admin to update period timings', async () => {
      const getRes = await request(app)
        .get('/api/v1/timetable/timings?academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.periods.length).toBeGreaterThanOrEqual(8);

      const updatedPeriods = getRes.body.data.periods.map((p) =>
        p.periodNumber === 1
          ? { ...p, periodName: 'Assembly & Period 1', startTime: '08:45', endTime: '09:30' }
          : p
      );

      const putRes = await request(app)
        .put('/api/v1/timetable/timings')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          academicYear: '2026-2027',
          wing: 'ALL',
          periods: updatedPeriods,
        });

      expect(putRes.status).toBe(200);
      expect(putRes.body.data.periods[0].periodName).toBe('Assembly & Period 1');
    });
  });

  describe('Subject & Period Allocation + Classroom Allocation + Conflict Detection', () => {
    it('allocates a period cleanly and rejects Teacher & Classroom double-bookings (409)', async () => {
      const assign1 = await request(app)
        .post('/api/v1/timetable/assign')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          className: 'Class 10',
          section: 'A',
          academicYear: '2026-2027',
          day: 'Monday',
          periodNumber: 1,
          periodName: 'Period 1',
          startTime: '08:45',
          endTime: '09:30',
          subject: 'Mathematics',
          teacherId: teacher1Id,
          room: 'Room 201',
        });

      expect(assign1.status).toBe(201);
      slot1Id = assign1.body.data._id;
      expect(assign1.body.data.publicationStatus).toBe('DRAFT');

      // Validate Teacher conflict for Class 9-A at same Monday 08:45-09:30
      const conflictTeacherValidate = await request(app)
        .post('/api/v1/timetable/validate-conflict')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          className: 'Class 9',
          section: 'A',
          academicYear: '2026-2027',
          day: 'Monday',
          periodNumber: 1,
          startTime: '08:45',
          endTime: '09:30',
          teacherId: teacher1Id,
          room: 'Room 202',
        });

      expect(conflictTeacherValidate.status).toBe(409);

      // Room conflict for Room 201 with different teacher2Id
      const conflictRoomAssign = await request(app)
        .post('/api/v1/timetable/assign')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          className: 'Class 9',
          section: 'A',
          academicYear: '2026-2027',
          day: 'Monday',
          periodNumber: 1,
          periodName: 'Period 1',
          startTime: '08:45',
          endTime: '09:30',
          subject: 'Science',
          teacherId: teacher2Id,
          room: 'Room 201',
        });

      expect(conflictRoomAssign.status).toBe(409);

      // Clean non-conflicting assignment in Room 202
      const assign2 = await request(app)
        .post('/api/v1/timetable/assign')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          className: 'Class 9',
          section: 'A',
          academicYear: '2026-2027',
          day: 'Monday',
          periodNumber: 1,
          periodName: 'Period 1',
          startTime: '08:45',
          endTime: '09:30',
          subject: 'Science',
          teacherId: teacher2Id,
          room: 'Room 202',
        });

      expect(assign2.status).toBe(201);
    });
  });

  describe('Class Timetable, Teacher Timetable & Room Views + Editing', () => {
    it('retrieves class timetable, teacher timetable, room allocations, and supports slot editing & conflict scan', async () => {
      const clsRes = await request(app)
        .get('/api/v1/timetable/class/Class%2010?section=A&academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(clsRes.status).toBe(200);
      expect(clsRes.body.data.totalPeriods).toBe(1);
      expect(clsRes.body.data.publicationStatus).toBe('DRAFT');

      const teaRes = await request(app)
        .get(`/api/v1/timetable/teacher/${teacher1Id}?academicYear=2026-2027`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(teaRes.status).toBe(200);
      expect(teaRes.body.data.totalWeeklyPeriods).toBe(1);

      const editRes = await request(app)
        .patch(`/api/v1/timetable/slots/${slot1Id}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          subject: 'Applied Mathematics',
          room: 'Room 205',
        });

      expect(editRes.status).toBe(200);
      expect(editRes.body.data.subject).toBe('Applied Mathematics');
      expect(editRes.body.data.room).toBe('Room 205');

      const roomsRes = await request(app)
        .get('/api/v1/timetable/rooms?academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(roomsRes.status).toBe(200);
      expect(roomsRes.body.data.rooms.some((r) => r.room === 'Room 205')).toBe(true);

      const scanRes = await request(app)
        .get('/api/v1/timetable/conflicts?academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(scanRes.status).toBe(200);
      expect(scanRes.body.data.totalConflicts).toBe(0);
    });
  });

  describe('Timetable Publication & RBAC Enforcement', () => {
    it('keeps DRAFT slots hidden from /today until published, then publishes cleanly and blocks unauthorized edits', async () => {
      const beforePub = await request(app)
        .get('/api/v1/timetable/today?day=Monday&className=Class%2010-A&academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.student1}`);

      expect(beforePub.status).toBe(200);
      expect(beforePub.body.data.periods.length).toBe(0);

      const pubRes = await request(app)
        .post('/api/v1/timetable/publish')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          className: 'Class 10',
          section: 'A',
          academicYear: '2026-2027',
          status: 'PUBLISHED',
        });

      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.publicationStatus).toBe('PUBLISHED');

      const afterPub = await request(app)
        .get('/api/v1/timetable/today?day=Monday&className=Class%2010-A&academicYear=2026-2027')
        .set('Authorization', `Bearer ${fixtures.tokens.student1}`);

      expect(afterPub.status).toBe(200);
      expect(afterPub.body.data.periods.length).toBe(1);

      const unauthEdit = await request(app)
        .patch(`/api/v1/timetable/slots/${slot1Id}`)
        .set('Authorization', `Bearer ${fixtures.tokens.teacher1}`)
        .send({ room: 'Room 999' });
      expect(unauthEdit.status).toBe(403);
    });
  });
});
