const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { Appointment } = require('../src/models/appointment.model');
const { ContactEnquiry } = require('../src/models/contactEnquiry.model');

describe('24 - Sub Admin Appointments & Enquiries Suite', () => {
  let fixtures;
  let admEnquiryId;
  let visitEnquiryId;
  let prinAptId;
  let vpAptId;

  beforeAll(async () => {
    await resetCollections(Appointment, ContactEnquiry);
    fixtures = await seedBaseUsers();
  });

  describe('1. Admission, Parent & Campus Visit Enquiries + Follow-ups + Status Management', () => {
    it('Sub Admin (OFFICE) logs Admission & Campus Visit enquiries, records follow-ups & updates statuses', async () => {
      const admRes = await request(app)
        .post('/api/v1/contact/enquiries/staff')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          enquiryType: 'ADMISSION_ENQUIRY',
          fullName: 'Smt. Kavitha Rao',
          phone: '9848055441',
          studentName: 'Aarav Rao',
          applyingClass: 'Class 6',
          subject: 'Class 6 CBSE/State Seat Enquiry',
          message: 'Looking for Class 6 transfer admission for upcoming academic year.',
          priority: 'HIGH',
        });
      expect(admRes.status).toBe(201);
      expect(admRes.body.data.enquiryType).toBe('ADMISSION_ENQUIRY');
      admEnquiryId = admRes.body.data._id;

      // Public parent enquiry submission also works
      const pubRes = await request(app)
        .post('/api/v1/contact/enquiries')
        .send({
          fullName: 'Sri Mohan Krishna',
          phone: '9848055442',
          category: 'Campus Visit',
          subject: 'Weekend Campus Tour Request',
          message: 'Want to tour STEM labs and bus routes on Saturday morning.',
        });
      expect(pubRes.status).toBe(201);

      const listRes = await request(app)
        .get('/api/v1/contact/enquiries?enquiryType=CAMPUS_VISIT')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.length).toBe(1);
      visitEnquiryId = listRes.body.data[0]._id;

      // Follow-up note & status progression
      const fuRes = await request(app)
        .post(`/api/v1/contact/enquiries/${admEnquiryId}/follow-ups`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          channel: 'CALL',
          note: 'Shared fee prospectus and booked counseling slot',
          statusAfter: 'FOLLOW_UP_SCHEDULED',
        });
      expect(fuRes.status).toBe(201);
      expect(fuRes.body.data.followUps.length).toBe(1);
      expect(fuRes.body.data.status).toBe('FOLLOW_UP_SCHEDULED');

      const stRes = await request(app)
        .patch(`/api/v1/contact/enquiries/${visitEnquiryId}/status`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'RESPONDED', assignedToName: 'Front Office Coordinator' });
      expect(stRes.status).toBe(200);
      expect(stRes.body.data.status).toBe('RESPONDED');
    });
  });

  describe('2. Principal & Vice Principal Appointment Scheduling, Conflict Detection & Status Updates', () => {
    it('Schedules Principal & Vice Principal appointments, detects slot conflicts (409), and manages status + follow-ups', async () => {
      const pRes = await request(app)
        .post('/api/v1/appointments/book')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          parentName: 'Smt. Kavitha Rao',
          parentPhone: '9848055441',
          studentName: 'Aarav Rao',
          hostRole: 'Principal',
          facultyName: 'Smt. Gorle Varalakshmi',
          appointmentCategory: 'PRINCIPAL',
          date: '2027-01-12',
          time: '10:30 AM',
          agenda: 'Admission scholarship & transfer counseling',
        });
      expect(pRes.status).toBe(201);
      expect(pRes.body.data.status).toBe('CONFIRMED');
      prinAptId = pRes.body.data._id;

      // Double-booking same Principal slot -> 409 CONFLICT
      const conflictRes = await request(app)
        .post('/api/v1/appointments/book')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          parentName: 'Another Visitor',
          hostRole: 'Principal',
          facultyName: 'Smt. Gorle Varalakshmi',
          appointmentCategory: 'PRINCIPAL',
          date: '2027-01-12',
          time: '10:30 AM',
          agenda: 'Conflicting slot check',
        });
      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.code).toBe('APPOINTMENT_SLOT_CONFLICT');

      // Vice Principal same time IS allowed (different host)
      const vpRes = await request(app)
        .post('/api/v1/appointments/book')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          parentName: 'Sri Suresh Babu',
          parentPhone: '9848055443',
          hostRole: 'Vice Principal',
          facultyName: 'Sri Navva Anand',
          appointmentCategory: 'VICE_PRINCIPAL',
          date: '2027-01-12',
          time: '10:30 AM',
          agenda: 'Academic timetable & subject stream guidance',
        });
      expect(vpRes.status).toBe(201);
      vpAptId = vpRes.body.data._id;

      // Filter Vice Principal appointments
      const vpList = await request(app)
        .get('/api/v1/appointments?appointmentCategory=VICE_PRINCIPAL')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(vpList.status).toBe(200);
      expect(vpList.body.data.length).toBe(1);
      expect(vpList.body.data[0]._id).toBe(vpAptId);

      // Update Principal appointment status to COMPLETED & record follow-up
      const fuApt = await request(app)
        .post(`/api/v1/appointments/${prinAptId}/follow-ups`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ note: 'Meeting completed; parent submitted admission kit', statusAfter: 'COMPLETED' });
      expect(fuApt.status).toBe(201);
      expect(fuApt.body.data.status).toBe('COMPLETED');
    });
  });
});
