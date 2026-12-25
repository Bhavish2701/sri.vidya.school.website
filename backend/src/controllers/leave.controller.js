const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const leaveService = require('../services/leave.service');

const getApprovalPolicy = asyncHandler(async (req, res) => {
  const data = await leaveService.getApprovalPolicy();
  return sendSuccess(res, data, 'Leave approval policy retrieved', 200);
});

const updateApprovalPolicy = asyncHandler(async (req, res) => {
  const policy = await leaveService.updateApprovalPolicy(req.body, req.user);
  return sendSuccess(res, { policy }, 'Leave approval policy updated', 200);
});

const getCategories = asyncHandler(async (req, res) => {
  const data = await leaveService.getCategories(req.query);
  return sendSuccess(res, data, 'Leave categories retrieved', 200);
});

const createCategory = asyncHandler(async (req, res) => {
  const data = await leaveService.createCategory(req.body);
  return sendSuccess(res, data, 'Leave category created', 201);
});

const updateCategory = asyncHandler(async (req, res) => {
  const data = await leaveService.updateCategory(req.params.id, req.body);
  return sendSuccess(res, data, 'Leave category updated', 200);
});

const deleteCategory = asyncHandler(async (req, res) => {
  const data = await leaveService.deleteCategory(req.params.id, req.user);
  return sendSuccess(res, data, 'Leave category deleted', 200);
});

const getRequests = asyncHandler(async (req, res) => {
  const data = await leaveService.getLeaveRequests(req.user, req.query);
  return sendSuccess(res, data, 'Leave requests retrieved', 200);
});

const createRequest = asyncHandler(async (req, res) => {
  const data = await leaveService.createLeaveRequest(req.body, req.user);
  return sendSuccess(res, data, 'Leave request submitted', 201);
});

const recommendRequest = asyncHandler(async (req, res) => {
  const data = await leaveService.recommendLeave(req.params.id, req.body, req.user);
  return sendSuccess(res, data, data.message, 200);
});

const reviewRequest = asyncHandler(async (req, res) => {
  const leave = await leaveService.reviewLeave(req.params.id, req.user, req.body);
  return sendSuccess(res, { leave }, `Leave request ${leave.status.toLowerCase()}`, 200);
});

const getBalances = asyncHandler(async (req, res) => {
  const data = await leaveService.getLeaveBalances(req.query);
  return sendSuccess(res, data, 'Staff leave balances retrieved', 200);
});

const adjustBalance = asyncHandler(async (req, res) => {
  const data = await leaveService.adjustLeaveBalance(req.params.teacherId, req.body, req.user);
  return sendSuccess(res, data, 'Leave balance updated', 200);
});

const getReports = asyncHandler(async (req, res) => {
  const data = await leaveService.getLeaveReports(req.query);
  return sendSuccess(res, data, 'Staff leave report generated', 200);
});

module.exports = {
  getApprovalPolicy,
  updateApprovalPolicy,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getRequests,
  createRequest,
  recommendRequest,
  reviewRequest,
  getBalances,
  adjustBalance,
  getReports,
};
