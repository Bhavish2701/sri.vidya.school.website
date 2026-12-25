const mongoose = require('mongoose');

const VEHICLE_DOC_TYPES = [
  'INSURANCE',
  'FITNESS_CERTIFICATE',
  'PERMIT',
  'POLLUTION_PUC',
  'ROAD_TAX',
  'RC_BOOK',
  'DRIVER_LICENSE',
];

const VEHICLE_DOC_STATUSES = ['VERIFIED', 'PENDING', 'EXPIRING_SOON', 'EXPIRED'];

const vehicleDocumentSchema = new mongoose.Schema(
  {
    docType: {
      type: String,
      enum: VEHICLE_DOC_TYPES,
      required: true,
    },
    title: { type: String, required: true, trim: true },
    documentNumber: { type: String, trim: true, default: '' },
    issuer: { type: String, trim: true, default: '' },
    issueDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    status: {
      type: String,
      enum: VEHICLE_DOC_STATUSES,
      default: 'VERIFIED',
    },
    fileUrl: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    verifiedBy: { type: String, trim: true, default: '' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const transportVehicleSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    vehicleCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    busNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    modelName: { type: String, trim: true, default: 'Ashok Leyland School Bus' },
    capacity: { type: Number, required: true, default: 40, min: 8 },
    fuelType: {
      type: String,
      enum: ['DIESEL', 'CNG', 'ELECTRIC', 'PETROL'],
      default: 'DIESEL',
    },
    driverName: { type: String, required: true, trim: true },
    driverPhone: { type: String, required: true, trim: true },
    driverLicenseNo: { type: String, trim: true, default: '' },
    attendantName: { type: String, trim: true, default: '' },
    attendantPhone: { type: String, trim: true, default: '' },
    gpsDeviceId: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['ACTIVE', 'MAINTENANCE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    lastServiceDate: { type: Date, default: null },
    nextServiceDate: { type: Date, default: null },
    notes: { type: String, trim: true, default: '' },
    documents: [vehicleDocumentSchema],
  },
  { timestamps: true }
);

const TransportVehicle = mongoose.model('TransportVehicle', transportVehicleSchema);

module.exports = {
  TransportVehicle,
  VEHICLE_DOC_TYPES,
  VEHICLE_DOC_STATUSES,
};
