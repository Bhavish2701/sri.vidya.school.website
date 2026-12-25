const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const taskService = require('../services/task.service');

const getPolicy = asyncHandler(async (req, res) => {
  const data = await taskService.getPolicy();
  return sendSuccess(res, data, 'Task authorization policy retrieved', 200);
});

const updatePolicy = asyncHandler(async (req, res) => {
  const policy = await taskService.updatePolicy(req.body, req.user);
  return sendSuccess(res, { policy }, 'Task authorization policy updated', 200);
});

const getTasks = asyncHandler(async (req, res) => {
  const data = await taskService.getTasks(req.query, req.user);
  return sendSuccess(res, data, 'Tasks retrieved', 200);
});

const createTask = asyncHandler(async (req, res) => {
  const data = await taskService.createTask(req.body, req.user);
  return sendSuccess(res, data, 'Task created and assigned', 201);
});

const assignResponsibility = asyncHandler(async (req, res) => {
  const data = await taskService.assignResponsibility(req.params.id, req.body, req.user);
  return sendSuccess(res, data, 'Responsibility updated', 200);
});

const updateProgress = asyncHandler(async (req, res) => {
  const data = await taskService.updateProgress(req.params.id, req.body, req.user);
  return sendSuccess(res, data, 'Task progress updated', 200);
});

const managementAction = asyncHandler(async (req, res) => {
  const data = await taskService.managementTaskAction(req.params.id, req.body, req.user);
  return sendSuccess(res, data, 'Management task action applied', 200);
});

module.exports = {
  getPolicy,
  updatePolicy,
  getTasks,
  createTask,
  assignResponsibility,
  updateProgress,
  managementAction,
};
