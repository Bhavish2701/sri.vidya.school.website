const mongoose = require('mongoose');

const DEFAULT_PERIOD_TIMINGS = [
  { periodNumber: 1, periodName: 'Period 1', startTime: '08:45', endTime: '09:30', isBreak: false, breakType: 'NONE' },
  { periodNumber: 2, periodName: 'Period 2', startTime: '09:30', endTime: '10:15', isBreak: false, breakType: 'NONE' },
  { periodNumber: 3, periodName: 'Morning Break', startTime: '10:15', endTime: '10:30', isBreak: true, breakType: 'SHORT_BREAK' },
  { periodNumber: 4, periodName: 'Period 3', startTime: '10:30', endTime: '11:15', isBreak: false, breakType: 'NONE' },
  { periodNumber: 5, periodName: 'Period 4', startTime: '11:15', endTime: '12:00', isBreak: false, breakType: 'NONE' },
  { periodNumber: 6, periodName: 'Lunch Break', startTime: '12:00', endTime: '12:45', isBreak: true, breakType: 'LUNCH' },
  { periodNumber: 7, periodName: 'Period 5', startTime: '12:45', endTime: '13:30', isBreak: false, breakType: 'NONE' },
  { periodNumber: 8, periodName: 'Period 6', startTime: '13:30', endTime: '14:15', isBreak: false, breakType: 'NONE' },
  { periodNumber: 9, periodName: 'Period 7', startTime: '14:15', endTime: '15:00', isBreak: false, breakType: 'NONE' },
  { periodNumber: 10, periodName: 'Period 8', startTime: '15:00', endTime: '15:45', isBreak: false, breakType: 'NONE' },
];

const periodTimingSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      default: 'SRIVIDYA-EM-01',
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
    wing: {
      type: String,
      enum: ['ALL', 'Pre-Primary', 'Primary Wing', 'High School'],
      default: 'ALL',
      index: true,
    },
    periodNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    periodName: {
      type: String,
      required: true,
      trim: true,
    },
    startTime: {
      type: String,
      required: true,
      trim: true,
    },
    endTime: {
      type: String,
      required: true,
      trim: true,
    },
    startMinutes: {
      type: Number,
      required: true,
    },
    endMinutes: {
      type: Number,
      required: true,
    },
    isBreak: {
      type: Boolean,
      default: false,
    },
    breakType: {
      type: String,
      enum: ['NONE', 'SHORT_BREAK', 'LUNCH'],
      default: 'NONE',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

periodTimingSchema.index(
  { schoolId: 1, academicYear: 1, wing: 1, periodNumber: 1 },
  { unique: true }
);

const PeriodTiming = mongoose.model('PeriodTiming', periodTimingSchema);

module.exports = {
  PeriodTiming,
  DEFAULT_PERIOD_TIMINGS,
};
