const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventory.controller');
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

router.get('/reports', authorizeRoles(...OPS_ROLES, 'TEACHER'), inventoryController.getReports);

router.get('/', authorizeRoles(...OPS_ROLES, 'TEACHER'), inventoryController.getAssets);
router.post('/', authorizeRoles(...OPS_ROLES), inventoryController.createAsset);
router.patch('/:id', authorizeRoles(...OPS_ROLES), inventoryController.updateAsset);
router.delete('/:id', authorizeRoles(...SENIOR_ROLES), inventoryController.deleteAsset);

// Allocations
router.post('/:id/allocations', authorizeRoles(...OPS_ROLES), inventoryController.allocateAsset);
router.patch('/:id/allocations/:logId/return', authorizeRoles(...OPS_ROLES), inventoryController.returnAllocation);

// Maintenance Records
router.post('/:id/maintenance', authorizeRoles(...OPS_ROLES), inventoryController.addMaintenance);
router.patch('/:id/maintenance/:logId', authorizeRoles(...OPS_ROLES), inventoryController.updateMaintenance);

module.exports = router;
