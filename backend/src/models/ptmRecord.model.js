const mongoose = require('mongoose');

const PTM_ATTENDANCE_STATUSES = ['Attended', 'Absent', 'Rescheduled'];

const ptmRecordSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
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
    academicYear: {
      type: String,
      default: '2026-2027',
      trim: true,
      index: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
    },
    teacherName: {
      type: String,
      required: [true, 'Teacher name is required'],
      trim: true,
    },
    meetingTitle: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
    },
    date: {
      type: Date,
      default: Date.now,
      index: true,
    },
    guardianName: {
      type: String,
      required: [true, 'Guardian name is required'],
      trim: true,
    },
    focusNotes: {
      type: String,
      trim: true,
      default: '',
    },
    guardianFeedback: {
      type: String,
      trim: true,
      default: '',
    },
    attendanceStatus: {
      type: String,
      enum: PTM_ATTENDANCE_STATUSES,
      default: 'Attended',
    },
    referenceCode: {
      type: String,
      trim: true,
      default: () => `PTM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

ptmRecordSchema.index({ student: 1, date: -1 });

const PtmRecord = mongoose.model('PtmRecord', ptmRecordSchema);

module.exports = {
  PtmRecord,
  PTM_ATTENDANCE_STATUSES,
};
