const express = require('express');
const router = express.Router();
const timetableController = require('../controllers/timetable.controller');
const { authenticateUser, authorizeRoles } = require('../middleware/rbac.middleware');

const MGMT_TIMETABLE_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
];

router.get('/today', authenticateUser, timetableController.getTodayTimetable);
router.get('/substitutions', authenticateUser, timetableController.getSubstitutions);

router.get('/timings', authenticateUser, timetableController.getPeriodTimings);
router.put(
  '/timings',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES),
  timetableController.savePeriodTimings
);

router.get(
  '/management/overview',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES),
  timetableController.getManagementOverview
);

router.get('/class/:className', authenticateUser, timetableController.getClassTimetable);
router.get(
  '/teacher/:teacherRef',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES, 'TEACHER'),
  timetableController.getTeacherTimetable
);
router.get(
  '/rooms',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES),
  timetableController.getRoomAllocations
);

router.get(
  '/conflicts',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES),
  timetableController.scanConflicts
);
router.post(
  '/validate-conflict',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES),
  timetableController.validateConflict
);

router.post(
  '/assign',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES),
  timetableController.assignPeriod
);

router
  .route('/slots/:id')
  .patch(
    authenticateUser,
    authorizeRoles(...MGMT_TIMETABLE_ROLES),
    timetableController.updatePeriod
  )
  .delete(
    authenticateUser,
    authorizeRoles(...MGMT_TIMETABLE_ROLES),
    timetableController.deletePeriod
  );

router.post(
  '/publish',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES),
  timetableController.publishTimetable
);

router.post(
  '/substitution',
  authenticateUser,
  authorizeRoles(...MGMT_TIMETABLE_ROLES),
  timetableController.createSubstitution
);

module.exports = router;
