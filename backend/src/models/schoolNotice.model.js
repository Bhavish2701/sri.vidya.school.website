const mongoose = require('mongoose');

const NOTICE_CATEGORIES = ['NOTICE', 'CIRCULAR', 'ANNOUNCEMENT', 'EXAM_ALERT', 'EVENT_CIRCULAR'];
const PUBLICATION_STATUSES = ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'];
const TARGET_AUDIENCES = ['ALL', 'PARENTS', 'TEACHERS', 'STUDENTS', 'STAFF'];

const attachmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    fileName: { type: String, trim: true, default: '' },
    fileUrl: { type: String, trim: true, default: '' },
    fileSize: { type: String, trim: true, default: '' },
    mimeType: { type: String, trim: true, default: 'application/pdf' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const readReceiptSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fullName: { type: String, trim: true, default: '' },
    role: { type: String, trim: true, default: '' },
    readAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const schoolNoticeSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    referenceNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    category: {
      type: String,
      enum: NOTICE_CATEGORIES,
      default: 'NOTICE',
      index: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    priority: {
      type: String,
      enum: ['NORMAL', 'IMPORTANT', 'URGENT'],
      default: 'NORMAL',
    },
    targetAudiences: [
      {
        type: String,
        enum: TARGET_AUDIENCES,
      },
    ],
    targetClasses: [
      {
        type: String,
        trim: true,
      },
    ],
    targetAllClasses: {
      type: Boolean,
      default: true,
    },
    publicationStatus: {
      type: String,
      enum: PUBLICATION_STATUSES,
      default: 'PUBLISHED',
      index: true,
    },
    scheduledAt: {
      type: Date,
      default: null,
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    attachments: [attachmentSchema],
    totalTargetedRecipients: {
      type: Number,
      default: 0,
      min: 0,
    },
    readBy: [readReceiptSchema],
    createdByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdByName: { type: String, trim: true, default: '' },
    createdByRole: { type: String, trim: true, default: '' },
    publishedByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

schoolNoticeSchema.index({ publicationStatus: 1, scheduledAt: 1, createdAt: -1 });

const SchoolNotice = mongoose.model('SchoolNotice', schoolNoticeSchema);

module.exports = {
  SchoolNotice,
  NOTICE_CATEGORIES,
  PUBLICATION_STATUSES,
  TARGET_AUDIENCES,
};
