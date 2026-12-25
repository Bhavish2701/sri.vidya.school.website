const express = require('express');
const router = express.Router();

const { authenticateUser, authorizeRoles, authorizeModulePermission } = require('../middleware/rbac.middleware');

router.use((req, res, next) => {
  if (!req.headers.authorization) return next();
  return authenticateUser(req, res, () => {
    const action = req.path.includes('/publish')
      ? 'publish'
      : req.method === 'GET'
      ? 'view'
      : req.method === 'POST'
      ? 'create'
      : req.method === 'PATCH'
      ? 'edit'
      : 'delete';
    return authorizeModulePermission('examinations', action)(req, res, next);
  });
});
const { verifyParentChildAccess } = require('../middleware/parentChild.middleware');
const {
  validateCreateExam,
  validateCreateSchedule,
  validateEnterMarks,
} = require('../validators/exam.validator');
const examController = require('../controllers/exam.controller');

router.get(
  '/student/me/results',
  authenticateUser,
  authorizeRoles('STUDENT'),
  examController.getStudentOwnResults
);

router.get(
  '/:id/student/me',
  authenticateUser,
  authorizeRoles('STUDENT'),
  examController.getStudentOwnExamResult
);

router.get(
  '/parent/child/:childId/results',
  authenticateUser,
  authorizeRoles('PARENT', 'SUPER_ADMIN', 'PRINCIPAL'),
  verifyParentChildAccess('childId'),
  examController.getChildResults
);

router.get(
  '/:id/parent/child/:childId',
  authenticateUser,
  authorizeRoles('PARENT', 'SUPER_ADMIN', 'PRINCIPAL'),
  verifyParentChildAccess('childId'),
  examController.getChildExamResult
);

router.post(
  '/:id/marks',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  validateEnterMarks,
  examController.enterMarks
);

router.patch(
  '/marks/:markId/subject',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.modifyMark
);

router.get(
  '/:id/marks-sheet',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.getSubjectMarksSheet
);

router.post(
  '/:id/verify-marks',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.verifyMarks
);

router.get(
  '/:id/class/:class/:section/dossier',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.getClassMarksDossier
);

router.get(
  '/archive/previous',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  examController.getPreviousExams
);

router.patch(
  '/permissions/:userId',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'),
  examController.updateExamPublishPermission
);

router.post(
  '/',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  validateCreateExam,
  examController.createExam
);

router.put(
  '/:id',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.updateExam
);

router.patch(
  '/:id/class-setup',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.updateClassSetup
);

router.post(
  '/:id/schedule',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  validateCreateSchedule,
  examController.createSchedule
);

router.post(
  '/:id/calculate-results',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.calculateResults
);

router.post(
  '/:id/report-cards',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.generateExamReportCards
);

router.post(
  '/:id/publish',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.publishResults
);

router.get('/', authenticateUser, examController.getExams);

router.get('/:id/schedule', authenticateUser, examController.getExamSchedule);

router.get('/:id', authenticateUser, examController.getExamById);

module.exports = router;
