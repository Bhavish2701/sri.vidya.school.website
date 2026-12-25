const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');
const {
  SchoolEvent,
  EVENT_CATEGORIES,
  EVENT_STATUSES,
  PARTICIPATION_STATUSES,
} = require('../models/event.model');
const { Student } = require('../models/student.model');
const { Notification } = require('../models/notification.model');
const { AuditLog } = require('../models/auditLog.model');
const { authenticateUser, authorizeRoles, authorizeModulePermission } = require('../middleware/rbac.middleware');

function logEventAudit(req, action, eventObj, reason) {
  AuditLog.create({
    user: req.user?.fullName || req.user?.username || 'Staff',
    userId: req.user?._id || req.user?.id || null,
    role: req.user?.role || 'OFFICE',
    action,
    module: 'COMMUNICATION',
    recordReference: String(eventObj?.eventId || eventObj?._id || 'EVENT'),
    reason: reason || action,
    result: 'SUCCESS',
  }).catch(() => {});
}

const EVENT_MANAGER_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'ADMIN',
  'SUB_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'OFFICE',
];

const EVENT_PARTICIPATION_ROLES = [...EVENT_MANAGER_ROLES, 'TEACHER'];

const EVENT_DELETE_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'];
const EVENT_REVIEW_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'];

function startOfTodayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.use(authenticateUser);
router.use((req, res, next) => {
  const action = req.path.includes('/announcements')
    ? 'publish'
    : req.method === 'GET'
    ? 'view'
    : req.method === 'POST'
    ? 'create'
    : req.method === 'PATCH'
    ? 'edit'
    : 'delete';
  return authorizeModulePermission('events', action)(req, res, next);
});

// GET /api/v1/events
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const baseFilter = {};
    if (req.query.academicYear) baseFilter.academicYear = req.query.academicYear;

    const filter = { ...baseFilter };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;

    const andConditions = [];
    const todayStart = startOfTodayUtc();
    const timeline = String(req.query.timeline || '').toUpperCase();

    if (timeline === 'PAST') {
      andConditions.push({
        $or: [
          { status: 'COMPLETED' },
          { status: { $ne: 'CANCELLED' }, endDate: { $lt: todayStart } },
          { status: { $ne: 'CANCELLED' }, endDate: null, startDate: { $lt: todayStart } },
        ],
      });
    } else if (timeline === 'UPCOMING') {
      andConditions.push({
        status: { $in: ['UPCOMING', 'ONGOING'] },
        $or: [
          { endDate: { $gte: todayStart } },
          { endDate: null, startDate: { $gte: todayStart } },
        ],
      });
    }

    if (req.query.search && String(req.query.search).trim()) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      andConditions.push({
        $or: [
          { title: rx },
          { eventId: rx },
          { venue: rx },
          { venueDetails: rx },
          { organizer: rx },
          { description: rx },
          { category: rx },
        ],
      });
    }

    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }

    const sortOrder = timeline === 'PAST' ? { startDate: -1, createdAt: -1 } : { startDate: 1, createdAt: -1 };
    const [events, allForSummary] = await Promise.all([
      SchoolEvent.find(filter).sort(sortOrder).limit(150).lean(),
      SchoolEvent.find(baseFilter).select('status startDate endDate participants announcements').lean(),
    ]);

    const summary = allForSummary.reduce(
      (acc, ev) => {
        acc.total += 1;
        if (ev.status === 'PROPOSED') acc.proposed += 1;
        if (ev.status === 'UPCOMING') acc.upcoming += 1;
        if (ev.status === 'ONGOING') acc.ongoing += 1;
        if (ev.status === 'COMPLETED') acc.completed += 1;
        if (ev.status === 'CANCELLED') acc.cancelled += 1;
        if (ev.status === 'REJECTED') acc.rejected += 1;
        const effectiveEnd = ev.endDate ? new Date(ev.endDate) : new Date(ev.startDate);
        if (ev.status === 'COMPLETED' || (!['CANCELLED', 'PROPOSED', 'REJECTED'].includes(ev.status) && effectiveEnd < todayStart)) {
          acc.pastCount += 1;
        }
        acc.totalParticipants += Array.isArray(ev.participants) ? ev.participants.length : 0;
        acc.totalAnnouncements += Array.isArray(ev.announcements) ? ev.announcements.length : 0;
        return acc;
      },
      {
        total: 0,
        proposed: 0,
        upcoming: 0,
        ongoing: 0,
        completed: 0,
        cancelled: 0,
        rejected: 0,
        pastCount: 0,
        totalParticipants: 0,
        totalAnnouncements: 0,
      }
    );

    return sendSuccess(
      res,
      {
        events,
        total: events.length,
        summary,
        meta: {
          categories: EVENT_CATEGORIES,
          statuses: EVENT_STATUSES,
          participationStatuses: PARTICIPATION_STATUSES,
        },
      },
      'School events retrieved'
    );
  })
);

// POST /api/v1/events
router.post(
  '/',
  authorizeRoles(...EVENT_MANAGER_ROLES),
  asyncHandler(async (req, res) => {
    const {
      title,
      category,
      startDate,
      endDate,
      startTime,
      endTime,
      venue,
      venueDetails,
      organizer,
      targetAudience,
      description,
      status,
      academicYear,
      highlightsSummary,
      proposedByName,
      proposalNotes,
      participants,
    } = req.body;

    if (!title || !startDate) {
      throw new ApiError(400, 'Event title and startDate are required');
    }

    const parsedStart = new Date(startDate);
    if (Number.isNaN(parsedStart.getTime())) {
      throw new ApiError(400, 'Invalid startDate provided');
    }
    const parsedEnd = endDate ? new Date(endDate) : parsedStart;
    if (Number.isNaN(parsedEnd.getTime())) {
      throw new ApiError(400, 'Invalid endDate provided');
    }

    const normalizedStatus = status || 'UPCOMING';
    const event = await SchoolEvent.create({
      title: String(title).trim(),
      category: category || 'Academic',
      startDate: parsedStart,
      endDate: parsedEnd,
      startTime: startTime || '',
      endTime: endTime || '',
      venue: venue || 'Main Campus Auditorium',
      venueDetails: venueDetails || '',
      organizer: organizer || 'School Management',
      targetAudience: targetAudience || 'All Students & Staff',
      description: description || '',
      status: normalizedStatus,
      academicYear: academicYear || '2026-2027',
      highlightsSummary: highlightsSummary || '',
      proposedByName: proposedByName || req.user?.fullName || req.user?.username || '',
      proposalNotes: proposalNotes || '',
      completedAt: normalizedStatus === 'COMPLETED' ? new Date() : null,
      participants: Array.isArray(participants) ? participants : [],
      createdBy: req.user.id,
    });

    logEventAudit(req, 'CREATED_SCHOOL_EVENT', event, `Created event: ${event.title}`);
    return sendSuccess(res, { event }, 'School event created', 201);
  })
);

// PATCH /api/v1/events/:id
router.patch(
  '/:id',
  authorizeRoles(...EVENT_MANAGER_ROLES),
  asyncHandler(async (req, res) => {
    const event = await SchoolEvent.findById(req.params.id);
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const allowedFields = [
      'title',
      'category',
      'startDate',
      'endDate',
      'startTime',
      'endTime',
      'venue',
      'venueDetails',
      'organizer',
      'targetAudience',
      'description',
      'status',
      'academicYear',
      'highlightsSummary',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === 'startDate' || field === 'endDate') {
          if (req.body[field]) {
            const d = new Date(req.body[field]);
            if (Number.isNaN(d.getTime())) {
              throw new ApiError(400, `Invalid ${field} provided`);
            }
            event[field] = d;
          }
        } else {
          event[field] = req.body[field];
        }
      }
    });

    if (event.status === 'COMPLETED' && !event.completedAt) {
      event.completedAt = new Date();
    }

    await event.save();
    return sendSuccess(res, { event }, 'School event updated');
  })
);

// PATCH /api/v1/events/:id/review-proposal
router.patch(
  '/:id/review-proposal',
  authorizeRoles(...EVENT_REVIEW_ROLES),
  asyncHandler(async (req, res) => {
    const event = await SchoolEvent.findById(req.params.id);
    if (!event) {
      throw new ApiError(404, 'Event proposal not found');
    }
    const decision = String(req.body.decision || '').trim().toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      throw new ApiError(400, 'Decision must be APPROVED or REJECTED');
    }
    event.status = decision === 'APPROVED' ? 'UPCOMING' : 'REJECTED';
    event.reviewedByName = req.user?.fullName || req.user?.username || 'Sub Super Admin';
    event.reviewedAt = new Date();
    event.reviewRemarks = String(req.body.remarks || '').trim();
    await event.save();

    logEventAudit(req, `REVIEW_EVENT_PROPOSAL_${decision}`, event, event.reviewRemarks || `Event proposal ${decision.toLowerCase()}`);
    return sendSuccess(res, { event }, `Event proposal ${decision.toLowerCase()}`);
  })
);

// POST /api/v1/events/:id/participants
router.post(
  '/:id/participants',
  authorizeRoles(...EVENT_PARTICIPATION_ROLES),
  asyncHandler(async (req, res) => {
    const event = await SchoolEvent.findById(req.params.id);
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const {
      studentId,
      admissionNo,
      studentName,
      class: className,
      section,
      roleOrActivity,
      house,
      attendanceStatus,
      awardOrNotes,
      remarks,
    } = req.body;

    let resolvedStudent = null;
    if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
      resolvedStudent = await Student.findById(studentId).lean();
    } else if (admissionNo && String(admissionNo).trim()) {
      resolvedStudent = await Student.findOne({
        admissionNo: String(admissionNo).trim().toUpperCase(),
      }).lean();
    }

    const finalAdmissionNo = resolvedStudent?.admissionNo || (admissionNo ? String(admissionNo).trim().toUpperCase() : '');
    const finalName = resolvedStudent?.fullName || (studentName ? String(studentName).trim() : '');
    const finalClass = resolvedStudent?.class || (className ? String(className).trim() : '');
    const finalSection = resolvedStudent?.section || (section ? String(section).trim().toUpperCase() : '');

    if (!finalName) {
      throw new ApiError(400, 'Student selection or studentName is required');
    }

    const alreadyAdded = (event.participants || []).some((p) => {
      if (resolvedStudent && p.student && String(p.student) === String(resolvedStudent._id)) return true;
      if (finalAdmissionNo && p.admissionNo && p.admissionNo === finalAdmissionNo) return true;
      return false;
    });
    if (alreadyAdded) {
      throw new ApiError(409, 'Student is already registered for this event');
    }

    event.participants.push({
      student: resolvedStudent ? resolvedStudent._id : null,
      admissionNo: finalAdmissionNo,
      studentName: finalName,
      class: finalClass,
      section: finalSection,
      roleOrActivity: roleOrActivity || 'Participant',
      house: house || '',
      attendanceStatus: attendanceStatus || 'REGISTERED',
      awardOrNotes: awardOrNotes || '',
      remarks: remarks || '',
      addedAt: new Date(),
    });

    await event.save();
    return sendSuccess(res, { event }, 'Student participation recorded', 201);
  })
);

// PATCH /api/v1/events/:id/participants/:participantId
router.patch(
  '/:id/participants/:participantId',
  authorizeRoles(...EVENT_PARTICIPATION_ROLES),
  asyncHandler(async (req, res) => {
    const event = await SchoolEvent.findById(req.params.id);
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const participant = event.participants.id(req.params.participantId);
    if (!participant) {
      throw new ApiError(404, 'Participant record not found');
    }

    ['roleOrActivity', 'house', 'attendanceStatus', 'awardOrNotes', 'remarks'].forEach((field) => {
      if (req.body[field] !== undefined) {
        participant[field] = req.body[field];
      }
    });

    await event.save();
    return sendSuccess(res, { event }, 'Participant record updated');
  })
);

// DELETE /api/v1/events/:id/participants/:participantId
router.delete(
  '/:id/participants/:participantId',
  authorizeRoles(...EVENT_MANAGER_ROLES),
  asyncHandler(async (req, res) => {
    const event = await SchoolEvent.findById(req.params.id);
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const participant = event.participants.id(req.params.participantId);
    if (!participant) {
      throw new ApiError(404, 'Participant record not found');
    }

    participant.deleteOne();
    await event.save();
    return sendSuccess(res, { event }, 'Participant removed from event');
  })
);

// POST /api/v1/events/:id/announcements
router.post(
  '/:id/announcements',
  authorizeRoles(...EVENT_MANAGER_ROLES),
  asyncHandler(async (req, res) => {
    const event = await SchoolEvent.findById(req.params.id);
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const { title, message, targetRole } = req.body;
    if (!message || !String(message).trim()) {
      throw new ApiError(400, 'Announcement message is required');
    }

    const normalizedTarget = ['ALL', 'STUDENT', 'PARENT', 'TEACHER'].includes(String(targetRole || '').toUpperCase())
      ? String(targetRole).toUpperCase()
      : 'ALL';
    const announcementTitle =
      title && String(title).trim() ? String(title).trim() : `${event.title} — Event Announcement`;
    const announcementMessage = String(message).trim();

    const notification = await Notification.create({
      title: announcementTitle,
      message: announcementMessage,
      type: 'EVENT',
      scope: 'INSTITUTIONAL',
      recipientRole: normalizedTarget,
      senderUser: req.user.id,
      metadata: {
        eventId: event.eventId,
        eventObjectId: String(event._id),
        venue: event.venue || '',
        category: event.category || 'Academic',
      },
    });

    event.announcements.push({
      title: announcementTitle,
      message: announcementMessage,
      targetRole: normalizedTarget,
      sentAt: new Date(),
      sentBy: req.user.id,
      sentByName: req.user.name || req.user.email || 'Administration',
      notificationId: notification._id,
    });

    await event.save();
    logEventAudit(req, 'PUBLISHED_EVENT_ANNOUNCEMENT', event, `Published announcement: ${announcementTitle}`);
    return sendSuccess(res, { event, notification }, 'Event announcement published', 201);
  })
);

// DELETE /api/v1/events/:id
router.delete(
  '/:id',
  authorizeRoles(...EVENT_DELETE_ROLES),
  asyncHandler(async (req, res) => {
    const event = await SchoolEvent.findByIdAndDelete(req.params.id);
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }
    logEventAudit(req, 'DELETED_SCHOOL_EVENT', event, `Deleted event: ${event.title}`);
    return sendSuccess(res, {}, 'School event removed');
  })
);

module.exports = router;
