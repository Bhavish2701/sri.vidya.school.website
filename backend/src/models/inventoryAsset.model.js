const mongoose = require('mongoose');

const ASSET_CATEGORIES = [
  'SMART_CLASSROOM',
  'STEM_LAB',
  'FURNITURE',
  'COMPUTER_EQUIPMENT',
  'SCHOOL_INFRASTRUCTURE',
];

const ASSET_STATUSES = [
  'OPERATIONAL',
  'ALLOCATED',
  'UNDER_MAINTENANCE',
  'DAMAGED',
  'RETIRED',
];

const ASSET_CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR', 'NEEDS_REPAIR', 'CONDEMNED'];

const allocationLogSchema = new mongoose.Schema(
  {
    roomOrLocation: { type: String, required: true, trim: true },
    custodianName: { type: String, trim: true, default: '' },
    custodianRole: { type: String, trim: true, default: '' },
    quantityAllocated: { type: Number, default: 1, min: 1 },
    allocatedAt: { type: Date, default: Date.now },
    returnedAt: { type: Date, default: null },
    notes: { type: String, trim: true, default: '' },
    allocatedByName: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { _id: true, timestamps: true }
);

const maintenanceLogSchema = new mongoose.Schema(
  {
    reportedDate: { type: Date, default: Date.now },
    maintenanceType: {
      type: String,
      enum: ['PREVENTIVE', 'REPAIR', 'CALIBRATION', 'REPLACEMENT', 'INSPECTION'],
      default: 'REPAIR',
    },
    issueDescription: { type: String, required: true, trim: true },
    technicianOrVendor: { type: String, trim: true, default: '' },
    costInr: { type: Number, default: 0, min: 0 },
    resolutionNotes: { type: String, trim: true, default: '' },
    nextServiceDue: { type: Date, default: null },
    status: {
      type: String,
      enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'],
      default: 'IN_PROGRESS',
    },
    recordedByName: { type: String, trim: true, default: '' },
  },
  { _id: true, timestamps: true }
);

const inventoryAssetSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    assetTag: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ASSET_CATEGORIES,
      required: true,
      index: true,
    },
    subCategory: { type: String, trim: true, default: '' },
    brandOrModel: { type: String, trim: true, default: '' },
    serialNumber: { type: String, trim: true, default: '' },
    quantityTotal: { type: Number, required: true, default: 1, min: 0 },
    quantityAvailable: { type: Number, default: 1, min: 0 },
    minimumThreshold: { type: Number, default: 2, min: 0 },
    unitLabel: { type: String, trim: true, default: 'Units' },
    locationWing: { type: String, trim: true, default: 'Main Academic Block' },
    roomNumber: { type: String, trim: true, default: '' },
    custodianName: { type: String, trim: true, default: '' },
    purchaseDate: { type: Date, default: null },
    warrantyExpiry: { type: Date, default: null },
    unitCostInr: { type: Number, default: 0, min: 0 },
    totalValueInr: { type: Number, default: 0, min: 0 },
    vendorName: { type: String, trim: true, default: '' },
    condition: {
      type: String,
      enum: ASSET_CONDITIONS,
      default: 'GOOD',
    },
    status: {
      type: String,
      enum: ASSET_STATUSES,
      default: 'OPERATIONAL',
      index: true,
    },
    notes: { type: String, trim: true, default: '' },
    allocationLogs: [allocationLogSchema],
    maintenanceLogs: [maintenanceLogSchema],
  },
  { timestamps: true }
);

inventoryAssetSchema.index({ category: 1, status: 1 });

const InventoryAsset = mongoose.model('InventoryAsset', inventoryAssetSchema);

module.exports = {
  InventoryAsset,
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  ASSET_CONDITIONS,
};
