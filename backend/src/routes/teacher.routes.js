const express = require('express');
const router = express.Router();
const teacherController = require('../controllers/teacher.controller');
const {
  authenticateUser,
  optionalAuthenticateUser,
  authorizeRoles,
} = require('../middleware/rbac.middleware');
const {
  validateCreateTeacher,
  validateUpdateTeacher,
  validateApplyLeave,
  validateReviewLeave,
  validateCreateNotification,
} = require('../validators/teacher.validator');

router.get(
  '/me',
  authenticateUser,
  authorizeRoles('TEACHER', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUPER_ADMIN'),
  teacherController.getMyProfile
);
router.get(
  '/me/timetable',
  authenticateUser,
  authorizeRoles('TEACHER', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUPER_ADMIN'),
  teacherController.getTimetable
);
router.get(
  '/dashboard',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'),
  teacherController.getDashboard
);

router
  .route('/leaves')
  .get(
    optionalAuthenticateUser,
    teacherController.getLeaves
  )
  .post(
    authenticateUser,
    authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    validateApplyLeave,
    teacherController.applyLeave
  );

router.patch(
  '/leaves/:id/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  validateReviewLeave,
  teacherController.reviewLeave
);

router
  .route('/notifications')
  .get(
    authenticateUser,
    teacherController.getNotifications
  )
  .post(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'TEACHER'),
    validateCreateNotification,
    teacherController.createNotification
  );

router.patch(
  '/notifications/:id/read',
  authenticateUser,
  authorizeRoles('TEACHER', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUPER_ADMIN'),
  teacherController.markNotificationRead
);

router
  .route('/:id/timetable')
  .get(
    authenticateUser,
    authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
    teacherController.getTimetable
  )
  .put(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'),
    teacherController.updateTimetable
  );

router.get(
  '/non-teaching',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  teacherController.getNonTeachingStaff
);

router.get(
  '/employee-ids/next',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  teacherController.getNextEmployeeId
);

router.get(
  '/employee-ids/check',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  teacherController.checkEmployeeId
);

router
  .route('/')
  .get(
    authenticateUser,
    authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    teacherController.getTeachers
  )
  .post(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    validateCreateTeacher,
    teacherController.createTeacher
  );

router
  .route('/:id')
  .get(
    authenticateUser,
    authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    teacherController.getTeacherById
  )
  .patch(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
    validateUpdateTeacher,
    teacherController.updateTeacher
  )
  .delete(
    authenticateUser,
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL'),
    teacherController.deleteTeacher
  );

router.patch(
  '/:id/employee-id',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  teacherController.updateEmployeeId
);

router.patch(
  '/:id/allocations',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  teacherController.updateTeacherAllocations
);

router.patch(
  '/:id/status',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  teacherController.updateTeacherStatus
);

// Strictly restricted to Super Admin / Principal for account creation and privileged permission assignment
router.post(
  '/:id/account',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'),
  teacherController.provisionTeacherAccount
);

router.patch(
  '/:id/permissions',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'),
  teacherController.updateTeacherPermissions
);

module.exports = router;
