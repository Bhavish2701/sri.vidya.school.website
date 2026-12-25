const request = require('supertest');
const app = require('../src/app');
const { User } = require('../src/models/user.model');
const { DisciplineIncident } = require('../src/models/discipline.model');
const { TransportVehicle } = require('../src/models/transportVehicle.model');
const { TransportRoute } = require('../src/models/transportRoute.model');
const { ContactEnquiry } = require('../src/models/contactEnquiry.model');
const { InventoryAsset } = require('../src/models/inventoryAsset.model');
const { StaffTask } = require('../src/models/staffTask.model');
const { seedBaseUsers, generateToken, resetCollections } = require('./helpers/testFixtures');

describe('40 - Sub Super Admin Group E: Student & School Operations (15-18)', () => {
  let fixtures;
  let vpUser;
  let vpToken;
  let subSuperUser;
  let subSuperToken;
  let sensitiveDoc;
  let taskDoc;

  beforeAll(async () => {
    await resetCollections(
      DisciplineIncident,
      TransportVehicle,
      TransportRoute,
      ContactEnquiry,
      InventoryAsset,
      StaffTask
    );
    fixtures = await seedBaseUsers();

    vpUser = await User.create({
      username: 'vp_groupe_test',
      email: 'vp_groupe_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Vice Principal Operations',
      role: 'VICE_PRINCIPAL',
    });
    vpToken = generateToken(vpUser);

    subSuperUser = await User.create({
      username: 'subsuper_groupe_test',
      email: 'subsuper_groupe_test@srividya.edu.in',
      password: 'Test@1234',
      fullName: 'Sub Super Admin Ops',
      role: 'SUB_SUPER_ADMIN',
    });
    subSuperToken = generateToken(subSuperUser);

    sensitiveDoc = await DisciplineIncident.create({
      recordType: 'DISCIPLINE',
      student: fixtures.students.studentDoc1._id,
      admissionNo: fixtures.students.studentDoc1.admissionNo,
      studentName: fixtures.students.studentDoc1.fullName,
      class: '10',
      section: 'A',
      category: 'Academic Integrity',
      severity: 'HIGH',
      description: 'Confidential exam invigilation report',
      reportedBy: fixtures.users.principal.fullName,
      status: 'OPEN',
      isSensitive: true,
      confidentialityLevel: 'CONFIDENTIAL',
    });

    await TransportVehicle.create({
      vehicleCode: 'BUS-GRPE-01',
      busNumber: 'AP 31 TT 9901',
      capacity: 40,
      driverName: 'Srinivas Rao',
      driverPhone: '9876501122',
      status: 'ACTIVE',
      documents: [
        {
          docType: 'INSURANCE',
          title: 'Motor Insurance Policy',
          documentNumber: 'INS-9901',
          expiryDate: new Date(Date.now() - 5 * 86400000),
          status: 'EXPIRED',
        },
      ],
    });

    await TransportRoute.create({
      routeCode: 'RT-GRPE-01',
      routeName: 'MVP Colony Loop',
      startPoint: 'MVP Sector 1',
      endPoint: 'Campus Gate',
      status: 'ACTIVE',
    });

    await ContactEnquiry.create({
      enquiryRef: 'ENQ-TRN-01',
      enquiryType: 'PARENT_ENQUIRY',
      fullName: 'Smt. Kavitha Devi',
      phone: '9876540001',
      subject: 'Morning Bus Pickup Delay on Route RT-GRPE-01',
      message: 'School bus arrived 20 minutes late at MVP Sector 1 stop',
      status: 'NEW',
    });

    await InventoryAsset.create({
      assetTag: 'AST-GRPE-01',
      name: 'Interactive Smart Board',
      category: 'SMART_CLASSROOM',
      quantityTotal: 10,
      quantityAvailable: 4,
      unitCostInr: 45000,
      totalValueInr: 450000,
    });

    taskDoc = await StaffTask.create({
      taskCode: 'TSK-GRPE-01',
      title: 'Inspect Bus Emergency Kits',
      description: 'Audit fire extinguishers and first-aid kits across active fleet',
      priority: 'MEDIUM',
      status: 'IN_PROGRESS',
      deadline: new Date(Date.now() - 2 * 86400000), // overdue
      assignedToUser: fixtures.users.office._id,
      assignedToName: fixtures.users.office.fullName,
      assignedToRole: 'OFFICE',
      createdByUser: vpUser._id,
      createdByName: vpUser.fullName,
      createdByRole: 'VICE_PRINCIPAL',
    });
  });

  it('15 Discipline & Merits: supports UNRESOLVED status filter and protects sensitive dossiers from unauthorized users while permitting VP / Sub Super Admin', async () => {
    // Sub Admin without explicit grant cannot view sensitive confidential case
    const subAdminRes = await request(app)
      .get('/api/v1/discipline?status=UNRESOLVED')
      .set('Authorization', `Bearer ${fixtures.tokens.office}`);
    expect(subAdminRes.status).toBe(200);
    expect(subAdminRes.body.data.incidents.some((r) => String(r._id) === String(sensitiveDoc._id))).toBe(false);

    // Sub Super Admin & Vice Principal CAN see unresolved sensitive cases
    const vpRes = await request(app)
      .get('/api/v1/discipline?status=UNRESOLVED')
      .set('Authorization', `Bearer ${subSuperToken}`);
    expect(vpRes.status).toBe(200);
    expect(vpRes.body.data.incidents.some((r) => String(r._id) === String(sensitiveDoc._id))).toBe(true);
  });

  it('16 Transport Oversight: detects missing/expired vehicle compliance documents and transport-related complaints', async () => {
    const res = await request(app)
      .get('/api/v1/management/sub-super-admin/transport-oversight')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.complianceSummary.totalExpired).toBeGreaterThanOrEqual(1);
    expect(d.complianceSummary.totalMissingMandatory).toBeGreaterThanOrEqual(3);
    expect(d.vehicleCompliance[0].isCompliant).toBe(false);
    expect(d.complaints.length).toBeGreaterThanOrEqual(1);
    expect(d.complaints[0].subject).toMatch(/Bus/i);
  });

  it('17 Inventory & Assets: reports accurate asset utilization percentage per category and overall', async () => {
    const res = await request(app)
      .get('/api/v1/inventory/reports')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.summary.utilizationPercent).toBe(60);
    const smart = d.byCategory.find((c) => c.category === 'SMART_CLASSROOM');
    expect(smart.utilizedUnits).toBe(6);
    expect(smart.utilizationPercent).toBe(60);
  });

  it('18 Tasks & Responsibilities: monitors overdue tasks, adjusts priority, adds management remarks & forwards to Principal', async () => {
    const overdueRes = await request(app)
      .get('/api/v1/tasks?tab=overdue')
      .set('Authorization', `Bearer ${vpToken}`);
    expect(overdueRes.status).toBe(200);
    expect(overdueRes.body.data.summary.overdue).toBeGreaterThanOrEqual(1);
    expect(overdueRes.body.data.tasks.some((t) => String(t._id) === String(taskDoc._id))).toBe(true);

    const priRes = await request(app)
      .post(`/api/v1/tasks/${taskDoc._id}/management-action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'SET_PRIORITY', priority: 'URGENT', remark: 'Overdue safety compliance item' });
    expect(priRes.status).toBe(200);
    expect(priRes.body.data.task.priority).toBe('URGENT');

    const remRes = await request(app)
      .post(`/api/v1/tasks/${taskDoc._id}/management-action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'ADD_REMARK', remark: 'Follow up with transport supervisor today' });
    expect(remRes.status).toBe(200);
    expect(remRes.body.data.task.managementRemarks.length).toBe(2);

    const fwdRes = await request(app)
      .post(`/api/v1/tasks/${taskDoc._id}/management-action`)
      .set('Authorization', `Bearer ${vpToken}`)
      .send({ action: 'FORWARD_TO_PRINCIPAL', remark: 'Escalated for final compliance sign-off' });
    expect(fwdRes.status).toBe(200);
    expect(fwdRes.body.data.task.status).toBe('FORWARDED_TO_PRINCIPAL');
    expect(fwdRes.body.data.task.forwardedToPrincipal).toBe(true);
  });
});
