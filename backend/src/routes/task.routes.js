const express = require('express');
const router = express.Router();
const taskController = require('../controllers/task.controller');
const { authenticateUser, authorizeRoles } = require('../middleware/rbac.middleware');

const OPS_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
];

const SENIOR_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
];

router.use(authenticateUser);

router.get('/policy', authorizeRoles(...OPS_ROLES, 'TEACHER'), taskController.getPolicy);
router.put('/policy', authorizeRoles(...SENIOR_ROLES), taskController.updatePolicy);

router.get('/', authorizeRoles(...OPS_ROLES, 'TEACHER'), taskController.getTasks);
router.post('/', authorizeRoles(...OPS_ROLES), taskController.createTask);
router.patch('/:id/assign', authorizeRoles(...OPS_ROLES), taskController.assignResponsibility);
router.patch('/:id/progress', authorizeRoles(...OPS_ROLES, 'TEACHER'), taskController.updateProgress);
router.post('/:id/management-action', authorizeRoles(...SENIOR_ROLES), taskController.managementAction);

module.exports = router;
