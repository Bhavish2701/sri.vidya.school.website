const mongoose = require('mongoose');

const STAFF_ATTENDANCE_STATUS = ['PRESENT', 'ABSENT', 'LEAVE', 'LATE', 'HALF_DAY'];

const STAFF_AUTHORIZED_EDITOR_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
];

const staffAttendanceSchema = new mongoose.Schema(
  {
    schoolId: {
      type: String,
      required: true,
      default: () => process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
      trim: true,
      uppercase: true,
      index: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      required: [true, 'Employee / Teacher reference is required'],
      index: true,
    },
    employeeId: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      index: true,
    },
    department: {
      type: String,
      trim: true,
      default: 'General',
    },
    designation: {
      type: String,
      trim: true,
      default: 'Teacher',
    },
    date: {
      type: Date,
      required: [true, 'Attendance date is required'],
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: STAFF_ATTENDANCE_STATUS,
        message: '{VALUE} is not a valid staff attendance status',
      },
      default: 'PRESENT',
      index: true,
    },
    checkInTime: {
      type: String,
      trim: true,
      default: '',
    },
    checkOutTime: {
      type: String,
      trim: true,
      default: '',
    },
    isLate: {
      type: Boolean,
      default: false,
      index: true,
    },
    lateMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    correctionHistory: [
      {
        previousStatus: String,
        newStatus: String,
        previousCheckInTime: String,
        newCheckInTime: String,
        reason: String,
        correctedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        correctedByName: String,
        correctedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

staffAttendanceSchema.index({ schoolId: 1, teacher: 1, date: 1 }, { unique: true });
staffAttendanceSchema.index({ schoolId: 1, date: -1, status: 1 });
staffAttendanceSchema.index({ schoolId: 1, date: -1, isLate: 1 });

const StaffAttendance = mongoose.model('StaffAttendance', staffAttendanceSchema);

module.exports = {
  StaffAttendance,
  STAFF_ATTENDANCE_STATUS,
  STAFF_AUTHORIZED_EDITOR_ROLES,
};
