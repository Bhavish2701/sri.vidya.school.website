const express = require('express');
const router = express.Router();
const leaveController = require('../controllers/leave.controller');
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

// Approval Permission Policy
router.get('/policy', authorizeRoles(...OPS_ROLES, 'TEACHER'), leaveController.getApprovalPolicy);
router.put('/policy', authorizeRoles(...SENIOR_ROLES), leaveController.updateApprovalPolicy);

// Leave Categories
router.get('/categories', authorizeRoles(...OPS_ROLES, 'TEACHER'), leaveController.getCategories);
router.post('/categories', authorizeRoles(...OPS_ROLES), leaveController.createCategory);
router.patch('/categories/:id', authorizeRoles(...OPS_ROLES), leaveController.updateCategory);
router.delete('/categories/:id', authorizeRoles(...SENIOR_ROLES), leaveController.deleteCategory);

// Requests, Review Recommendation & Permitted Approval/Rejection
router.get('/requests', authorizeRoles(...OPS_ROLES, 'TEACHER'), leaveController.getRequests);
router.post('/requests', authorizeRoles(...OPS_ROLES, 'TEACHER'), leaveController.createRequest);
router.patch('/requests/:id/recommend', authorizeRoles(...OPS_ROLES), leaveController.recommendRequest);
router.patch('/requests/:id/review', authorizeRoles(...OPS_ROLES), leaveController.reviewRequest);

// Leave Balances
router.get('/balances', authorizeRoles(...OPS_ROLES), leaveController.getBalances);
router.patch('/balances/:teacherId', authorizeRoles(...SENIOR_ROLES), leaveController.adjustBalance);

// Staff Leave Reports
router.get('/reports', authorizeRoles(...OPS_ROLES), leaveController.getReports);

module.exports = router;
