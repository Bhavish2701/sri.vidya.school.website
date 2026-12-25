const parentService = require('../services/parent.service');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getProfile = asyncHandler(async (req, res) => {
  const profile = await parentService.getProfile(req.user);
  sendSuccess(res, profile, 'Parent profile retrieved successfully', 200);
});

const updateProfile = asyncHandler(async (req, res) => {
  const updated = await parentService.updateProfile(req.user, req.body);
  sendSuccess(res, { profile: updated }, 'Parent profile updated successfully', 200);
});

const getChildren = asyncHandler(async (req, res) => {
  const children = await parentService.getChildren(req.user);
  sendSuccess(res, { children }, 'Linked children retrieved successfully', 200);
});

const getChildOverview = asyncHandler(async (req, res) => {
  const overview = await parentService.getChildOverview(req.user, req.child);
  sendSuccess(res, overview, 'Child overview dashboard retrieved successfully', 200);
});

const getChildAttendance = asyncHandler(async (req, res) => {
  const attendance = await parentService.getChildAttendance(req.user, req.child);
  sendSuccess(res, attendance, 'Child attendance retrieved successfully', 200);
});

const getChildAssignments = asyncHandler(async (req, res) => {
  const assignments = await parentService.getChildAssignments(req.user, req.child);
  sendSuccess(res, assignments, 'Child assignments retrieved successfully', 200);
});

const getChildExamsAndResults = asyncHandler(async (req, res) => {
  const results = await parentService.getChildExamsAndResults(req.user, req.child);
  sendSuccess(res, results, 'Child exam results retrieved successfully', 200);
});

const getChildFees = asyncHandler(async (req, res) => {
  const fees = await parentService.getChildFees(req.user, req.child);
  sendSuccess(res, fees, 'Child fee invoices and payments retrieved successfully', 200);
});

const getChildNotices = asyncHandler(async (req, res) => {
  const notices = await parentService.getChildNotices(req.user, req.child);
  sendSuccess(res, notices, 'Child notices retrieved successfully', 200);
});

const applyChildLeave = asyncHandler(async (req, res) => {
  const leave = await parentService.applyChildLeave(req.user, req.child, req.body);
  sendSuccess(res, leave, 'Child leave request submitted successfully', 201);
});

const getMessages = asyncHandler(async (req, res) => {
  const messages = await parentService.getMessages(req.user);
  const unreadCount = messages.filter((m) => !m.isRead).length;
  sendSuccess(res, { messages, unreadCount }, 'Messages retrieved successfully', 200);
});

const sendMessage = asyncHandler(async (req, res) => {
  const message = await parentService.sendMessage(req.user, req.child || null, req.body);
  sendSuccess(res, { message }, 'Message sent to authorised school channel successfully', 201);
});

const markMessageRead = asyncHandler(async (req, res) => {
  const isRead = req.body?.isRead !== undefined ? Boolean(req.body.isRead) : true;
  const result = await parentService.markMessageRead(req.user, req.params.messageId, isRead);
  sendSuccess(res, result, 'Message read status updated successfully', 200);
});

const markAllMessagesRead = asyncHandler(async (req, res) => {
  const result = await parentService.markAllMessagesRead(req.user);
  sendSuccess(res, result, 'All messages marked as read', 200);
});

const getNotifications = asyncHandler(async (req, res) => {
  const data = await parentService.getNotifications(req.user);
  sendSuccess(res, data, 'Parent notifications retrieved successfully', 200);
});

const getChildProfile = asyncHandler(async (req, res) => {
  const data = await parentService.getChildProfile(req.user, req.child);
  sendSuccess(res, data, 'Child profile retrieved successfully', 200);
});

const getChildAcademicProgress = asyncHandler(async (req, res) => {
  const data = await parentService.getChildAcademicProgress(req.user, req.child);
  sendSuccess(res, data, 'Child academic progress retrieved successfully', 200);
});

const getChildReceipts = asyncHandler(async (req, res) => {
  const data = await parentService.getChildReceipts(req.user, req.child);
  sendSuccess(res, data, 'Child payment receipts retrieved successfully', 200);
});

const getChildLeaves = asyncHandler(async (req, res) => {
  const data = await parentService.getChildLeaves(req.user, req.child);
  sendSuccess(res, data, 'Child leave requests retrieved successfully', 200);
});

const getAppointments = asyncHandler(async (req, res) => {
  const data = await parentService.getAppointments(req.user);
  sendSuccess(res, data, 'Appointments retrieved successfully', 200);
});

const bookAppointment = asyncHandler(async (req, res) => {
  const data = await parentService.bookAppointment(req.user, req.body);
  sendSuccess(res, data, 'Appointment booked successfully', 201);
});

const getEvents = asyncHandler(async (req, res) => {
  const data = await parentService.getEvents(req.user);
  sendSuccess(res, data, 'School events retrieved successfully', 200);
});

const getChildDocuments = asyncHandler(async (req, res) => {
  const data = await parentService.getChildDocuments(req.user, req.child);
  sendSuccess(res, data, 'Child documents retrieved successfully', 200);
});

const requestChildCertificate = asyncHandler(async (req, res) => {
  const data = await parentService.requestChildCertificate(req.user, req.child, req.body);
  sendSuccess(res, data, 'Certificate request submitted for administration approval', 201);
});

const getHelpSupport = asyncHandler(async (req, res) => {
  const data = await parentService.getHelpSupport(req.user);
  sendSuccess(res, data, 'Help & Support FAQs retrieved successfully', 200);
});

const getSettings = asyncHandler(async (req, res) => {
  const data = await parentService.getSettings(req.user);
  sendSuccess(res, data, 'Parent settings & security info retrieved successfully', 200);
});

const updateSettings = asyncHandler(async (req, res) => {
  const data = await parentService.updateSettings(req.user, req.body);
  sendSuccess(res, data, 'Parent preferences updated successfully', 200);
});

const submitHelpSupportTicket = asyncHandler(async (req, res) => {
  const data = await parentService.submitHelpSupportTicket(req.user, req.body);
  sendSuccess(res, data, 'Support ticket submitted successfully', 201);
});

const submitCorrectionRequest = asyncHandler(async (req, res) => {
  const data = await parentService.submitCorrectionRequest(req.user, req.child, req.body);
  sendSuccess(res, data, 'Correction request submitted successfully for staff review', 201);
});

const getCorrectionRequests = asyncHandler(async (req, res) => {
  const data = await parentService.getCorrectionRequests(req.user, req.child);
  sendSuccess(res, data, 'Correction requests retrieved successfully', 200);
});

const getChildTimetable = asyncHandler(async (req, res) => {
  const data = await parentService.getChildTimetable(req.user, req.child);
  sendSuccess(res, data, 'Child timetable retrieved successfully', 200);
});

const getChildStudyMaterials = asyncHandler(async (req, res) => {
  const data = await parentService.getChildStudyMaterials(req.user, req.child);
  sendSuccess(res, data, 'Child study materials retrieved successfully', 200);
});

const getChildTransport = asyncHandler(async (req, res) => {
  const data = await parentService.getChildTransport(req.user, req.child);
  sendSuccess(res, data, 'Child transport information retrieved successfully', 200);
});

module.exports = {
  getProfile,
  updateProfile,
  getChildren,
  getChildOverview,
  getChildAttendance,
  getChildAssignments,
  getChildExamsAndResults,
  getChildFees,
  getChildNotices,
  applyChildLeave,
  getMessages,
  sendMessage,
  markMessageRead,
  markAllMessagesRead,
  getNotifications,
  getChildProfile,
  getChildAcademicProgress,
  getChildReceipts,
  getChildLeaves,
  getAppointments,
  bookAppointment,
  getEvents,
  getChildDocuments,
  requestChildCertificate,
  getChildTimetable,
  getChildStudyMaterials,
  getChildTransport,
  getHelpSupport,
  getSettings,
  updateSettings,
  submitHelpSupportTicket,
  submitCorrectionRequest,
  getCorrectionRequests,
};
