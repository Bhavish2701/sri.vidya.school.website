const request = require('supertest');
const app = require('../src/app');
const { seedBaseUsers, resetCollections } = require('./helpers/testFixtures');
const { StaffTask } = require('../src/models/staffTask.model');
const { TaskPolicy } = require('../src/models/taskPolicy.model');

describe('26 - Sub Admin Tasks & Responsibilities Suite', () => {
  let fixtures;
  let officeUserId;
  let task1Id;
  let resp1Id;

  beforeAll(async () => {
    await resetCollections(StaffTask, TaskPolicy);
    fixtures = await seedBaseUsers();
    officeUserId = fixtures.users.office._id.toString();
  });

  describe('1. Task Creation Authorization, Assigned Tasks, Progress & History', () => {
    it('Blocks unauthorized Sub Admin (OFFICE) from creating/assigning tasks (403), while Principal creates & assigns', async () => {
      const blockedCreate = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Unauthorized Task',
          deadline: '2027-01-20',
          priority: 'HIGH',
        });
      expect(blockedCreate.status).toBe(403);
      expect(blockedCreate.body.code).toBe('TASK_CREATION_NOT_AUTHORIZED');

      const createRes = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({
          title: 'Audit Admission & TC Registers',
          description: 'Verify Class 1-10 admission dossier serials',
          priority: 'URGENT',
          deadline: '2027-01-15',
          assignedToUser: officeUserId,
          responsibilities: ['Verify TC registers', 'Cross-check fee receipts'],
        });
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.task.priority).toBe('URGENT');
      expect(createRes.body.data.task.responsibilities.length).toBe(2);
      task1Id = createRes.body.data.task._id;
      resp1Id = createRes.body.data.task.responsibilities[0]._id;
    });

    it('Assigned Sub Admin sees assigned tasks, toggles responsibility checklist, updates progress to COMPLETED, and preserves Task History', async () => {
      const listRes = await request(app)
        .get('/api/v1/tasks?scope=ASSIGNED_TO_ME')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.tasks.length).toBe(1);
      expect(listRes.body.data.canCreateTask).toBe(false);

      // Toggle first checklist item -> 50% IN_PROGRESS
      const toggleRes = await request(app)
        .patch(`/api/v1/tasks/${task1Id}/progress`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ toggleResponsibilityId: resp1Id, note: 'TC registers verified' });
      expect(toggleRes.status).toBe(200);
      expect(toggleRes.body.data.task.progressPercent).toBe(50);
      expect(toggleRes.body.data.task.status).toBe('IN_PROGRESS');

      // Complete task -> 100% COMPLETED
      const doneRes = await request(app)
        .patch(`/api/v1/tasks/${task1Id}/progress`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ progressPercent: 100, note: 'All registers reconciled & signed' });
      expect(doneRes.status).toBe(200);
      expect(doneRes.body.data.task.status).toBe('COMPLETED');
      expect(doneRes.body.data.task.historyLogs.length).toBeGreaterThanOrEqual(3);
    });

    it('Principal explicitly authorizes Sub Admin to create tasks and assign responsibilities', async () => {
      const polRes = await request(app)
        .put('/api/v1/tasks/policy')
        .set('Authorization', `Bearer ${fixtures.tokens.principal}`)
        .send({ authorizedCreatorUsers: [officeUserId] });
      expect(polRes.status).toBe(200);

      const subCreate = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({
          title: 'Prepare Bus Route 2 Circular',
          priority: 'MEDIUM',
          deadline: '2027-01-18',
          assignedToUser: officeUserId,
        });
      expect(subCreate.status).toBe(201);
      const t2Id = subCreate.body.data.task._id;

      const assignRes = await request(app)
        .patch(`/api/v1/tasks/${t2Id}/assign`)
        .set('Authorization', `Bearer ${fixtures.tokens.office}`)
        .send({ responsibilityTitle: 'Dispatch SMS to Route 2 Parents' });
      expect(assignRes.status).toBe(200);
      expect(assignRes.body.data.task.responsibilities.length).toBe(1);
    });
  });
});
