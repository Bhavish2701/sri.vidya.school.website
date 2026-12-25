const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Assignment title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      index: true,
    },
    class: {
      type: String,
      required: [true, 'Class is required'],
      trim: true,
      index: true,
    },
    section: {
      type: String,
      required: [true, 'Section is required'],
      trim: true,
      default: 'A',
      index: true,
    },
    assignedDate: {
      type: Date,
      default: Date.now,
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    totalMarks: {
      type: Number,
      default: 25,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
    },
    teacherName: {
      type: String,
      trim: true,
    },
    attachments: [
      {
        title: { type: String, trim: true },
        fileType: { type: String, default: 'PDF' },
        fileSize: { type: String },
        url: { type: String },
      },
    ],
    submissions: [
      {
        student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
        admissionNo: { type: String, trim: true },
        studentName: { type: String, trim: true },
        content: { type: String, trim: true },
        fileName: { type: String, trim: true },
        fileSize: { type: String, trim: true },
        fileUrl: { type: String, trim: true },
        submittedAt: { type: Date, default: Date.now },
        status: {
          type: String,
          enum: ['Pending', 'Submitted', 'Late', 'Reviewed', 'Returned'],
          default: 'Submitted',
        },
        marksObtained: { type: Number },
        teacherFeedback: { type: String, trim: true },
        reviewedAt: { type: Date },
      },
    ],
    status: {
      type: String,
      enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED'],
      default: 'ACTIVE',
    },
  },
  {
    timestamps: true,
  }
);

const Assignment = mongoose.model('Assignment', assignmentSchema);

module.exports = Assignment;
