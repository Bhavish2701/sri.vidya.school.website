const express = require('express');
const router = express.Router();
const studentController = require('../controllers/student.controller');
const {
  authenticateUser,
  optionalAuthenticateUser,
  authorizeRoles,
} = require('../middleware/rbac.middleware');
const {
  validateCreateStudent,
  validateUpdateStudent,
} = require('../validators/student.validator');

router.get(
  '/dashboard/stats',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
  studentController.getDashboardStats
);

router.get(
  '/documents',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.getAllStudentDocuments
);

router.patch(
  '/documents/:docId/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.updateDocumentStatus
);
router.post(
  '/documents/:docId/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.updateDocumentStatus
);
router.delete(
  '/documents/:docId',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
  studentController.deleteStudentDocument
);

router.get(
  '/:id/documents',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER', 'STUDENT', 'PARENT'),
  studentController.getStudentDocumentsByStudent
);
router.post(
  '/:id/documents',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.uploadStudentDocument
);

router.get(
  '/:id/communication',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER', 'STUDENT', 'PARENT'),
  studentController.getStudentCommunication
);
router.post(
  '/:id/ptms',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
  studentController.createStudentPtm
);

router
  .route('/')
  .get(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER', 'STUDENT', 'PARENT'),
    studentController.getStudents
  )
  .post(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
    validateCreateStudent,
    studentController.createStudent
  );

router
  .route('/:id')
  .get(authenticateUser, studentController.getStudentById)
  .patch(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'TEACHER'),
    validateUpdateStudent,
    studentController.updateStudent
  )
  .delete(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL'),
    studentController.deleteStudent
  );

module.exports = router;
