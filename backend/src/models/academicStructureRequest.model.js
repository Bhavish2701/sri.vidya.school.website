const mongoose = require('mongoose');

const STRUCTURE_REQUEST_TYPES = [
  'NEW_SECTION',
  'SECTION_CAPACITY_CHANGE',
  'DEACTIVATE_SECTION',
  'ACTIVATE_SECTION',
  'MERGE_SECTIONS',
  'ADD_GRADE',
  'CLASS_TEACHER_CHANGE',
];

const STRUCTURE_REQUEST_STATUSES = [
  'PENDING_APPROVAL',
  'FORWARDED_TO_PRINCIPAL',
  'RETURNED_FOR_CORRECTION',
  'APPROVED',
  'REJECTED',
];

const academicStructureRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
      default: () => `ASR-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    },
    requestType: {
      type: String,
      enum: STRUCTURE_REQUEST_TYPES,
      required: true,
      index: true,
    },
    className: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    section: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'A',
    },
    academicYear: {
      type: String,
      trim: true,
      default: '2026-2027',
    },
    targetClassSection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassSection',
      default: null,
    },
    requestedChanges: {
      capacity: { type: Number, min: 1, max: 50, default: null },
      roomNumber: { type: String, trim: true, default: '' },
      status: { type: String, enum: ['ACTIVE', 'INACTIVE', ''], default: '' },
      classTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', default: null },
      classTeacherName: { type: String, trim: true, default: '' },
      mergeIntoSection: { type: String, trim: true, uppercase: true, default: '' },
    },
    reason: {
      type: String,
      required: [true, 'Justification reason is required for academic structure changes'],
      trim: true,
    },
    status: {
      type: String,
      enum: STRUCTURE_REQUEST_STATUSES,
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
      default: '',
    },
    requestedByRole: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedByName: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedByRole: {
      type: String,
      trim: true,
      default: '',
    },
    reviewRemarks: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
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

const AcademicStructureRequest = mongoose.model(
  'AcademicStructureRequest',
  academicStructureRequestSchema
);

module.exports = {
  AcademicStructureRequest,
  STRUCTURE_REQUEST_TYPES,
  STRUCTURE_REQUEST_STATUSES,
};
