const mongoose = require('mongoose');

const SUBJECT_TYPES = ['CORE', 'ELECTIVE', 'LANGUAGE', 'LAB', 'ACTIVITY'];

const subjectSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Subject code is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
      index: true,
    },
    type: {
      type: String,
      enum: SUBJECT_TYPES,
      default: 'CORE',
      index: true,
    },
    applicableClasses: [
      {
        type: String,
        trim: true,
      },
    ],
    department: {
      type: String,
      trim: true,
      default: 'General',
    },
    weeklyPeriods: {
      type: Number,
      default: 5,
      min: 1,
      max: 20,
    },
    maxMarks: {
      type: Number,
      default: 100,
      min: 10,
      max: 200,
    },
    passingMarks: {
      type: Number,
      default: 35,
      min: 0,
      max: 200,
    },
    textbook: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
    },
  },
  {
    timestamps: true,
  }
);

const Subject = mongoose.model('Subject', subjectSchema);

module.exports = {
  Subject,
  SUBJECT_TYPES,
};
