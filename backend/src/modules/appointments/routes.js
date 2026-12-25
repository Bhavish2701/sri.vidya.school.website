const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const { sendSuccess } = require('../../utils/apiResponse');
const { Appointment, APPOINTMENT_CATEGORIES } = require('../../models/appointment.model');
const { authenticateUser, authorizeRoles } = require('../../middleware/rbac.middleware');

const OPS_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
];

const inferCategory = (reqBody = {}) => {
  if (reqBody.appointmentCategory && APPOINTMENT_CATEGORIES.includes(reqBody.appointmentCategory)) {
    return reqBody.appointmentCategory;
  }
  const roleStr = String(reqBody.hostRole || reqBody.facultyName || '').toLowerCase();
  if (roleStr.includes('vice principal')) return 'VICE_PRINCIPAL';
  if (roleStr.includes('principal')) return 'PRINCIPAL';
  if (roleStr.includes('campus') || roleStr.includes('visit') || roleStr.includes('tour')) return 'CAMPUS_VISIT';
  if (roleStr.includes('admission')) return 'ADMISSION_COUNSELING';
  return 'FACULTY_MEETING';
};

router.use(authenticateUser);

router.get(
  '/',
  authorizeRoles(...OPS_ROLES, 'TEACHER', 'PARENT'),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status && req.query.status !== 'ALL') filter.status = req.query.status;
    if (req.query.appointmentCategory && req.query.appointmentCategory !== 'ALL') {
      filter.appointmentCategory = req.query.appointmentCategory;
    }
    if (req.query.hostRole && req.query.hostRole !== 'ALL') {
      filter.hostRole = new RegExp(String(req.query.hostRole).trim(), 'i');
    }
    if (req.query.fromDate || req.query.toDate) {
      filter.date = {};
      if (req.query.fromDate) filter.date.$gte = new Date(req.query.fromDate);
      if (req.query.toDate) {
        const end = new Date(req.query.toDate);
        end.setUTCHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }
    if (req.user.role === 'PARENT') {
      filter.createdBy = req.user._id;
    } else if (req.user.role === 'TEACHER') {
      filter.$or = [
        { createdBy: req.user._id },
        { facultyName: new RegExp(req.user.fullName || req.user.username, 'i') },
      ];
    }

    let appointments = await Appointment.find(filter).sort({ date: 1, createdAt: -1 }).limit(200).lean();
    if (req.query.search && String(req.query.search).trim()) {
      const q = String(req.query.search).trim().toLowerCase();
      appointments = appointments.filter((a) =>
        `${a.appointmentId || ''} ${a.parentName || ''} ${a.parentPhone || ''} ${a.studentName || ''} ${a.facultyName || ''} ${a.agenda || ''}`
          .toLowerCase()
          .includes(q)
      );
    }

    return sendSuccess(res, appointments, 'Appointments retrieved successfully');
  })
);

router.post(
  '/book',
  authorizeRoles(...OPS_ROLES, 'TEACHER', 'PARENT'),
  asyncHandler(async (req, res) => {
    const { parentName, facultyName, date, time, agenda, forceOverride = false } = req.body;
    if (!parentName || !facultyName || !date || !time || !agenda) {
      throw new ApiError(422, 'parentName, facultyName, date, time, and agenda are required');
    }

    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new ApiError(422, 'Invalid appointment date');
    }

    const appointmentCategory = inferCategory(req.body);
    const hostRole =
      req.body.hostRole ||
      (appointmentCategory === 'VICE_PRINCIPAL'
        ? 'Vice Principal'
        : appointmentCategory === 'CAMPUS_VISIT'
        ? 'Campus Visit'
        : 'Principal');

    // Prevent accidental double-booking of Principal or Vice Principal slot on the same date & time
    if (!forceOverride && ['PRINCIPAL', 'VICE_PRINCIPAL'].includes(appointmentCategory)) {
      const dayStart = new Date(parsedDate);
      dayStart.setUTCHours(0, 0, 0, 0);
      const dayEnd = new Date(parsedDate);
      dayEnd.setUTCHours(23, 59, 59, 999);

      const conflict = await Appointment.findOne({
        appointmentCategory,
        date: { $gte: dayStart, $lte: dayEnd },
        time: String(time).trim(),
        status: { $in: ['APPROVED', 'CONFIRMED'] },
      }).lean();

      if (conflict) {
        throw ApiError.conflict(
          `${hostRole} already has a confirmed appointment (${conflict.appointmentId}) at ${time} on ${parsedDate.toISOString().slice(0, 10)}. Please choose another slot.`,
          'APPOINTMENT_SLOT_CONFLICT'
        );
      }
    }

    const isMgmt = OPS_ROLES.includes(req.user.role);
    const gatePassCode =
      appointmentCategory === 'CAMPUS_VISIT'
        ? `GP-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
        : '';

    const created = await Appointment.create({
      appointmentCategory,
      parentName,
      parentPhone: req.body.parentPhone || '',
      visitorEmail: req.body.visitorEmail || '',
      studentName: req.body.studentName || '',
      admissionNo: req.body.admissionNo || '',
      facultyName,
      hostRole,
      date: parsedDate,
      time: String(time).trim(),
      agenda,
      numberOfVisitors: Math.max(1, Number(req.body.numberOfVisitors) || 1),
      gatePassCode,
      status: isMgmt ? (req.body.status || 'CONFIRMED') : 'PENDING_APPROVAL',
      notes: req.body.notes || '',
      scheduledByName: req.user.fullName || req.user.username || 'Office Desk',
      academicYear: req.body.academicYear || '2026-2027',
      createdBy: req.user._id,
    });
    return sendSuccess(res, created, 'Appointment booked successfully', 201);
  })
);

router.patch(
  '/:id/status',
  authorizeRoles(...OPS_ROLES),
  asyncHandler(async (req, res) => {
    const doc = await Appointment.findById(req.params.id);
    if (!doc) throw ApiError.notFound('Appointment not found');

    if (req.body.status) doc.status = req.body.status;
    if (req.body.notes !== undefined) doc.notes = req.body.notes;
    if (req.body.decisionNote !== undefined) doc.decisionNote = req.body.decisionNote;
    if (req.body.date) doc.date = new Date(req.body.date);
    if (req.body.time) doc.time = String(req.body.time).trim();
    if (req.body.hostRole) doc.hostRole = req.body.hostRole;
    if (req.body.facultyName) doc.facultyName = req.body.facultyName;
    if (!doc.gatePassCode && (doc.appointmentCategory === 'CAMPUS_VISIT' || ['APPROVED', 'CONFIRMED'].includes(doc.status))) {
      doc.gatePassCode = `GP-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    }

    await doc.save();
    try {
      const { dispatchAppointmentUpdated } = require('../../services/notificationDispatcher.service');
      await dispatchAppointmentUpdated({ appointment: doc });
    } catch (_) {}
    return sendSuccess(res, doc, 'Appointment status updated');
  })
);

router.post(
  '/:id/follow-ups',
  authorizeRoles(...OPS_ROLES),
  asyncHandler(async (req, res) => {
    const doc = await Appointment.findById(req.params.id);
    if (!doc) throw ApiError.notFound('Appointment not found');
    const note = String(req.body.note || '').trim();
    if (!note) throw ApiError.badRequest('Follow-up note is required');

    doc.followUps.push({
      date: new Date(),
      note,
      recordedBy: req.user.fullName || req.user.username || 'Office Desk',
      recordedByUser: req.user._id,
    });
    if (req.body.statusAfter) doc.status = req.body.statusAfter;
    await doc.save();
    return sendSuccess(res, doc, 'Appointment follow-up recorded', 201);
  })
);

module.exports = router;
