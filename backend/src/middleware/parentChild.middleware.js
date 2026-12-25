const mongoose = require('mongoose');
const parentService = require('../services/parent.service');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

const verifyParentChildAccess = (paramKey = 'childId') => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const childId = req.params[paramKey];
    if (!childId) {
      throw ApiError.badRequest(`Missing child identifier parameter '${paramKey}'`);
    }

    if (!mongoose.Types.ObjectId.isValid(childId)) {
      throw ApiError.badRequest(`Invalid child ID format: '${childId}'`);
    }

    const userRole = req.user.role;
    if (!['PARENT', 'SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'].includes(userRole)) {
      throw ApiError.forbidden(
        `Role '${userRole}' is not authorized to access parent-child protected resources.`
      );
    }

    const student = await parentService.resolveAuthorizedChild(childId, req.user);
    if (!student) {
      throw ApiError.notFound(`Child with ID '${childId}' not found`);
    }

    req.child = student;
    return next();
  });
};

module.exports = {
  verifyParentChildAccess,
};
