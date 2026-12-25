const mongoose = require('mongoose');
const { InventoryAsset, ASSET_CATEGORIES } = require('../models/inventoryAsset.model');
const ApiError = require('../utils/apiError');

const SENIOR_ASSET_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
]);

const ensureDefaultAssets = async () => {
  const count = await InventoryAsset.countDocuments();
  if (count > 0) return;

  const defaults = [
    {
      assetTag: 'SV-SC-001',
      name: '75" 4K Interactive Smart Boards',
      category: 'SMART_CLASSROOM',
      subCategory: 'Interactive Flat Panel',
      brandOrModel: 'ViewSonic ViewBoard IFP7550',
      quantityTotal: 12,
      quantityAvailable: 2,
      minimumThreshold: 2,
      unitLabel: 'Units',
      locationWing: 'Academic Block A',
      roomNumber: 'Classes 1–10 Smart Rooms',
      custodianName: 'Smart Class Coordinator',
      unitCostInr: 115000,
      totalValueInr: 1380000,
      condition: 'EXCELLENT',
      status: 'ALLOCATED',
      allocationLogs: [
        {
          roomOrLocation: 'Academic Block A (Rooms 101-110)',
          custodianName: 'Senior Academic Coordinator',
          custodianRole: 'Teaching Wing',
          quantityAllocated: 10,
          notes: 'Wall-mounted & calibrated with OPS PC module',
          allocatedByName: 'Administration',
          isActive: true,
        },
      ],
    },
    {
      assetTag: 'SV-LAB-001',
      name: 'Binocular Compound Microscopes',
      category: 'STEM_LAB',
      subCategory: 'Biology & Life Sciences',
      brandOrModel: 'Olympus CX23 STEM Edition',
      quantityTotal: 20,
      quantityAvailable: 20,
      minimumThreshold: 5,
      unitLabel: 'Units',
      locationWing: 'STEM Wing',
      roomNumber: 'Biology Lab 201',
      custodianName: 'Sri K. Ramu (Lab In-Charge)',
      unitCostInr: 18500,
      totalValueInr: 370000,
      condition: 'GOOD',
      status: 'OPERATIONAL',
    },
    {
      assetTag: 'SV-LAB-002',
      name: 'Physics Optics & Circuit Bench Kits',
      category: 'STEM_LAB',
      subCategory: 'Physics & Robotics',
      brandOrModel: 'Nvis Modular STEM Lab Set',
      quantityTotal: 15,
      quantityAvailable: 15,
      minimumThreshold: 3,
      unitLabel: 'Kits',
      locationWing: 'STEM Wing',
      roomNumber: 'Physics & STEM Lab 202',
      custodianName: 'Sri K. Ramu (Lab In-Charge)',
      unitCostInr: 12000,
      totalValueInr: 180000,
      condition: 'GOOD',
      status: 'OPERATIONAL',
    },
    {
      assetTag: 'SV-FUR-001',
      name: 'Ergonomic Two-Seater Student Desks',
      category: 'FURNITURE',
      subCategory: 'Classroom Seating',
      brandOrModel: 'Godrej Scholar Dual Desk',
      quantityTotal: 180,
      quantityAvailable: 15,
      minimumThreshold: 10,
      unitLabel: 'Sets',
      locationWing: 'Main Academic Block',
      roomNumber: 'Classrooms 1–10',
      custodianName: 'Campus Estate Supervisor',
      unitCostInr: 4200,
      totalValueInr: 756000,
      condition: 'GOOD',
      status: 'ALLOCATED',
    },
    {
      assetTag: 'SV-CMP-001',
      name: 'Computer Lab Desktop Workstations',
      category: 'COMPUTER_EQUIPMENT',
      subCategory: 'Desktop Workstations',
      brandOrModel: 'Dell OptiPlex 3000 i5 / 16GB',
      quantityTotal: 32,
      quantityAvailable: 2,
      minimumThreshold: 4,
      unitLabel: 'PCs',
      locationWing: 'Computer & IT Wing',
      roomNumber: 'Computer Lab 1',
      custodianName: 'IT Systems Coordinator',
      unitCostInr: 46000,
      totalValueInr: 1472000,
      condition: 'EXCELLENT',
      status: 'ALLOCATED',
    },
    {
      assetTag: 'SV-INF-001',
      name: 'Commercial RO Purified Water Plants',
      category: 'SCHOOL_INFRASTRUCTURE',
      subCategory: 'Campus Utilities',
      brandOrModel: 'Kent Commercial 500 LPH',
      quantityTotal: 4,
      quantityAvailable: 0,
      minimumThreshold: 1,
      unitLabel: 'Stations',
      locationWing: 'Campus Courtyard',
      roomNumber: 'Ground & First Floor Corridors',
      custodianName: 'Campus Estate Supervisor',
      unitCostInr: 65000,
      totalValueInr: 260000,
      condition: 'GOOD',
      status: 'OPERATIONAL',
    },
  ];

  await InventoryAsset.insertMany(defaults);
};

const getAssets = async (query = {}) => {
  await ensureDefaultAssets();
  const filter = {};
  if (query.category && query.category !== 'ALL') {
    filter.category = String(query.category).trim().toUpperCase();
  }
  if (query.status && query.status !== 'ALL') {
    filter.status = String(query.status).trim().toUpperCase();
  }
  if (query.condition && query.condition !== 'ALL') {
    filter.condition = String(query.condition).trim().toUpperCase();
  }

  let assets = await InventoryAsset.find(filter).sort({ category: 1, assetTag: 1 }).lean();
  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim().toLowerCase();
    assets = assets.filter((a) =>
      `${a.assetTag} ${a.name} ${a.subCategory} ${a.brandOrModel} ${a.locationWing} ${a.roomNumber} ${a.custodianName}`
        .toLowerCase()
        .includes(q)
    );
  }

  const all = await InventoryAsset.find().lean();
  const summary = {
    totalAssetRecords: all.length,
    totalUnitsCount: all.reduce((s, a) => s + (Number(a.quantityTotal) || 0), 0),
    totalValuationInr: all.reduce((s, a) => s + (Number(a.totalValueInr) || 0), 0),
    underMaintenanceCount: all.filter((a) => a.status === 'UNDER_MAINTENANCE').length,
    smartClassroomUnits: all
      .filter((a) => a.category === 'SMART_CLASSROOM')
      .reduce((s, a) => s + (Number(a.quantityTotal) || 0), 0),
    stemLabUnits: all
      .filter((a) => a.category === 'STEM_LAB')
      .reduce((s, a) => s + (Number(a.quantityTotal) || 0), 0),
    furnitureUnits: all
      .filter((a) => a.category === 'FURNITURE')
      .reduce((s, a) => s + (Number(a.quantityTotal) || 0), 0),
    computerUnits: all
      .filter((a) => a.category === 'COMPUTER_EQUIPMENT')
      .reduce((s, a) => s + (Number(a.quantityTotal) || 0), 0),
    lowStockCount: all.filter((a) => Number(a.quantityAvailable) <= Number(a.minimumThreshold)).length,
  };

  return { assets, summary };
};

const createAsset = async (payload = {}) => {
  const { assetTag, name, category } = payload;
  if (!assetTag || !name || !category) {
    throw ApiError.badRequest('assetTag, name, and category are required');
  }
  const normCat = String(category).trim().toUpperCase();
  if (!ASSET_CATEGORIES.includes(normCat)) {
    throw ApiError.badRequest(`category must be one of: ${ASSET_CATEGORIES.join(', ')}`);
  }
  const normTag = String(assetTag).trim().toUpperCase();
  const dup = await InventoryAsset.findOne({ assetTag: normTag }).lean();
  if (dup) throw ApiError.conflict(`Asset tag '${normTag}' already exists`);

  const qtyTotal = Math.max(0, Number(payload.quantityTotal) || 1);
  const unitCost = Math.max(0, Number(payload.unitCostInr) || 0);
  const totalValueInr =
    payload.totalValueInr !== undefined && Number(payload.totalValueInr) >= 0
      ? Number(payload.totalValueInr)
      : qtyTotal * unitCost;

  const asset = await InventoryAsset.create({
    ...payload,
    assetTag: normTag,
    category: normCat,
    quantityTotal: qtyTotal,
    quantityAvailable:
      payload.quantityAvailable !== undefined ? Math.max(0, Number(payload.quantityAvailable)) : qtyTotal,
    unitCostInr: unitCost,
    totalValueInr,
  });

  return { asset };
};

const updateAsset = async (id, payload = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Asset ID');
  const asset = await InventoryAsset.findById(id);
  if (!asset) throw ApiError.notFound('Asset not found');

  const fields = [
    'name',
    'category',
    'subCategory',
    'brandOrModel',
    'serialNumber',
    'quantityTotal',
    'quantityAvailable',
    'minimumThreshold',
    'unitLabel',
    'locationWing',
    'roomNumber',
    'custodianName',
    'purchaseDate',
    'warrantyExpiry',
    'unitCostInr',
    'totalValueInr',
    'vendorName',
    'condition',
    'status',
    'notes',
  ];
  fields.forEach((f) => {
    if (payload[f] !== undefined) asset[f] = payload[f];
  });
  if (payload.quantityTotal !== undefined || payload.unitCostInr !== undefined) {
    asset.totalValueInr = (Number(asset.quantityTotal) || 0) * (Number(asset.unitCostInr) || 0);
  }
  await asset.save();
  return { asset };
};

const deleteAsset = async (id, user) => {
  if (!SENIOR_ASSET_ROLES.has(user?.role)) {
    throw ApiError.forbidden('Only Principal, Vice Principal, or Super Admin can delete audited school assets');
  }
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Asset ID');
  const deleted = await InventoryAsset.findByIdAndDelete(id);
  if (!deleted) throw ApiError.notFound('Asset not found');
  return { deleted: true, id };
};

const allocateAsset = async (assetId, payload = {}, user) => {
  if (!mongoose.Types.ObjectId.isValid(assetId)) throw ApiError.badRequest('Invalid Asset ID');
  const asset = await InventoryAsset.findById(assetId);
  if (!asset) throw ApiError.notFound('Asset not found');

  const { roomOrLocation, custodianName = '', custodianRole = '', quantityAllocated = 1, notes = '' } = payload;
  if (!roomOrLocation || !String(roomOrLocation).trim()) {
    throw ApiError.badRequest('roomOrLocation is required for asset allocation');
  }

  const qty = Math.max(1, Number(quantityAllocated) || 1);
  if (qty > asset.quantityAvailable) {
    throw ApiError.badRequest(
      `Only ${asset.quantityAvailable} ${asset.unitLabel || 'units'} available for allocation`
    );
  }

  asset.allocationLogs.unshift({
    roomOrLocation: String(roomOrLocation).trim(),
    custodianName: String(custodianName).trim(),
    custodianRole: String(custodianRole).trim(),
    quantityAllocated: qty,
    allocatedAt: new Date(),
    notes: String(notes).trim(),
    allocatedByName: user?.fullName || user?.username || 'Office Desk',
    isActive: true,
  });

  asset.quantityAvailable = Math.max(0, asset.quantityAvailable - qty);
  asset.roomNumber = String(roomOrLocation).trim();
  if (custodianName) asset.custodianName = String(custodianName).trim();
  if (asset.status === 'OPERATIONAL') asset.status = 'ALLOCATED';
  await asset.save();

  return { asset };
};

const returnAllocation = async (assetId, logId) => {
  if (!mongoose.Types.ObjectId.isValid(assetId)) throw ApiError.badRequest('Invalid Asset ID');
  const asset = await InventoryAsset.findById(assetId);
  if (!asset) throw ApiError.notFound('Asset not found');
  const log = asset.allocationLogs.id(logId);
  if (!log) throw ApiError.notFound('Allocation record not found');
  if (!log.isActive) throw ApiError.badRequest('Allocation already returned');

  log.isActive = false;
  log.returnedAt = new Date();
  asset.quantityAvailable = Math.min(asset.quantityTotal, asset.quantityAvailable + (Number(log.quantityAllocated) || 1));
  if (!asset.allocationLogs.some((l) => l.isActive) && asset.status === 'ALLOCATED') {
    asset.status = 'OPERATIONAL';
  }
  await asset.save();
  return { asset };
};

const addMaintenanceRecord = async (assetId, payload = {}, user) => {
  if (!mongoose.Types.ObjectId.isValid(assetId)) throw ApiError.badRequest('Invalid Asset ID');
  const asset = await InventoryAsset.findById(assetId);
  if (!asset) throw ApiError.notFound('Asset not found');

  const {
    maintenanceType = 'REPAIR',
    issueDescription,
    technicianOrVendor = '',
    costInr = 0,
    resolutionNotes = '',
    nextServiceDue = null,
    status = 'IN_PROGRESS',
  } = payload;

  if (!issueDescription || !String(issueDescription).trim()) {
    throw ApiError.badRequest('issueDescription is required');
  }

  asset.maintenanceLogs.unshift({
    reportedDate: new Date(),
    maintenanceType,
    issueDescription: String(issueDescription).trim(),
    technicianOrVendor: String(technicianOrVendor).trim(),
    costInr: Math.max(0, Number(costInr) || 0),
    resolutionNotes: String(resolutionNotes).trim(),
    nextServiceDue: nextServiceDue ? new Date(nextServiceDue) : null,
    status,
    recordedByName: user?.fullName || user?.username || 'Office Desk',
  });

  if (status === 'IN_PROGRESS' || status === 'SCHEDULED') {
    asset.status = 'UNDER_MAINTENANCE';
    asset.condition = 'NEEDS_REPAIR';
  } else if (status === 'COMPLETED') {
    asset.status = asset.allocationLogs.some((l) => l.isActive) ? 'ALLOCATED' : 'OPERATIONAL';
    asset.condition = 'GOOD';
  }

  await asset.save();
  return { asset };
};

const updateMaintenanceRecord = async (assetId, logId, payload = {}) => {
  if (!mongoose.Types.ObjectId.isValid(assetId)) throw ApiError.badRequest('Invalid Asset ID');
  const asset = await InventoryAsset.findById(assetId);
  if (!asset) throw ApiError.notFound('Asset not found');
  const log = asset.maintenanceLogs.id(logId);
  if (!log) throw ApiError.notFound('Maintenance record not found');

  ['maintenanceType', 'issueDescription', 'technicianOrVendor', 'costInr', 'resolutionNotes', 'nextServiceDue', 'status'].forEach((f) => {
    if (payload[f] !== undefined) log[f] = payload[f];
  });

  if (log.status === 'COMPLETED' && !asset.maintenanceLogs.some((m) => m._id.toString() !== String(logId) && m.status !== 'COMPLETED')) {
    asset.status = asset.allocationLogs.some((l) => l.isActive) ? 'ALLOCATED' : 'OPERATIONAL';
    asset.condition = 'GOOD';
  }
  await asset.save();
  return { asset };
};

const getInventoryReports = async () => {
  await ensureDefaultAssets();
  const assets = await InventoryAsset.find().lean();

  const byCategoryMap = new Map();
  let totalMaintenanceSpend = 0;
  let openMaintenanceCount = 0;
  let totalActiveAllocations = 0;

  for (const a of assets) {
    if (!byCategoryMap.has(a.category)) {
      byCategoryMap.set(a.category, {
        category: a.category,
        records: 0,
        totalUnits: 0,
        availableUnits: 0,
        valuationInr: 0,
        maintenanceCount: 0,
        maintenanceCostInr: 0,
      });
    }
    const c = byCategoryMap.get(a.category);
    c.records += 1;
    c.totalUnits += Number(a.quantityTotal) || 0;
    c.availableUnits += Number(a.quantityAvailable) || 0;
    c.valuationInr += Number(a.totalValueInr) || 0;

    for (const m of a.maintenanceLogs || []) {
      c.maintenanceCount += 1;
      c.maintenanceCostInr += Number(m.costInr) || 0;
      totalMaintenanceSpend += Number(m.costInr) || 0;
      if (m.status !== 'COMPLETED') openMaintenanceCount += 1;
    }
    for (const al of a.allocationLogs || []) {
      if (al.isActive) totalActiveAllocations += Number(al.quantityAllocated) || 1;
    }
  }

  const totalUnitsAll = assets.reduce((s, a) => s + (Number(a.quantityTotal) || 0), 0);
  const availableUnitsAll = assets.reduce((s, a) => s + (Number(a.quantityAvailable) || 0), 0);
  const utilizedUnitsAll = Math.max(0, totalUnitsAll - availableUnitsAll);

  const byCategory = Array.from(byCategoryMap.values()).map((c) => {
    const utilizedUnits = Math.max(0, c.totalUnits - c.availableUnits);
    return {
      ...c,
      utilizedUnits,
      utilizationPercent: c.totalUnits > 0 ? Math.round((utilizedUnits / c.totalUnits) * 100) : 0,
    };
  });

  return {
    summary: {
      totalAssetRecords: assets.length,
      totalUnits: totalUnitsAll,
      availableUnits: availableUnitsAll,
      utilizedUnits: utilizedUnitsAll,
      utilizationPercent: totalUnitsAll > 0 ? Math.round((utilizedUnitsAll / totalUnitsAll) * 100) : 0,
      totalValuationInr: assets.reduce((s, a) => s + (Number(a.totalValueInr) || 0), 0),
      totalMaintenanceSpend,
      openMaintenanceCount,
      totalActiveAllocations,
      lowStockItemsCount: assets.filter((a) => Number(a.quantityAvailable) <= Number(a.minimumThreshold)).length,
    },
    byCategory,
    lowStockItems: assets
      .filter((a) => Number(a.quantityAvailable) <= Number(a.minimumThreshold))
      .map((a) => ({
        assetTag: a.assetTag,
        name: a.name,
        category: a.category,
        quantityAvailable: a.quantityAvailable,
        minimumThreshold: a.minimumThreshold,
      })),
  };
};

module.exports = {
  ensureDefaultAssets,
  getAssets,
  createAsset,
  updateAsset,
  deleteAsset,
  allocateAsset,
  returnAllocation,
  addMaintenanceRecord,
  updateMaintenanceRecord,
  getInventoryReports,
};
