const express = require('express');
const router = express.Router();
const studentController = require('../controllers/student.controller');
const { authenticateUser, authorizeRoles } = require('../middleware/rbac.middleware');

router.get(
  '/',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.getAllStudentDocuments
);

router.get(
  '/student/:id',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER', 'STUDENT', 'PARENT'),
  studentController.getStudentDocumentsByStudent
);

router.post(
  '/student/:id',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.uploadStudentDocument
);

router.patch(
  '/:docId/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.updateDocumentStatus
);

router.post(
  '/:docId/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.updateDocumentStatus
);

router.delete(
  '/:docId',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
  studentController.deleteStudentDocument
);

module.exports = router;
