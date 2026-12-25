const academicService = require('../services/academic.service');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getAcademicYears = asyncHandler(async (req, res) => {
  const years = await academicService.getAcademicYears();
  sendSuccess(res, { years }, 'Academic years retrieved successfully', 200);
});

const createAcademicYear = asyncHandler(async (req, res) => {
  const year = await academicService.createAcademicYear(req.body);
  sendSuccess(res, { year }, 'Academic year created successfully', 201);
});

const updateAcademicYear = asyncHandler(async (req, res) => {
  const year = await academicService.updateAcademicYear(req.params.id, req.body);
  sendSuccess(res, { year }, 'Academic year updated successfully', 200);
});

const setCurrentYear = asyncHandler(async (req, res) => {
  const year = await academicService.setCurrentAcademicYear(req.params.id);
  sendSuccess(res, { year }, 'Current academic year updated successfully', 200);
});

const getClasses = asyncHandler(async (req, res) => {
  const result = await academicService.getClasses(req.query);
  sendSuccess(res, result, 'Classes retrieved successfully', 200);
});

const getClassById = asyncHandler(async (req, res) => {
  const classData = await academicService.getClassById(req.params.id);
  sendSuccess(res, { class: classData }, 'Class details retrieved successfully', 200);
});

const createClass = asyncHandler(async (req, res) => {
  const newClass = await academicService.createClass(req.body);
  sendSuccess(res, { class: newClass }, 'Class and section created successfully', 201);
});

const updateClass = asyncHandler(async (req, res) => {
  const updated = await academicService.updateClass(req.params.id, req.body);
  sendSuccess(res, { class: updated }, 'Class and section updated successfully', 200);
});

const seedDefaultSections = asyncHandler(async (req, res) => {
  const result = await academicService.seedDefaultClassSections(req.body);
  sendSuccess(res, result, 'Default Nursery to Class 10 sections initialized successfully', 200);
});

const allocateClassStudents = asyncHandler(async (req, res) => {
  const result = await academicService.allocateStudentsToSection(req.params.id, req.body, req.user);
  sendSuccess(res, result, 'Students allocated to class section successfully', 200);
});

const getSubjects = asyncHandler(async (req, res) => {
  const result = await academicService.getSubjects(req.query);
  sendSuccess(res, result, 'Subjects retrieved successfully', 200);
});

const createSubject = asyncHandler(async (req, res) => {
  const subject = await academicService.createSubject(req.body);
  sendSuccess(res, { subject }, 'Subject created successfully', 201);
});

const updateSubject = asyncHandler(async (req, res) => {
  const subject = await academicService.updateSubject(req.params.id, req.body);
  sendSuccess(res, { subject }, 'Subject updated successfully', 200);
});

const deleteSubject = asyncHandler(async (req, res) => {
  const result = await academicService.deleteSubject(req.params.id);
  sendSuccess(res, result, 'Subject deleted successfully', 200);
});

const seedDefaultSubjects = asyncHandler(async (req, res) => {
  const result = await academicService.seedDefaultSubjects();
  sendSuccess(res, result, 'Default academic subjects initialized successfully', 200);
});

const allocateSubjectToClass = asyncHandler(async (req, res) => {
  const result = await academicService.allocateSubjectToClass(req.body, req.user);
  sendSuccess(res, result, 'Subject and teacher allocated to class successfully', 200);
});

const getSyllabusPlans = asyncHandler(async (req, res) => {
  const result = await academicService.getSyllabusPlans(req.query);
  sendSuccess(res, result, 'Syllabus plans retrieved successfully', 200);
});

const getSyllabusPlanById = asyncHandler(async (req, res) => {
  const plan = await academicService.getSyllabusPlanById(req.params.id);
  sendSuccess(res, { plan }, 'Syllabus plan retrieved successfully', 200);
});

const upsertSyllabusPlan = asyncHandler(async (req, res) => {
  const plan = await academicService.upsertSyllabusPlan(req.body, req.user);
  sendSuccess(res, { plan }, 'Syllabus plan saved successfully', 200);
});

const deleteSyllabusPlan = asyncHandler(async (req, res) => {
  const result = await academicService.deleteSyllabusPlan(req.params.id);
  sendSuccess(res, result, 'Syllabus plan deleted successfully', 200);
});

const addSyllabusChapter = asyncHandler(async (req, res) => {
  const plan = await academicService.addChapter(req.params.id, req.body, req.user);
  sendSuccess(res, { plan }, 'Chapter added to syllabus successfully', 201);
});

const updateSyllabusChapter = asyncHandler(async (req, res) => {
  const plan = await academicService.updateChapter(req.params.id, req.params.chapterId, req.body, req.user);
  sendSuccess(res, { plan }, 'Chapter progress updated successfully', 200);
});

const deleteSyllabusChapter = asyncHandler(async (req, res) => {
  const plan = await academicService.deleteChapter(req.params.id, req.params.chapterId, req.user);
  sendSuccess(res, { plan }, 'Chapter removed from syllabus successfully', 200);
});

const uploadSyllabusDocument = asyncHandler(async (req, res) => {
  const plan = await academicService.uploadSyllabusDocument(req.params.id, req.body, req.user);
  sendSuccess(res, { plan }, 'Syllabus document uploaded successfully', 201);
});

const deleteSyllabusDocument = asyncHandler(async (req, res) => {
  const plan = await academicService.deleteSyllabusDocument(req.params.id, req.params.docId, req.user);
  sendSuccess(res, { plan }, 'Syllabus document removed successfully', 200);
});

const getSyllabusProgressReports = asyncHandler(async (req, res) => {
  const report = await academicService.getSyllabusProgressReport(req.query);
  sendSuccess(res, report, 'Subject-wise syllabus progress report retrieved successfully', 200);
});

const assignTeacher = asyncHandler(async (req, res) => {
  const classSection = await academicService.assignTeacher(req.params.id, req.body);
  sendSuccess(res, { class: classSection }, 'Teacher allocated to class successfully', 200);
});

const getAssignments = asyncHandler(async (req, res) => {
  const result = await academicService.getAssignments(req.query);
  sendSuccess(res, result, 'Assignments retrieved successfully', 200);
});

const getAssignmentById = asyncHandler(async (req, res) => {
  const assignment = await academicService.getAssignmentById(req.params.id);
  sendSuccess(res, { assignment }, 'Assignment retrieved successfully', 200);
});

const createAssignment = asyncHandler(async (req, res) => {
  const assignment = await academicService.createAssignment(req.body, req.user);
  sendSuccess(res, { assignment }, 'Assignment published successfully', 201);
});

const updateAssignment = asyncHandler(async (req, res) => {
  const assignment = await academicService.updateAssignment(req.params.id, req.body, req.user);
  sendSuccess(res, { assignment }, 'Assignment updated successfully', 200);
});

const deleteAssignment = asyncHandler(async (req, res) => {
  const result = await academicService.deleteAssignment(req.params.id, req.user);
  sendSuccess(res, result, 'Assignment deleted successfully', 200);
});

const getAcademicDashboard = asyncHandler(async (req, res) => {
  const dashboard = await academicService.getAcademicDashboard();
  sendSuccess(res, { dashboard }, 'Academic dashboard metrics retrieved successfully', 200);
});

const getComprehensiveAcademicReports = asyncHandler(async (req, res) => {
  const report = await academicService.getComprehensiveAcademicReports(req.query);
  sendSuccess(res, report, 'Comprehensive academic reports retrieved successfully', 200);
});

module.exports = {
  getAcademicYears,
  createAcademicYear,
  updateAcademicYear,
  setCurrentYear,
  getClasses,
  getClassById,
  createClass,
  updateClass,
  seedDefaultSections,
  allocateClassStudents,
  getSubjects,
  seedDefaultSubjects,
  allocateSubjectToClass,
  createSubject,
  updateSubject,
  deleteSubject,
  getSyllabusPlans,
  getSyllabusPlanById,
  upsertSyllabusPlan,
  deleteSyllabusPlan,
  addSyllabusChapter,
  updateSyllabusChapter,
  deleteSyllabusChapter,
  uploadSyllabusDocument,
  deleteSyllabusDocument,
  getSyllabusProgressReports,
  assignTeacher,
  getAssignments,
  getAssignmentById,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  getAcademicDashboard,
  getComprehensiveAcademicReports,
};
