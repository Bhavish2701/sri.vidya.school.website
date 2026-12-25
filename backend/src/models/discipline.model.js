const mongoose = require('mongoose');

const RECORD_TYPES = ['DISCIPLINE', 'BEHAVIOUR', 'MERIT', 'APPRECIATION'];
const CONFIDENTIALITY_LEVELS = ['STANDARD', 'RESTRICTED', 'CONFIDENTIAL'];
const SENIOR_DISCIPLINE_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
];

const followUpSchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    note: { type: String, required: true, trim: true },
    actionPlanned: { type: String, trim: true, default: '' },
    nextFollowUpDate: { type: Date, default: null },
    statusAfter: {
      type: String,
      enum: ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'ESCALATED'],
      default: 'UNDER_REVIEW',
    },
    recordedBy: { type: String, trim: true, default: '' },
    recordedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recordedByRole: { type: String, trim: true, default: '' },
  },
  { _id: true, timestamps: true }
);

const parentCommunicationSchema = new mongoose.Schema(
  {
    communicatedAt: { type: Date, default: Date.now },
    channel: {
      type: String,
      enum: ['CALL', 'SMS', 'WHATSAPP', 'EMAIL', 'IN_PERSON', 'MEETING'],
      default: 'CALL',
    },
    contactedTo: { type: String, trim: true, default: 'Parent / Guardian' },
    phoneOrEmail: { type: String, trim: true, default: '' },
    summary: { type: String, required: true, trim: true },
    outcome: { type: String, trim: true, default: '' },
    communicatedBy: { type: String, trim: true, default: '' },
    communicatedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    communicatedByRole: { type: String, trim: true, default: '' },
  },
  { _id: true, timestamps: true }
);

const disciplineIncidentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: String,
      unique: true,
      index: true,
      default: () => `DISC-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    },
    recordType: {
      type: String,
      enum: RECORD_TYPES,
      default: 'DISCIPLINE',
      index: true,
    },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null, index: true },
    admissionNo: { type: String, trim: true, uppercase: true, index: true, default: '' },
    studentName: { type: String, required: true, trim: true },
    class: { type: String, required: true, trim: true },
    section: { type: String, default: 'A', trim: true },
    academicYear: { type: String, default: '2026-2027', index: true },
    date: { type: Date, default: Date.now, index: true },
    location: { type: String, trim: true, default: '' },
    category: {
      type: String,
      enum: [
        'Attendance/Punctuality',
        'Uniform/Dress Code',
        'Classroom Conduct',
        'Academic Integrity',
        'Property Damage',
        'Positive Commendation',
        'Academic Excellence',
        'Leadership & Service',
        'Sports & Cultural',
        'Counseling & Wellbeing',
        'Other',
      ],
      default: 'Classroom Conduct',
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'LOW',
    },
    meritPoints: {
      type: Number,
      default: 0,
      min: 0,
    },
    badgeTitle: {
      type: String,
      trim: true,
      default: '',
    },
    description: { type: String, required: true, trim: true },
    actionTaken: { type: String, trim: true, default: '' },
    reportedBy: { type: String, required: true, trim: true },
    reportedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reportedByRole: { type: String, trim: true, default: '' },
    parentNotified: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'ESCALATED'],
      default: 'OPEN',
      index: true,
    },
    resolvedBy: { type: String, trim: true },
    resolvedAt: { type: Date },
    // Explicit confidentiality controls for sensitive records
    isSensitive: { type: Boolean, default: false, index: true },
    confidentialityLevel: {
      type: String,
      enum: CONFIDENTIALITY_LEVELS,
      default: 'STANDARD',
      index: true,
    },
    authorizedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    authorizedRoles: [
      {
        type: String,
        trim: true,
        uppercase: true,
      },
    ],
    followUps: [followUpSchema],
    parentCommunications: [parentCommunicationSchema],
  },
  { timestamps: true }
);

disciplineIncidentSchema.index({ recordType: 1, academicYear: 1, date: -1 });
disciplineIncidentSchema.index({ isSensitive: 1, confidentialityLevel: 1 });

const DisciplineIncident = mongoose.model('DisciplineIncident', disciplineIncidentSchema);

module.exports = {
  DisciplineIncident,
  RECORD_TYPES,
  CONFIDENTIALITY_LEVELS,
  SENIOR_DISCIPLINE_ROLES,
};
