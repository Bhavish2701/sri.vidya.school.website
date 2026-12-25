const express = require('express');
const router = express.Router();
const studentController = require('../controllers/student.controller');
const { authenticateUser, authorizeRoles, authorizeModulePermission } = require('../middleware/rbac.middleware');

const DOC_STAFF_ROLES = [
  'SUPER_ADMIN',
  'PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
];

router.get(
  '/',
  authenticateUser,
  authorizeRoles(...DOC_STAFF_ROLES, 'TEACHER'),
  authorizeModulePermission('students', 'view'),
  studentController.getAllStudentDocuments
);

router.get(
  '/student/:id',
  authenticateUser,
  authorizeRoles(...DOC_STAFF_ROLES, 'TEACHER', 'STUDENT', 'PARENT'),
  authorizeModulePermission('students', 'view'),
  studentController.getStudentDocumentsByStudent
);

router.post(
  '/student/:id',
  authenticateUser,
  authorizeRoles(...DOC_STAFF_ROLES, 'TEACHER'),
  authorizeModulePermission('students', 'create'),
  studentController.uploadStudentDocument
);

router.patch(
  '/:docId/status',
  authenticateUser,
  authorizeRoles(...DOC_STAFF_ROLES, 'TEACHER'),
  authorizeModulePermission('students', 'edit'),
  studentController.updateDocumentStatus
);

router.post(
  '/:docId/status',
  authenticateUser,
  authorizeRoles(...DOC_STAFF_ROLES, 'TEACHER'),
  authorizeModulePermission('students', 'edit'),
  studentController.updateDocumentStatus
);

router.delete(
  '/:docId',
  authenticateUser,
  authorizeRoles(...DOC_STAFF_ROLES),
  authorizeModulePermission('students', 'delete'),
  studentController.deleteStudentDocument
);

module.exports = router;
