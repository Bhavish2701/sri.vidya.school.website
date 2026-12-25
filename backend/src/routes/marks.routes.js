const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { authenticateUser, authorizeRoles } = require('../middleware/rbac.middleware');
const { validateEnterMarks } = require('../validators/exam.validator');
const examController = require('../controllers/exam.controller');
const examService = require('../services/exam.service');
const { ExamMark } = require('../models/exam.model');
const { Student } = require('../models/student.model');
const { sendSuccess } = require('../utils/apiResponse');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

router.get(
  '/',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  asyncHandler(async (req, res) => {
    const { examId, class: className, section, studentId, limit = 200 } = req.query;
    const filter = {};
    if (examId && mongoose.Types.ObjectId.isValid(examId)) filter.exam = examId;
    if (className) filter.class = String(className).trim();
    if (section) filter.section = String(section).trim();

    if (req.user.role === 'STUDENT') {
      const stu = await Student.findOne({ user: req.user._id }).lean();
      if (!stu) return sendSuccess(res, { marks: [] }, 'Marks retrieved successfully', 200);
      filter.student = stu._id;
      filter.isPublished = true;
    } else if (req.user.role === 'PARENT') {
      const children = await Student.find({ parentUser: req.user._id }).select('_id').lean();
      filter.student = { $in: children.map((c) => c._id) };
      filter.isPublished = true;
    } else if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
      filter.student = studentId;
    }

    const maxLimit = Math.min(Math.max(parseInt(limit, 10) || 200, 1), 1000);
    const marks = await ExamMark.find(filter)
      .populate('student', 'admissionNo fullName class section rollNo')
      .populate('exam', 'name examType academicYear isPublished')
      .sort({ updatedAt: -1 })
      .limit(maxLimit)
      .lean();

    return sendSuccess(res, { marks, total: marks.length }, 'Marks retrieved successfully', 200);
  })
);

router.post(
  '/',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  (req, res, next) => {
    if (!req.body || !req.body.examId) {
      return next(ApiError.badRequest('examId is required in request body'));
    }
    req.params.id = req.body.examId;
    return next();
  },
  validateEnterMarks,
  examController.enterMarks
);

router.patch(
  '/:markId/subject',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  examController.modifyMark
);

router.get(
  '/student/:studentId',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  asyncHandler(async (req, res) => {
    const { studentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      throw ApiError.badRequest(`Invalid student ID: '${studentId}'`);
    }
    const result = await examService.getStudentReportCards(studentId, req.user);
    return sendSuccess(res, result, 'Student marks retrieved successfully', 200);
  })
);

router.get(
  '/exam/:examId/class/:class/:section',
  authenticateUser,
  authorizeRoles('TEACHER', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const { examId, class: className, section } = req.params;
    const marks = await examService.getClassMarksDossier(examId, className, section);
    return sendSuccess(res, { marks }, `Marks dossier for Class ${className}-${section} retrieved successfully`, 200);
  })
);

module.exports = router;
