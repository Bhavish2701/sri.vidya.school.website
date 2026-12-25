const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/env');

const ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
  'SUB_ADMIN',
  'ADMIN',
  'OFFICE',
  'TEACHER',
  'STUDENT',
  'PARENT',
];

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [64, 'Username cannot exceed 64 characters'],
      index: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/, 'Please provide a valid email'],
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    role: {
      type: String,
      enum: {
        values: ROLES,
        message: '{VALUE} is not a valid role',
      },
      default: 'STUDENT',
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    alternateEmail: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      default: '',
    },
    state: {
      type: String,
      trim: true,
      default: '',
    },
    pincode: {
      type: String,
      trim: true,
      default: '',
    },
    bloodGroup: {
      type: String,
      trim: true,
      default: '',
    },
    emergencyContact: {
      type: String,
      trim: true,
      default: '',
    },
    emergencyPhone: {
      type: String,
      trim: true,
      default: '',
    },
    qualification: {
      type: String,
      trim: true,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      default: '',
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    employeeId: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      index: true,
    },
    designation: {
      type: String,
      trim: true,
      default: '',
    },
    department: {
      type: String,
      trim: true,
      default: '',
    },
    joiningDate: {
      type: Date,
      default: null,
    },
    responsibilities: {
      type: [String],
      default: [],
    },
    studentProfile: {
      class: { type: String, trim: true },
      section: { type: String, trim: true },
      rollNumber: { type: String, trim: true },
      admissionNo: { type: String, trim: true },
      parentUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    children: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    assignedClasses: [
      {
        class: { type: String, trim: true },
        section: { type: String, trim: true },
        subject: { type: String, trim: true },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    accountStatus: {
      type: String,
      enum: ['Active', 'Suspended', 'Deactivated'],
      default: 'Active',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationOtp: {
      type: String,
      select: false,
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
    },
    hasCompletedOnboarding: {
      type: Boolean,
      default: false,
    },
    refreshToken: {
      type: String,
      select: false,
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    lastLogin: {
      type: Date,
    },
    permissions: {
      canPublishResults: {
        type: Boolean,
        default: false,
      },
      canVerifyMarks: {
        type: Boolean,
        default: true,
      },
    },
    languagePreference: {
      type: String,
      enum: ['en-IN', 'te-IN', 'hi-IN', 'en-US'],
      default: 'en-IN',
    },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
      eventReminders: { type: Boolean, default: true },
      leaveAlerts: { type: Boolean, default: true },
      feeAlerts: { type: Boolean, default: true },
      enquiryAlerts: { type: Boolean, default: true },
      digestFrequency: {
        type: String,
        enum: ['IMMEDIATE', 'DAILY', 'WEEKLY'],
        default: 'IMMEDIATE',
      },
    },
    securitySettings: {
      twoFactorEnabled: { type: Boolean, default: false },
      loginAlerts: { type: Boolean, default: true },
      sessionTimeoutMinutes: { type: Number, default: 240, min: 15, max: 1440 },
      passwordChangedAt: { type: Date, default: null },
    },
    activeSessions: [
      {
        sessionId: { type: String, required: true, trim: true },
        deviceLabel: { type: String, trim: true, default: 'Web Portal Browser' },
        ipAddress: { type: String, trim: true, default: '127.0.0.1' },
        userAgent: { type: String, trim: true, default: '' },
        createdAt: { type: Date, default: Date.now },
        lastActiveAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

userSchema.methods.isLocked = function () {
  return !!(this.lockUntil && new Date(this.lockUntil).getTime() > Date.now());
};

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) {
    throw new Error('Password field not selected for comparison');
  }
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.generateAccessToken = function () {
  return jwt.sign(
    {
      id: this._id,
      username: this.username,
      email: this.email,
      role: this.role,
      fullName: this.fullName,
    },
    config.jwt.secret,
    {
      expiresIn: config.jwt.expire,
    }
  );
};

userSchema.methods.generateRefreshToken = function () {
  return jwt.sign(
    {
      id: this._id,
    },
    config.jwt.refreshSecret,
    {
      expiresIn: config.jwt.refreshExpire,
    }
  );
};

userSchema.methods.createPasswordResetToken = function () {
  const resetToken = crypto.randomBytes(32).toString('hex');

  this.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  this.passwordResetExpires = Date.now() + 15 * 60 * 1000;

  return resetToken;
};

userSchema.methods.createEmailVerificationOtp = function () {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  this.emailVerificationOtp = crypto
    .createHash('sha256')
    .update(otp)
    .digest('hex');
  this.emailVerificationExpires = Date.now() + 15 * 60 * 1000;
  return otp;
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  delete obj.emailVerificationOtp;
  delete obj.emailVerificationExpires;
  delete obj.__v;
  return obj;
};

const User = mongoose.model('User', userSchema);

module.exports = { User, ROLES };
