const mongoose = require('mongoose');

const DOC_STATUS_VALUES = [
  'Verified',
  'Pending Verification',
  'Rejected or Invalid',
  'Replacement Requested',
  'Not Applicable',
];

const docVersionSchema = new mongoose.Schema(
  {
    version: { type: String, required: true, default: 'v1.0' },
    fileName: { type: String, trim: true, default: '' },
    fileSize: { type: String, trim: true, default: '' },
    fileUrl: { type: String, trim: true, default: '' },
    docSource: { type: String, trim: true, default: 'Uploaded Online' },
    uploadedBy: { type: String, trim: true, default: '' },
    uploadedAt: { type: Date, default: Date.now },
    status: { type: String, enum: DOC_STATUS_VALUES, default: 'Pending Verification' },
    actionBy: { type: String, trim: true, default: '' },
    actionReason: { type: String, trim: true, default: '' },
    actionDate: { type: Date },
  },
  { _id: false }
);

const studentDocumentSchema = new mongoose.Schema(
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
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student reference is required'],
      index: true,
    },
    admissionNo: {
      type: String,
      trim: true,
      uppercase: true,
      index: true,
    },
    studentName: {
      type: String,
      trim: true,
      default: '',
    },
    class: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    section: {
      type: String,
      trim: true,
      default: 'A',
    },
    category: {
      type: String,
      trim: true,
      default: 'Identification',
      index: true,
    },
    docType: {
      type: String,
      required: [true, 'Document type is required'],
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
    },
    docNumber: {
      type: String,
      trim: true,
      default: '',
    },
    fileName: {
      type: String,
      trim: true,
      default: '',
    },
    fileSize: {
      type: String,
      trim: true,
      default: '',
    },
    mimeType: {
      type: String,
      trim: true,
      default: 'application/pdf',
    },
    fileUrl: {
      type: String,
      trim: true,
      default: '',
    },
    docSource: {
      type: String,
      trim: true,
      default: 'Uploaded Online',
    },
    uploadedBy: {
      type: String,
      trim: true,
      default: 'Office Staff',
    },
    uploadedByUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      enum: DOC_STATUS_VALUES,
      default: 'Pending Verification',
      index: true,
    },
    verifiedBy: {
      type: String,
      trim: true,
      default: 'Awaiting Review',
    },
    verifiedByUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verificationDate: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    versions: [docVersionSchema],
  },
  {
    timestamps: true,
  }
);

// Shard Key: { schoolId: 1, academicYear: 1, student: 1 }
studentDocumentSchema.index({ schoolId: 1, academicYear: 1, student: 1, docType: 1 });
studentDocumentSchema.index({ schoolId: 1, academicYear: 1, class: 1, status: 1 });
studentDocumentSchema.index({ schoolId: 1, admissionNo: 1, docType: 1 });

const StudentDocument = mongoose.model('StudentDocument', studentDocumentSchema);

module.exports = {
  StudentDocument,
  DOC_STATUS_VALUES,
};
