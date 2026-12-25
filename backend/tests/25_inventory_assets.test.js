const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { InventoryAsset } = require('../src/models/inventoryAsset.model');

describe('25 - Sub Admin Inventory & Assets Suite', () => {
  let fixtures;
  let assetId;
  let allocLogId;
  let maintLogId;

  beforeAll(async () => {
    await resetCollections(InventoryAsset);
    fixtures = await seedBaseUsers();
  });

  describe('1. School Assets Registry across Categories', () => {
    it('Auto-seeds Smart Classroom, STEM Lab, Furniture & Computer Equipment assets and creates new equipment', async () => {
      const listRes = await request(app)
        .get('/api/v1/inventory')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.assets.length).toBeGreaterThanOrEqual(6);
      expect(listRes.body.data.summary.smartClassroomUnits).toBeGreaterThanOrEqual(12);
      expect(listRes.body.data.summary.stemLabUnits).toBeGreaterThanOrEqual(35);

      const createRes = await request(app)
        .post('/api/v1/inventory')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          assetTag: 'SV-SC-099',
          name: 'Digital Document Visualizers',
          category: 'SMART_CLASSROOM',
          quantityTotal: 6,
          unitCostInr: 22000,
          locationWing: 'Academic Block B',
        });
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.asset.totalValueInr).toBe(132000);
      assetId = createRes.body.data.asset._id;
    });
  });

  describe('2. Asset Allocation, Maintenance Records & Reports', () => {
    it('Allocates & returns units, logs & completes maintenance, blocks delete by Sub Admin, and generates report', async () => {
      const allocRes = await request(app)
        .post(`/api/v1/inventory/${assetId}/allocations`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          roomOrLocation: 'Class 8-A Smart Room',
          custodianName: 'Sri K. Ramu',
          quantityAllocated: 2,
        });
      expect(allocRes.status).toBe(200);
      expect(allocRes.body.data.asset.quantityAvailable).toBe(4);
      allocLogId = allocRes.body.data.asset.allocationLogs[0]._id;

      const retRes = await request(app)
        .patch(`/api/v1/inventory/${assetId}/allocations/${allocLogId}/return`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(retRes.status).toBe(200);
      expect(retRes.body.data.asset.quantityAvailable).toBe(6);

      const maintRes = await request(app)
        .post(`/api/v1/inventory/${assetId}/maintenance`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          maintenanceType: 'CALIBRATION',
          issueDescription: 'Optical focus recalibration on lens unit #2',
          technicianOrVendor: 'Epson Authorised Care',
          costInr: 1800,
          status: 'IN_PROGRESS',
        });
      expect(maintRes.status).toBe(201);
      expect(maintRes.body.data.asset.status).toBe('UNDER_MAINTENANCE');
      maintLogId = maintRes.body.data.asset.maintenanceLogs[0]._id;

      const doneRes = await request(app)
        .patch(`/api/v1/inventory/${assetId}/maintenance/${maintLogId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ status: 'COMPLETED', resolutionNotes: 'Calibrated & tested' });
      expect(doneRes.status).toBe(200);
      expect(doneRes.body.data.asset.status).toBe('OPERATIONAL');

      // Sub Admin cannot delete audited school assets -> 403
      const delBlocked = await request(app)
        .delete(`/api/v1/inventory/${assetId}`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(delBlocked.status).toBe(403);

      const repRes = await request(app)
        .get('/api/v1/inventory/reports')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(repRes.status).toBe(200);
      expect(repRes.body.data.summary.totalMaintenanceSpend).toBe(1800);
      expect(repRes.body.data.byCategory.length).toBeGreaterThanOrEqual(5);
    });
  });
});
