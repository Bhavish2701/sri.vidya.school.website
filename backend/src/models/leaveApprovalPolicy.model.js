const mongoose = require('mongoose');

const SENIOR_LEAVE_AUTHORITY_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
];

const leaveApprovalPolicySchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    policyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      default: 'DEFAULT_STAFF_LEAVE_POLICY',
    },
    subAdminCanApproveAll: {
      type: Boolean,
      default: false, // Sub Admins do NOT automatically receive approval rights for every employee
    },
    authorizedSubAdminUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    // Scoped rules for authorized Sub Admins
    allowedDepartments: [
      {
        type: String,
        trim: true,
      },
    ],
    allowedCategories: [
      {
        type: String,
        trim: true,
        uppercase: true,
      },
    ],
    maxDaysSubAdminCanApprove: {
      type: Number,
      default: 2,
      min: 0,
    },
    allowTeachingStaffApproval: {
      type: Boolean,
      default: false,
    },
    allowNonTeachingStaffApproval: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      trim: true,
      default:
        'Senior Signatories (Principal / Vice Principal / Super Admin) hold full approval rights. Sub Admins only approve within explicitly granted scope.',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    updatedByName: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

const LeaveApprovalPolicy = mongoose.model('LeaveApprovalPolicy', leaveApprovalPolicySchema);

module.exports = {
  LeaveApprovalPolicy,
  SENIOR_LEAVE_AUTHORITY_ROLES,
};
