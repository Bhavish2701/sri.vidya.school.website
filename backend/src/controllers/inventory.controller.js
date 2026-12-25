const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const inventoryService = require('../services/inventory.service');

const getAssets = asyncHandler(async (req, res) => {
  const data = await inventoryService.getAssets(req.query);
  return sendSuccess(res, data, 'Inventory assets retrieved', 200);
});

const createAsset = asyncHandler(async (req, res) => {
  const data = await inventoryService.createAsset(req.body);
  return sendSuccess(res, data, 'School asset registered', 201);
});

const updateAsset = asyncHandler(async (req, res) => {
  const data = await inventoryService.updateAsset(req.params.id, req.body);
  return sendSuccess(res, data, 'Asset record updated', 200);
});

const deleteAsset = asyncHandler(async (req, res) => {
  const data = await inventoryService.deleteAsset(req.params.id, req.user);
  return sendSuccess(res, data, 'Asset record deleted', 200);
});

const allocateAsset = asyncHandler(async (req, res) => {
  const data = await inventoryService.allocateAsset(req.params.id, req.body, req.user);
  return sendSuccess(res, data, 'Asset allocated successfully', 200);
});

const returnAllocation = asyncHandler(async (req, res) => {
  const data = await inventoryService.returnAllocation(req.params.id, req.params.logId);
  return sendSuccess(res, data, 'Asset allocation returned', 200);
});

const addMaintenance = asyncHandler(async (req, res) => {
  const data = await inventoryService.addMaintenanceRecord(req.params.id, req.body, req.user);
  return sendSuccess(res, data, 'Maintenance record logged', 201);
});

const updateMaintenance = asyncHandler(async (req, res) => {
  const data = await inventoryService.updateMaintenanceRecord(req.params.id, req.params.logId, req.body);
  return sendSuccess(res, data, 'Maintenance record updated', 200);
});

const getReports = asyncHandler(async (req, res) => {
  const data = await inventoryService.getInventoryReports();
  return sendSuccess(res, data, 'Inventory report generated', 200);
});

module.exports = {
  getAssets,
  createAsset,
  updateAsset,
  deleteAsset,
  allocateAsset,
  returnAllocation,
  addMaintenance,
  updateMaintenance,
  getReports,
};
