const teacherService = require('../services/teacher.service');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getTeachers = asyncHandler(async (req, res) => {
  const result = await teacherService.getTeachers(req.query, req.user);
  sendSuccess(res, { teachers: result.records, pagination: result.pagination }, 'Teachers retrieved successfully', 200);
});

const getNonTeachingStaff = asyncHandler(async (req, res) => {
  const staff = await teacherService.getNonTeachingStaff();
  sendSuccess(res, { staff, count: staff.length }, 'Non-teaching staff retrieved successfully', 200);
});

const getTeacherById = asyncHandler(async (req, res) => {
  const teacher = await teacherService.getTeacherById(req.params.id, req.user);
  sendSuccess(res, { teacher }, 'Teacher details retrieved successfully', 200);
});

const getMyProfile = asyncHandler(async (req, res) => {
  const teacher = await teacherService.getMyProfile(req.user);
  sendSuccess(res, { teacher }, 'Teacher profile retrieved successfully', 200);
});

const createTeacher = asyncHandler(async (req, res) => {
  const teacher = await teacherService.createTeacher(req.body, req.user);
  sendSuccess(res, { teacher }, 'Teacher profile created successfully', 201);
});

const updateTeacher = asyncHandler(async (req, res) => {
  const teacher = await teacherService.updateTeacher(req.params.id, req.body, req.user);
  sendSuccess(res, { teacher }, 'Teacher profile updated successfully', 200);
});

const deleteTeacher = asyncHandler(async (req, res) => {
  const result = await teacherService.deleteTeacher(req.params.id, req.user);
  sendSuccess(res, result, 'Teacher profile deleted successfully', 200);
});

const getTimetable = asyncHandler(async (req, res) => {
  const timetableData = await teacherService.getTimetable(req.params.id || 'me', req.user);
  sendSuccess(res, timetableData, 'Teacher timetable retrieved successfully', 200);
});

const updateTimetable = asyncHandler(async (req, res) => {
  const timetableData = await teacherService.updateTimetable(req.params.id, req.body.timetable, req.user);
  sendSuccess(res, timetableData, 'Teacher timetable updated successfully', 200);
});

const getDashboard = asyncHandler(async (req, res) => {
  const dashboardData = await teacherService.getTeacherDashboard(req.user);
  sendSuccess(res, { dashboard: dashboardData }, 'Teacher dashboard overview retrieved successfully', 200);
});

const applyLeave = asyncHandler(async (req, res) => {
  const leave = await teacherService.applyLeave(req.user, req.body);
  sendSuccess(res, { leave }, 'Leave application submitted successfully', 201);
});

const getLeaves = asyncHandler(async (req, res) => {
  const leaves = await teacherService.getLeaves(req.user, req.query);
  sendSuccess(res, { leaves }, 'Leave records retrieved successfully', 200);
});

const reviewLeave = asyncHandler(async (req, res) => {
  const leave = await teacherService.reviewLeave(req.params.id, req.user, req.body);
  sendSuccess(res, { leave }, `Leave request ${req.body.status.toLowerCase()} successfully`, 200);
});

const getNotifications = asyncHandler(async (req, res) => {
  const data = await teacherService.getNotifications(req.user);
  sendSuccess(res, data, 'Notifications retrieved successfully', 200);
});

const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await teacherService.markNotificationRead(req.params.id, req.user);
  sendSuccess(res, { notification }, 'Notification marked as read', 200);
});

const createNotification = asyncHandler(async (req, res) => {
  const notification = await teacherService.createNotification(req.user, req.body);
  sendSuccess(res, { notification }, 'Notification published successfully', 201);
});

const getNextEmployeeId = asyncHandler(async (req, res) => {
  const result = await teacherService.previewNextTeacherEmployeeId(req.query.category || 'Teaching');
  sendSuccess(res, result, 'Next employee ID retrieved successfully', 200);
});

const checkEmployeeId = asyncHandler(async (req, res) => {
  const result = await teacherService.checkEmployeeIdAvailability(
    req.query.employeeId,
    req.query.excludeTeacherId
  );
  sendSuccess(res, result, 'Employee ID availability checked', 200);
});

const updateEmployeeId = asyncHandler(async (req, res) => {
  const teacher = await teacherService.updateEmployeeId(req.params.id, req.body, req.user);
  sendSuccess(res, { teacher }, 'Employee ID updated successfully', 200);
});

const updateTeacherAllocations = asyncHandler(async (req, res) => {
  const teacher = await teacherService.updateTeacherAllocations(req.params.id, req.body, req.user);
  sendSuccess(res, { teacher }, 'Subject and class allocations updated successfully', 200);
});

const updateTeacherStatus = asyncHandler(async (req, res) => {
  const teacher = await teacherService.updateTeacherStatus(req.params.id, req.body, req.user);
  sendSuccess(res, { teacher }, `Employee status updated to ${teacher.status}`, 200);
});

const provisionTeacherAccount = asyncHandler(async (req, res) => {
  const teacher = await teacherService.provisionTeacherAccount(req.params.id, req.body, req.user);
  sendSuccess(res, { teacher }, 'Faculty login account updated successfully', 200);
});

const updateTeacherPermissions = asyncHandler(async (req, res) => {
  const teacher = await teacherService.updateTeacherPermissions(req.params.id, req.body, req.user);
  sendSuccess(res, { teacher }, 'Faculty permissions updated successfully', 200);
});

module.exports = {
  getTeachers,
  getNonTeachingStaff,
  getTeacherById,
  getMyProfile,
  createTeacher,
  updateTeacher,
  deleteTeacher,
  getTimetable,
  updateTimetable,
  getDashboard,
  applyLeave,
  getLeaves,
  reviewLeave,
  getNotifications,
  markNotificationRead,
  createNotification,
  getNextEmployeeId,
  checkEmployeeId,
  updateEmployeeId,
  updateTeacherAllocations,
  updateTeacherStatus,
  provisionTeacherAccount,
  updateTeacherPermissions,
};
