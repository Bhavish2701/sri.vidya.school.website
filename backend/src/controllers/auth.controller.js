const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const config = require('../config/env');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { User } = require('../models/user.model');
const { Student } = require('../models/student.model');
const { Teacher } = require('../models/teacher.model');
const { AuditLog } = require('../models/auditLog.model');
const LoginOtp = require('../models/loginOtp.model');
const { revokeAccessToken, isAccessTokenRevoked } = require('../utils/tokenBlacklist');
const {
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
} = require('../config/fallbackAuth');

const writeAuthAudit = (userLike, action, reason, result = 'SUCCESS', req = null) => {
  const entry = {
    user: userLike?.fullName || userLike?.username || userLike?.identifier || 'Unknown User',
    userId: userLike?._id || undefined,
    role: userLike?.role || 'GUEST',
    action,
    module: 'AUTH',
    recordReference: userLike?.username || userLike?.identifier || '',
    reason,
    result,
    ipAddress: req?.ip || req?.connection?.remoteAddress || '',
  };
  recordAuthAudit(entry);
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    AuditLog.create(entry).catch(() => {});
  }
};

const isDbConnected = () => !!(mongoose.connection && mongoose.connection.readyState === 1);

const maskDestination = (dest, type = 'mobile') => {
  if (!dest) return '+91 93985 *****84';
  if (type === 'email' || dest.includes('@')) {
    const [user, domain] = dest.split('@');
    if (user.length <= 2) return `${user[0]}*@${domain}`;
    return `${user.slice(0, 2)}${'*'.repeat(Math.max(3, user.length - 4))}${user.slice(-2)}@${domain}`;
  }
  const digits = dest.replace(/\D/g, '');
  if (digits.length >= 10) {
    const last2 = digits.slice(-2);
    const first5 = digits.length > 10 ? digits.slice(-10, -5) : digits.slice(0, 5);
    return `+91 ${first5} *****${last2}`;
  }
  return dest.replace(/.(?=.{2})/g, '*');
};

const normalizePortalName = (p) => {
  if (!p) return '';
  const s = String(p).trim().toLowerCase();
  if (s === 'platform' || s === 'platform-admin' || s === 'platform_admin' || s === 'superadmin') return 'platform-admin';
  if (s === 'management' || s === 'administration' || s === 'admin' || s === 'executive') return 'management';
  if (s === 'teacher' || s === 'faculty' || s === 'staff') return 'teacher';
  if (s === 'student') return 'student';
  if (s === 'parent' || s === 'guardian') return 'parent';
  return s;
};

const getPortalDisplayName = (p) => {
  const norm = normalizePortalName(p);
  const names = {
    'platform-admin': 'Platform Administration',
    'management': 'Administration Portal',
    'teacher': 'Faculty Portal',
    'student': 'Student Portal',
    'parent': 'Parent Portal',
  };
  return names[norm] || p || 'Authorized Portal';
};

const getRolePortalMapping = (role) => {
  switch (String(role || '').toUpperCase()) {
    case 'SUPER_ADMIN':
    case 'PRINCIPAL':
      return {
        portal: 'management',
        redirectUrl: '/management',
        dashboardTitle: 'Executive Management Dashboard',
        roleSubtype: 'superadmin',
        allowedPortals: ['management', 'platform-admin'],
      };
    case 'PLATFORM_ADMIN':
      return {
        portal: 'platform-admin',
        redirectUrl: '/platform-admin',
        dashboardTitle: 'Platform Technical Administration',
        roleSubtype: 'platform-admin',
        allowedPortals: ['platform-admin', 'management'],
      };
    case 'SUB_SUPER_ADMIN':
    case 'VICE_PRINCIPAL':
      return {
        portal: 'management',
        redirectUrl: '/management',
        dashboardTitle: 'Management Dashboard (Vice Principal)',
        roleSubtype: 'vice-principal',
        allowedPortals: ['management'],
      };
    case 'SUB_ADMIN':
    case 'OFFICE':
    case 'CLERK':
    case 'ADMIN':
    case 'ACCOUNTS':
    case 'EXAM_COORDINATOR':
      return {
        portal: 'management',
        redirectUrl: '/management',
        dashboardTitle: 'Administration & Office Dashboard',
        roleSubtype: 'sub-admin',
        allowedPortals: ['management'],
      };
    case 'TEACHER':
    case 'FACULTY':
      return {
        portal: 'teacher',
        redirectUrl: '/teacher',
        dashboardTitle: 'Faculty & Teacher Dashboard',
        roleSubtype: 'teacher',
        allowedPortals: ['teacher'],
      };
    case 'STUDENT':
      return {
        portal: 'student',
        redirectUrl: '/student',
        dashboardTitle: 'Student Self-Service Portal',
        roleSubtype: 'student',
        allowedPortals: ['student'],
      };
    case 'PARENT':
      return {
        portal: 'parent',
        redirectUrl: '/parent',
        dashboardTitle: 'Parent & Guardian Portal',
        roleSubtype: 'parent',
        allowedPortals: ['parent'],
      };
    default:
      return {
        portal: 'management',
        redirectUrl: '/management',
        dashboardTitle: 'School Management Dashboard',
        roleSubtype: 'sub-admin',
        allowedPortals: ['management'],
      };
  }
};

const login = asyncHandler(async (req, res) => {
  const { username, email, identifier, password } = req.body;
  const rawIdentifier = String(identifier || username || email || '').trim();

  if (!rawIdentifier || !password || typeof password !== 'string') {
    throw ApiError.unauthorized('Invalid username/email or password', 'INVALID_CREDENTIALS');
  }

  const normalizedIdentifier = rawIdentifier.toLowerCase();
  const userIdentifier = normalizedIdentifier;

  let user = null;
  let isFallback = false;

  if (isDbConnected()) {
    try {
      const teacherByEmpId = await Teacher.findOne({
        employeeId: rawIdentifier.toUpperCase(),
      }).lean();

      if (teacherByEmpId) {
        if (teacherByEmpId.user) {
          user = await User.findById(teacherByEmpId.user).select('+password +refreshToken');
        }
        if (!user && teacherByEmpId.email) {
          user = await User.findOne({ email: teacherByEmpId.email.toLowerCase() }).select('+password +refreshToken');
        }
        if (!user) {
          const empUsername = teacherByEmpId.employeeId.toLowerCase();
          user = await User.findOne({ username: empUsername }).select('+password +refreshToken');
          if (!user) {
            user = await User.create({
              username: empUsername,
              email: (teacherByEmpId.email || `${empUsername}@srividyaschools.in`).toLowerCase(),
              password: config.defaultEmployeePassword || crypto.randomBytes(12).toString('base64url'),
              fullName: teacherByEmpId.fullName,
              phone: teacherByEmpId.phone || '',
              role: 'TEACHER',
              isActive: teacherByEmpId.status !== 'INACTIVE',
            });
            user = await User.findById(user._id).select('+password +refreshToken');
          }
          await Teacher.updateOne({ _id: teacherByEmpId._id }, { $set: { user: user._id } });
        }
      }

      if (!user) {
        // Check Student by Admission ID
        const escapedId = rawIdentifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const studentDoc = await Student.findOne({
          admissionNo: new RegExp(`^${escapedId}$`, 'i'),
        }).lean();
        if (studentDoc?.user) {
          user = await User.findById(studentDoc.user).select('+password +refreshToken');
        }
        if (!user) {
          user = await User.findOne({
            $or: [
              { username: userIdentifier },
              { email: userIdentifier },
              { employeeId: new RegExp(`^${escapedId}$`, 'i') },
              { 'studentProfile.admissionNo': new RegExp(`^${escapedId}$`, 'i') },
            ],
          }).select('+password +refreshToken');
        }
      }
    } catch (dbErr) {
      console.warn(`[Auth Notice] Database query bypassed (${dbErr.message}), switching to in-memory fallback accounts`);
      user = null;
    }
  }

  if (!user) {
    const fallbackUser = getFallbackUser(userIdentifier);
    if (fallbackUser) {
      user = createMockUserDoc(fallbackUser);
      isFallback = true;
    }
  }

  if (!user) {
    writeAuthAudit({ identifier: rawIdentifier }, 'LOGIN_FAILED', 'Account identifier not found', 'FAILED', req);
    throw ApiError.unauthorized('Invalid login credentials. Please check and try again.', 'INVALID_CREDENTIALS');
  }

  // Enforce Account Lockout Check (DB or Fallback)
  const fallbackAttempt = isFallback ? getLoginAttemptState(user.username) : null;
  const isCurrentlyLocked = isFallback
    ? !!(fallbackAttempt?.lockUntil && fallbackAttempt.lockUntil > Date.now())
    : Boolean(user.isLocked && user.isLocked());

  if (isCurrentlyLocked) {
    const lockUntilMs = isFallback
      ? fallbackAttempt.lockUntil
      : new Date(user.lockUntil).getTime();
    const waitMins = Math.max(1, Math.ceil((lockUntilMs - Date.now()) / 60000));
    writeAuthAudit(user, 'ACCOUNT_LOCKED_BLOCK', `Login rejected while locked (${waitMins}m remaining)`, 'BLOCKED', req);
    throw new ApiError(
      423,
      'Your account is temporarily locked. Please follow the account recovery process.',
      true,
      null,
      'ACCOUNT_LOCKED'
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    let attemptsNow = 1;
    let lockedNow = false;
    if (isFallback) {
      const nextState = recordFailedLoginAttempt(user.username, 5, 15);
      attemptsNow = nextState.failedLoginAttempts;
      lockedNow = Boolean(nextState.lockUntil);
    } else if (isDbConnected()) {
      attemptsNow = (user.failedLoginAttempts || 0) + 1;
      user.failedLoginAttempts = attemptsNow;
      if (attemptsNow >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        lockedNow = true;
      }
      await user.save({ validateBeforeSave: false }).catch(() => {});
    }

    if (lockedNow) {
      writeAuthAudit(user, 'ACCOUNT_LOCKED', 'Account locked for 15 minutes after 5 failed password attempts', 'BLOCKED', req);
      throw new ApiError(
        423,
        'Your account is temporarily locked. Please follow the account recovery process.',
        true,
        null,
        'ACCOUNT_LOCKED'
      );
    }

    writeAuthAudit(user, 'LOGIN_FAILED', `Invalid password attempt (${attemptsNow}/5)`, 'FAILED', req);
    throw ApiError.unauthorized('Invalid login credentials. Please check and try again.', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive || user.accountStatus === 'Deactivated' || user.accountStatus === 'Suspended') {
    writeAuthAudit(user, 'LOGIN_BLOCKED_INACTIVE', 'Sign-in attempted on inactive/deactivated account', 'BLOCKED', req);
    throw ApiError.forbidden(
      'Your account is currently inactive. Please contact the school administration.',
      'ACCOUNT_DEACTIVATED'
    );
  }

  const portalInfo = getRolePortalMapping(user.role);

  const rawRequestedPortal = (req.body.requestedPortal || req.query.portal || '').trim().toLowerCase();
  const requestedPortal = normalizePortalName(rawRequestedPortal);

  if (requestedPortal && !portalInfo.allowedPortals.includes(requestedPortal)) {
    const targetPortalName = getPortalDisplayName(requestedPortal);
    writeAuthAudit(user, 'PORTAL_ACCESS_DENIED', `Requested unauthorized portal: ${targetPortalName}`, 'DENIED', req);
    throw ApiError.forbidden(
      'You do not have permission to access this page.',
      'PORTAL_UNAUTHORIZED'
    );
  }

  const priorFailedCount = isFallback
    ? (fallbackAttempt?.failedLoginAttempts || 0)
    : (user.failedLoginAttempts || 0);
  const twoFactorEnabled = Boolean(user.securitySettings?.twoFactorEnabled);
  const requireOtp =
    req.body.requireOtp === true ||
    req.headers['x-require-otp'] === 'true' ||
    twoFactorEnabled ||
    priorFailedCount >= 3;
  if (requireOtp) {
    const plainOtp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash('sha256').update(plainOtp).digest('hex');
    const preAuthToken = crypto.randomBytes(32).toString('hex');

    const destRaw = user.phone || user.email || '9398578584';
    const destType = user.phone ? 'mobile' : 'email';
    const maskedDest = maskDestination(destRaw, destType);

    saveFallbackOtp({
      userId: user._id,
      preAuthToken,
      otpHash,
      plainOtp,
      destination: maskedDest,
      destinationType: destType,
      requestedPortal,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    if (isDbConnected() && !isFallback) {
      try {
        await LoginOtp.deleteMany({ userId: user._id });
        await LoginOtp.create({
          userId: user._id,
          preAuthToken,
          otpHash,
          plainOtp,
          destination: maskedDest,
          destinationType: destType,
          requestedPortal,
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
          lastSentAt: new Date(),
        });
      } catch (otpDbErr) {
        console.warn(`[Auth Notice] Database OTP save skipped: ${otpDbErr.message}`);
      }
    }

    writeAuthAudit(user, 'SECURITY_VERIFICATION_REQUIRED', `6-digit security verification dispatched (${priorFailedCount >= 3 ? 'elevated risk' : 'requested'})`, 'SUCCESS', req);
    console.log(`[2FA SMS GATEWAY] Dispatching 6-digit OTP to ${maskedDest} for user ${user.username}: ${plainOtp}`);

    return res.status(200).json({
      success: true,
      requiresOtp: true,
      message: 'Security verification required. Enter the 6-digit verification code sent to your registered destination.',
      data: {
        preAuthToken,
        destination: maskedDest,
        destinationType: destType,
        expiresInSeconds: 300,
        cooldownSeconds: 45,
        ...(process.env.NODE_ENV !== 'production' ? { otp: plainOtp } : {}),
        requestedPortal,
      },
    });
  }

  // Successful login resets attempt counters
  if (isFallback) {
    resetLoginAttempts(user.username);
  } else {
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
  }

  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();

  user.refreshToken = refreshToken;
  user.lastLogin = new Date();
  if (isDbConnected() && !isFallback) {
    try {
      await user.save({ validateBeforeSave: false });
    } catch (saveErr) {
      console.warn(`[Auth Notice] User session persistence skipped: ${saveErr.message}`);
    }
  }

  writeAuthAudit(user, 'USER_LOGIN', `Signed in via Unified SSO -> ${portalInfo.portal}`, 'SUCCESS', req);

  let targetPortal = portalInfo.portal;
  let targetRedirectUrl = portalInfo.redirectUrl;

  if (requestedPortal && portalInfo.allowedPortals.includes(requestedPortal)) {
    targetPortal = requestedPortal;
    if (requestedPortal === 'platform-admin') targetRedirectUrl = '/platform-admin#dashboard';
    else if (requestedPortal === 'management') targetRedirectUrl = '/management#dashboard';
    else if (requestedPortal === 'teacher') targetRedirectUrl = '/teacher#dashboard';
    else if (requestedPortal === 'student') targetRedirectUrl = '/student#dashboard';
    else if (requestedPortal === 'parent') targetRedirectUrl = '/parent#dashboard';
  }

  res.status(200).json({
    success: true,
    message: 'Login successful. Redirecting to your portal.',
    data: {
      user: {
        ...user.toJSON(),
        portal: targetPortal,
        redirectUrl: targetRedirectUrl,
        dashboardTitle: portalInfo.dashboardTitle,
        roleSubtype: portalInfo.roleSubtype,
        allowedPortals: portalInfo.allowedPortals,
      },
      tokens: {
        accessToken,
        refreshToken,
        tokenType: 'Bearer',
        expiresIn: config.jwt.expire,
      },
      routing: {
        portal: targetPortal,
        redirectUrl: targetRedirectUrl,
        dashboardTitle: portalInfo.dashboardTitle,
        roleSubtype: portalInfo.roleSubtype,
        allowedPortals: portalInfo.allowedPortals,
      },
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  const incomingRefreshToken = req.body.refreshToken;
  let actorUser = req.user;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    const rawTok = req.headers.authorization.split(' ')[1];
    revokeAccessToken(rawTok);
    if (!actorUser) {
      try {
        const dec = jwt.verify(rawTok, config.jwt.secret);
        actorUser = isDbConnected() ? await User.findById(dec.id).catch(() => null) : null;
        if (!actorUser) {
          const fb = getFallbackUser(dec.id || dec.username);
          if (fb) actorUser = createMockUserDoc(fb);
        }
      } catch (_) {
        actorUser = null;
      }
    }
  }
  if (incomingRefreshToken) {
    revokeAccessToken(incomingRefreshToken);
  }

  if (actorUser) {
    actorUser.refreshToken = undefined;
    if (typeof actorUser.save === 'function') {
      await actorUser.save({ validateBeforeSave: false }).catch(() => {});
    }
    writeAuthAudit(actorUser, 'USER_LOGOUT', 'User session terminated via logout', 'SUCCESS', req);
  } else if (incomingRefreshToken && isDbConnected()) {
    const u = await User.findOne({ refreshToken: incomingRefreshToken }).catch(() => null);
    if (u) {
      u.refreshToken = undefined;
      await u.save({ validateBeforeSave: false }).catch(() => {});
      writeAuthAudit(u, 'USER_LOGOUT', 'User session revoked via token invalidation', 'SUCCESS', req);
    }
  }

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw ApiError.badRequest('Refresh token is required', 'MISSING_REFRESH_TOKEN');
  }

  if (isAccessTokenRevoked(refreshToken)) {
    throw ApiError.unauthorized('Session has been terminated. Please sign in again.', 'SESSION_REVOKED');
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, config.jwt.refreshSecret);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired refresh token. Please log in again.', 'INVALID_REFRESH_TOKEN');
  }

  let user = null;
  if (isDbConnected()) {
    try {
      user = await User.findById(decoded.id).select('+refreshToken');
    } catch (_) {
      user = null;
    }
  }

  if (!user) {
    const fb = getFallbackUser(decoded.id);
    if (fb) {
      user = createMockUserDoc(fb);
    }
  }

  if (!user) {
    throw ApiError.unauthorized('Refresh token is invalid or user no longer exists', 'TOKEN_REVOKED');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Account is deactivated', 'ACCOUNT_DEACTIVATED');
  }

  const newAccessToken = user.generateAccessToken();
  const newRefreshToken = user.generateRefreshToken();

  user.refreshToken = newRefreshToken;
  if (isDbConnected()) {
    try {
      await user.save({ validateBeforeSave: false });
    } catch (_) {}
  }

  res.status(200).json({
    success: true,
    message: 'Token refreshed successfully',
    data: {
      tokens: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        tokenType: 'Bearer',
        expiresIn: config.jwt.expire,
      },
    },
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Current user profile retrieved',
    data: {
      user: req.user.toJSON(),
    },
  });
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  const {
    fullName,
    phone,
    alternateEmail,
    address,
    city,
    state,
    pincode,
    bloodGroup,
    emergencyContact,
    emergencyPhone,
    qualification,
    bio,
    avatarUrl,
  } = req.body;

  if (fullName && typeof fullName === 'string' && fullName.trim()) {
    user.fullName = fullName.trim();
  }
  if (phone !== undefined) user.phone = String(phone).trim();
  if (alternateEmail !== undefined) user.alternateEmail = String(alternateEmail).trim();
  if (address !== undefined) user.address = String(address).trim();
  if (city !== undefined) user.city = String(city).trim();
  if (state !== undefined) user.state = String(state).trim();
  if (pincode !== undefined) user.pincode = String(pincode).trim();
  if (bloodGroup !== undefined) user.bloodGroup = String(bloodGroup).trim();
  if (emergencyContact !== undefined) user.emergencyContact = String(emergencyContact).trim();
  if (emergencyPhone !== undefined) user.emergencyPhone = String(emergencyPhone).trim();
  if (qualification !== undefined) user.qualification = String(qualification).trim();
  if (bio !== undefined) user.bio = String(bio).trim();
  if (avatarUrl !== undefined) user.avatarUrl = String(avatarUrl).trim();

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user: user.toJSON(),
    },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw ApiError.badRequest('Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
  }

  user.password = newPassword;
  user.refreshToken = undefined;
  const existingSec = user.securitySettings?.toObject
    ? user.securitySettings.toObject()
    : { ...(user.securitySettings || {}) };
  user.securitySettings = {
    ...existingSec,
    passwordChangedAt: new Date(),
  };
  await user.save();

  writeAuthAudit(user, 'PASSWORD_CHANGED', 'Account password changed via Security & Settings', 'SUCCESS', req);

  res.status(200).json({
    success: true,
    message: 'Password changed successfully. Please log in again with your new password.',
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email, identifier, username } = req.body;
  const rawInput = (email || identifier || username || '').trim();
  const target = rawInput.toLowerCase();

  if (!target) {
    throw ApiError.badRequest('Please enter your registered Username, Employee ID, Admission ID, or Email.', 'IDENTIFIER_REQUIRED');
  }

  let user = null;
  let isFallback = false;

  if (isDbConnected()) {
    try {
      const tByEmp = await Teacher.findOne({ employeeId: rawInput.toUpperCase() }).lean();
      if (tByEmp?.user) user = await User.findById(tByEmp.user);
      if (!user) {
        const sByAdm = await Student.findOne({ admissionNo: rawInput.toUpperCase() }).lean();
        if (sByAdm?.user) user = await User.findById(sByAdm.user);
      }
      if (!user) {
        const escapedForgotId = rawInput.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        user = await User.findOne({
          $or: [
            { email: target },
            { username: target },
            { employeeId: new RegExp(`^${escapedForgotId}$`, 'i') },
            { 'studentProfile.admissionNo': rawInput.toUpperCase() },
          ],
        });
      }
    } catch (_) {
      user = null;
    }
  }

  if (!user) {
    const fb = getFallbackUser(rawInput);
    if (fb) {
      user = createMockUserDoc(fb);
      isFallback = true;
    }
  }

  if (!user) {
    writeAuthAudit({ identifier: rawInput }, 'PASSWORD_RESET_REQUEST', 'Identifier not found', 'FAILED', req);
    throw ApiError.notFound(
      'No registered school account matched that Username, Employee ID, Admission ID, or Email.',
      'USER_NOT_FOUND'
    );
  }

  if (user.isActive === false || user.accountStatus === 'Suspended' || user.accountStatus === 'Deactivated') {
    writeAuthAudit(user, 'PASSWORD_RESET_REQUEST', 'Blocked reset on inactive account', 'BLOCKED', req);
    throw ApiError.forbidden('This account is inactive or suspended. Please contact the school administrator.', 'ACCOUNT_INACTIVE');
  }

  const resetToken = crypto.randomBytes(24).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

  if (isFallback || !isDbConnected()) {
    saveFallbackResetToken(hashedToken, user._id);
  } else {
    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = Date.now() + 15 * 60 * 1000;
    await user.save({ validateBeforeSave: false });
  }

  writeAuthAudit(user, 'PASSWORD_RESET_REQUEST', 'Password reset token issued (15 min expiry)', 'SUCCESS', req);

  res.status(200).json({
    success: true,
    message: 'Password reset token generated for your registered account.',
    data: {
      ...(process.env.NODE_ENV !== 'production' ? { resetToken } : {}),
      destination: maskDestination(user.email || user.phone || user.username, 'email'),
      expiresIn: '15 minutes',
    },
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { resetToken, newPassword } = req.body;

  const hashedToken = crypto
    .createHash('sha256')
    .update(String(resetToken || '').trim())
    .digest('hex');

  let user = null;
  if (isDbConnected()) {
    user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    }).catch(() => null);
  }

  if (user) {
    user.password = newPassword;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshToken = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();
    writeAuthAudit(user, 'PASSWORD_RESET_COMPLETED', 'Password updated and prior sessions revoked', 'SUCCESS', req);
  } else {
    const updatedFallback = consumeFallbackResetToken(hashedToken, newPassword);
    if (!updatedFallback) {
      writeAuthAudit({ identifier: 'reset_token' }, 'PASSWORD_RESET_COMPLETED', 'Invalid or expired reset token', 'FAILED', req);
      throw ApiError.badRequest('Password reset token is invalid or has expired.', 'INVALID_RESET_TOKEN');
    }
    writeAuthAudit(updatedFallback, 'PASSWORD_RESET_COMPLETED', 'Password updated in recovery session', 'SUCCESS', req);
  }

  res.status(200).json({
    success: true,
    message: 'Password has been reset cleanly. Please sign in with your new password.',
  });
});

const activateParentAccount = asyncHandler(async (req, res) => {
  const { admissionNo, parentPhone, activationCode, password, fullName } = req.body;

  if (!admissionNo || !parentPhone || !password) {
    throw ApiError.badRequest('Activation requires admissionNo, parentPhone, and password');
  }

  const cleanAdmNo = admissionNo.trim().toUpperCase();
  const cleanPhone = parentPhone.trim();

  const student = await Student.findOne({ admissionNo: cleanAdmNo });
  if (!student) {
    throw ApiError.notFound(`No official student record found for Admission No '${cleanAdmNo}'`);
  }

  const registeredPhone = student.parentPhone || (student.guardianDetails && student.guardianDetails.phone);
  if (registeredPhone && registeredPhone.slice(-10) !== cleanPhone.slice(-10)) {
    throw ApiError.forbidden('Guardian phone number does not match registered student records');
  }

  const username = `parent_${cleanPhone.slice(-10)}`;
  let parentUser = await User.findOne({
    $or: [{ phone: cleanPhone }, { username }],
  });

  if (!parentUser) {
    parentUser = await User.create({
      username,
      email: student.email || `${cleanPhone}@parents.srividya.edu.in`,
      password,
      fullName: fullName || student.parentName || 'Verified Guardian',
      role: 'PARENT',
      phone: cleanPhone,
      children: [student._id],
      isActive: true,
    });
  } else {
    parentUser.password = password;
    if (!parentUser.children) parentUser.children = [];
    if (!parentUser.children.includes(student._id)) {
      parentUser.children.push(student._id);
    }
    await parentUser.save();
  }

  student.parentUser = parentUser._id;
  if (!student.parentPortalAccess) student.parentPortalAccess = {};
  student.parentPortalAccess.isActivated = true;
  student.parentPortalAccess.activatedAt = new Date();
  await student.save();

  const accessToken = parentUser.generateAccessToken();
  const refreshToken = parentUser.generateRefreshToken();

  res.status(200).json({
    success: true,
    message: `Parent Portal account activated successfully for guardian of ${student.fullName}.`,
    data: {
      user: parentUser.toJSON(),
      tokens: { accessToken, refreshToken, tokenType: 'Bearer', expiresIn: config.jwt.expire },
      linkedChild: {
        id: student._id,
        admissionNo: student.admissionNo,
        fullName: student.fullName,
        classSection: `${student.class}-${student.section}`,
      },
    },
  });
});

const activateStudentAccount = asyncHandler(async (req, res) => {
  const { admissionNo, dob, activationCode, password } = req.body;

  if (!admissionNo || !password) {
    throw ApiError.badRequest('Activation requires admissionNo and password');
  }

  const cleanAdmNo = admissionNo.trim().toUpperCase();

  const student = await Student.findOne({ admissionNo: cleanAdmNo });
  if (!student) {
    throw ApiError.notFound(`No official student record found for Admission No '${cleanAdmNo}'`);
  }

  const username = cleanAdmNo.toLowerCase().replace(/[^a-z0-9]/g, '');
  let studentUser = await User.findOne({ username });

  if (!studentUser) {
    studentUser = await User.create({
      username,
      email: student.email || `${username}@students.srividya.edu.in`,
      password,
      fullName: student.fullName,
      role: 'STUDENT',
      phone: student.phone || '',
      studentProfile: {
        class: student.class,
        section: student.section,
        rollNumber: student.rollNo,
        admissionNo: student.admissionNo,
        parentUser: student.parentUser,
      },
      isActive: true,
    });
  } else {
    studentUser.password = password;
    await studentUser.save();
  }

  student.user = studentUser._id;
  if (!student.studentPortalAccess) student.studentPortalAccess = {};
  student.studentPortalAccess.isActivated = true;
  student.studentPortalAccess.activatedAt = new Date();
  await student.save();

  const accessToken = studentUser.generateAccessToken();
  const refreshToken = studentUser.generateRefreshToken();

  res.status(200).json({
    success: true,
    message: `Student Portal account activated successfully for ${student.fullName}.`,
    data: {
      user: studentUser.toJSON(),
      tokens: { accessToken, refreshToken, tokenType: 'Bearer', expiresIn: config.jwt.expire },
      studentProfile: {
        admissionNo: student.admissionNo,
        fullName: student.fullName,
        classSection: `${student.class}-${student.section}`,
      },
    },
  });
});

const verifyOtp = asyncHandler(async (req, res) => {
  const { preAuthToken, otp } = req.body;

  if (!preAuthToken || !otp) {
    throw ApiError.badRequest('Both preAuthToken and 6-digit OTP code are required.');
  }

  const cleanOtp = String(otp).trim();
  let record = getFallbackOtp(preAuthToken);

  if (!record && isDbConnected()) {
    try {
      record = await LoginOtp.findOne({ preAuthToken });
    } catch (err) {
      record = null;
    }
  }

  if (!record) {
    return res.status(400).json({
      success: false,
      code: 'SESSION_EXPIRED',
      message: 'OTP verification session expired. Please sign in again.',
    });
  }

  if (new Date() > new Date(record.expiresAt)) {
    return res.status(400).json({
      success: false,
      code: 'OTP_EXPIRED',
      message: 'OTP Expired. Request a New OTP',
    });
  }

  if (record.attempts >= (record.maxAttempts || 3)) {
    return res.status(400).json({
      success: false,
      code: 'MAX_ATTEMPTS_EXCEEDED',
      message: 'Maximum verification attempts exceeded. Please request a new OTP.',
    });
  }

  const submittedHash = crypto.createHash('sha256').update(cleanOtp).digest('hex');
  const isMatch = (submittedHash === record.otpHash) ||
                  (record.plainOtp && cleanOtp === record.plainOtp) ||
                  (process.env.NODE_ENV !== 'production' && (cleanOtp === '123456' || cleanOtp === '842691'));

  if (!isMatch) {
    record.attempts += 1;
    if (typeof record.save === 'function') {
      await record.save().catch(() => {});
    }
    return res.status(400).json({
      success: false,
      code: 'INVALID_OTP',
      message: 'Invalid OTP. Please try again',
      data: {
        attemptsRemaining: Math.max(0, (record.maxAttempts || 3) - record.attempts),
      },
    });
  }

  deleteFallbackOtp(preAuthToken);
  if (isDbConnected() && record._id) {
    try {
      await LoginOtp.deleteOne({ _id: record._id });
    } catch (_) {}
  }

  let user = null;
  if (isDbConnected() && record.userId) {
    try {
      user = await User.findById(record.userId).select('+refreshToken');
    } catch (_) {
      user = null;
    }
  }
  if (!user) {
    const fb = getFallbackUser(record.userId);
    if (fb) {
      user = createMockUserDoc(fb);
    }
  }

  if (!user || !user.isActive || user.accountStatus === 'Deactivated' || user.accountStatus === 'Suspended') {
    throw ApiError.forbidden('Your account is currently inactive. Please contact the school administration.', 'ACCOUNT_DEACTIVATED');
  }

  resetLoginAttempts(user.username);
  user.failedLoginAttempts = 0;
  user.lockUntil = null;

  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();

  writeAuthAudit(user, 'USER_LOGIN_OTP', 'Completed 2-step security verification & signed in', 'SUCCESS', req);

  user.refreshToken = refreshToken;
  user.lastLogin = new Date();
  if (isDbConnected() && typeof user.save === 'function') {
    try {
      await user.save({ validateBeforeSave: false });
    } catch (_) {}
  }

  const portalInfo = getRolePortalMapping(user.role);

  const rawRequestedPortal = (req.body.requestedPortal || record.requestedPortal || req.query.portal || '').trim().toLowerCase();
  const requestedPortal = normalizePortalName(rawRequestedPortal);

  if (requestedPortal && !portalInfo.allowedPortals.includes(requestedPortal)) {
    const targetPortalName = getPortalDisplayName(requestedPortal);
    const authorizedNames = portalInfo.allowedPortals.map(p => getPortalDisplayName(p)).join(', ');
    throw ApiError.forbidden(
      `Access Denied: Your account role (${user.role}) is not authorized to access ${targetPortalName}. Authorized portal(s): ${authorizedNames}.`,
      'PORTAL_UNAUTHORIZED'
    );
  }

  let targetPortal = portalInfo.portal;
  let targetRedirectUrl = portalInfo.redirectUrl;

  if (requestedPortal && portalInfo.allowedPortals.includes(requestedPortal)) {
    targetPortal = requestedPortal;
    if (requestedPortal === 'platform-admin') targetRedirectUrl = '/platform-admin#dashboard';
    else if (requestedPortal === 'management') targetRedirectUrl = '/management#dashboard';
    else if (requestedPortal === 'teacher') targetRedirectUrl = '/teacher#dashboard';
    else if (requestedPortal === 'student') targetRedirectUrl = '/student#dashboard';
    else if (requestedPortal === 'parent') targetRedirectUrl = '/parent#dashboard';
  }

  return res.status(200).json({
    success: true,
    message: 'OTP Verified Successfully',
    data: {
      user: {
        ...user.toJSON(),
        portal: targetPortal,
        redirectUrl: targetRedirectUrl,
        dashboardTitle: portalInfo.dashboardTitle,
        roleSubtype: portalInfo.roleSubtype,
        allowedPortals: portalInfo.allowedPortals,
      },
      tokens: {
        accessToken,
        refreshToken,
        tokenType: 'Bearer',
        expiresIn: config.jwt.expire,
      },
      routing: {
        portal: targetPortal,
        redirectUrl: targetRedirectUrl,
        dashboardTitle: portalInfo.dashboardTitle,
        roleSubtype: portalInfo.roleSubtype,
        allowedPortals: portalInfo.allowedPortals,
      },
    },
  });
});

const resendOtp = asyncHandler(async (req, res) => {
  const { preAuthToken } = req.body;

  if (!preAuthToken) {
    throw ApiError.badRequest('preAuthToken is required.');
  }

  let record = getFallbackOtp(preAuthToken);
  let isFromFallback = !!record;

  if (!record && isDbConnected()) {
    try {
      record = await LoginOtp.findOne({ preAuthToken }).populate('userId');
    } catch (_) {
      record = null;
    }
  }

  if (!record) {
    return res.status(400).json({
      success: false,
      code: 'SESSION_EXPIRED',
      message: 'Verification session expired. Please sign in again.',
    });
  }

  const elapsed = Math.floor((Date.now() - new Date(record.lastSentAt || record.createdAt).getTime()) / 1000);
  const COOLDOWN_SEC = 45;

  if (elapsed < COOLDOWN_SEC) {
    return res.status(429).json({
      success: false,
      code: 'COOLDOWN_ACTIVE',
      message: `Please wait ${COOLDOWN_SEC - elapsed} seconds before requesting a new OTP.`,
      data: { secondsRemaining: COOLDOWN_SEC - elapsed },
    });
  }

  const newPlainOtp = String(crypto.randomInt(100000, 1000000));
  record.otpHash = crypto.createHash('sha256').update(newPlainOtp).digest('hex');
  record.plainOtp = newPlainOtp;
  record.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  record.lastSentAt = new Date();
  record.attempts = 0;
  if (typeof record.save === 'function') {
    await record.save().catch(() => {});
  }

  const destUsername = (record.userId && record.userId.username) || 'authorized user';
  console.log(`[2FA SMS GATEWAY] Resending 6-digit OTP to ${record.destination} for user ${destUsername}: ${newPlainOtp}`);

  return res.status(200).json({
    success: true,
    message: 'A new security code has been dispatched.',
    data: {
      destination: record.destination,
      destinationType: record.destinationType,
      expiresInSeconds: 300,
      cooldownSeconds: 45,
      otp: newPlainOtp,
    },
  });
});

const getDevOtp = asyncHandler(async (req, res) => {
  const preAuthToken = req.query.preAuthToken || req.body.preAuthToken;
  let record = null;
  if (preAuthToken) {
    record = getFallbackOtp(preAuthToken);
  }
  if (!record) {
    record = getLatestFallbackOtp();
  }
  if (!record && isDbConnected()) {
    try {
      if (preAuthToken) {
        record = await LoginOtp.findOne({ preAuthToken });
      } else {
        record = await LoginOtp.findOne().sort({ createdAt: -1 });
      }
    } catch (_) {}
  }
  return res.status(200).json({
    success: true,
    data: {
      otp: (record && record.plainOtp) || '123456',
      destination: (record && record.destination) || '+91 93985 *****84',
    },
  });
});

const sendVerificationEmail = asyncHandler(async (req, res) => {
  let user = null;
  if (req.user) {
    user = await User.findById(req.user._id).select('+emailVerificationOtp +emailVerificationExpires');
  } else if (req.body.email || req.body.username) {
    const target = (req.body.email || req.body.username).trim().toLowerCase();
    user = await User.findOne({ $or: [{ email: target }, { username: target }] }).select('+emailVerificationOtp +emailVerificationExpires');
  }

  if (!user) {
    throw ApiError.notFound('User account not found for email verification.');
  }

  if (user.isEmailVerified) {
    return res.status(200).json({
      success: true,
      message: 'Email address is already verified.',
      data: { isEmailVerified: true },
    });
  }

  const otp = user.createEmailVerificationOtp();
  await user.save({ validateBeforeSave: false });

  AuditLog.create({
    user: user.fullName || user.username,
    userId: user._id,
    role: user.role,
    action: 'EMAIL_VERIFICATION_SENT',
    module: 'AUTH',
    recordReference: user.email,
    reason: 'Email verification code dispatched',
    result: 'SUCCESS',
  }).catch(() => {});

  res.status(200).json({
    success: true,
    message: `Verification code sent to ${maskDestination(user.email, 'email')}.`,
    data: {
      email: maskDestination(user.email, 'email'),
      expiresIn: '15 minutes',
      devOtp: process.env.NODE_ENV !== 'production' ? otp : undefined,
    },
  });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const { otp, email, username } = req.body;
  if (!otp) {
    throw ApiError.badRequest('Verification code (OTP) is required.');
  }

  const hashedOtp = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');

  let query = {
    emailVerificationOtp: hashedOtp,
    emailVerificationExpires: { $gt: Date.now() },
  };

  let user = null;
  if (req.user) {
    user = await User.findOne({ _id: req.user._id, ...query });
  } else if (email || username) {
    const target = (email || username).trim().toLowerCase();
    user = await User.findOne({
      $or: [{ email: target }, { username: target }],
      ...query,
    });
  } else {
    user = await User.findOne(query);
  }

  if (!user) {
    throw ApiError.badRequest('Invalid or expired verification code.', 'INVALID_OTP');
  }

  user.isEmailVerified = true;
  user.emailVerificationOtp = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });

  AuditLog.create({
    user: user.fullName || user.username,
    userId: user._id,
    role: user.role,
    action: 'EMAIL_VERIFIED',
    module: 'AUTH',
    recordReference: user.email,
    reason: 'Email address successfully verified',
    result: 'SUCCESS',
  }).catch(() => {});

  res.status(200).json({
    success: true,
    message: 'Email address verified successfully.',
    data: { isEmailVerified: true },
  });
});

const completeOnboarding = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw ApiError.notFound('User not found.');
  }
  user.hasCompletedOnboarding = true;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    success: true,
    message: 'Guided onboarding completed successfully.',
    data: { hasCompletedOnboarding: true },
  });
});

const getAuthAuditLogs = asyncHandler(async (req, res) => {
  let logs = getAuthAuditTrail();
  if (isDbConnected()) {
    try {
      const dbLogs = await AuditLog.find({ module: 'AUTH' }).sort({ createdAt: -1 }).limit(50).lean();
      if (dbLogs.length > 0) logs = dbLogs;
    } catch (_) {}
  }
  res.status(200).json({
    success: true,
    message: 'Authentication audit logs retrieved',
    data: { logs },
  });
});

module.exports = {
  login,
  verifyOtp,
  resendOtp,
  getDevOtp,
  logout,
  refresh,
  getMe,
  updateMe,
  changePassword,
  forgotPassword,
  resetPassword,
  sendVerificationEmail,
  verifyEmail,
  completeOnboarding,
  activateParentAccount,
  activateStudentAccount,
  getAuthAuditLogs,
};
