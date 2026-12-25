const express = require('express');
const router = express.Router();

const { authenticateUser, optionalAuthenticateUser, authorizeRoles, authorizeModulePermission } = require('../middleware/rbac.middleware');

router.use((req, res, next) => {
  if (!req.headers.authorization) return next();
  return authenticateUser(req, res, () => {
    const action = req.method === 'GET' ? 'view' : req.method === 'POST' ? 'create' : 'edit';
    return authorizeModulePermission('attendance', action)(req, res, next);
  });
});
const { verifyParentChildAccess } = require('../middleware/parentChild.middleware');
const {
  validateMarkAttendance,
  validateUpdateRecord,
} = require('../validators/attendance.validator');
const attendanceController = require('../controllers/attendance.controller');

router.get(
  '/teacher/classes',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'),
  attendanceController.getTeacherClasses
);

router.get(
  '/classes/:class/:section/students',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getClassStudents
);

router.post(
  '/mark',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  validateMarkAttendance,
  attendanceController.markAttendance
);

router.post(
  '/reopen',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.reopenRegister
);

router.post(
  '/corrections',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.submitCorrection
);

router.patch(
  '/records/:id',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  validateUpdateRecord,
  attendanceController.updateRecord
);

router.get(
  '/history',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getHistory
);

router.get(
  '/student/me',
  authenticateUser,
  authorizeRoles('STUDENT'),
  attendanceController.getStudentSummary
);

router.get(
  '/student/me/daily',
  authenticateUser,
  authorizeRoles('STUDENT'),
  attendanceController.getStudentDaily
);

router.get(
  '/student/me/monthly',
  authenticateUser,
  authorizeRoles('STUDENT'),
  attendanceController.getStudentMonthly
);

router.get(
  '/parent/child/:childId',
  authenticateUser,
  authorizeRoles('PARENT', 'SUPER_ADMIN', 'PRINCIPAL'),
  verifyParentChildAccess('childId'),
  attendanceController.getChildSummary
);

router.get(
  '/parent/child/:childId/daily',
  authenticateUser,
  authorizeRoles('PARENT', 'SUPER_ADMIN', 'PRINCIPAL'),
  verifyParentChildAccess('childId'),
  attendanceController.getChildDaily
);

router.get(
  '/parent/child/:childId/monthly',
  authenticateUser,
  authorizeRoles('PARENT', 'SUPER_ADMIN', 'PRINCIPAL'),
  verifyParentChildAccess('childId'),
  attendanceController.getChildMonthly
);

router.get(
  '/management/absentees',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getTodayAbsentees
);

router.get(
  '/management/overview',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getManagementOverview
);

router.get(
  '/management/class/:class/:section',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getManagementClassAttendance
);

router.get(
  '/management/reports',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getManagementReports
);

router.get(
  '/management/monthly-summary',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getManagementMonthlySummary
);

router.get(
  '/management/corrections',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getManagementCorrections
);

router.post(
  '/management/corrections',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  attendanceController.createCorrectionRequest
);

router.patch(
  '/management/corrections/:id/review',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.reviewCorrectionRequest
);

router.get(
  '/management/alerts',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
  attendanceController.getManagementAlerts
);

router.post(
  '/absentees/dispatch',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
  attendanceController.dispatchAbsenteeNotifications
);

router.post(
  '/absentees/:admNo/resend',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
  attendanceController.resendAbsenteeNotification
);

// Staff Attendance Management (Authorised Personnel Only)
router.get(
  '/staff/daily',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getStaffDailyAttendance
);

router.post(
  '/staff/mark',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.markStaffDailyAttendance
);

router.patch(
  '/staff/records/:id',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.correctStaffAttendanceRecord
);

router.get(
  '/staff/history',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getStaffAttendanceHistory
);

router.get(
  '/staff/monthly-report',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  attendanceController.getStaffMonthlyReport
);

module.exports = router;
