const mongoose = require('mongoose');

const STATUS_VALUES = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'ALUMNI', 'TRANSFERRED', 'WITHDRAWN', 'ARCHIVED'];
const GENDER_VALUES = ['male', 'female', 'other'];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const FEE_STATUSES = ['Paid', 'Partial', 'Pending'];
const VALID_CLASSES = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

const ROMAN_TO_NUMERIC_CLASS = {
  I: '1',
  II: '2',
  III: '3',
  IV: '4',
  V: '5',
  VI: '6',
  VII: '7',
  VIII: '8',
  IX: '9',
  X: '10',
  XI: '11',
  XII: '12',
};

function normalizeClassName(val) {
  if (val === null || val === undefined) return val;
  let cleaned = String(val).trim().replace(/^(class|grade|std)\.?\s*/i, '').trim();
  if (!cleaned) return cleaned;
  const upper = cleaned.toUpperCase();
  if (ROMAN_TO_NUMERIC_CLASS[upper]) return ROMAN_TO_NUMERIC_CLASS[upper];
  if (upper === 'NURSERY' || upper === 'PP' || upper === 'PRE-PRIMARY') return 'Nursery';
  if (upper === 'LKG' || upper === 'UKG') return upper;
  if (/^\d+$/.test(cleaned)) {
    const num = parseInt(cleaned, 10);
    if (num >= 1 && num <= 12) return String(num);
  }
  return cleaned;
}

function normalizeSectionName(val) {
  if (val === null || val === undefined) return val;
  const cleaned = String(val).trim().replace(/^(sec|section)\.?\s*/i, '').trim().toUpperCase();
  return cleaned;
}

const studentSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    admissionNo: {
      type: String,
      required: [true, 'Admission number is required'],
      trim: true,
      uppercase: true,
      index: true,
    },
    studentId: {
      type: String,
      trim: true,
      uppercase: true,
      index: true,
    },
    applicationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Student full name is required'],
      trim: true,
      index: true,
    },
    gender: {
      type: String,
      enum: {
        values: GENDER_VALUES,
        message: '{VALUE} is not a valid gender',
      },
      required: [true, 'Gender is required'],
    },
    class: {
      type: String,
      required: [true, 'Class is required'],
      trim: true,
      set: normalizeClassName,
      enum: {
        values: VALID_CLASSES,
        message: '{VALUE} is not a valid class (use 1-12 or Nursery/LKG/UKG)',
      },
      index: true,
    },
    section: {
      type: String,
      required: [true, 'Section is required'],
      trim: true,
      set: normalizeSectionName,
      match: [/^[A-Z]$/, 'Section must be a single alphabetical letter (A-Z)'],
      default: 'A',
      index: true,
    },
    rollNo: {
      type: String,
      trim: true,
      index: true,
    },
    academicYear: {
      type: String,
      default: '2026-2027',
      trim: true,
    },
    admissionAcademicYear: {
      type: String,
      trim: true,
      default: '',
    },
    admissionClass: {
      type: String,
      trim: true,
      set: normalizeClassName,
      default: '',
    },
    enrolmentHistory: [
      {
        academicYear: { type: String, required: true, trim: true },
        class: { type: String, required: true, trim: true, set: normalizeClassName },
        section: { type: String, required: true, trim: true, set: normalizeSectionName, default: 'A' },
        classTeacher: { type: String, trim: true, default: '' },
        attendancePercentage: { type: Number, default: null },
        finalStanding: { type: String, trim: true, default: 'Current Active' },
        clearance: { type: String, trim: true, default: 'Pending' },
        isCurrent: { type: Boolean, default: false },
      },
    ],
    status: {
      type: String,
      enum: {
        values: STATUS_VALUES,
        message: '{VALUE} is not a valid student status',
      },
      default: 'ACTIVE',
      index: true,
    },
    tcNumber: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    effectiveWithdrawalDate: {
      type: String,
      trim: true,
      default: '',
    },
    withdrawalReason: {
      type: String,
      trim: true,
      default: '',
    },
    dob: {
      type: String,
      trim: true,
    },
    bloodGroup: {
      type: String,
      enum: {
        values: BLOOD_GROUPS,
        message: '{VALUE} is not a valid blood group',
      },
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    motherTongue: {
      type: String,
      trim: true,
      default: '',
    },
    nationality: {
      type: String,
      trim: true,
      default: 'Indian',
    },
    admissionCategory: {
      type: String,
      trim: true,
      default: 'General Merit',
    },
    feeCategory: {
      type: String,
      trim: true,
      default: 'Standard Board Fee',
    },
    previousSchool: {
      type: String,
      trim: true,
      default: '',
    },
    supportInfo: {
      type: String,
      trim: true,
      default: '',
    },
    admissionDate: {
      type: String,
      trim: true,
      default: '',
    },
    parentName: {
      type: String,
      trim: true,
      default: '',
    },
    parentPhone: {
      type: String,
      trim: true,
      default: '',
    },
    parentUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    attendancePercentage: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    gpa: {
      type: Number,
      default: null,
      min: 0,
      max: 10,
    },
    feeStatus: {
      type: String,
      enum: {
        values: FEE_STATUSES,
        message: '{VALUE} is not a valid fee status',
      },
      default: 'Pending',
      index: true,
    },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      relation: { type: String, trim: true, default: 'Parent' },
      phone: { type: String, trim: true, default: '' },
    },
    guardianDetails: {
      name: { type: String, trim: true, default: '' },
      relation: { type: String, trim: true, default: 'Parent' },
      phone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, lowercase: true, default: '' },
      isVerified: { type: Boolean, default: true },
      verifiedAt: { type: Date, default: Date.now },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    studentPortalAccess: {
      isEligible: { type: Boolean, default: true },
      isActivated: { type: Boolean, default: false },
      username: { type: String, trim: true, lowercase: true },
      activationToken: { type: String, select: false },
      activatedAt: { type: Date },
    },
    parentPortalAccess: {
      isEligible: { type: Boolean, default: true },
      isActivated: { type: Boolean, default: false },
      primaryPhone: { type: String, trim: true },
      activationToken: { type: String, select: false },
      activatedAt: { type: Date },
    },
    transportDetails: {
      isApplicable: { type: Boolean, default: false },
      assignedRoute: { type: String, default: '' },
      busNumber: { type: String, default: '' },
      pickupStop: { type: String, default: '' },
      pickupTime: { type: String, default: '' },
      dropTime: { type: String, default: '' },
      driverName: { type: String, default: '' },
      driverPhone: { type: String, default: '' },
    },
    libraryDetails: {
      isImplemented: { type: Boolean, default: true },
      libraryCardNo: { type: String, default: '' },
      booksIssued: [
        {
          bookTitle: { type: String, required: true },
          accessionNo: { type: String, required: true },
          issueDate: { type: Date, default: Date.now },
          dueDate: { type: Date },
          returned: { type: Boolean, default: false },
        },
      ],
    },
  },
  {
    timestamps: true,
  }
);

studentSchema.pre('validate', function (next) {
  if (!this.studentId && this.admissionNo) {
    this.studentId = `STU-${this.admissionNo}`;
  }
  next();
});

studentSchema.virtual('classSection').get(function () {
  return `${this.class}-${this.section}`;
});

// Shard Key: { schoolId: 1, admissionNo: 1 }
studentSchema.index({ schoolId: 1, admissionNo: 1 }, { unique: true });
studentSchema.index({ schoolId: 1, academicYear: 1, class: 1, section: 1, status: 1 });
studentSchema.index({ schoolId: 1, parentUser: 1 });
studentSchema.index({ schoolId: 1, user: 1 });
studentSchema.index({ schoolId: 1, feeStatus: 1, academicYear: 1 });

studentSchema.set('toJSON', { virtuals: true });
studentSchema.set('toObject', { virtuals: true });

const Student = mongoose.model('Student', studentSchema);

module.exports = {
  Student,
  STATUS_VALUES,
  GENDER_VALUES,
  BLOOD_GROUPS,
  FEE_STATUSES,
  VALID_CLASSES,
  normalizeClassName,
  normalizeSectionName,
};
