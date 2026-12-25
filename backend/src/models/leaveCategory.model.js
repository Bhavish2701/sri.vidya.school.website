const mongoose = require('mongoose');

const leaveCategorySchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    maxDaysPerYear: {
      type: Number,
      default: 12,
      min: 0,
    },
    isPaid: {
      type: Boolean,
      default: true,
    },
    carryForwardAllowed: {
      type: Boolean,
      default: false,
    },
    requiresDocument: {
      type: Boolean,
      default: false,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
  },
  { timestamps: true }
);

const LeaveCategory = mongoose.model('LeaveCategory', leaveCategorySchema);

module.exports = { LeaveCategory };
