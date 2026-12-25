const mongoose = require('mongoose');

const EVENT_CATEGORIES = [
  'Academic',
  'Cultural',
  'Sports',
  'Holiday',
  'PTM',
  'Examination',
  'Administrative',
  'Science & STEM',
  'Community',
  'Other',
];

const EVENT_STATUSES = ['PROPOSED', 'UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED', 'REJECTED'];
const PARTICIPATION_STATUSES = ['REGISTERED', 'PARTICIPATED', 'AWARDED', 'ABSENT'];

const participantSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
    admissionNo: { type: String, trim: true, uppercase: true, default: '' },
    studentName: { type: String, required: true, trim: true },
    class: { type: String, trim: true, default: '' },
    section: { type: String, trim: true, uppercase: true, default: '' },
    roleOrActivity: { type: String, trim: true, default: 'Participant' },
    house: { type: String, trim: true, default: '' },
    attendanceStatus: {
      type: String,
      enum: PARTICIPATION_STATUSES,
      default: 'REGISTERED',
    },
    awardOrNotes: { type: String, trim: true, default: '' },
    remarks: { type: String, trim: true, default: '' },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const eventAnnouncementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    targetRole: {
      type: String,
      enum: ['ALL', 'STUDENT', 'PARENT', 'TEACHER'],
      default: 'ALL',
    },
    sentAt: { type: Date, default: Date.now },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sentByName: { type: String, trim: true, default: 'Administration' },
    notificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Notification', default: null },
  },
  { _id: true }
);

const schoolEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      unique: true,
      index: true,
      default: () => `EVT-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      default: 'Academic',
    },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date },
    startTime: { type: String, trim: true, default: '' },
    endTime: { type: String, trim: true, default: '' },
    venue: { type: String, trim: true, default: 'Main Campus Auditorium' },
    venueDetails: { type: String, trim: true, default: '' },
    organizer: { type: String, trim: true, default: 'School Management' },
    targetAudience: { type: String, trim: true, default: 'All Students & Staff' },
    description: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: 'UPCOMING',
      index: true,
    },
    academicYear: { type: String, default: '2026-2027', index: true },
    participants: { type: [participantSchema], default: [] },
    announcements: { type: [eventAnnouncementSchema], default: [] },
    highlightsSummary: { type: String, trim: true, default: '' },
    completedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    proposedByName: { type: String, trim: true, default: '' },
    proposalNotes: { type: String, trim: true, default: '' },
    reviewedByName: { type: String, trim: true, default: '' },
    reviewedAt: { type: Date, default: null },
    reviewRemarks: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

const SchoolEvent = mongoose.model('SchoolEvent', schoolEventSchema);
module.exports = {
  SchoolEvent,
  EVENT_CATEGORIES,
  EVENT_STATUSES,
  PARTICIPATION_STATUSES,
};

