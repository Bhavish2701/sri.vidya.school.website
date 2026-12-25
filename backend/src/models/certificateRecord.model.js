const mongoose = require('mongoose');

const CERTIFICATE_TYPES = ['BONAFIDE', 'STUDY', 'MERIT', 'CONDUCT', 'TRANSFER'];
const CERTIFICATE_STATUSES = ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION', 'APPROVED', 'ISSUED', 'REJECTED', 'REVOKED'];

const certificateRecordSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    requestId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    certificateNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      index: true,
    },
    certificateType: {
      type: String,
      enum: CERTIFICATE_TYPES,
      required: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    admissionNo: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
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
    },
    section: {
      type: String,
      trim: true,
      default: '',
    },
    academicYear: {
      type: String,
      trim: true,
      default: '2026-2027',
    },
    purpose: {
      type: String,
      trim: true,
      default: '',
    },
    meritTitle: {
      type: String,
      trim: true,
      default: '',
    },
    meritCategory: {
      type: String,
      trim: true,
      default: '',
    },
    achievementDate: {
      type: String,
      trim: true,
      default: '',
    },
    conductRemarks: {
      type: String,
      trim: true,
      default: 'Good & Satisfactory',
    },
    status: {
      type: String,
      enum: CERTIFICATE_STATUSES,
      default: 'PENDING_APPROVAL',
      index: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    requestedByName: {
      type: String,
      trim: true,
      default: '',
    },
    requestedByRole: {
      type: String,
      trim: true,
      default: '',
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    approvedByName: {
      type: String,
      trim: true,
      default: '',
    },
    approvedAt: {
      type: Date,
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    issuedByName: {
      type: String,
      trim: true,
      default: '',
    },
    issuedByRole: {
      type: String,
      trim: true,
      default: '',
    },
    issuedAt: {
      type: Date,
    },
    digitalSignatureHash: {
      type: String,
      trim: true,
      default: '',
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    revokedReason: {
      type: String,
      trim: true,
      default: '',
    },
    revokedBy: {
      type: String,
      trim: true,
      default: '',
    },
    revokedAt: {
      type: Date,
    },
    linkedExitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentExit',
    },
    supportingDocuments: [
      {
        title: { type: String, trim: true, default: 'Document' },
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

certificateRecordSchema.index({ schoolId: 1, certificateType: 1, status: 1, createdAt: -1 });
certificateRecordSchema.index({ schoolId: 1, student: 1, certificateType: 1 });

const CertificateRecord = mongoose.model('CertificateRecord', certificateRecordSchema);

module.exports = {
  CertificateRecord,
  CERTIFICATE_TYPES,
  CERTIFICATE_STATUSES,
};
