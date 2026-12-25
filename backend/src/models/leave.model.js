const mongoose = require('mongoose');

const LEAVE_TYPES = ['CASUAL', 'SICK', 'EARNED', 'MATERNITY', 'UNPAID'];
const LEAVE_STATUS = ['PENDING', 'UNDER_REVIEW', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION', 'APPROVED', 'REJECTED', 'CANCELLED'];

const leaveSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      index: true,
    },
    employeeId: {
      type: String,
      trim: true,
      default: '',
    },
    employeeName: {
      type: String,
      trim: true,
      default: '',
    },
    department: {
      type: String,
      trim: true,
      default: '',
    },
    staffCategory: {
      type: String,
      trim: true,
      default: 'Teaching',
    },
    leaveType: {
      type: String,
      enum: LEAVE_TYPES,
      default: 'CASUAL',
    },
    categoryCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    daysCount: {
      type: Number,
      required: true,
      min: 0.5,
      default: 1,
    },
    isHalfDay: {
      type: Boolean,
      default: false,
    },
    reason: {
      type: String,
      required: [true, 'Reason for leave is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: LEAVE_STATUS,
      default: 'PENDING',
      index: true,
    },
    reviewRecommendation: {
      type: String,
      trim: true,
      default: '',
    },
    recommendedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    recommendedByName: {
      type: String,
      trim: true,
      default: '',
    },
    recommendedAt: {
      type: Date,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedByName: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedAt: {
      type: Date,
    },
    reviewRemarks: {
      type: String,
      trim: true,
      default: '',
    },
    supportingDocuments: [
      {
        title: { type: String, trim: true, default: 'Attachment' },
        url: { type: String, trim: true, default: '' },
      },
    ],
    approvalHistory: [
      {
        action: { type: String, trim: true },
        actorName: { type: String, trim: true, default: '' },
        actorRole: { type: String, trim: true, default: '' },
        remarks: { type: String, trim: true, default: '' },
        statusAfter: { type: String, trim: true, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

const Leave = mongoose.model('Leave', leaveSchema);

module.exports = {
  Leave,
  LEAVE_TYPES,
  LEAVE_STATUS,
};
