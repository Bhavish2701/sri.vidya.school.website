const mongoose = require('mongoose');

const SENIOR_TASK_AUTHORITY_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
];

const taskPolicySchema = new mongoose.Schema(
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
      default: 'DEFAULT_TASK_POLICY',
    },
    allowAllSubAdminsCreate: {
      type: Boolean,
      default: false, // Controlled explicitly by Senior Authorities
    },
    authorizedCreatorUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    allowSubAdminAssignToTeachers: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
      default:
        'Principal / Vice Principal / Super Admin hold full task creation & delegation rights. Sub Admin creation requires explicit grant.',
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

const TaskPolicy = mongoose.model('TaskPolicy', taskPolicySchema);

module.exports = {
  TaskPolicy,
  SENIOR_TASK_AUTHORITY_ROLES,
};
