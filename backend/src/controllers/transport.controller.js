const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const transportService = require('../services/transport.service');

const getOverview = asyncHandler(async (req, res) => {
  const data = await transportService.getOverview();
  return sendSuccess(res, data, 'Transport overview retrieved', 200);
});

const createVehicle = asyncHandler(async (req, res) => {
  const vehicle = await transportService.createVehicle(req.body);
  return sendSuccess(res, { vehicle }, 'Vehicle added to fleet', 201);
});

const updateVehicle = asyncHandler(async (req, res) => {
  const vehicle = await transportService.updateVehicle(req.params.id, req.body);
  return sendSuccess(res, { vehicle }, 'Vehicle updated', 200);
});

const deleteVehicle = asyncHandler(async (req, res) => {
  const result = await transportService.deleteVehicle(req.params.id);
  return sendSuccess(res, result, 'Vehicle removed from fleet', 200);
});

const addVehicleDocument = asyncHandler(async (req, res) => {
  const vehicle = await transportService.addVehicleDocument(req.params.id, req.body, req.user);
  return sendSuccess(res, { vehicle }, 'Vehicle document saved', 201);
});

const updateVehicleDocument = asyncHandler(async (req, res) => {
  const vehicle = await transportService.updateVehicleDocument(req.params.id, req.params.docId, req.body, req.user);
  return sendSuccess(res, { vehicle }, 'Vehicle document updated', 200);
});

const deleteVehicleDocument = asyncHandler(async (req, res) => {
  const vehicle = await transportService.deleteVehicleDocument(req.params.id, req.params.docId);
  return sendSuccess(res, { vehicle }, 'Vehicle document removed', 200);
});

const createRoute = asyncHandler(async (req, res) => {
  const route = await transportService.createRoute(req.body);
  return sendSuccess(res, { route }, 'Transport route created', 201);
});

const updateRoute = asyncHandler(async (req, res) => {
  const route = await transportService.updateRoute(req.params.id, req.body);
  return sendSuccess(res, { route }, 'Transport route updated', 200);
});

const addStop = asyncHandler(async (req, res) => {
  const route = await transportService.addStop(req.params.routeId, req.body);
  return sendSuccess(res, { route }, 'Bus stop added to route', 201);
});

const updateStop = asyncHandler(async (req, res) => {
  const route = await transportService.updateStop(req.params.routeId, req.params.stopId, req.body);
  return sendSuccess(res, { route }, 'Bus stop updated', 200);
});

const deleteStop = asyncHandler(async (req, res) => {
  const route = await transportService.deleteStop(req.params.routeId, req.params.stopId);
  return sendSuccess(res, { route }, 'Bus stop removed', 200);
});

const allocateStudent = asyncHandler(async (req, res) => {
  const data = await transportService.allocateStudentRoute(req.body);
  return sendSuccess(res, data, 'Student allocated to transport route', 200);
});

const removeAllocation = asyncHandler(async (req, res) => {
  const data = await transportService.removeStudentAllocation(req.params.studentId);
  return sendSuccess(res, data, 'Student transport allocation removed', 200);
});

const getFeesOverview = asyncHandler(async (req, res) => {
  const data = await transportService.getTransportFeesOverview();
  return sendSuccess(res, data, 'Transport fee information retrieved', 200);
});

const getNotices = asyncHandler(async (req, res) => {
  const data = await transportService.getTransportNotices();
  return sendSuccess(res, data, 'Transport notices retrieved', 200);
});

const createNotice = asyncHandler(async (req, res) => {
  const notice = await transportService.createTransportNotice(req.body, req.user);
  return sendSuccess(res, { notice }, 'Transport notice published', 201);
});

const deleteNotice = asyncHandler(async (req, res) => {
  const result = await transportService.deleteTransportNotice(req.params.id);
  return sendSuccess(res, result, 'Transport notice removed', 200);
});

module.exports = {
  getOverview,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  addVehicleDocument,
  updateVehicleDocument,
  deleteVehicleDocument,
  createRoute,
  updateRoute,
  addStop,
  updateStop,
  deleteStop,
  allocateStudent,
  removeAllocation,
  getFeesOverview,
  getNotices,
  createNotice,
  deleteNotice,
};
