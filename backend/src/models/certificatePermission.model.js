const mongoose = require('mongoose');

const SIGNATORY_AUTHORITY_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
];

const certificatePermissionSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    certificateType: {
      type: String,
      enum: ['BONAFIDE', 'STUDY', 'MERIT', 'CONDUCT', 'TRANSFER'],
      required: true,
    },
    allowedRoles: [
      {
        type: String,
        trim: true,
        uppercase: true,
      },
    ],
    authorizedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    requireHigherApprovalBeforeIssue: {
      type: Boolean,
      default: true,
    },
    allowDirectGenerationBySubAdmin: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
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

certificatePermissionSchema.index({ schoolId: 1, certificateType: 1 }, { unique: true });

const CertificatePermission = mongoose.model('CertificatePermission', certificatePermissionSchema);

module.exports = {
  CertificatePermission,
  SIGNATORY_AUTHORITY_ROLES,
};
