const express = require('express');
const router = express.Router();
const transportController = require('../controllers/transport.controller');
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

router.get('/overview', authorizeRoles(...OPS_ROLES, 'TEACHER'), transportController.getOverview);

// Bus Fleet
router.post('/vehicles', authorizeRoles(...OPS_ROLES), transportController.createVehicle);
router.patch('/vehicles/:id', authorizeRoles(...OPS_ROLES), transportController.updateVehicle);
router.delete('/vehicles/:id', authorizeRoles(...SENIOR_ROLES), transportController.deleteVehicle);

// Vehicle Documents
router.post('/vehicles/:id/documents', authorizeRoles(...OPS_ROLES), transportController.addVehicleDocument);
router.patch('/vehicles/:id/documents/:docId', authorizeRoles(...OPS_ROLES), transportController.updateVehicleDocument);
router.delete('/vehicles/:id/documents/:docId', authorizeRoles(...OPS_ROLES), transportController.deleteVehicleDocument);

// Transport Routes & Bus Stops
router.post('/routes', authorizeRoles(...OPS_ROLES), transportController.createRoute);
router.patch('/routes/:id', authorizeRoles(...OPS_ROLES), transportController.updateRoute);
router.post('/routes/:routeId/stops', authorizeRoles(...OPS_ROLES), transportController.addStop);
router.patch('/routes/:routeId/stops/:stopId', authorizeRoles(...OPS_ROLES), transportController.updateStop);
router.delete('/routes/:routeId/stops/:stopId', authorizeRoles(...OPS_ROLES), transportController.deleteStop);

// Student Route Allocation
router.post('/allocations', authorizeRoles(...OPS_ROLES), transportController.allocateStudent);
router.delete('/allocations/:studentId', authorizeRoles(...OPS_ROLES), transportController.removeAllocation);

// Transport Fee Information
router.get('/fees', authorizeRoles(...OPS_ROLES, 'TEACHER'), transportController.getFeesOverview);

// Transport Notices
router.get('/notices', authorizeRoles(...OPS_ROLES, 'TEACHER', 'STUDENT', 'PARENT'), transportController.getNotices);
router.post('/notices', authorizeRoles(...OPS_ROLES), transportController.createNotice);
router.delete('/notices/:id', authorizeRoles(...OPS_ROLES), transportController.deleteNotice);

module.exports = router;
