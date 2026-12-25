const mongoose = require('mongoose');

const ADMISSION_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'DOCUMENT_VERIFICATION',
  'APPROVED',
  'REJECTED',
  'WAITLISTED',
];

const GENDERS = ['Male', 'Female', 'Other'];

const DOCUMENT_TYPES = [
  'BIRTH_CERTIFICATE',
  'AADHAAR_CARD',
  'TRANSFER_CERTIFICATE',
  'PREVIOUS_MARKSHEET',
  'PASSPORT_PHOTO',
  'CASTE_CERTIFICATE',
  'OTHER',
];

const documentSchema = new mongoose.Schema({
  docType: {
    type: String,
    enum: DOCUMENT_TYPES,
    default: 'OTHER',
    required: true,
  },
  docName: {
    type: String,
    required: true,
    trim: true,
  },
  docUrl: {
    type: String,
    required: true,
    trim: true,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
  verified: {
    type: Boolean,
    default: false,
  },
});

const admissionSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    applicationNumber: {
      type: String,
      required: [true, 'Application number is required'],
      trim: true,
      uppercase: true,
      unique: true,
      index: true,
    },
    studentName: {
      type: String,
      required: [true, 'Student full name is required'],
      trim: true,
      index: true,
    },
    dob: {
      type: Date,
      required: [true, 'Date of birth is required'],
    },
    gender: {
      type: String,
      enum: {
        values: GENDERS,
        message: '{VALUE} is not a valid gender',
      },
      required: [true, 'Gender is required'],
    },
    applyingClass: {
      type: String,
      required: [true, 'Class applying for is required'],
      trim: true,
      index: true,
    },
    academicYear: {
      type: String,
      default: '2025-2026',
      trim: true,
      index: true,
    },
    parentName: {
      type: String,
      required: [true, 'Parent/Guardian full name is required'],
      trim: true,
    },
    parentRelationship: {
      type: String,
      trim: true,
      default: '',
    },
    declarationAccepted: {
      type: Boolean,
      default: false,
    },
    phone: {
      type: String,
      required: [true, 'Contact mobile number is required'],
      trim: true,
      index: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    prevSchool: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    bloodGroup: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ADMISSION_STATUSES,
        message: '{VALUE} is not a valid admission status',
      },
      default: 'SUBMITTED',
      index: true,
    },
    documents: [documentSchema],
    requestedDocuments: [
      {
        type: String,
        trim: true,
      },
    ],
    reviewerRemarks: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    approvedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    enrolledStudent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
    },
    admissionSource: {
      type: String,
      enum: ['ONLINE', 'OFFLINE_WALKIN', 'REFERRAL', 'TRANSFER_IN'],
      default: 'ONLINE',
      index: true,
    },
    quotaCategory: {
      type: String,
      enum: ['GENERAL', 'RTE_25'],
      default: 'GENERAL',
      index: true,
    },
    documentVerification: {
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      verifiedAt: { type: Date },
      remarks: { type: String, default: '' },
      allVerified: { type: Boolean, default: false },
    },
    eligibilityReview: {
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      decision: {
        type: String,
        enum: ['PENDING', 'ELIGIBLE', 'INELIGIBLE', 'CONDITIONAL'],
        default: 'PENDING',
      },
      reviewedAt: { type: Date },
      notes: { type: String, default: '' },
    },
    assessment: {
      assessmentType: { type: String, trim: true, default: '' },
      scheduledDate: { type: String, trim: true, default: '' },
      scheduledTime: { type: String, trim: true, default: '' },
      venue: { type: String, trim: true, default: '' },
      assignedEvaluatorName: { type: String, trim: true, default: '' },
      assignedEvaluatorTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher' },
      assignedEvaluatorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      instructions: { type: String, trim: true, default: '' },
      status: {
        type: String,
        enum: ['NOT_SCHEDULED', 'SCHEDULED', 'COMPLETED', 'RE_EXAM_REQUESTED'],
        default: 'NOT_SCHEDULED',
      },
      marksObtained: { type: Number, min: 0 },
      maxMarks: { type: Number, min: 1, default: 100 },
      percentage: { type: Number, min: 0, max: 100 },
      gradeOrResult: { type: String, trim: true, default: '' },
      evaluatorRemarks: { type: String, trim: true, default: '' },
      attemptCount: { type: Number, default: 0 },
      scheduledAt: { type: Date },
      scheduledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      evaluatedAt: { type: Date },
      evaluatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      history: [
        {
          attempt: Number,
          assessmentType: String,
          scheduledDate: String,
          scheduledTime: String,
          venue: String,
          assignedEvaluatorName: String,
          marksObtained: Number,
          maxMarks: Number,
          evaluatorRemarks: String,
          status: String,
          updatedAt: { type: Date, default: Date.now },
        },
      ],
    },
    decisionRecord: {
      status: { type: String, default: 'SUBMITTED' },
      decisionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      decisionDate: { type: Date },
      remarks: { type: String, default: '' },
      communicationSent: {
        channel: { type: String, default: 'SMS & Email' },
        sentAt: { type: Date },
        status: { type: String, default: 'DELIVERED' },
      },
    },
    portalActivation: {
      studentAccount: {
        isEligible: { type: Boolean, default: true },
        isActivated: { type: Boolean, default: false },
        username: { type: String, trim: true },
        activationCode: { type: String, trim: true },
        activatedAt: { type: Date },
      },
      guardianAccount: {
        isEligible: { type: Boolean, default: true },
        isActivated: { type: Boolean, default: false },
        username: { type: String, trim: true },
        activationCode: { type: String, trim: true },
        activatedAt: { type: Date },
      },
    },
  },
  {
    timestamps: true,
  }
);

// Shard Key: { schoolId: 1, academicYear: 1, applicationNumber: 1 }
admissionSchema.index({ schoolId: 1, academicYear: 1, applicationNumber: 1 }, { unique: true });
admissionSchema.index({ schoolId: 1, academicYear: 1, status: 1, applyingClass: 1 });
admissionSchema.index({ applicationNumber: 1, phone: 1 });

const Admission = mongoose.model('Admission', admissionSchema);

module.exports = {
  Admission,
  ADMISSION_STATUSES,
  GENDERS,
  DOCUMENT_TYPES,
};
