const mongoose = require('mongoose');

const moduleActionSchema = new mongoose.Schema(
  {
    view: { type: Boolean, default: false },
    create: { type: Boolean, default: false },
    edit: { type: Boolean, default: false },
    delete: { type: Boolean, default: false },
    approve: { type: Boolean, default: false },
    publish: { type: Boolean, default: false },
    export: { type: Boolean, default: false },
    manage: { type: Boolean, default: false },
  },
  { _id: false }
);

const SUB_ADMIN_CATEGORIES = [
  'MANAGEMENT_STAFF',
  'FACULTY_COORDINATOR',
  'OFFICE_STAFF',
  'CUSTOM',
];

const RECORD_SCOPES = [
  'ALL_RECORDS',
  'ASSIGNED_CLASSES',
  'ASSIGNED_DEPARTMENT',
  'OWN_RECORDS',
];

const subAdminPermissionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    subAdminCategory: {
      type: String,
      enum: SUB_ADMIN_CATEGORIES,
      default: 'OFFICE_STAFF',
    },
    recordScope: {
      type: String,
      enum: RECORD_SCOPES,
      default: 'ALL_RECORDS',
    },
    assignedClasses: {
      type: [String],
      default: [],
    },
    assignedDepartments: {
      type: [String],
      default: [],
    },
    modulePermissions: {
      type: Map,
      of: moduleActionSchema,
      default: {},
    },
    platformAdminAccess: {
      type: Boolean,
      default: false,
    },
    delegationStatus: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'REVOKED'],
      default: 'ACTIVE',
      index: true,
    },
    suspendedAt: {
      type: Date,
      default: null,
    },
    suspendedReason: {
      type: String,
      trim: true,
      default: '',
    },
    suspendedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

const SubAdminPermission = mongoose.model('SubAdminPermission', subAdminPermissionSchema);

module.exports = {
  SubAdminPermission,
  SUB_ADMIN_CATEGORIES,
  RECORD_SCOPES,
};
