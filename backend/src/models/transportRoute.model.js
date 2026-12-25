const mongoose = require('mongoose');

const busStopSchema = new mongoose.Schema(
  {
    stopName: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: '' },
    sequenceOrder: { type: Number, default: 1, min: 1 },
    pickupTime: { type: String, trim: true, default: '07:45 AM' },
    dropTime: { type: String, trim: true, default: '04:30 PM' },
    feeSlabAnnual: { type: Number, default: 12000, min: 0 },
    feeSlabMonthly: { type: Number, default: 1200, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: true }
);

const transportRouteSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    routeCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    routeName: { type: String, required: true, trim: true },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TransportVehicle',
      default: null,
    },
    busNumber: { type: String, trim: true, uppercase: true, default: '' },
    startPoint: { type: String, trim: true, default: '' },
    endPoint: { type: String, trim: true, default: 'Sri Vidya Campus, Chinnamushidiwada' },
    distanceKm: { type: Number, default: 12, min: 0 },
    morningDeparture: { type: String, trim: true, default: '07:30 AM' },
    eveningDeparture: { type: String, trim: true, default: '04:00 PM' },
    annualFee: { type: Number, default: 12000, min: 0 },
    termFee: { type: Number, default: 4000, min: 0 },
    monthlyFee: { type: Number, default: 1200, min: 0 },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    stops: [busStopSchema],
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

const TransportRoute = mongoose.model('TransportRoute', transportRouteSchema);

module.exports = {
  TransportRoute,
};
