const mongoose = require('mongoose');

/**
 * Authorized Testing Accounts (No legacy default accounts or passwords permitted).
 * Hierarchy:
 * - Super Admin     -> superadmin@srividyaschools.in    (/platform-admin)
 * - Sub Super Admin -> subsuperadmin@srividyaschools.in (/management)
 * - Sub Admin       -> subadmin@srividyaschools.in      (/management)
 * - Parents         -> parents@srividyaschools.in       (/parent)
 * - Students        -> students@srividyaschools.in      (/student)
 */
const FALLBACK_USERS = [
  {
    _id: new mongoose.Types.ObjectId('650000000000000000000001'),
    username: 'superadmin@srividyaschools.in',
    email: 'superadmin@srividyaschools.in',
    fullName: 'Super Admin (Principal)',
    role: 'SUPER_ADMIN',
    phone: '',
    isActive: true,
    accountStatus: 'Active',
    passwords: ['SuperAdmin@2027'],
  },
  {
    _id: new mongoose.Types.ObjectId('650000000000000000000002'),
    username: 'subsuperadmin@srividyaschools.in',
    email: 'subsuperadmin@srividyaschools.in',
    fullName: 'Sub Super Admin (Vice Principal)',
    role: 'VICE_PRINCIPAL',
    phone: '',
    isActive: true,
    accountStatus: 'Active',
    passwords: ['SubSuperAdmin@2027'],
  },
  {
    _id: new mongoose.Types.ObjectId('650000000000000000000003'),
    username: 'subadmin@srividyaschools.in',
    email: 'subadmin@srividyaschools.in',
    fullName: 'Sub Admin (Management & Staff)',
    role: 'OFFICE',
    phone: '',
    isActive: true,
    accountStatus: 'Active',
    passwords: ['SubAdmin@2027'],
  },
  {
    _id: new mongoose.Types.ObjectId('650000000000000000000004'),
    username: 'parents@srividyaschools.in',
    email: 'parents@srividyaschools.in',
    fullName: 'Parents (Parent Portal)',
    role: 'PARENT',
    phone: '',
    isActive: true,
    accountStatus: 'Active',
    children: [new mongoose.Types.ObjectId('650000000000000000000005')],
    passwords: ['Parents@2027'],
  },
  {
    _id: new mongoose.Types.ObjectId('650000000000000000000005'),
    username: 'students@srividyaschools.in',
    email: 'students@srividyaschools.in',
    fullName: 'Students (Student Portal)',
    role: 'STUDENT',
    phone: '',
    isActive: true,
    accountStatus: 'Active',
    studentProfile: {
      class: '10',
      section: 'A',
      rollNumber: '1001',
      admissionNo: 'SV-STU-2027',
      parentUser: new mongoose.Types.ObjectId('650000000000000000000004'),
    },
    passwords: ['Students@2027'],
  },
];

const getFallbackUser = (rawIdentifier) => {
  if (!rawIdentifier) return null;
  const raw = String(rawIdentifier).trim();
  const str = raw.toLowerCase();

  return (
    FALLBACK_USERS.find(
      (u) =>
        u._id.toString() === raw ||
        u.username.toLowerCase() === str ||
        u.email.toLowerCase() === str
    ) || null
  );
};

const verifyFallbackPassword = (userRecord, candidatePassword) => {
  if (!userRecord || !candidatePassword || !Array.isArray(userRecord.passwords)) {
    return false;
  }
  return userRecord.passwords.includes(String(candidatePassword));
};

const fallbackAttemptStore = new Map();
const fallbackResetStore = new Map();
const authAuditMemoryLog = [];

const getLoginAttemptState = (key) => {
  const norm = String(key || '').trim().toLowerCase();
  const state = fallbackAttemptStore.get(norm) || { failedLoginAttempts: 0, lockUntil: null };
  if (state.lockUntil && Date.now() >= state.lockUntil) {
    fallbackAttemptStore.delete(norm);
    return { failedLoginAttempts: 0, lockUntil: null };
  }
  return state;
};

const recordFailedLoginAttempt = (key, maxAttempts = 5, lockMinutes = 15) => {
  const norm = String(key || '').trim().toLowerCase();
  const curr = getLoginAttemptState(norm);
  const failedLoginAttempts = curr.failedLoginAttempts + 1;
  const lockUntil = failedLoginAttempts >= maxAttempts ? Date.now() + lockMinutes * 60 * 1000 : null;
  const next = { failedLoginAttempts, lockUntil };
  fallbackAttemptStore.set(norm, next);
  return next;
};

const resetLoginAttempts = (key) => {
  if (key) fallbackAttemptStore.delete(String(key).trim().toLowerCase());
};

const saveFallbackResetToken = (tokenHash, userId) => {
  fallbackResetStore.set(tokenHash, {
    userId: String(userId),
    expiresAt: Date.now() + 15 * 60 * 1000,
  });
};

const consumeFallbackResetToken = (tokenHash, newPassword) => {
  const entry = fallbackResetStore.get(tokenHash);
  if (!entry || Date.now() > entry.expiresAt) {
    fallbackResetStore.delete(tokenHash);
    return null;
  }
  const userRecord = FALLBACK_USERS.find((u) => u._id.toString() === entry.userId);
  if (!userRecord) return null;
  userRecord.passwords = [String(newPassword)];
  fallbackResetStore.delete(tokenHash);
  resetLoginAttempts(userRecord.username);
  return userRecord;
};

const recordAuthAudit = (entry) => {
  const doc = { ...entry, timestamp: new Date().toISOString() };
  authAuditMemoryLog.unshift(doc);
  if (authAuditMemoryLog.length > 200) authAuditMemoryLog.length = 200;
  return doc;
};

const getAuthAuditTrail = () => authAuditMemoryLog.slice(0, 50);

const createMockUserDoc = (userRecord) => {
  const { User } = require('../models/user.model');
  const attemptState = getLoginAttemptState(userRecord.username);
  const user = new User({
    _id: userRecord._id,
    username: userRecord.username,
    email: userRecord.email,
    fullName: userRecord.fullName,
    role: userRecord.role,
    phone: userRecord.phone || '',
    isActive: userRecord.isActive !== false,
    accountStatus: userRecord.accountStatus || 'Active',
    failedLoginAttempts: attemptState.failedLoginAttempts,
    lockUntil: attemptState.lockUntil ? new Date(attemptState.lockUntil) : null,
    studentProfile: userRecord.studentProfile || {},
    assignedClasses: userRecord.assignedClasses || [],
    children: userRecord.children || [],
  });

  user.save = async function () {
    return this;
  };

  user.comparePassword = async function (candidatePassword) {
    return verifyFallbackPassword(userRecord, candidatePassword);
  };

  return user;
};

const fallbackOtpStore = new Map();

const saveFallbackOtp = (data) => {
  fallbackOtpStore.set(data.preAuthToken, {
    ...data,
    attempts: 0,
    maxAttempts: 3,
    createdAt: new Date(),
    lastSentAt: new Date(),
  });
  setTimeout(() => {
    fallbackOtpStore.delete(data.preAuthToken);
  }, 10 * 60 * 1000);
};

const getFallbackOtp = (preAuthToken) => {
  if (!preAuthToken) return null;
  const rec = fallbackOtpStore.get(preAuthToken);
  if (!rec) return null;
  if (new Date() > new Date(rec.expiresAt)) {
    fallbackOtpStore.delete(preAuthToken);
    return null;
  }
  return rec;
};

const deleteFallbackOtp = (preAuthToken) => {
  if (preAuthToken) {
    fallbackOtpStore.delete(preAuthToken);
  }
};

const getLatestFallbackOtp = () => {
  let latest = null;
  for (const item of fallbackOtpStore.values()) {
    if (!latest || item.createdAt > latest.createdAt) {
      latest = item;
    }
  }
  return latest;
};

module.exports = {
  FALLBACK_USERS,
  getFallbackUser,
  verifyFallbackPassword,
  getLoginAttemptState,
  recordFailedLoginAttempt,
  resetLoginAttempts,
  saveFallbackResetToken,
  consumeFallbackResetToken,
  recordAuthAudit,
  getAuthAuditTrail,
  createMockUserDoc,
  saveFallbackOtp,
  getFallbackOtp,
  deleteFallbackOtp,
  getLatestFallbackOtp,
};
