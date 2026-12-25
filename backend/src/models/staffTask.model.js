const mongoose = require('mongoose');

const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'FORWARDED_TO_PRINCIPAL', 'COMPLETED', 'CANCELLED'];

const responsibilityItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    ownerName: { type: String, trim: true, default: '' },
    isDone: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const taskHistorySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    actorName: { type: String, trim: true, default: '' },
    actorRole: { type: String, trim: true, default: '' },
    actorUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    note: { type: String, trim: true, default: '' },
    previousStatus: { type: String, trim: true, default: '' },
    newStatus: { type: String, trim: true, default: '' },
    progressPercent: { type: Number, default: 0 },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const staffTaskSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    taskCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    category: {
      type: String,
      trim: true,
      default: 'Administration',
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'MEDIUM',
      index: true,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'PENDING',
      index: true,
    },
    progressPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    deadline: {
      type: Date,
      required: true,
      index: true,
    },
    department: { type: String, trim: true, default: 'General Administration' },
    assignedToUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    assignedToName: { type: String, trim: true, default: '' },
    assignedToRole: { type: String, trim: true, default: '' },
    createdByUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdByName: { type: String, trim: true, default: '' },
    createdByRole: { type: String, trim: true, default: '' },
    completedAt: { type: Date, default: null },
    forwardedToPrincipal: { type: Boolean, default: false, index: true },
    forwardedByName: { type: String, trim: true, default: '' },
    forwardedAt: { type: Date, default: null },
    managementRemarks: [
      {
        remark: { type: String, required: true, trim: true },
        authorName: { type: String, trim: true, default: '' },
        authorRole: { type: String, trim: true, default: '' },
        actionType: { type: String, trim: true, default: 'REMARK' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    responsibilities: [responsibilityItemSchema],
    historyLogs: [taskHistorySchema],
  },
  { timestamps: true }
);

staffTaskSchema.index({ status: 1, priority: 1, deadline: 1 });

const StaffTask = mongoose.model('StaffTask', staffTaskSchema);

module.exports = {
  StaffTask,
  TASK_PRIORITIES,
  TASK_STATUSES,
};
