const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { TransportVehicle } = require('../src/models/transportVehicle.model');
const { TransportRoute } = require('../src/models/transportRoute.model');
const { Notification } = require('../src/models/notification.model');

describe('22 - Sub Admin Transport Management Suite', () => {
  let fixtures;
  let student1Id;
  let vehicleId;
  let routeId;
  let stopId;
  let docId;
  let noticeId;

  beforeAll(async () => {
    await resetCollections(TransportVehicle, TransportRoute, Notification);
    fixtures = await seedBaseUsers();
    student1Id = fixtures.students.studentDoc1._id.toString();
  });

  describe('1. Bus Fleet, Vehicle Documents, Routes & Stops', () => {
    it('Auto-seeds default school fleet & routes on overview and lets Sub Admin (OFFICE) add a bus and document', async () => {
      const ovRes = await request(app)
        .get('/api/v1/transport/overview')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);

      expect(ovRes.status).toBe(200);
      expect(ovRes.body.data.vehicles.length).toBeGreaterThanOrEqual(3);
      expect(ovRes.body.data.routes.length).toBeGreaterThanOrEqual(3);

      // Add a new bus
      const vRes = await request(app)
        .post('/api/v1/transport/vehicles')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          vehicleCode: 'BUS-04',
          busNumber: 'AP 31 TZ 4044',
          modelName: 'Eicher Starline 32-Seater',
          capacity: 32,
          driverName: 'Sri N. Satyanarayana',
          driverPhone: '9848123499',
        });
      expect(vRes.status).toBe(201);
      vehicleId = vRes.body.data.vehicle._id;

      // Upload statutory compliance document
      const dRes = await request(app)
        .post(`/api/v1/transport/vehicles/${vehicleId}/documents`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          docType: 'INSURANCE',
          title: 'United India Comprehensive Bus Policy',
          documentNumber: 'UIIC-4044-2026',
          issuer: 'United India Insurance',
          expiryDate: '2027-06-30',
        });
      expect(dRes.status).toBe(201);
      expect(dRes.body.data.vehicle.documents.length).toBe(1);
      docId = dRes.body.data.vehicle.documents[0]._id;
    });

    it('Sub Admin creates a new route and manages bus stops', async () => {
      const rRes = await request(app)
        .post('/api/v1/transport/routes')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          routeCode: 'RT-04',
          routeName: 'Route 4 • Gopalapatnam – NAD – School',
          vehicle: vehicleId,
          annualFee: 14000,
          monthlyFee: 1400,
        });
      expect(rRes.status).toBe(201);
      routeId = rRes.body.data.route._id;

      const sRes = await request(app)
        .post(`/api/v1/transport/routes/${routeId}/stops`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          stopName: 'NAD Kotha Road',
          landmark: 'Flyover Junction',
          sequenceOrder: 1,
          pickupTime: '07:30 AM',
          dropTime: '04:45 PM',
          feeSlabAnnual: 14000,
          feeSlabMonthly: 1400,
        });
      expect(sRes.status).toBe(201);
      expect(sRes.body.data.route.stops.length).toBe(1);
      stopId = sRes.body.data.route.stops[0]._id;
    });
  });

  describe('2. Student Route Allocation, Transport Fees & Notices', () => {
    it('Allocates a student to route & stop, computes transport fee slabs, and unallocates cleanly', async () => {
      const allocRes = await request(app)
        .post('/api/v1/transport/allocations')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          studentId: student1Id,
          routeId,
          stopId,
        });
      expect(allocRes.status).toBe(200);
      expect(allocRes.body.data.student.transportDetails.isApplicable).toBe(true);
      expect(allocRes.body.data.student.transportDetails.pickupStop).toBe('NAD Kotha Road');
      expect(allocRes.body.data.student.transportDetails.busNumber).toBe('AP 31 TZ 4044');

      const feeRes = await request(app)
        .get('/api/v1/transport/fees')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(feeRes.status).toBe(200);
      expect(feeRes.body.data.totalAllocatedRiders).toBe(1);
      expect(feeRes.body.data.studentFeeRows[0].annualSlab).toBe(14000);

      const unRes = await request(app)
        .delete(`/api/v1/transport/allocations/${student1Id}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(unRes.status).toBe(200);
      expect(unRes.body.data.removed).toBe(true);
    });

    it('Publishes and retrieves Transport Notices & allows cleaning up vehicle document', async () => {
      const postNot = await request(app)
        .post('/api/v1/transport/notices')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Route 4 Pickup Shift',
          message: 'Bus AP 31 TZ 4044 will arrive 10 mins early at NAD Kotha Road tomorrow.',
          routeCode: 'RT-04',
          priority: 'URGENT',
          recipientRole: 'PARENT',
        });
      expect(postNot.status).toBe(201);
      noticeId = postNot.body.data.notice._id;

      const listNot = await request(app)
        .get('/api/v1/transport/notices')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(listNot.status).toBe(200);
      expect(listNot.body.data.notices.some((n) => n._id === noticeId)).toBe(true);

      const delStop = await request(app)
        .delete(`/api/v1/transport/routes/${routeId}/stops/${stopId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(delStop.status).toBe(200);
      expect(delStop.body.data.route.stops.length).toBe(0);

      const delDoc = await request(app)
        .delete(`/api/v1/transport/vehicles/${vehicleId}/documents/${docId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(delDoc.status).toBe(200);
      expect(delDoc.body.data.vehicle.documents.length).toBe(0);
    });
  });
});
