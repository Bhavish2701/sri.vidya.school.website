const mongoose = require('mongoose');

const ENQUIRY_CATEGORIES = [
  'General Enquiry',
  'Admission Enquiry',
  'Academic Enquiry',
  'Parent Enquiry',
  'Campus Visit',
  'Career Enquiry',
  'Other',
];

const ENQUIRY_TYPES = [
  'ADMISSION_ENQUIRY',
  'PARENT_ENQUIRY',
  'CAMPUS_VISIT',
  'GENERAL_ENQUIRY',
];

const ENQUIRY_STATUSES = [
  'NEW',
  'IN_REVIEW',
  'FOLLOW_UP_SCHEDULED',
  'RESPONDED',
  'CONVERTED',
  'CLOSED',
];

const enquiryFollowUpSchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    channel: {
      type: String,
      enum: ['CALL', 'EMAIL', 'SMS', 'WHATSAPP', 'CAMPUS_MEETING'],
      default: 'CALL',
    },
    note: { type: String, required: true, trim: true },
    nextFollowUpDate: { type: Date, default: null },
    statusAfter: {
      type: String,
      enum: ENQUIRY_STATUSES,
      default: 'FOLLOW_UP_SCHEDULED',
    },
    recordedBy: { type: String, trim: true, default: '' },
    recordedByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: true, timestamps: true }
);

const contactEnquirySchema = new mongoose.Schema(
  {
    enquiryRef: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    enquiryType: {
      type: String,
      enum: ENQUIRY_TYPES,
      default: 'GENERAL_ENQUIRY',
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      minlength: 8,
      maxlength: 20,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    studentName: {
      type: String,
      trim: true,
      default: '',
    },
    applyingClass: {
      type: String,
      trim: true,
      default: '',
    },
    preferredVisitDate: {
      type: Date,
      default: null,
    },
    preferredVisitTime: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      enum: ENQUIRY_CATEGORIES,
      default: 'General Enquiry',
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    priority: {
      type: String,
      enum: ['NORMAL', 'HIGH', 'URGENT'],
      default: 'NORMAL',
    },
    assignedToName: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ENQUIRY_STATUSES,
      default: 'NEW',
      index: true,
    },
    followUps: [enquiryFollowUpSchema],
  },
  { timestamps: true }
);

const ContactEnquiry =
  mongoose.models.ContactEnquiry ||
  mongoose.model('ContactEnquiry', contactEnquirySchema);

module.exports = {
  ContactEnquiry,
  ENQUIRY_CATEGORIES,
  ENQUIRY_TYPES,
  ENQUIRY_STATUSES,
};
