const express = require('express');
const router = express.Router();

const { authenticateUser, optionalAuthenticateUser, authorizeRoles, authorizeModulePermission } = require('../middleware/rbac.middleware');
const {
  validateSubmitApplication,
  validateCheckStatus,
  validateUpdateStatus,
  validateUploadDocument,
} = require('../validators/admission.validator');
const admissionController = require('../controllers/admission.controller');

const ADMISSION_OPS_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
  'SUB_ADMIN',
  'OFFICE',
  'ADMIN',
];

router.post(
  '/apply',
  validateSubmitApplication,
  admissionController.submitApplication
);

router.get(
  '/status',
  validateCheckStatus,
  admissionController.checkStatus
);

router.post(
  '/:id/documents',
  validateUploadDocument,
  admissionController.uploadDocument
);

router.get(
  '/overview',
  authenticateUser,
  authorizeRoles(...ADMISSION_OPS_ROLES),
  authorizeModulePermission('students', 'view'),
  admissionController.getStatsOverview
);

router.get(
  '/',
  authenticateUser,
  authorizeRoles(...ADMISSION_OPS_ROLES),
  authorizeModulePermission('students', 'view'),
  admissionController.getApplications
);

router.get(
  '/assigned-assessments',
  authenticateUser,
  authorizeRoles('TEACHER', ...ADMISSION_OPS_ROLES),
  admissionController.getAssignedAssessments
);

router.get(
  '/:id',
  authenticateUser,
  authorizeRoles(...ADMISSION_OPS_ROLES),
  authorizeModulePermission('students', 'view'),
  admissionController.getApplicationById
);

router.patch(
  '/:id/schedule-assessment',
  authenticateUser,
  authorizeRoles(...ADMISSION_OPS_ROLES),
  authorizeModulePermission('students', 'edit'),
  admissionController.scheduleAssessment
);

router.patch(
  '/:id/assessment-marks',
  authenticateUser,
  authorizeRoles('TEACHER', ...ADMISSION_OPS_ROLES),
  admissionController.submitAssessmentMarks
);

router.patch(
  '/:id/status',
  authenticateUser,
  authorizeRoles(...ADMISSION_OPS_ROLES),
  authorizeModulePermission('students', 'edit'),
  validateUpdateStatus,
  admissionController.updateStatus
);

router.post(
  '/:id/enroll',
  authenticateUser,
  authorizeRoles(...ADMISSION_OPS_ROLES),
  authorizeModulePermission('students', 'create'),
  admissionController.enrollStudent
);

module.exports = router;
