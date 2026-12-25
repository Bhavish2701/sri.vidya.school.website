const mongoose = require('mongoose');

const FEE_FREQUENCIES = ['ANNUAL', 'TERM', 'MONTHLY', 'ONE_TIME'];

const feeCategorySchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Fee category code is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Fee category name is required'],
      trim: true,
    },
    frequency: {
      type: String,
      enum: FEE_FREQUENCIES,
      default: 'ANNUAL',
    },
    defaultAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isRefundable: {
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

const FeeCategory = mongoose.model('FeeCategory', feeCategorySchema);

module.exports = {
  FeeCategory,
  FEE_FREQUENCIES,
};
