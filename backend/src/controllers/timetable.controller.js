const timetableService = require('../services/timetable.service');
const { formatSuccess, formatError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getPeriodTimings = asyncHandler(async (req, res) => {
  const result = await timetableService.getPeriodTimings(req.query);
  return res.status(200).json(formatSuccess(result, 'Period timings retrieved successfully'));
});

const savePeriodTimings = asyncHandler(async (req, res) => {
  const result = await timetableService.savePeriodTimings(req.body);
  return res.status(200).json(formatSuccess(result, 'Period timings updated successfully'));
});

const getClassTimetable = asyncHandler(async (req, res) => {
  const { className } = req.params;
  const result = await timetableService.getClassTimetable(className, req.query);
  return res.status(200).json(formatSuccess(result, `Retrieved timetable for ${result.className}`));
});

const getTeacherTimetable = asyncHandler(async (req, res) => {
  const { teacherRef } = req.params;
  const result = await timetableService.getTeacherTimetable(teacherRef, req.query);
  return res.status(200).json(formatSuccess(result, 'Teacher timetable retrieved successfully'));
});

const getRoomAllocations = asyncHandler(async (req, res) => {
  const result = await timetableService.getRoomAllocations(req.query);
  return res.status(200).json(formatSuccess(result, 'Classroom allocations retrieved successfully'));
});

const validateConflict = asyncHandler(async (req, res) => {
  const result = await timetableService.checkConflict(req.body);
  if (result.hasConflict) {
    return res.status(409).json(
      formatError(result.message, 409, { conflict: result })
    );
  }
  return res.status(200).json(
    formatSuccess({ hasConflict: false, conflicts: [] }, 'No scheduling conflict detected. Allocation is valid.')
  );
});

const scanConflicts = asyncHandler(async (req, res) => {
  const result = await timetableService.scanConflicts(req.query);
  return res.status(200).json(formatSuccess(result, 'Timetable conflict scan completed'));
});

const assignPeriod = asyncHandler(async (req, res) => {
  const assignment = await timetableService.assignPeriod(req.body, req.user);
  return res.status(201).json(formatSuccess(assignment, 'Timetable period successfully assigned.'));
});

const updatePeriod = asyncHandler(async (req, res) => {
  const updated = await timetableService.updatePeriod(req.params.id, req.body, req.user);
  return res.status(200).json(formatSuccess(updated, 'Timetable period updated successfully.'));
});

const deletePeriod = asyncHandler(async (req, res) => {
  const result = await timetableService.deletePeriod(req.params.id);
  return res.status(200).json(formatSuccess(result, 'Timetable period removed successfully.'));
});

const publishTimetable = asyncHandler(async (req, res) => {
  const role = String(req.user?.role || '').toUpperCase();
  if (!['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(role) && req.user?._id) {
    const { SubAdminPermission } = require('../models/subAdminPermission.model');
    const pbac = await SubAdminPermission.findOne({ user: req.user._id }).select('modulePermissions').lean();
    if (pbac?.modulePermissions?.timetable && pbac.modulePermissions.timetable.publish === false) {
      return res.status(403).json({
        success: false,
        message: 'Timetable publication requires explicit Publish permission under your role hierarchy.',
      });
    }
  }
  const result = await timetableService.publishTimetable(req.body, req.user);
  const { AuditLog } = require('../models/auditLog.model');
  await AuditLog.create({
    user: req.user?.fullName || req.user?.username || 'Management',
    userId: req.user?._id,
    role: req.user?.role || 'MANAGEMENT',
    action: `TIMETABLE_${result.publicationStatus || 'PUBLISHED'}`,
    module: 'SYSTEM',
    recordReference: req.body?.publishAll
      ? `ALL (${req.body?.academicYear || 'Current AY'})`
      : `${req.body?.className || 'Class'}-${req.body?.section || 'A'}`,
    reason: req.body?.reason || `Timetable ${String(result.publicationStatus || 'PUBLISHED').toLowerCase()} by ${req.user?.role || 'Management'}`,
    result: 'SUCCESS',
  }).catch(() => {});
  return res.status(200).json(formatSuccess(result, `Timetable ${result.publicationStatus.toLowerCase()} successfully.`));
});

const getTodayTimetable = asyncHandler(async (req, res) => {
  const now = new Date();
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const day = req.query.day || days[now.getDay()];
  const className = req.query.className || 'Class 10-A';
  const academicYear = req.query.academicYear;

  const timetable = await timetableService.getTodayTimetable(day, className, academicYear);
  return res.status(200).json(formatSuccess(timetable, `Retrieved today's timetable for ${day}`));
});

const createSubstitution = asyncHandler(async (req, res) => {
  const substitution = await timetableService.createSubstitution(req.body);
  return res.status(201).json(formatSuccess(substitution, 'Teacher substitution created/updated successfully.'));
});

const getSubstitutions = asyncHandler(async (req, res) => {
  const list = await timetableService.getSubstitutions(req.query.date);
  return res.status(200).json(formatSuccess(list, 'Retrieved active substitutions'));
});

const getManagementOverview = asyncHandler(async (req, res) => {
  const result = await timetableService.getManagementTimetableOverview(req.query);
  return res.status(200).json(formatSuccess(result, 'Retrieved management timetable overview'));
});

module.exports = {
  getPeriodTimings,
  savePeriodTimings,
  getClassTimetable,
  getTeacherTimetable,
  getRoomAllocations,
  validateConflict,
  scanConflicts,
  assignPeriod,
  updatePeriod,
  deletePeriod,
  publishTimetable,
  getTodayTimetable,
  createSubstitution,
  getSubstitutions,
  getManagementOverview,
};
