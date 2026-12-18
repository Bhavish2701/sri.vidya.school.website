const express = require('express');
const router = express.Router();
const academicController = require('../controllers/academic.controller');
const { SchoolClass } = require('../models/schoolClass.model');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const {
  authenticateUser,
  authorizeRoles,
} = require('../middleware/rbac.middleware');
const {
  validateCreateAcademicYear,
  validateCreateClass,
  validateCreateSubject,
  validateAssignTeacher,
  validateCreateAssignment,
} = require('../validators/academic.validator');

// Publicly readable active grades list (for Online Admissions, Portals & Mobile App)
router.get(
  '/grades',
  asyncHandler(async (req, res) => {
    const schoolId = req.query.schoolId || process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001';
    const grades = await SchoolClass.ensureDefaultGrades(schoolId);
    return sendSuccess(res, { grades }, 'Active school grades retrieved successfully', 200);
  })
);

router.use(authenticateUser);

// Principal-only Grade Management (add/enable e.g. Class 11, 12)
router.post(
  '/grades',
  authorizeRoles('PRINCIPAL', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const schoolId = (req.body.schoolId || process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001').toString().trim().toUpperCase();
    await SchoolClass.ensureDefaultGrades(schoolId);
    const rawName = String(req.body.name || req.body.class || '').trim();
    if (!rawName) {
      return res.status(400).json({ success: false, message: 'Grade name is required (e.g. 11, 12)' });
    }
    const label = String(req.body.label || (/^\d+$/.test(rawName) ? `Class ${rawName}` : rawName)).trim();
    const sections = Array.isArray(req.body.sections) && req.body.sections.length > 0
      ? req.body.sections.map((s) => String(s).trim().toUpperCase()).filter((s) => /^[A-Z]$/.test(s))
      : ['A', 'B', 'C'];
    const numericOrder = /^\d+$/.test(rawName) ? parseInt(rawName, 10) + 3 : 99;
    const displayOrder = Number(req.body.displayOrder) || numericOrder;

    const grade = await SchoolClass.findOneAndUpdate(
      { schoolId, name: rawName },
      { $set: { label, sections, displayOrder, isActive: true } },
      { upsert: true, new: true }
    );
    const grades = await SchoolClass.find({ schoolId, isActive: true }).sort({ displayOrder: 1 }).lean();
    return sendSuccess(res, { grade, grades }, `Grade '${label}' enabled successfully`, 201);
  })
);

router.patch(
  '/grades/:id',
  authorizeRoles('PRINCIPAL', 'SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const updates = {};
    if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
    if (Array.isArray(req.body.sections)) {
      updates.sections = req.body.sections.map((s) => String(s).trim().toUpperCase()).filter((s) => /^[A-Z]$/.test(s));
    }
    if (req.body.label) updates.label = String(req.body.label).trim();
    const grade = await SchoolClass.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    if (!grade) return res.status(404).json({ success: false, message: 'Grade not found' });
    const grades = await SchoolClass.find({ schoolId: grade.schoolId, isActive: true }).sort({ displayOrder: 1 }).lean();
    return sendSuccess(res, { grade, grades }, 'Grade configuration updated', 200);
  })
);

router.get('/dashboard', academicController.getAcademicDashboard);

router
  .route('/years')
  .get(academicController.getAcademicYears)
  .post(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'),
    validateCreateAcademicYear,
    academicController.createAcademicYear
  );

router.patch(
  '/years/:id/set-current',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'),
  academicController.setCurrentYear
);

router
  .route('/classes')
  .get(academicController.getClasses)
  .post(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
    validateCreateClass,
    academicController.createClass
  );

router
  .route('/classes/:id')
  .get(academicController.getClassById)
  .patch(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
    academicController.updateClass
  );

router.post(
  '/classes/:id/assign-teacher',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'),
  validateAssignTeacher,
  academicController.assignTeacher
);

router
  .route('/subjects')
  .get(academicController.getSubjects)
  .post(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
    validateCreateSubject,
    academicController.createSubject
  );

router
  .route('/subjects/:id')
  .patch(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'),
    academicController.updateSubject
  )
  .delete(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL'),
    academicController.deleteSubject
  );

router
  .route('/assignments')
  .get(academicController.getAssignments)
  .post(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'TEACHER'),
    validateCreateAssignment,
    academicController.createAssignment
  );

router
  .route('/assignments/:id')
  .get(academicController.getAssignmentById)
  .patch(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'TEACHER'),
    academicController.updateAssignment
  )
  .delete(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'TEACHER'),
    academicController.deleteAssignment
  );

module.exports = router;
