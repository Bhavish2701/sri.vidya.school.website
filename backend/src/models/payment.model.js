const mongoose = require('mongoose');

const PAYMENT_METHODS = ['UPI', 'CARD', 'NETBANKING', 'BANK_TRANSFER', 'CASH', 'DEMAND_DRAFT', 'CHEQUE', 'POS'];
const PAYMENT_STATUSES = ['CREATED', 'SUCCESS', 'FAILED', 'REFUNDED'];
const PAYMENT_CHANNELS = ['ONLINE_GATEWAY', 'OFFLINE_COUNTER', 'BANK_TRANSFER'];
const VERIFICATION_STATUSES = ['PENDING_VERIFICATION', 'VERIFIED', 'DISPUTED'];

const paymentSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    academicYear: {
      type: String,
      default: '2026-2027',
      trim: true,
      index: true,
    },
    orderId: {
      type: String,
      required: [true, 'Payment Order ID is required'],
      trim: true,
      index: true,
    },
    paymentId: {
      type: String,
      trim: true,
      index: true,
    },
    fee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Fee',
      required: [true, 'Fee reference is required'],
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student reference is required'],
      index: true,
    },
    payer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [1, 'Payment amount must be at least ₹1'],
    },
    currency: {
      type: String,
      default: 'INR',
      trim: true,
    },
    paymentMethod: {
      type: String,
      enum: {
        values: PAYMENT_METHODS,
        message: '{VALUE} is not a valid payment method',
      },
      default: 'UPI',
    },
    paymentChannel: {
      type: String,
      enum: {
        values: PAYMENT_CHANNELS,
        message: '{VALUE} is not a valid payment channel',
      },
      default: 'ONLINE_GATEWAY',
      index: true,
    },
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message: '{VALUE} is not a valid payment status',
      },
      default: 'CREATED',
      index: true,
    },
    signature: {
      type: String,
      trim: true,
    },
    receiptNumber: {
      type: String,
      trim: true,
      index: true,
    },
    verifiedAt: {
      type: Date,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'VERIFIED',
      index: true,
    },
    verifiedByName: {
      type: String,
      trim: true,
      default: '',
    },
    verificationRemarks: {
      type: String,
      trim: true,
      default: '',
    },
    failureReason: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Shard Key: { schoolId: 1, orderId: 1 }
paymentSchema.index({ schoolId: 1, orderId: 1 }, { unique: true });
paymentSchema.index({ schoolId: 1, academicYear: 1, student: 1, status: 1 });
paymentSchema.index({ schoolId: 1, fee: 1, status: 1 });

const Payment = mongoose.model('Payment', paymentSchema);

module.exports = {
  Payment,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PAYMENT_CHANNELS,
  VERIFICATION_STATUSES,
};
