const mongoose = require('mongoose');

const APPOINTMENT_CATEGORIES = [
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'CAMPUS_VISIT',
  'FACULTY_MEETING',
  'ADMISSION_COUNSELING',
];

const appointmentFollowUpSchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    note: { type: String, required: true, trim: true },
    recordedBy: { type: String, trim: true, default: '' },
    recordedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: true, timestamps: true }
);

const appointmentSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: String,
      unique: true,
      index: true,
      default: () => `APT-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    },
    appointmentCategory: {
      type: String,
      enum: APPOINTMENT_CATEGORIES,
      default: 'PRINCIPAL',
      index: true,
    },
    parentName: { type: String, required: true, trim: true },
    parentPhone: { type: String, trim: true, default: '' },
    visitorEmail: { type: String, trim: true, lowercase: true, default: '' },
    studentName: { type: String, trim: true, default: '' },
    admissionNo: { type: String, trim: true, default: '' },
    facultyName: { type: String, required: true, trim: true },
    hostRole: { type: String, trim: true, default: 'Principal', index: true },
    date: { type: Date, required: true, index: true },
    time: { type: String, required: true, trim: true },
    agenda: { type: String, required: true, trim: true },
    numberOfVisitors: { type: Number, default: 1, min: 1 },
    gatePassCode: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION', 'APPROVED', 'CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED'],
      default: 'PENDING_APPROVAL',
      index: true,
    },
    decisionNote: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    scheduledByName: { type: String, trim: true, default: '' },
    academicYear: { type: String, default: '2026-2027' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    followUps: [appointmentFollowUpSchema],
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

const Appointment = mongoose.model('Appointment', appointmentSchema);
module.exports = { Appointment, APPOINTMENT_CATEGORIES };
