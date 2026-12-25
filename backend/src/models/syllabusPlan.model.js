const mongoose = require('mongoose');
const { normalizeClassName, normalizeSectionName } = require('./student.model');

const CHAPTER_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];

const chapterSchema = new mongoose.Schema(
  {
    chapterNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    title: {
      type: String,
      required: [true, 'Chapter title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    topics: [
      {
        type: String,
        trim: true,
      },
    ],
    plannedPeriods: {
      type: Number,
      default: 8,
      min: 1,
      max: 100,
    },
    completedPeriods: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    targetDate: {
      type: Date,
    },
    completionDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: CHAPTER_STATUSES,
      default: 'NOT_STARTED',
    },
    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: true, timestamps: true }
);

const syllabusDocumentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Syllabus document title is required'],
      trim: true,
    },
    version: {
      type: String,
      trim: true,
      default: 'v1.0',
    },
    fileName: {
      type: String,
      trim: true,
      default: '',
    },
    mimeType: {
      type: String,
      trim: true,
      default: 'application/pdf',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    fileUrl: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { _id: true }
);

const syllabusPlanSchema = new mongoose.Schema(
  {
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject reference is required'],
      index: true,
    },
    subjectCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    subjectName: {
      type: String,
      trim: true,
      default: '',
    },
    className: {
      type: String,
      required: [true, 'Class is required'],
      trim: true,
      set: normalizeClassName,
      index: true,
    },
    section: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'A',
      set: (v) => (String(v || '').trim().toUpperCase() === 'ALL' ? 'ALL' : normalizeSectionName(v || 'A')),
      index: true,
    },
    academicYear: {
      type: String,
      required: [true, 'Academic year is required'],
      trim: true,
      default: '2026-2027',
      index: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      index: true,
    },
    weeklyPeriods: {
      type: Number,
      default: 5,
      min: 1,
      max: 20,
    },
    syllabusVersion: {
      type: String,
      trim: true,
      default: 'v1.0',
    },
    termTargets: {
      fa1: { type: Number, default: 25, min: 0, max: 100 },
      fa2: { type: Number, default: 50, min: 0, max: 100 },
      sa1: { type: Number, default: 75, min: 0, max: 100 },
      annual: { type: Number, default: 100, min: 0, max: 100 },
    },
    chapters: [chapterSchema],
    documents: [syllabusDocumentSchema],
    totalChapters: {
      type: Number,
      default: 0,
    },
    completedChapters: {
      type: Number,
      default: 0,
    },
    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    manualCompletionPercentage: {
      type: Number,
      min: 0,
      max: 100,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
    },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    lastPunchedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

syllabusPlanSchema.index(
  { subject: 1, className: 1, section: 1, academicYear: 1 },
  { unique: true }
);

syllabusPlanSchema.pre('save', function (next) {
  const chaps = Array.isArray(this.chapters) ? this.chapters : [];
  for (const ch of chaps) {
    if (ch.status === 'COMPLETED') {
      ch.completionPercentage = 100;
      if (!ch.completionDate) ch.completionDate = new Date();
      if (ch.plannedPeriods && ch.completedPeriods < ch.plannedPeriods) {
        ch.completedPeriods = ch.plannedPeriods;
      }
    } else if (ch.status === 'NOT_STARTED') {
      ch.completionPercentage = 0;
      ch.completionDate = undefined;
    } else {
      const pct = Number(ch.completionPercentage);
      if (!Number.isFinite(pct) || pct <= 0) {
        if (ch.plannedPeriods > 0 && ch.completedPeriods > 0) {
          ch.completionPercentage = Math.min(99, Math.round((ch.completedPeriods / ch.plannedPeriods) * 100));
        } else {
          ch.completionPercentage = 50;
        }
      } else {
        ch.completionPercentage = Math.min(99, Math.max(1, Math.round(pct)));
      }
    }
  }

  this.totalChapters = chaps.length;
  this.completedChapters = chaps.filter((c) => c.status === 'COMPLETED').length;

  if (chaps.length > 0) {
    const sumPct = chaps.reduce((acc, c) => acc + (Number(c.completionPercentage) || 0), 0);
    this.completionPercentage = Math.round(sumPct / chaps.length);
  } else if (this.manualCompletionPercentage !== undefined && this.manualCompletionPercentage !== null) {
    this.completionPercentage = Math.min(100, Math.max(0, Math.round(Number(this.manualCompletionPercentage) || 0)));
  } else {
    this.completionPercentage = 0;
  }

  next();
});

const SyllabusPlan = mongoose.model('SyllabusPlan', syllabusPlanSchema);

module.exports = {
  SyllabusPlan,
  CHAPTER_STATUSES,
};
