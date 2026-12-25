const mongoose = require('mongoose');

const FEE_APPROVAL_TYPES = [
  'REFUND',
  'FEE_STRUCTURE_CHANGE',
  'FINANCIAL_ADJUSTMENT',
  'PAYMENT_CORRECTION',
  'FINANCIAL_EXCEPTION',
];
const FEE_APPROVAL_STATUSES = ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION', 'APPROVED', 'REJECTED'];
const HIGHER_AUTHORITY_FEE_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'];

const feeApprovalRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    requestType: {
      type: String,
      enum: FEE_APPROVAL_TYPES,
      required: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      index: true,
    },
    fee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Fee',
      index: true,
    },
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
    },
    feeStructure: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FeeStructure',
    },
    amount: {
      type: Number,
      default: 0,
      min: 0,
    },
    adjustmentType: {
      type: String,
      enum: ['NONE', 'CONCESSION', 'WAIVER', 'EXTRA_CHARGE', 'REFUND'],
      default: 'NONE',
    },
    proposedChanges: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    reason: {
      type: String,
      required: [true, 'Reason for financial request is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: FEE_APPROVAL_STATUSES,
      default: 'PENDING_APPROVAL',
      index: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestedByName: {
      type: String,
      trim: true,
      default: 'Sub Admin',
    },
    requestedByRole: {
      type: String,
      trim: true,
      default: 'OFFICE',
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
        title: { type: String, trim: true, default: 'Supporting Proof' },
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
  { timestamps: true }
);

const FeeApprovalRequest = mongoose.model('FeeApprovalRequest', feeApprovalRequestSchema);

module.exports = {
  FeeApprovalRequest,
  FEE_APPROVAL_TYPES,
  FEE_APPROVAL_STATUSES,
  HIGHER_AUTHORITY_FEE_ROLES,
};
