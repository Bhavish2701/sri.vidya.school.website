const express = require('express');
const router = express.Router();

const {
  authenticateUser,
  optionalAuthenticateUser,
  authorizeRoles,
  authorizeModulePermission,
} = require('../middleware/rbac.middleware');
const {
  validateCreateFeeStructure,
  validateAssignStudentFee,
} = require('../validators/fee.validator');
const feeController = require('../controllers/fee.controller');

const SUB_ADMIN_FEE_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN', 'OFFICE', 'SUB_ADMIN', 'ADMIN'];
const HIGHER_FEE_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'];

router.use((req, res, next) => {
  if (!req.headers.authorization) return next();
  return authenticateUser(req, res, () => {
    const action = req.method === 'GET' ? 'view' : req.method === 'POST' ? 'create' : req.method === 'PATCH' ? 'edit' : 'delete';
    return authorizeModulePermission('fees', action)(req, res, next);
  });
});

router.post(
  '/structures',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  validateCreateFeeStructure,
  feeController.createStructure
);

router.patch(
  '/structures/:id',
  authenticateUser,
  authorizeRoles(...HIGHER_FEE_ROLES),
  feeController.updateStructureDirect
);

router.get('/structures', authenticateUser, feeController.getStructures);

router
  .route('/categories')
  .get(authenticateUser, authorizeRoles(...SUB_ADMIN_FEE_ROLES), feeController.getCategories)
  .post(authenticateUser, authorizeRoles(...SUB_ADMIN_FEE_ROLES), feeController.createCategory);

router
  .route('/categories/:id')
  .patch(authenticateUser, authorizeRoles(...SUB_ADMIN_FEE_ROLES), feeController.updateCategory)
  .delete(authenticateUser, authorizeRoles(...HIGHER_FEE_ROLES), feeController.deleteCategory);

router.post(
  '/assign',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  validateAssignStudentFee,
  feeController.assignFee
);

router.post(
  '/record-payment',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  feeController.recordStaffPayment
);

router.patch(
  '/payments/:id/verify',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  feeController.verifyRecordedPayment
);

router.get(
  '/pending',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  feeController.getPendingFees
);

router.get(
  '/reports',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  feeController.getCollectionReport
);

router
  .route('/approvals')
  .get(authenticateUser, authorizeRoles(...SUB_ADMIN_FEE_ROLES), feeController.getApprovalRequests)
  .post(authenticateUser, authorizeRoles(...SUB_ADMIN_FEE_ROLES), feeController.createApprovalRequest);

router.patch(
  '/approvals/:id/review',
  authenticateUser,
  authorizeRoles(...HIGHER_FEE_ROLES),
  feeController.reviewApprovalRequest
);

router.get('/student/:studentId', authenticateUser, feeController.getStudentFees);

router.get(
  '/dashboard-overview',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  feeController.getFeeDashboardOverview
);

router.post(
  '/reminders/send',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  feeController.sendFeeReminder
);

router.post(
  '/reminders/broadcast',
  authenticateUser,
  authorizeRoles(...SUB_ADMIN_FEE_ROLES),
  feeController.broadcastFeeReminders
);

module.exports = router;
