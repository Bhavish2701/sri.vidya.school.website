const mongoose = require('mongoose');

const REPORT_TYPES = [
  'STUDENTS',
  'ATTENDANCE',
  'EXAMINATIONS',
  'FEES',
  'FACULTY',
  'ADMISSIONS',
  'LEAVES',
  'TRANSPORT',
  'ADMINISTRATIVE',
];

const EXPORT_FORMATS = ['CSV', 'EXCEL', 'PDF', 'PRINT'];

const reportExportPolicySchema = new mongoose.Schema(
  {
    reportType: {
      type: String,
      enum: REPORT_TYPES,
      required: true,
      unique: true,
      index: true,
    },
    allowedRoles: {
      type: [String],
      default: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN'],
    },
    allowedFormats: {
      type: [String],
      default: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
    },
    authorizedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    requireExplicitAuthForFinancial: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

const ReportExportPolicy = mongoose.model('ReportExportPolicy', reportExportPolicySchema);

module.exports = {
  ReportExportPolicy,
  REPORT_TYPES,
  EXPORT_FORMATS,
};
