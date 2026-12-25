const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const ApiError = require('../utils/apiError');
const feeService = require('../services/fee.service');

const createStructure = asyncHandler(async (req, res) => {
  const structure = await feeService.createFeeStructure(req.body, req.user);
  return sendSuccess(res, { structure }, 'Fee structure created successfully', 201);
});

const updateStructureDirect = asyncHandler(async (req, res) => {
  const structure = await feeService.updateFeeStructureDirect(req.params.id, req.body, req.user);
  return sendSuccess(res, { structure }, 'Fee structure updated successfully', 200);
});

const getStructures = asyncHandler(async (req, res) => {
  const structures = await feeService.getFeeStructures(req.query);
  return sendSuccess(res, { structures }, 'Fee structures retrieved successfully', 200);
});

const assignFee = asyncHandler(async (req, res) => {
  const fee = await feeService.assignStudentFee(req.body, req.user);
  return sendSuccess(res, { fee }, 'Fee assigned to student successfully', 201);
});

const recordStaffPayment = asyncHandler(async (req, res) => {
  const result = await feeService.recordStaffPayment(req.body, req.user);
  return sendSuccess(res, result, `Payment of ₹${result.amountPaid} recorded successfully (${result.receiptNumber})`, 201);
});

const getStudentFees = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const result = await feeService.getStudentFees(studentId, req.user);
  return sendSuccess(res, result, 'Student fees retrieved successfully', 200);
});

const getPendingFees = asyncHandler(async (req, res) => {
  const result = await feeService.getPendingFees(req.query);
  return sendSuccess(res, result, 'Pending fees report retrieved successfully', 200);
});

const getFeeDashboardOverview = asyncHandler(async (req, res) => {
  const result = await feeService.getFeeDashboardOverview(req.query);
  return sendSuccess(res, result, 'Fee dashboard overview retrieved successfully', 200);
});

const sendFeeReminder = asyncHandler(async (req, res) => {
  const result = await feeService.sendFeeReminder(req.body, req.user);
  return sendSuccess(
    res,
    result,
    `Fee payment reminder successfully dispatched to parent ${result.parentName} (${result.parentPhone}) via AP-EDUSMS.`,
    200
  );
});

const broadcastFeeReminders = asyncHandler(async (req, res) => {
  const result = await feeService.broadcastFeeReminders(req.user);
  return sendSuccess(
    res,
    result,
    `Fee payment reminder broadcast dispatched to parents of ${result.recipientCount} defaulters via AP-EDUSMS.`,
    200
  );
});

const getCategories = asyncHandler(async (req, res) => {
  const result = await feeService.getFeeCategories(req.query);
  return sendSuccess(res, result, 'Fee categories retrieved successfully', 200);
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await feeService.createFeeCategory(req.body);
  return sendSuccess(res, { category }, 'Fee category created successfully', 201);
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await feeService.updateFeeCategory(req.params.id, req.body);
  return sendSuccess(res, { category }, 'Fee category updated successfully', 200);
});

const deleteCategory = asyncHandler(async (req, res) => {
  const result = await feeService.deleteFeeCategory(req.params.id);
  return sendSuccess(res, result, 'Fee category removed successfully', 200);
});

const verifyRecordedPayment = asyncHandler(async (req, res) => {
  const result = await feeService.verifyRecordedPayment(req.params.id, req.body, req.user);
  return sendSuccess(res, result, result.message, 200);
});

const getCollectionReport = asyncHandler(async (req, res) => {
  const result = await feeService.getFeeCollectionReport(req.query);
  return sendSuccess(res, result, 'Fee collection report retrieved successfully', 200);
});

const getApprovalRequests = asyncHandler(async (req, res) => {
  const result = await feeService.getFeeApprovalRequests(req.query);
  return sendSuccess(res, result, 'Fee approval requests retrieved successfully', 200);
});

const createApprovalRequest = asyncHandler(async (req, res) => {
  const request = await feeService.createFeeApprovalRequest(req.body, req.user);
  return sendSuccess(res, { request }, 'Financial approval request submitted for higher-level review', 201);
});

const reviewApprovalRequest = asyncHandler(async (req, res) => {
  const result = await feeService.reviewFeeApprovalRequest(req.params.id, req.body, req.user);
  return sendSuccess(res, result, result.message, 200);
});

module.exports = {
  createStructure,
  updateStructureDirect,
  getStructures,
  assignFee,
  recordStaffPayment,
  getStudentFees,
  getPendingFees,
  getFeeDashboardOverview,
  sendFeeReminder,
  broadcastFeeReminders,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  verifyRecordedPayment,
  getCollectionReport,
  getApprovalRequests,
  createApprovalRequest,
  reviewApprovalRequest,
};
