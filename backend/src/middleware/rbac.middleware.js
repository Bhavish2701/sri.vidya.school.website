const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { User } = require('../models/user.model');
const { getFallbackUser, createMockUserDoc } = require('../config/fallbackAuth');
const { isAccessTokenRevoked } = require('../utils/tokenBlacklist');
const { SubAdminPermission } = require('../models/subAdminPermission.model');
const { resolveEffectivePermissions } = require('../utils/permissionMatrix');

const authenticateUser = asyncHandler(async (req, res, next) => {
  let token = null;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    if (process.env.NODE_ENV === 'test' && req.headers['x-bypass-auth'] === 'test') {
      const fb = getFallbackUser('superadmin');
      if (fb) {
        req.user = createMockUserDoc(fb);
        return next();
      }
    }
    throw ApiError.unauthorized('Authentication token missing or invalid');
  }

  try {
    if (isAccessTokenRevoked(token)) {
      throw ApiError.unauthorized('Your session has ended. Please sign in again.', 'SESSION_EXPIRED');
    }
    const decoded = jwt.verify(token, config.jwt.secret);

    let user = null;
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      try {
        user = await User.findById(decoded.id);
      } catch (err) {
        user = null;
      }
    }

    if (!user) {
      const fb = getFallbackUser(decoded.id || decoded.username);
      if (fb) {
        user = createMockUserDoc(fb);
      }
    }

    if (!user) {
      throw ApiError.unauthorized('User associated with this token no longer exists');
    }

    if (!user.isActive || user.accountStatus === 'Deactivated' || user.accountStatus === 'Suspended') {
      throw ApiError.forbidden('Your account is currently inactive. Please contact the school administration.', 'ACCOUNT_DEACTIVATED');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Your session has expired. Please sign in again.', 'SESSION_EXPIRED');
    }
    throw ApiError.unauthorized('Your session has expired. Please sign in again.', 'SESSION_EXPIRED');
  }
});

const optionalAuthenticateUser = asyncHandler(async (req, res, next) => {
  let token = null;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next();
  }

  try {
    if (!isAccessTokenRevoked(token)) {
      const decoded = jwt.verify(token, config.jwt.secret);
      let user = null;
      if (mongoose.connection && mongoose.connection.readyState === 1) {
        try {
          user = await User.findById(decoded.id);
        } catch (err) {
          user = null;
        }
      }
      if (!user) {
        const fb = getFallbackUser(decoded.id || decoded.username);
        if (fb) {
          user = createMockUserDoc(fb);
        }
      }
      if (user && user.isActive) {
        req.user = user;
      }
    }
  } catch (err) {
  }
  next();
});

const authorizeRoles = (...roles) => {
  const allowedRoles = roles.flat();

  return (req, res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required before role authorization');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw ApiError.forbidden('You do not have permission to access this page.', 'ACCESS_DENIED');
    }

    next();
  };
};

const authorizeResource = (options = {}) => {
  const {
    model,
    paramKey = 'id',
    studentField = 'student',
    classField = 'class',
    sectionField = 'section',
    allowOffice = false,
    customCheck = null,
  } = options;

  if (!model) {
    throw new Error('authorizeResource middleware requires a Mongoose model');
  }

  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required before resource authorization');
    }

    const resourceId = req.params[paramKey];
    if (!resourceId) {
      throw ApiError.badRequest(`Missing '${paramKey}' route parameter`);
    }

    if (!mongoose.Types.ObjectId.isValid(resourceId)) {
      throw ApiError.badRequest(`Invalid resource ID format: '${resourceId}'`);
    }

    const doc = await model.findById(resourceId);
    if (!doc) {
      throw ApiError.notFound(`Resource with ID '${resourceId}' not found`);
    }

    const userRole = req.user.role;
    const userId = req.user._id.toString();

    if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(userRole)) {
      req.resource = doc;
      return next();
    }

    if (['OFFICE', 'SUB_ADMIN', 'ADMIN'].includes(userRole) && allowOffice) {
      req.resource = doc;
      return next();
    }

    if (userRole === 'STUDENT') {
      const recordStudentId = (
        doc[studentField]?._id || doc[studentField] || doc.user || doc._id
      ).toString();

      if (recordStudentId !== userId) {
        throw ApiError.forbidden(
          `Object-level authorization failed: A student can access only their own records. Access to resource '${resourceId}' is strictly denied.`
        );
      }

      req.resource = doc;
      return next();
    }

    if (userRole === 'PARENT') {
      const recordStudentId = (
        doc[studentField]?._id || doc[studentField] || doc._id
      ).toString();

      const parentChildren = (req.user.children || []).map((id) =>
        id.toString()
      );

      const isParentOfStudent = parentChildren.includes(recordStudentId);

      if (!isParentOfStudent) {
        throw ApiError.forbidden(
          `Object-level authorization failed: A parent can access only records belonging to their own children. Access to resource '${resourceId}' is strictly denied.`
        );
      }

      req.resource = doc;
      return next();
    }

    if (userRole === 'TEACHER') {
      const recordClass = doc[classField];
      const recordSection = doc[sectionField];

      const assignedClasses = req.user.assignedClasses || [];
      const isAssigned = assignedClasses.some(
        (assignment) =>
          assignment.class === recordClass &&
          (!assignment.section || assignment.section === recordSection)
      );

      if (!isAssigned) {
        const assignmentsStr = assignedClasses
          .map((a) => `${a.class}-${a.section || 'All'}`)
          .join(', ');
        throw ApiError.forbidden(
          `Object-level authorization failed: Teachers can access only assigned classes/students (Assigned: [${assignmentsStr || 'None'}]). Access to Class ${recordClass}-${recordSection} is denied.`
        );
      }

      req.resource = doc;
      return next();
    }

    if (typeof customCheck === 'function') {
      const isAllowed = await customCheck(req, doc);
      if (!isAllowed) {
        throw ApiError.forbidden('Object-level authorization failed custom policy check');
      }
      req.resource = doc;
      return next();
    }

    throw ApiError.forbidden(
      `Object-level authorization failed: Role '${userRole}' is not permitted to access this record.`
    );
  });
};

const getRowLevelQueryFilter = (user, options = {}) => {
  if (!user) return { _id: null };
  const { classField = 'class', sectionField = 'section', studentField = 'student' } = options;

  if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(user.role)) {
    return {};
  }

  if (['OFFICE', 'SUB_ADMIN', 'ADMIN'].includes(user.role)) {
    return {};
  }

  if (user.role === 'TEACHER') {
    const assigned = user.assignedClasses || [];
    if (!assigned.length) return { _id: null };
    const orConditions = assigned.map((a) => {
      const cond = { [classField]: a.class };
      if (a.section) cond[sectionField] = a.section;
      return cond;
    });
    return orConditions.length === 1 ? orConditions[0] : { $or: orConditions };
  }

  if (user.role === 'STUDENT') {
    return { [studentField]: user._id };
  }

  if (user.role === 'PARENT') {
    const childrenIds = user.children || [];
    return { [studentField]: { $in: childrenIds } };
  }

  return { _id: null };
};

const authorizeModulePermission = (moduleKey, actionOrResolver = 'view') => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required before permission check');
    }

    const role = String(req.user.role || '').toUpperCase();
    const action =
      typeof actionOrResolver === 'function' ? actionOrResolver(req) : actionOrResolver;

    if (['SUPER_ADMIN', 'PRINCIPAL'].includes(role)) {
      return next();
    }

    if (role === 'PLATFORM_ADMIN') {
      if (['platform_admin', 'permissions', 'settings', 'profile'].includes(moduleKey)) {
        return next();
      }
      throw ApiError.forbidden(
        'Platform Admin scope is restricted to platform infrastructure and governance, not ordinary school academic operations.',
        'PLATFORM_ADMIN_SCOPE_ONLY'
      );
    }

    if (moduleKey === 'platform_admin') {
      throw ApiError.forbidden(
        'Access denied: Platform Administration is strictly reserved for Super Admin.',
        'PLATFORM_ADMIN_FORBIDDEN'
      );
    }

    if (['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(role)) {
      let permDoc = null;
      if (mongoose.connection && mongoose.connection.readyState === 1 && req.user._id) {
        permDoc = await SubAdminPermission.findOne({ user: req.user._id }).lean();
      }
      if (
        permDoc &&
        (permDoc.delegationStatus === 'SUSPENDED' || permDoc.delegationStatus === 'REVOKED') &&
        moduleKey !== 'profile'
      ) {
        throw ApiError.forbidden(
          `Delegated access is currently ${permDoc.delegationStatus.toLowerCase()}. Contact Principal / Super Admin.`,
          'DELEGATION_SUSPENDED'
        );
      }
      const effective = resolveEffectivePermissions(req.user, permDoc);
      req.effectivePermissions = effective;
      const allowed = Boolean(effective.modules?.[moduleKey]?.[action]);
      if (!allowed) {
        throw ApiError.forbidden(
          `Permission denied: '${moduleKey}.${action}' requires explicit Principal / Super Admin delegation.`,
          'MODULE_PERMISSION_DENIED'
        );
      }
      return next();
    }

    if (['SUB_ADMIN', 'OFFICE', 'ADMIN'].includes(role)) {
      let permDoc = null;
      if (mongoose.connection && mongoose.connection.readyState === 1 && req.user._id) {
        permDoc = await SubAdminPermission.findOne({ user: req.user._id }).lean();
      }
      if (
        permDoc &&
        (permDoc.delegationStatus === 'SUSPENDED' || permDoc.delegationStatus === 'REVOKED') &&
        moduleKey !== 'profile'
      ) {
        throw ApiError.forbidden(
          `Delegated Sub Admin access is currently ${permDoc.delegationStatus.toLowerCase()}.`,
          'DELEGATION_SUSPENDED'
        );
      }
      const effective = resolveEffectivePermissions(req.user, permDoc);
      req.effectivePermissions = effective;
      const allowed = Boolean(effective.modules?.[moduleKey]?.[action]);
      if (!allowed) {
        throw ApiError.forbidden(
          `Permission denied: '${moduleKey}.${action}' is not enabled for your Sub Admin profile.`,
          'MODULE_PERMISSION_DENIED'
        );
      }
      return next();
    }

    return next();
  });
};

module.exports = {
  authenticateUser,
  optionalAuthenticateUser,
  authorizeRoles,
  authorizeResource,
  authorizeModulePermission,
  getRowLevelQueryFilter,
};
