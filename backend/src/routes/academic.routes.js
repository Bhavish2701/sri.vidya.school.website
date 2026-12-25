const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const academicController = require('../controllers/academic.controller');
const AcademicYear = require('../models/academicYear.model');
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

// Publicly readable active academic year controlled by school administration
router.get(
  '/public-context',
  asyncHandler(async (req, res) => {
    let academicYear = '2026–2027';
    if (mongoose.connection.readyState === 1) {
      const current = await AcademicYear.findOne({ isCurrent: true }).lean();
      const latest = current || (await AcademicYear.findOne({}).sort({ createdAt: -1 }).lean());
      if (latest?.name) {
        academicYear = String(latest.name).replace(/-/g, '–');
      }
    }
    return sendSuccess(
      res,
      { academicYear, admissionsOpen: true },
      'Public academic context retrieved successfully',
      200
    );
  })
);

router.use(authenticateUser);

// Grade Management (Sub Admin / Principal / Super Admin)
router.post(
  '/grades',
  authorizeRoles('PRINCIPAL', 'SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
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
  authorizeRoles('PRINCIPAL', 'SUPER_ADMIN', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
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
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    validateCreateAcademicYear,
    academicController.createAcademicYear
  );

router.patch(
  '/years/:id',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  academicController.updateAcademicYear
);

router.patch(
  '/years/:id/set-current',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  academicController.setCurrentYear
);

router
  .route('/classes')
  .get(academicController.getClasses)
  .post(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    validateCreateClass,
    academicController.createClass
  );

router.post(
  '/classes/seed-defaults',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  academicController.seedDefaultSections
);

router
  .route('/classes/:id')
  .get(academicController.getClassById)
  .patch(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    academicController.updateClass
  );

router.post(
  '/classes/:id/allocate-students',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  academicController.allocateClassStudents
);

router.post(
  '/classes/:id/assign-teacher',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  validateAssignTeacher,
  academicController.assignTeacher
);

router
  .route('/subjects')
  .get(academicController.getSubjects)
  .post(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    validateCreateSubject,
    academicController.createSubject
  );

router.post(
  '/subjects/seed-defaults',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  academicController.seedDefaultSubjects
);

router.post(
  '/subjects/allocate',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  academicController.allocateSubjectToClass
);

router
  .route('/subjects/:id')
  .patch(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    academicController.updateSubject
  )
  .delete(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    academicController.deleteSubject
  );

// Syllabus, Chapters, Document Uploads & Subject-Wise Progress Reports
router.get('/syllabus/reports', academicController.getSyllabusProgressReports);

router.get(
  '/reports',
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  academicController.getComprehensiveAcademicReports
);

router
  .route('/syllabus')
  .get(academicController.getSyllabusPlans)
  .post(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
    academicController.upsertSyllabusPlan
  );

router
  .route('/syllabus/:id')
  .get(academicController.getSyllabusPlanById)
  .delete(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    academicController.deleteSyllabusPlan
  );

router.post(
  '/syllabus/:id/chapters',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  academicController.addSyllabusChapter
);

router
  .route('/syllabus/:id/chapters/:chapterId')
  .patch(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
    academicController.updateSyllabusChapter
  )
  .delete(
    authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
    academicController.deleteSyllabusChapter
  );

router.post(
  '/syllabus/:id/documents',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'),
  academicController.uploadSyllabusDocument
);

router.delete(
  '/syllabus/:id/documents/:docId',
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  academicController.deleteSyllabusDocument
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
