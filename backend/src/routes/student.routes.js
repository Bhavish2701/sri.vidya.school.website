const express = require('express');
const router = express.Router();
const studentController = require('../controllers/student.controller');
const {
  authenticateUser,
  optionalAuthenticateUser,
  authorizeRoles,
  authorizeModulePermission,
} = require('../middleware/rbac.middleware');
const {
  validateCreateStudent,
  validateUpdateStudent,
} = require('../validators/student.validator');

router.get(
  '/dashboard/stats',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  studentController.getDashboardStats
);

router.get(
  '/admission-numbers/next',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  studentController.getNextAdmissionNumber
);

router.get(
  '/admission-numbers/check',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  studentController.checkAdmissionNumber
);

router.patch(
  '/bulk/allocate-class',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  studentController.allocateClassAndSection
);

router.get(
  '/documents',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  studentController.getAllStudentDocuments
);

router.patch(
  '/documents/:docId/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  studentController.updateDocumentStatus
);
router.post(
  '/documents/:docId/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  studentController.updateDocumentStatus
);
router.delete(
  '/documents/:docId',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  studentController.deleteStudentDocument
);

router.get(
  '/:id/documents',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  studentController.getStudentDocumentsByStudent
);
router.post(
  '/:id/documents',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  studentController.uploadStudentDocument
);

router.get(
  '/:id/communication',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  studentController.getStudentCommunication
);
router.post(
  '/:id/ptms',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  studentController.createStudentPtm
);

router
  .route('/')
  .get(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
    authorizeModulePermission('students', 'view'),
    studentController.getStudents
  )
  .post(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    authorizeModulePermission('students', 'create'),
    validateCreateStudent,
    studentController.createStudent
  );

router
  .route('/:id')
  .get(authenticateUser, authorizeModulePermission('students', 'view'), studentController.getStudentById)
  .patch(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
    authorizeModulePermission('students', 'edit'),
    validateUpdateStudent,
    studentController.updateStudent
  )
  .delete(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'SUB_ADMIN', 'OFFICE', 'ADMIN'),
    authorizeModulePermission('students', 'delete'),
    studentController.deleteStudent
  );

router.patch(
  '/:id/admission-number',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  authorizeModulePermission('students', 'edit'),
  studentController.updateAdmissionNumber
);

router.patch(
  '/:id/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  authorizeModulePermission('students', 'edit'),
  studentController.updateStudentStatus
);

module.exports = router;
