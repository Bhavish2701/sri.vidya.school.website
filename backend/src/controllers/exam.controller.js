const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const ApiError = require('../utils/apiError');
const examService = require('../services/exam.service');
const { Student } = require('../models/student.model');

const createExam = asyncHandler(async (req, res) => {
  const exam = await examService.createExam(req.body, req.user);
  return sendSuccess(res, { exam }, 'Examination created successfully', 201);
});

const getExams = asyncHandler(async (req, res) => {
  const exams = await examService.getExams(req.query, req.user);
  return sendSuccess(res, { exams }, 'Examinations retrieved successfully', 200);
});

const getExamById = asyncHandler(async (req, res) => {
  const result = await examService.getExamById(req.params.id, req.user);
  return sendSuccess(res, result, 'Examination details retrieved successfully', 200);
});

const createSchedule = asyncHandler(async (req, res) => {
  const schedule = await examService.createSchedule(req.params.id, req.body, req.user);
  return sendSuccess(res, { schedule }, 'Exam subject scheduled successfully', 201);
});

const getExamSchedule = asyncHandler(async (req, res) => {
  const schedules = await examService.getExamSchedule(req.params.id, req.query.class);
  return sendSuccess(res, { schedules }, 'Exam schedule retrieved successfully', 200);
});

const enterMarks = asyncHandler(async (req, res) => {
  const { class: className, section, subject, marks } = req.body;
  const result = await examService.enterSubjectMarks(
    req.params.id,
    className,
    section,
    subject,
    marks,
    req.user
  );
  return sendSuccess(res, result, result.message, 201);
});

const modifyMark = asyncHandler(async (req, res) => {
  const { markId } = req.params;
  const { subject, marksObtained, isAbsent, remarks } = req.body;

  const result = await examService.modifyStudentMark(
    markId,
    subject,
    { marksObtained, isAbsent, remarks },
    req.user
  );
  return sendSuccess(res, { mark: result }, 'Student examination mark updated successfully', 200);
});

const calculateResults = asyncHandler(async (req, res) => {
  const { class: className, section } = req.query;
  if (!className) {
    throw ApiError.badRequest('Class parameter is required to calculate results');
  }

  const result = await examService.calculateExamResults(req.params.id, className, section);
  return sendSuccess(res, result, 'Class results and rankings calculated successfully', 200);
});

const publishResults = asyncHandler(async (req, res) => {
  const publish = req.body?.publish !== undefined ? Boolean(req.body.publish) : true;
  const result = await examService.publishExamResults(req.params.id, req.user, { publish });
  return sendSuccess(res, result, result.message, 200);
});

const updateClassSetup = asyncHandler(async (req, res) => {
  const exam = await examService.updateClassExamSetup(req.params.id, req.body);
  return sendSuccess(res, { exam }, 'Class-wise examination setup updated successfully', 200);
});

const getSubjectMarksSheet = asyncHandler(async (req, res) => {
  const { class: className = '10', section = 'A', subject = 'Mathematics' } = req.query;
  const result = await examService.getSubjectMarksSheet(req.params.id, className, section, subject);
  return sendSuccess(res, result, 'Subject marks entry sheet retrieved successfully', 200);
});

const verifyMarks = asyncHandler(async (req, res) => {
  const result = await examService.verifyExamMarks(req.params.id, req.body, req.user);
  return sendSuccess(res, result, result.message, 200);
});

const generateExamReportCards = asyncHandler(async (req, res) => {
  const result = await examService.generateExamReportCards(req.params.id, req.body, req.user);
  return sendSuccess(res, result, `Generated ${result.totalGenerated} report card(s) cleanly`, 200);
});

const getPreviousExams = asyncHandler(async (req, res) => {
  const result = await examService.getPreviousExamsArchive(req.query);
  return sendSuccess(res, result, 'Previous examination records retrieved successfully', 200);
});

const updateExamPublishPermission = asyncHandler(async (req, res) => {
  const updated = await examService.updateExamPublishPermission(
    req.params.userId,
    req.body?.canPublishResults,
    req.user
  );
  return sendSuccess(res, { user: updated }, 'Result publication permission updated successfully', 200);
});

const resolveStudentForUser = async (user) => {
  const student = await Student.findOne({ user: user._id });
  if (!student) {
    throw ApiError.notFound('Student profile associated with your user account was not found');
  }
  return student;
};

const getStudentOwnResults = asyncHandler(async (req, res) => {
  const student = await resolveStudentForUser(req.user);
  const result = await examService.getStudentReportCards(student._id, req.user);
  return sendSuccess(res, result, 'Student report cards retrieved successfully', 200);
});

const getStudentOwnExamResult = asyncHandler(async (req, res) => {
  const student = await resolveStudentForUser(req.user);
  const result = await examService.getStudentResult(req.params.id, student._id, req.user);
  return sendSuccess(res, { result }, 'Marks memo retrieved successfully', 200);
});

const getChildResults = asyncHandler(async (req, res) => {
  const result = await examService.getStudentReportCards(req.child._id, req.user);
  return sendSuccess(res, result, `Report cards for ${req.child.fullName} retrieved successfully`, 200);
});

const getChildExamResult = asyncHandler(async (req, res) => {
  const result = await examService.getStudentResult(req.params.id, req.child._id, req.user);
  return sendSuccess(res, { result }, `Marks memo for ${req.child.fullName} retrieved successfully`, 200);
});

const getClassMarksDossier = asyncHandler(async (req, res) => {
  const { class: className, section } = req.params;
  const marks = await examService.getClassMarksDossier(req.params.id, className, section);
  return sendSuccess(res, { marks }, `Results dossier for Class ${className}-${section} retrieved successfully`, 200);
});

const updateExam = asyncHandler(async (req, res) => {
  const result = await examService.updateExam(req.params.id, req.body, req.user);
  return sendSuccess(res, result, 'Examination details updated successfully', 200);
});

module.exports = {
  createExam,
  getExams,
  getExamById,
  updateExam,
  createSchedule,
  getExamSchedule,
  enterMarks,
  modifyMark,
  calculateResults,
  publishResults,
  updateClassSetup,
  getSubjectMarksSheet,
  verifyMarks,
  generateExamReportCards,
  getPreviousExams,
  updateExamPublishPermission,
  getStudentOwnResults,
  getStudentOwnExamResult,
  getChildResults,
  getChildExamResult,
  getClassMarksDossier,
};
