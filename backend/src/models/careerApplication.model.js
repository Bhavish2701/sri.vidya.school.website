const mongoose = require('mongoose');

const careerApplicationSchema = new mongoose.Schema(
  {
    applicationRef: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    applicantName: {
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
      required: true,
      trim: true,
      lowercase: true,
    },
    position: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    qualification: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    teachingExperience: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    subjects: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    resumeFile: {
      fileName: { type: String, trim: true, default: '' },
      mimeType: { type: String, trim: true, default: '' },
      sizeBytes: { type: Number, default: 0 },
      dataUrl: { type: String, default: '' },
    },
    coverLetter: {
      type: String,
      trim: true,
      maxlength: 2500,
      default: '',
    },
    declarationAccepted: {
      type: Boolean,
      required: true,
    },
    status: {
      type: String,
      enum: ['RECEIVED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'CLOSED'],
      default: 'RECEIVED',
    },
  },
  { timestamps: true }
);

const CareerApplication =
  mongoose.models.CareerApplication ||
  mongoose.model('CareerApplication', careerApplicationSchema);

module.exports = { CareerApplication };
