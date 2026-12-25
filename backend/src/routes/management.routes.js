const express = require('express');
const router = express.Router();
const {
  authenticateUser,
  authorizeRoles,
  authorizeModulePermission,
} = require('../middleware/rbac.middleware');
const { User } = require('../models/user.model');
const StudentRecord = require('../models/studentRecord.model');
const { Student } = require('../models/student.model');
const { Teacher } = require('../models/teacher.model');
const AcademicYear = require('../models/academicYear.model');
const { Notification } = require('../models/notification.model');
const Message = require('../models/message.model');
const { Admission } = require('../models/admission.model');
const { AttendanceRecord, AttendanceRegister } = require('../models/attendance.model');
const Timetable = require('../models/timetable.model');
const Substitution = require('../models/substitution.model');
const timetableService = require('../services/timetable.service');
const { StaffAttendance } = require('../models/staffAttendance.model');
const { Exam, ExamSchedule, ExamMark } = require('../models/exam.model');
const ClassSection = require('../models/classSection.model');
const { SchoolClass } = require('../models/schoolClass.model');
const { Subject } = require('../models/subject.model');
const { SyllabusPlan } = require('../models/syllabusPlan.model');
const { AcademicStructureRequest, STRUCTURE_REQUEST_TYPES } = require('../models/academicStructureRequest.model');
const { DisciplineIncident } = require('../models/discipline.model');
const { SupportTicket } = require('../models/supportTicket.model');
const { CorrectionRequest } = require('../models/correctionRequest.model');
const StudentExit = require('../models/studentExit.model');
const { SchoolEvent } = require('../models/event.model');
const { ContactEnquiry } = require('../models/contactEnquiry.model');
const feeService = require('../services/fee.service');
const certificateService = require('../services/certificate.service');
const examService = require('../services/exam.service');
const leaveService = require('../services/leave.service');
const Fee = require('../models/fee.model');
const { Payment } = require('../models/payment.model');
const { Leave } = require('../models/leave.model');
const { TransportRoute } = require('../models/transportRoute.model');
const { TransportVehicle } = require('../models/transportVehicle.model');
const { AuditLog } = require('../models/auditLog.model');
const { StaffTask } = require('../models/staffTask.model');
const { SchoolNotice } = require('../models/schoolNotice.model');
const { CertificateRecord } = require('../models/certificateRecord.model');
const { FeeApprovalRequest } = require('../models/feeApprovalRequest.model');
const { Appointment } = require('../models/appointment.model');
const { SecurityEvent } = require('../models/securityMonitoring.model');
const DataBreachIncident = require('../models/dataBreachIncident.model');
const { ReportExportPolicy, REPORT_TYPES, EXPORT_FORMATS } = require('../models/reportExportPolicy.model');
const { SubAdminPermission, SUB_ADMIN_CATEGORIES, RECORD_SCOPES } = require('../models/subAdminPermission.model');
const {
  PERMISSION_ACTIONS,
  MODULES_CATALOG,
  AUTHORITY_COMPARISON_MATRIX,
  HIERARCHY_TIERS,
  SUB_ADMIN_PRESETS,
  getHierarchyTierForRole,
  resolveEffectivePermissions,
} = require('../utils/permissionMatrix');
const { generateCsv, generateExcelXml, generateSimplePdf } = require('../utils/reportGenerators');
const asyncHandler = require('../utils/asyncHandler');
const liveSyncBus = require('../utils/liveSyncBus');

const dashboardController = require('../controllers/dashboard.controller');

router.get(
  '/dashboard/overview',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE'),
  dashboardController.getManagementDashboard
);

router.get(
  '/overview',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'),
  asyncHandler(async (req, res) => {
    const [totalUsers, studentsCount, teachersCount, parentsCount, recordsCount, activeYearDoc] = await Promise.all([
      User.countDocuments({ isActive: true }),
      Student.countDocuments({ status: 'ACTIVE' }),
      Teacher.countDocuments({ status: 'ACTIVE' }),
      User.countDocuments({ role: 'PARENT', isActive: true }),
      StudentRecord.countDocuments(),
      AcademicYear.findOne({ isCurrent: true }).lean(),
    ]);

    res.status(200).json({
      success: true,
      message: 'School management dashboard overview retrieved',
      data: {
        authorizedManager: {
          username: req.user.username,
          role: req.user.role,
          fullName: req.user.fullName,
        },
        metrics: {
          totalUsers,
          studentsCount,
          teachersCount,
          parentsCount,
          recordsCount,
          academicYear: activeYearDoc ? activeYearDoc.name : null,
        },
      },
    });
  })
);

router.get(
  '/notifications',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const notifications = await Notification.find({
      $or: [
        { recipientUser: req.user._id },
        { recipientRole: { $in: ['ALL', 'MANAGEMENT', req.user.role] } },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.status(200).json({
      success: true,
      data: { notifications, unreadCount },
    });
  })
);

router.post(
  '/notifications',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const { title, message, type = 'ANNOUNCEMENT', recipientRole = 'ALL', recipientUser = null } = req.body;
    const created = await Notification.create({
      title,
      message,
      type,
      recipientRole,
      recipientUser,
      senderUser: req.user._id,
    });
    liveSyncBus.emitSync('COMMUNICATION', 'CREATED', { entityId: created._id });
    res.status(201).json({ success: true, data: { notification: created } });
  })
);

router.patch(
  '/notifications/read-all',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN'),
  asyncHandler(async (req, res) => {
    await Notification.updateMany(
      {
        isRead: false,
        $or: [
          { recipientUser: req.user._id },
          { recipientRole: { $in: ['ALL', 'MANAGEMENT', req.user.role] } },
        ],
      },
      { $set: { isRead: true } }
    );
    liveSyncBus.emitSync('COMMUNICATION', 'UPDATED');
    res.status(200).json({ success: true, message: 'All notifications marked as read' });
  })
);

const ADMIN_PORTAL_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
  'SUB_ADMIN',
  'ADMIN',
  'OFFICE',
];

const COMMUNICATION_ALL_ROLES = [
  ...ADMIN_PORTAL_ROLES,
  'TEACHER',
  'PARENT',
  'STUDENT',
  'TRANSPORT',
  'FINANCE',
];

router.get(
  '/communication/directory',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const [users, teacherProfiles] = await Promise.all([
      User.find({ isActive: { $ne: false } })
        .select('fullName username email role status')
        .sort({ fullName: 1 })
        .lean(),
      Teacher.find({ status: { $ne: 'RESIGNED' } })
        .select('fullName email employeeId designation department userId')
        .lean(),
    ]);

    const teacherByEmail = new Map();
    const teacherByUserId = new Map();
    teacherProfiles.forEach((t) => {
      if (t.email) teacherByEmail.set(t.email.toLowerCase(), t);
      if (t.userId) teacherByUserId.set(String(t.userId), t);
    });

    const enriched = users.map((u) => {
      const tp =
        teacherByUserId.get(String(u._id)) ||
        (u.email ? teacherByEmail.get(u.email.toLowerCase()) : null);
      return {
        _id: u._id,
        fullName: u.fullName || tp?.fullName || u.username || u.email,
        email: u.role === 'PARENT' ? '' : u.email || '',
        role: u.role,
        designation: tp?.designation || u.role,
        department: tp?.department || '',
        employeeId: tp?.employeeId || '',
      };
    });

    const teachers = enriched.filter((u) => u.role === 'TEACHER');
    const internalAdmins = enriched.filter((u) => ADMIN_PORTAL_ROLES.includes(u.role));
    const staff = enriched.filter((u) =>
      [...ADMIN_PORTAL_ROLES, 'TRANSPORT', 'FINANCE', 'ACCOUNTANT', 'LIBRARIAN'].includes(u.role)
    );
    const parents = enriched.filter((u) => u.role === 'PARENT');

    res.status(200).json({
      success: true,
      data: {
        users: enriched,
        teachers,
        staff,
        internalAdmins,
        parents,
      },
    });
  })
);

router.get(
  '/messages',
  authenticateUser,
  authorizeRoles(...COMMUNICATION_ALL_ROLES),
  asyncHandler(async (req, res) => {
    const isAdminUser = ADMIN_PORTAL_ROLES.includes(req.user.role);
    const filter = isAdminUser
      ? {}
      : { $or: [{ sender: req.user._id }, { recipient: req.user._id }] };

    if (!isAdminUser) {
      filter.channelType = { $ne: 'INTERNAL_ADMIN' };
    }

    if (req.query.channelType && req.query.channelType !== 'ALL') {
      filter.channelType = req.query.channelType;
    }
    if (req.query.status && req.query.status !== 'ALL') {
      filter.status = req.query.status;
    }
    if (req.query.priority && req.query.priority !== 'ALL') {
      filter.priority = req.query.priority;
    }

    const box = String(req.query.box || 'ALL').toUpperCase();
    if (box === 'INBOX') {
      filter.recipient = req.user._id;
    } else if (box === 'SENT') {
      filter.sender = req.user._id;
    }

    const baseScopeFilter = isAdminUser
      ? {}
      : {
          $or: [{ sender: req.user._id }, { recipient: req.user._id }],
          channelType: { $ne: 'INTERNAL_ADMIN' },
        };

    const [rawMessages, allForSummary] = await Promise.all([
      Message.find(filter)
        .populate('sender', 'fullName role email')
        .populate('recipient', 'fullName role email')
        .populate('student', 'admissionNo fullName class section')
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(150)
        .lean(),
      Message.find(baseScopeFilter)
        .select('sender recipient channelType status isRead replies')
        .lean(),
    ]);

    let messages = rawMessages;
    if (req.query.search && String(req.query.search).trim()) {
      const q = String(req.query.search).trim().toLowerCase();
      messages = rawMessages.filter((m) =>
        `${m.subject || ''} ${m.body || ''} ${m.sender?.fullName || ''} ${m.recipient?.fullName || ''} ${m.student?.fullName || ''} ${m.student?.admissionNo || ''}`
          .toLowerCase()
          .includes(q)
      );
    }

    const myId = String(req.user._id);
    const summary = allForSummary.reduce(
      (acc, m) => {
        acc.total += 1;
        if (!m.isRead && (String(m.recipient) === myId || isAdminUser)) {
          acc.unread += 1;
        }
        if (m.status === 'REPLIED' || (Array.isArray(m.replies) && m.replies.length > 0)) {
          acc.replied += 1;
        }
        if (m.channelType === 'PARENT_ENQUIRY') acc.parentEnquiries += 1;
        if (m.channelType === 'TEACHER_COMM') acc.teacherComm += 1;
        if (m.channelType === 'STAFF_COMM') acc.staffComm += 1;
        if (m.channelType === 'INTERNAL_ADMIN') acc.internalAdmin += 1;
        return acc;
      },
      {
        total: 0,
        unread: 0,
        replied: 0,
        parentEnquiries: 0,
        teacherComm: 0,
        staffComm: 0,
        internalAdmin: 0,
      }
    );

    res.status(200).json({
      success: true,
      data: {
        messages,
        total: messages.length,
        summary,
      },
    });
  })
);

router.post(
  '/messages',
  authenticateUser,
  authorizeRoles(...COMMUNICATION_ALL_ROLES),
  asyncHandler(async (req, res) => {
    const {
      recipientId,
      studentId,
      subject,
      body,
      channelType,
      priority = 'NORMAL',
      categoryTag = '',
    } = req.body;

    if (!subject || !String(subject).trim() || !body || !String(body).trim()) {
      return res.status(400).json({ success: false, message: 'Subject and message body are required' });
    }

    const isAdminUser = ADMIN_PORTAL_ROLES.includes(req.user.role);
    let resolvedChannel = Message.CHANNEL_TYPES.includes(channelType) ? channelType : 'GENERAL';
    if (resolvedChannel === 'INTERNAL_ADMIN' && !isAdminUser) {
      return res.status(403).json({
        success: false,
        message: 'Only authorized administrative staff can post internal administrative messages',
      });
    }

    let resolvedRecipient = req.user._id;
    let recipientDoc = null;
    if (recipientId) {
      recipientDoc = await User.findById(recipientId).select('fullName role email').lean();
      if (!recipientDoc) {
        return res.status(404).json({ success: false, message: 'Recipient user not found' });
      }
      resolvedRecipient = recipientDoc._id;

      if (!channelType || channelType === 'GENERAL') {
        if (recipientDoc.role === 'TEACHER') resolvedChannel = 'TEACHER_COMM';
        else if (recipientDoc.role === 'PARENT') resolvedChannel = 'PARENT_ENQUIRY';
        else if (ADMIN_PORTAL_ROLES.includes(recipientDoc.role)) resolvedChannel = 'STAFF_COMM';
      }
    }

    const msg = await Message.create({
      sender: req.user._id,
      recipient: resolvedRecipient,
      student: studentId || undefined,
      channelType: resolvedChannel,
      priority: Message.PRIORITY_LEVELS.includes(priority) ? priority : 'NORMAL',
      categoryTag: String(categoryTag || '').trim(),
      subject: String(subject).trim(),
      body: String(body).trim(),
      status: 'SENT',
      isRead: false,
    });

    if (String(resolvedRecipient) !== String(req.user._id)) {
      await Notification.create({
        title: `${resolvedChannel === 'INTERNAL_ADMIN' ? '[Internal] ' : ''}${String(subject).trim()}`,
        message: String(body).trim(),
        type: resolvedChannel === 'PARENT_ENQUIRY' ? 'PARENT_MESSAGE' : 'GENERAL',
        scope: 'PRIVATE',
        recipientUser: resolvedRecipient,
        recipientRole: recipientDoc?.role || 'ALL',
        senderUser: req.user._id,
      }).catch(() => {});
    }

    const populated = await Message.findById(msg._id)
      .populate('sender', 'fullName role email')
      .populate('recipient', 'fullName role email')
      .populate('student', 'admissionNo fullName class section')
      .lean();

    liveSyncBus.emitSync('COMMUNICATION', 'CREATED', { entityId: msg._id });
    res.status(201).json({ success: true, data: { message: populated || msg } });
  })
);

router.post(
  '/messages/:id/reply',
  authenticateUser,
  authorizeRoles(...COMMUNICATION_ALL_ROLES),
  asyncHandler(async (req, res) => {
    const bodyText = String(req.body.body || '').trim();
    if (!bodyText) {
      return res.status(400).json({ success: false, message: 'Reply body is required' });
    }

    const msg = await Message.findById(req.params.id);
    if (!msg) {
      return res.status(404).json({ success: false, message: 'Message thread not found' });
    }

    const isAdminUser = ADMIN_PORTAL_ROLES.includes(req.user.role);
    if (msg.channelType === 'INTERNAL_ADMIN' && !isAdminUser) {
      return res.status(403).json({ success: false, message: 'Forbidden: Internal administrative thread' });
    }
    if (
      !isAdminUser &&
      String(msg.sender) !== String(req.user._id) &&
      String(msg.recipient) !== String(req.user._id)
    ) {
      return res.status(403).json({ success: false, message: 'Forbidden: Not a participant in this thread' });
    }

    msg.replies.push({
      sender: req.user._id,
      senderName: req.user.fullName || req.user.username || 'Staff',
      senderRole: req.user.role,
      body: bodyText,
      sentAt: new Date(),
    });
    msg.status = 'REPLIED';
    msg.repliedAt = new Date();
    msg.isRead = true;
    if (!msg.readAt) msg.readAt = new Date();
    await msg.save();

    const notifyTarget = String(msg.sender) === String(req.user._id) ? msg.recipient : msg.sender;
    if (notifyTarget && String(notifyTarget) !== String(req.user._id)) {
      await Notification.create({
        title: `Reply: ${msg.subject}`,
        message: bodyText,
        type: 'GENERAL',
        scope: 'PRIVATE',
        recipientUser: notifyTarget,
        senderUser: req.user._id,
      }).catch(() => {});
    }

    const populated = await Message.findById(msg._id)
      .populate('sender', 'fullName role email')
      .populate('recipient', 'fullName role email')
      .populate('student', 'admissionNo fullName class section')
      .lean();

    liveSyncBus.emitSync('COMMUNICATION', 'UPDATED', { entityId: msg._id });
    res.status(200).json({ success: true, data: { message: populated } });
  })
);

router.patch(
  '/messages/:id/status',
  authenticateUser,
  authorizeRoles(...COMMUNICATION_ALL_ROLES),
  asyncHandler(async (req, res) => {
    const msg = await Message.findById(req.params.id);
    if (!msg) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    const isAdminUser = ADMIN_PORTAL_ROLES.includes(req.user.role);
    if (msg.channelType === 'INTERNAL_ADMIN' && !isAdminUser) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    if (
      !isAdminUser &&
      String(msg.sender) !== String(req.user._id) &&
      String(msg.recipient) !== String(req.user._id)
    ) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const nextStatus = String(req.body.status || 'READ').toUpperCase();
    if (!Message.COMMUNICATION_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid communication status' });
    }

    msg.status = nextStatus;
    if (nextStatus === 'READ' || nextStatus === 'REPLIED') {
      msg.isRead = true;
      if (!msg.readAt) msg.readAt = new Date();
    }
    await msg.save();

    const populated = await Message.findById(msg._id)
      .populate('sender', 'fullName role email')
      .populate('recipient', 'fullName role email')
      .populate('student', 'admissionNo fullName class section')
      .lean();

    liveSyncBus.emitSync('COMMUNICATION', 'UPDATED', { entityId: msg._id });
    res.status(200).json({ success: true, data: { message: populated } });
  })
);

router.patch(
  '/messages/read-all',
  authenticateUser,
  authorizeRoles(...COMMUNICATION_ALL_ROLES),
  asyncHandler(async (req, res) => {
    const isAdminUser = ADMIN_PORTAL_ROLES.includes(req.user.role);
    const filter = isAdminUser
      ? { isRead: false }
      : { recipient: req.user._id, isRead: false, channelType: { $ne: 'INTERNAL_ADMIN' } };

    await Message.updateMany(filter, {
      $set: { isRead: true, status: 'READ', readAt: new Date() },
    });
    liveSyncBus.emitSync('COMMUNICATION', 'UPDATED');
    res.status(200).json({ success: true, message: 'Inbox messages marked as read' });
  })
);

router.get(
  '/reports-analytics',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  authorizeModulePermission('analytics', 'view'),
  asyncHandler(async (req, res) => {
    const academicYear = req.query.academicYear && req.query.academicYear !== 'ALL'
      ? String(req.query.academicYear).trim()
      : null;
    const classFilter = req.query.class && req.query.class !== 'ALL'
      ? String(req.query.class).trim()
      : null;
    const sectionFilter = req.query.section && req.query.section !== 'ALL'
      ? String(req.query.section).trim().toUpperCase()
      : null;
    const departmentFilter = req.query.department && req.query.department !== 'ALL'
      ? String(req.query.department).trim()
      : null;
    const days = Math.min(365, Math.max(1, parseInt(req.query.days, 10) || 30));

    let sinceDate = new Date(Date.now() - days * 86400000);
    let untilDate = null;
    const rawFromDate = req.query.fromDate ? String(req.query.fromDate).trim() : '';
    const rawToDate = req.query.toDate ? String(req.query.toDate).trim() : '';
    if (rawFromDate) {
      const parsedFrom = new Date(rawFromDate);
      if (!Number.isNaN(parsedFrom.getTime())) sinceDate = parsedFrom;
    }
    if (rawToDate) {
      const parsedTo = new Date(rawToDate);
      if (!Number.isNaN(parsedTo.getTime())) {
        parsedTo.setHours(23, 59, 59, 999);
        untilDate = parsedTo;
      }
    }

    const dateRangeQuery = untilDate ? { $gte: sinceDate, $lte: untilDate } : { $gte: sinceDate };

    const studentFilter = {};
    if (classFilter) studentFilter.class = classFilter;
    if (sectionFilter) studentFilter.section = sectionFilter;

    const admissionFilter = {};
    if (academicYear) admissionFilter.academicYear = academicYear;
    if (classFilter) admissionFilter.applyingClass = classFilter;
    if (rawFromDate || rawToDate) admissionFilter.createdAt = dateRangeQuery;

    const attendanceFilter = { date: dateRangeQuery };
    if (academicYear) attendanceFilter.academicYear = academicYear;
    if (classFilter) attendanceFilter.class = classFilter;
    if (sectionFilter) attendanceFilter.section = sectionFilter;

    const staffAttFilter = { date: dateRangeQuery };
    if (departmentFilter) staffAttFilter.department = new RegExp(`^${departmentFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

    const teacherFilter = {};
    if (departmentFilter) teacherFilter.department = new RegExp(`^${departmentFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

    const examPeriodFilter = req.query.examPeriod && req.query.examPeriod !== 'ALL'
      ? String(req.query.examPeriod).trim()
      : null;

    const examFilter = {};
    if (academicYear) examFilter.academicYear = academicYear;
    if (examPeriodFilter) {
      if (/^[a-f\d]{24}$/i.test(examPeriodFilter)) {
        examFilter._id = examPeriodFilter;
      } else {
        examFilter.examType = examPeriodFilter;
      }
    }

    const examMarkFilter = {};
    if (academicYear) examMarkFilter.academicYear = academicYear;
    if (classFilter) examMarkFilter.class = classFilter;
    if (sectionFilter) examMarkFilter.section = sectionFilter;
    if (examPeriodFilter && /^[a-f\d]{24}$/i.test(examPeriodFilter)) {
      examMarkFilter.exam = examPeriodFilter;
    }

    const feeFilter = {};
    if (academicYear) feeFilter.academicYear = academicYear;

    const leaveFilter = {};
    if (rawFromDate || rawToDate) {
      leaveFilter.createdAt = dateRangeQuery;
    } else if (academicYear) {
      leaveFilter.createdAt = { $gte: new Date(Date.now() - 365 * 86400000) };
    }
    if (departmentFilter) {
      leaveFilter.department = new RegExp(`^${departmentFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }

    const [
      students,
      admissions,
      studentAttendance,
      teachers,
      allDepartmentTeachers,
      staffAttendance,
      exams,
      examMarks,
      fees,
      leaves,
      routes,
      vehicles,
      auditLogs,
      tasks,
      noticesCount,
      certificatesCount,
    ] = await Promise.all([
      Student.find(studentFilter).select('_id class section gender status transportDetails').lean(),
      Admission.find(admissionFilter).select('status applyingClass admissionSource createdAt').lean(),
      AttendanceRecord.find(attendanceFilter).select('class section status date').lean(),
      Teacher.find(teacherFilter).select('department designation status').lean(),
      Teacher.find().select('department').lean(),
      StaffAttendance.find(staffAttFilter).select('status department date').lean(),
      Exam.find(examFilter).select('name examType status resultsPublished academicYear').lean(),
      ExamMark.find(examMarkFilter).select('class section percentage overallGrade resultStatus').lean(),
      Fee.find(feeFilter).select('totalAmount concessionAmount paidAmount dueAmount status payments student').lean(),
      Leave.find(leaveFilter).select('leaveType status daysCount department').lean(),
      TransportRoute.find().select('routeCode routeName busNumber annualFee monthlyFee status stops').lean(),
      TransportVehicle.find().select('busNumber capacity status').lean(),
      AuditLog.find({ createdAt: dateRangeQuery })
        .sort({ createdAt: -1 })
        .limit(100)
        .select('user role action module result createdAt')
        .lean(),
      StaffTask.find().select('status priority').lean(),
      SchoolNotice.countDocuments({ publicationStatus: 'PUBLISHED' }),
      CertificateRecord.countDocuments(),
    ]);

    const departmentOptions = Array.from(
      new Set(
        allDepartmentTeachers
          .map((t) => String(t.department || '').trim())
          .filter(Boolean)
      )
    ).sort();

    const filteredStudentIds = new Set(students.map((s) => String(s._id)));
    const scopedFees = (classFilter || sectionFilter)
      ? fees.filter((f) => f.student && filteredStudentIds.has(String(f.student)))
      : fees;

    // 1. Student Strength
    const activeStudents = students.filter((s) => !s.status || s.status === 'ACTIVE');
    const genderCounts = { male: 0, female: 0, other: 0 };
    const classStrengthMap = new Map();
    const classOrder = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

    activeStudents.forEach((s) => {
      const g = String(s.gender || '').toLowerCase();
      if (g === 'male') genderCounts.male += 1;
      else if (g === 'female') genderCounts.female += 1;
      else genderCounts.other += 1;

      const cls = s.class || 'Unassigned';
      if (!classStrengthMap.has(cls)) {
        classStrengthMap.set(cls, { class: cls, total: 0, male: 0, female: 0, sections: {} });
      }
      const row = classStrengthMap.get(cls);
      row.total += 1;
      if (g === 'male') row.male += 1;
      if (g === 'female') row.female += 1;
      const sec = s.section || 'A';
      row.sections[sec] = (row.sections[sec] || 0) + 1;
    });

    const classBreakdown = Array.from(classStrengthMap.values()).sort((a, b) => {
      const ia = classOrder.indexOf(a.class);
      const ib = classOrder.indexOf(b.class);
      if (ia === -1 && ib === -1) return a.class.localeCompare(b.class);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });

    // 2. Admission Statistics
    const admissionByStatus = {};
    const admissionBySource = {};
    const admissionByClass = {};
    admissions.forEach((a) => {
      admissionByStatus[a.status || 'SUBMITTED'] = (admissionByStatus[a.status || 'SUBMITTED'] || 0) + 1;
      admissionBySource[a.admissionSource || 'ONLINE'] = (admissionBySource[a.admissionSource || 'ONLINE'] || 0) + 1;
      const cls = a.applyingClass || 'Unspecified';
      admissionByClass[cls] = (admissionByClass[cls] || 0) + 1;
    });
    const approvedAdmissions = admissionByStatus.APPROVED || 0;
    const admissionConversionRate = admissions.length > 0
      ? Number(((approvedAdmissions / admissions.length) * 100).toFixed(1))
      : 0;

    // 3. Student Attendance Analytics
    const studentAttByStatus = { PRESENT: 0, ABSENT: 0, LEAVE: 0, LATE: 0, HALF_DAY: 0, EXCUSED: 0 };
    const studentAttByClass = {};
    studentAttendance.forEach((r) => {
      studentAttByStatus[r.status] = (studentAttByStatus[r.status] || 0) + 1;
      const cls = r.class || 'General';
      if (!studentAttByClass[cls]) studentAttByClass[cls] = { class: cls, total: 0, presentLike: 0, absent: 0 };
      studentAttByClass[cls].total += 1;
      if (['PRESENT', 'LATE', 'HALF_DAY'].includes(r.status)) studentAttByClass[cls].presentLike += 1;
      if (r.status === 'ABSENT') studentAttByClass[cls].absent += 1;
    });
    const studentPresentTotal = studentAttByStatus.PRESENT + studentAttByStatus.LATE + studentAttByStatus.HALF_DAY;
    const studentAttendanceRate = studentAttendance.length > 0
      ? Number(((studentPresentTotal / studentAttendance.length) * 100).toFixed(1))
      : 0;

    // 4. Staff Attendance Analytics
    const staffAttByStatus = { PRESENT: 0, ABSENT: 0, LEAVE: 0, LATE: 0, HALF_DAY: 0 };
    const staffAttByDept = {};
    staffAttendance.forEach((r) => {
      staffAttByStatus[r.status] = (staffAttByStatus[r.status] || 0) + 1;
      const dept = r.department || 'General';
      if (!staffAttByDept[dept]) staffAttByDept[dept] = { department: dept, total: 0, present: 0, late: 0, absent: 0 };
      staffAttByDept[dept].total += 1;
      if (r.status === 'PRESENT' || r.status === 'HALF_DAY') staffAttByDept[dept].present += 1;
      if (r.status === 'LATE') {
        staffAttByDept[dept].present += 1;
        staffAttByDept[dept].late += 1;
      }
      if (r.status === 'ABSENT' || r.status === 'LEAVE') staffAttByDept[dept].absent += 1;
    });
    const staffPresentTotal = staffAttByStatus.PRESENT + staffAttByStatus.LATE + staffAttByStatus.HALF_DAY;
    const staffAttendanceRate = staffAttendance.length > 0
      ? Number(((staffPresentTotal / staffAttendance.length) * 100).toFixed(1))
      : 0;

    // 5. Academic Performance
    const resultCounts = { PASSED: 0, FAILED: 0, WITHHELD: 0, PENDING: 0 };
    const gradeDistribution = {};
    const classPerformanceMap = {};
    let marksPercentageSum = 0;

    examMarks.forEach((m) => {
      const st = m.resultStatus || 'PENDING';
      resultCounts[st] = (resultCounts[st] || 0) + 1;
      const g = m.overallGrade || 'N/A';
      gradeDistribution[g] = (gradeDistribution[g] || 0) + 1;
      marksPercentageSum += Number(m.percentage || 0);

      const cls = m.class || 'General';
      if (!classPerformanceMap[cls]) {
        classPerformanceMap[cls] = { class: cls, evaluated: 0, passed: 0, pctSum: 0 };
      }
      classPerformanceMap[cls].evaluated += 1;
      classPerformanceMap[cls].pctSum += Number(m.percentage || 0);
      if (st === 'PASSED') classPerformanceMap[cls].passed += 1;
    });

    const evaluatedMarksCount = examMarks.length;
    const avgPercentage = evaluatedMarksCount > 0
      ? Number((marksPercentageSum / evaluatedMarksCount).toFixed(1))
      : 0;
    const passDenom = resultCounts.PASSED + resultCounts.FAILED;
    const passRate = passDenom > 0
      ? Number(((resultCounts.PASSED / passDenom) * 100).toFixed(1))
      : 0;

    // 6. Fee Collection
    let totalBilled = 0;
    let totalConcession = 0;
    let totalCollected = 0;
    let totalPending = 0;
    const feeByStatus = { Paid: 0, Partial: 0, Pending: 0, Overdue: 0 };
    const paymentByMethod = {};

    scopedFees.forEach((f) => {
      totalBilled += Number(f.totalAmount || 0);
      totalConcession += Number(f.concessionAmount || 0);
      totalCollected += Number(f.paidAmount || 0);
      totalPending += Number(f.dueAmount || 0);
      feeByStatus[f.status || 'Pending'] = (feeByStatus[f.status || 'Pending'] || 0) + 1;
      (f.payments || []).forEach((p) => {
        const method = p.method || 'UPI';
        paymentByMethod[method] = (paymentByMethod[method] || 0) + Number(p.amount || 0);
      });
    });
    const netCollectible = Math.max(0, totalBilled - totalConcession);
    const collectionRate = netCollectible > 0
      ? Number(((totalCollected / netCollectible) * 100).toFixed(1))
      : 0;

    // 7. Leave Statistics
    const leaveByStatus = { PENDING: 0, UNDER_REVIEW: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0 };
    const leaveByType = {};
    let totalApprovedDays = 0;
    leaves.forEach((l) => {
      leaveByStatus[l.status || 'PENDING'] = (leaveByStatus[l.status || 'PENDING'] || 0) + 1;
      leaveByType[l.leaveType || 'CASUAL'] = (leaveByType[l.leaveType || 'CASUAL'] || 0) + 1;
      if (l.status === 'APPROVED') totalApprovedDays += Number(l.daysCount || 1);
    });

    // 8. Transport Allocation
    const transportStudents = activeStudents.filter((s) => s.transportDetails?.isApplicable);
    const routeAllocationMap = {};
    routes.forEach((r) => {
      routeAllocationMap[r.routeName] = {
        routeCode: r.routeCode,
        routeName: r.routeName,
        busNumber: r.busNumber || '—',
        status: r.status,
        stopsCount: Array.isArray(r.stops) ? r.stops.length : 0,
        annualFee: r.annualFee || 0,
        monthlyFee: r.monthlyFee || 0,
        allocatedStudents: 0,
      };
    });
    transportStudents.forEach((s) => {
      const rName = s.transportDetails?.assignedRoute || 'Unassigned Route';
      if (!routeAllocationMap[rName]) {
        routeAllocationMap[rName] = {
          routeCode: 'CUSTOM',
          routeName: rName,
          busNumber: s.transportDetails?.busNumber || '—',
          status: 'ACTIVE',
          stopsCount: 0,
          annualFee: 0,
          monthlyFee: 0,
          allocatedStudents: 0,
        };
      }
      routeAllocationMap[rName].allocatedStudents += 1;
    });
    const totalFleetCapacity = vehicles.reduce((acc, v) => acc + Number(v.capacity || 0), 0);
    const activeVehiclesCount = vehicles.filter((v) => v.status === 'ACTIVE').length;

    // 9. Administrative Activity Reports
    const auditByModule = {};
    auditLogs.forEach((log) => {
      const mod = log.module || 'SYSTEM';
      auditByModule[mod] = (auditByModule[mod] || 0) + 1;
    });
    const taskStats = { PENDING: 0, IN_PROGRESS: 0, COMPLETED: 0, OVERDUE: 0 };
    tasks.forEach((t) => {
      taskStats[t.status || 'PENDING'] = (taskStats[t.status || 'PENDING'] || 0) + 1;
    });

    res.status(200).json({
      success: true,
      message: 'Sub Admin reports and analytics aggregated successfully',
      data: {
        filters: {
          academicYear: academicYear || 'ALL',
          class: classFilter || 'ALL',
          section: sectionFilter || 'ALL',
          department: departmentFilter || 'ALL',
          fromDate: rawFromDate || '',
          toDate: rawToDate || '',
          days,
        },
        departments: departmentOptions,
        examPeriods: exams.map((e) => ({ _id: e._id, name: e.name, examType: e.examType })),
        studentStrength: {
          totalRecords: students.length,
          activeTotal: activeStudents.length,
          inactiveTotal: students.length - activeStudents.length,
          gender: genderCounts,
          classBreakdown,
        },
        admissionStats: {
          total: admissions.length,
          approved: approvedAdmissions,
          conversionRate: admissionConversionRate,
          byStatus: admissionByStatus,
          bySource: admissionBySource,
          byClass: Object.entries(admissionByClass).map(([cls, count]) => ({ class: cls, count })),
        },
        attendanceAnalytics: {
          totalRecords: studentAttendance.length,
          attendanceRate: studentAttendanceRate,
          byStatus: studentAttByStatus,
          byClass: Object.values(studentAttByClass).map((c) => ({
            ...c,
            rate: c.total > 0 ? Number(((c.presentLike / c.total) * 100).toFixed(1)) : 0,
          })),
        },
        staffAttendanceAnalytics: {
          activeStaffCount: teachers.filter((t) => !t.status || t.status === 'ACTIVE').length,
          totalRecords: staffAttendance.length,
          attendanceRate: staffAttendanceRate,
          lateArrivals: staffAttByStatus.LATE || 0,
          byStatus: staffAttByStatus,
          byDepartment: Object.values(staffAttByDept),
        },
        academicPerformance: {
          totalExams: exams.length,
          publishedExams: exams.filter((e) => e.resultsPublished).length,
          evaluatedEntries: evaluatedMarksCount,
          averagePercentage: avgPercentage,
          passRate,
          resultCounts,
          gradeDistribution,
          classPerformance: Object.values(classPerformanceMap).map((c) => ({
            class: c.class,
            evaluated: c.evaluated,
            passed: c.passed,
            averagePercentage: c.evaluated > 0 ? Number((c.pctSum / c.evaluated).toFixed(1)) : 0,
            passRate: c.evaluated > 0 ? Number(((c.passed / c.evaluated) * 100).toFixed(1)) : 0,
          })),
        },
        feeCollection: {
          recordsCount: scopedFees.length,
          totalBilled,
          totalConcession,
          netCollectible,
          totalCollected,
          totalPending,
          collectionRate,
          byStatus: feeByStatus,
          byMethod: Object.entries(paymentByMethod).map(([method, amount]) => ({ method, amount })),
        },
        leaveStats: {
          totalRequests: leaves.length,
          approvedDays: totalApprovedDays,
          byStatus: leaveByStatus,
          byType: Object.entries(leaveByType).map(([type, count]) => ({ type, count })),
        },
        transportAllocation: {
          vehiclesTotal: vehicles.length,
          activeVehicles: activeVehiclesCount,
          totalCapacity: totalFleetCapacity,
          routesTotal: routes.length,
          activeRoutes: routes.filter((r) => r.status === 'ACTIVE').length,
          allocatedStudents: transportStudents.length,
          utilizationRate:
            totalFleetCapacity > 0
              ? Number(((transportStudents.length / totalFleetCapacity) * 100).toFixed(1))
              : 0,
          routeBreakdown: Object.values(routeAllocationMap),
        },
        adminActivity: {
          auditEventsCount: auditLogs.length,
          auditByModule: Object.entries(auditByModule).map(([module, count]) => ({ module, count })),
          recentAuditLogs: auditLogs.slice(0, 20),
          tasksTotal: tasks.length,
          tasksSummary: taskStats,
          publishedNoticesCount: noticesCount,
          issuedCertificatesCount: certificatesCount,
        },
      },
    });
  })
);

const DEFAULT_EXPORT_POLICIES = {
  STUDENTS: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN', 'SUB_ADMIN', 'OFFICE'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
  ATTENDANCE: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN', 'SUB_ADMIN', 'OFFICE'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
  EXAMINATIONS: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN', 'SUB_ADMIN', 'OFFICE'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
  FEES: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'ADMIN', 'FINANCE'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
  FACULTY: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN', 'SUB_ADMIN', 'OFFICE'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
  ADMISSIONS: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN', 'SUB_ADMIN', 'OFFICE'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
  LEAVES: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN', 'SUB_ADMIN', 'OFFICE'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
  TRANSPORT: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN', 'SUB_ADMIN', 'TRANSPORT', 'OFFICE'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
  ADMINISTRATIVE: {
    allowedRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL', 'ADMIN'],
    allowedFormats: ['CSV', 'EXCEL', 'PDF', 'PRINT'],
  },
};

function computeReportExportPermission(user, reportType, policyDoc, permDoc = null) {
  const role = String(user?.role || '').toUpperCase();
  const defaults = DEFAULT_EXPORT_POLICIES[reportType] || DEFAULT_EXPORT_POLICIES.STUDENTS;
  const allowedRoles = policyDoc?.allowedRoles?.length ? policyDoc.allowedRoles : defaults.allowedRoles;
  const allowedFormats = policyDoc?.allowedFormats?.length ? policyDoc.allowedFormats : defaults.allowedFormats;
  const authorizedUsers = Array.isArray(policyDoc?.authorizedUsers)
    ? policyDoc.authorizedUsers.map((id) => String(id))
    : [];

  if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(role)) {
    return {
      reportType,
      hasRoleAccess: true,
      requiresExplicitPermission: reportType === 'FEES',
      allowedRoles,
      allowedFormats,
      canPrint: true,
      canExportCsv: allowedFormats.includes('CSV'),
      canExportExcel: allowedFormats.includes('EXCEL'),
      canExportPdf: allowedFormats.includes('PDF'),
    };
  }

  const rawModPerms =
    permDoc?.modulePermissions instanceof Map
      ? Object.fromEntries(permDoc.modulePermissions.entries())
      : permDoc?.modulePermissions || {};

  const explicitUserGrant = authorizedUsers.includes(String(user._id));
  const roleInPolicy = allowedRoles.includes(role);
  const explicitFeePerm = reportType === 'FEES' && rawModPerms?.fees?.export === true;
  const reportsExportDenied = rawModPerms?.reports?.export === false;
  const feesExportDenied = reportType === 'FEES' && rawModPerms?.fees?.export === false;

  const hasRoleAccess =
    !reportsExportDenied &&
    (reportType === 'FEES'
      ? explicitUserGrant || explicitFeePerm || (!feesExportDenied && roleInPolicy)
      : explicitUserGrant || roleInPolicy);

  return {
    reportType,
    hasRoleAccess,
    requiresExplicitPermission: reportType === 'FEES',
    allowedRoles,
    allowedFormats,
    canPrint: ADMIN_PORTAL_ROLES.includes(role),
    canExportCsv: hasRoleAccess && allowedFormats.includes('CSV'),
    canExportExcel: hasRoleAccess && allowedFormats.includes('EXCEL'),
    canExportPdf: hasRoleAccess && allowedFormats.includes('PDF'),
  };
}

async function resolveAuditEmployeeIds(logs = []) {
  const userIds = Array.from(
    new Set(logs.map((l) => l.userId).filter(Boolean).map((id) => String(id)))
  );
  if (userIds.length === 0) return new Map();

  const [users, teachers] = await Promise.all([
    User.find({ _id: { $in: userIds } }).select('_id employeeId').lean(),
    Teacher.find({ user: { $in: userIds } }).select('user employeeId').lean(),
  ]);

  const map = new Map();
  users.forEach((u) => {
    if (u.employeeId) map.set(String(u._id), u.employeeId);
  });
  teachers.forEach((t) => {
    if (t.user && t.employeeId && !map.has(String(t.user))) {
      map.set(String(t.user), t.employeeId);
    }
  });
  return map;
}

async function buildReportExportDataset(reportType, query = {}) {
  const academicYear = query.academicYear && query.academicYear !== 'ALL' ? String(query.academicYear).trim() : null;
  const classFilter = query.class && query.class !== 'ALL' ? String(query.class).trim() : null;
  const sectionFilter = query.section && query.section !== 'ALL' ? String(query.section).trim().toUpperCase() : null;
  const departmentFilter = query.department && query.department !== 'ALL' ? String(query.department).trim() : null;
  const statusFilter = query.status && query.status !== 'ALL' ? String(query.status).trim() : null;
  const search = query.search ? String(query.search).trim().toLowerCase() : '';
  const days = Math.min(365, Math.max(1, parseInt(query.days, 10) || 30));

  let sinceDate = new Date(Date.now() - days * 86400000);
  let untilDate = null;
  if (query.fromDate && String(query.fromDate).trim()) {
    const df = new Date(String(query.fromDate).trim());
    if (!Number.isNaN(df.getTime())) sinceDate = df;
  }
  if (query.toDate && String(query.toDate).trim()) {
    const dt = new Date(String(query.toDate).trim());
    if (!Number.isNaN(dt.getTime())) {
      dt.setHours(23, 59, 59, 999);
      untilDate = dt;
    }
  }
  const dateRangeQuery = untilDate ? { $gte: sinceDate, $lte: untilDate } : { $gte: sinceDate };

  const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '—');
  const matchSearch = (row, cols) => {
    if (!search) return true;
    return cols.some((c) => String(row[c.key] ?? '').toLowerCase().includes(search));
  };

  if (reportType === 'LEAVES') {
    const filter = {};
    if (query.fromDate || query.toDate) {
      filter.startDate = dateRangeQuery;
    } else if (query.days) {
      filter.createdAt = dateRangeQuery;
    }
    if (statusFilter) filter.status = statusFilter;
    if (departmentFilter) {
      filter.department = new RegExp(`^${departmentFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }

    const docs = await Leave.find(filter)
      .populate('teacher', 'fullName employeeId department designation')
      .sort({ startDate: -1, createdAt: -1 })
      .limit(500)
      .lean();

    const columns = [
      { key: 'employeeId', label: 'Employee ID' },
      { key: 'employeeName', label: 'Staff Name' },
      { key: 'department', label: 'Department' },
      { key: 'leaveType', label: 'Leave Type' },
      { key: 'startDate', label: 'Start Date' },
      { key: 'endDate', label: 'End Date' },
      { key: 'daysCount', label: 'Days' },
      { key: 'status', label: 'Status' },
      { key: 'reviewedByName', label: 'Reviewed By' },
    ];

    const rows = docs
      .map((l) => ({
        _id: l._id,
        employeeId: l.employeeId || l.teacher?.employeeId || '—',
        employeeName: l.employeeName || l.teacher?.fullName || 'Staff Member',
        department: l.department || l.teacher?.department || 'General',
        leaveType: l.leaveType || 'CASUAL',
        startDate: fmtDate(l.startDate),
        endDate: fmtDate(l.endDate),
        daysCount: Number(l.daysCount || 1),
        status: l.status || 'PENDING',
        reviewedByName: l.reviewedByName || '—',
      }))
      .filter((row) => matchSearch(row, columns));

    return {
      reportType,
      title: 'Staff Leave & Absence Report',
      columns,
      rows,
      summary: {
        totalRequests: rows.length,
        approvedCount: rows.filter((r) => r.status === 'APPROVED').length,
        pendingCount: rows.filter((r) => ['PENDING', 'UNDER_REVIEW', 'FORWARDED_TO_PRINCIPAL'].includes(r.status)).length,
        approvedDays: rows.filter((r) => r.status === 'APPROVED').reduce((s, r) => s + r.daysCount, 0),
      },
    };
  }

  if (reportType === 'ADMINISTRATIVE') {
    const filter = { createdAt: dateRangeQuery };
    if (statusFilter) filter.result = statusFilter;

    const docs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    const empMap = await resolveAuditEmployeeIds(docs);

    const columns = [
      { key: 'timestamp', label: 'Date & Time' },
      { key: 'user', label: 'User Name' },
      { key: 'employeeId', label: 'Employee ID' },
      { key: 'role', label: 'Role' },
      { key: 'module', label: 'Module Accessed' },
      { key: 'action', label: 'Action Performed' },
      { key: 'recordReference', label: 'Record Reference' },
      { key: 'result', label: 'Action Result' },
    ];

    const rows = docs
      .map((l) => ({
        _id: l._id,
        timestamp: l.createdAt ? new Date(l.createdAt).toISOString().replace('T', ' ').slice(0, 19) : '—',
        user: l.user || 'System',
        employeeId: (l.userId && empMap.get(String(l.userId))) || '—',
        role: l.role || '—',
        module: l.module || 'SYSTEM',
        action: l.action || '—',
        recordReference: l.recordReference || '—',
        result: l.result || 'SUCCESS',
      }))
      .filter((row) => matchSearch(row, columns));

    return {
      reportType,
      title: 'Administrative Activity Oversight Report',
      columns,
      rows,
      summary: {
        totalActions: rows.length,
        successCount: rows.filter((r) => r.result === 'SUCCESS').length,
        deniedCount: rows.filter((r) => r.result === 'DENIED').length,
        reversedCount: rows.filter((r) => r.result === 'REVERSED').length,
      },
    };
  }

  if (reportType === 'ATTENDANCE') {
    const filter = { date: dateRangeQuery };
    if (academicYear) filter.academicYear = academicYear;
    if (classFilter) filter.class = classFilter;
    if (sectionFilter) filter.section = sectionFilter;
    if (statusFilter) filter.status = statusFilter;

    const docs = await AttendanceRecord.find(filter)
      .populate('student', 'admissionNo fullName class section')
      .sort({ date: -1 })
      .limit(500)
      .lean();

    const columns = [
      { key: 'date', label: 'Date' },
      { key: 'admissionNo', label: 'Admission No' },
      { key: 'studentName', label: 'Student Name' },
      { key: 'class', label: 'Class' },
      { key: 'section', label: 'Section' },
      { key: 'status', label: 'Status' },
      { key: 'session', label: 'Session' },
      { key: 'arrivalTime', label: 'Arrival Time' },
    ];

    const rows = docs
      .map((r) => ({
        _id: r._id,
        date: fmtDate(r.date),
        admissionNo: r.student?.admissionNo || '—',
        studentName: r.student?.fullName || 'Student',
        class: r.class || r.student?.class || '—',
        section: r.section || r.student?.section || 'A',
        status: r.status || 'PRESENT',
        session: r.session || 'FULL_DAY',
        arrivalTime: r.arrivalTime || '—',
      }))
      .filter((row) => matchSearch(row, columns));

    const presentCount = rows.filter((r) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(r.status)).length;
    return {
      reportType,
      title: 'Student Attendance Report',
      columns,
      rows,
      summary: {
        totalRecords: rows.length,
        presentCount,
        absentCount: rows.filter((r) => r.status === 'ABSENT').length,
        attendanceRate: rows.length ? Number(((presentCount / rows.length) * 100).toFixed(1)) : 0,
      },
    };
  }

  if (reportType === 'EXAMINATIONS') {
    const filter = {};
    if (academicYear) filter.academicYear = academicYear;
    if (classFilter) filter.class = classFilter;
    if (sectionFilter) filter.section = sectionFilter;
    if (statusFilter) filter.resultStatus = statusFilter;

    const docs = await ExamMark.find(filter)
      .populate('student', 'admissionNo fullName')
      .populate('exam', 'name examType')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    const columns = [
      { key: 'examName', label: 'Examination' },
      { key: 'academicYear', label: 'Academic Year' },
      { key: 'admissionNo', label: 'Admission No' },
      { key: 'studentName', label: 'Student Name' },
      { key: 'class', label: 'Class' },
      { key: 'section', label: 'Section' },
      { key: 'obtained', label: 'Marks Obtained' },
      { key: 'maxMarks', label: 'Max Marks' },
      { key: 'percentage', label: 'Percentage (%)' },
      { key: 'grade', label: 'Grade' },
      { key: 'resultStatus', label: 'Result' },
      { key: 'verificationStatus', label: 'Verification' },
    ];

    const rows = docs
      .map((m) => ({
        _id: m._id,
        examName: m.exam?.name || 'Examination',
        academicYear: m.academicYear || '2026-2027',
        admissionNo: m.student?.admissionNo || '—',
        studentName: m.student?.fullName || 'Student',
        class: m.class || '—',
        section: m.section || 'A',
        obtained: Number(m.totalMarksObtained || 0),
        maxMarks: Number(m.totalMaxMarks || 0),
        percentage: Number(m.percentage || 0),
        grade: m.overallGrade || '—',
        resultStatus: m.resultStatus || 'PENDING',
        verificationStatus: m.verificationStatus || 'SUBMITTED',
      }))
      .filter((row) => matchSearch(row, columns));

    const passed = rows.filter((r) => r.resultStatus === 'PASSED').length;
    return {
      reportType,
      title: 'Examination Marks & Results Report',
      columns,
      rows,
      summary: {
        totalEntries: rows.length,
        passedCount: passed,
        failedCount: rows.filter((r) => r.resultStatus === 'FAILED').length,
        passRate: rows.length ? Number(((passed / rows.length) * 100).toFixed(1)) : 0,
      },
    };
  }

  if (reportType === 'FEES') {
    const filter = {};
    if (academicYear) filter.academicYear = academicYear;
    if (statusFilter) filter.status = statusFilter;

    const docs = await Fee.find(filter)
      .populate('student', 'admissionNo fullName class section')
      .sort({ dueDate: -1 })
      .limit(500)
      .lean();

    const columns = [
      { key: 'admissionNo', label: 'Admission No' },
      { key: 'studentName', label: 'Student Name' },
      { key: 'class', label: 'Class' },
      { key: 'academicYear', label: 'Academic Year' },
      { key: 'term', label: 'Term' },
      { key: 'totalAmount', label: 'Total Fee (INR)' },
      { key: 'concessionAmount', label: 'Concession (INR)' },
      { key: 'paidAmount', label: 'Paid (INR)' },
      { key: 'dueAmount', label: 'Pending Due (INR)' },
      { key: 'dueDate', label: 'Due Date' },
      { key: 'status', label: 'Status' },
    ];

    const rows = docs
      .filter((f) => (!classFilter || f.student?.class === classFilter) && (!sectionFilter || f.student?.section === sectionFilter))
      .map((f) => ({
        _id: f._id,
        admissionNo: f.student?.admissionNo || '—',
        studentName: f.student?.fullName || 'Student',
        class: f.student?.class ? `${f.student.class} ${f.student.section || ''}`.trim() : '—',
        academicYear: f.academicYear || '2026-2027',
        term: f.term || 'Term 1',
        totalAmount: Number(f.totalAmount || 0),
        concessionAmount: Number(f.concessionAmount || 0),
        paidAmount: Number(f.paidAmount || 0),
        dueAmount: Number(f.dueAmount || 0),
        dueDate: fmtDate(f.dueDate),
        status: f.status || 'Pending',
      }))
      .filter((row) => matchSearch(row, columns));

    return {
      reportType,
      title: 'Fee Collection & Dues Report',
      columns,
      rows,
      summary: {
        totalRecords: rows.length,
        totalCollected: rows.reduce((s, r) => s + r.paidAmount, 0),
        totalPending: rows.reduce((s, r) => s + r.dueAmount, 0),
      },
    };
  }

  if (reportType === 'TRANSPORT') {
    const [routes, vehicles, riders] = await Promise.all([
      TransportRoute.find().sort({ routeCode: 1 }).lean(),
      TransportVehicle.find().lean(),
      Student.find({ status: 'ACTIVE', 'transportDetails.isApplicable': true })
        .select('admissionNo fullName class section transportDetails')
        .lean(),
    ]);

    const vehicleById = new Map(vehicles.map((v) => [String(v._id), v]));
    const riderCountByRoute = new Map();
    riders.forEach((s) => {
      const rKey = s.transportDetails?.assignedRoute || 'Unassigned Route';
      riderCountByRoute.set(rKey, (riderCountByRoute.get(rKey) || 0) + 1);
    });

    const columns = [
      { key: 'routeCode', label: 'Route Code' },
      { key: 'routeName', label: 'Route Name' },
      { key: 'busNumber', label: 'Bus Number' },
      { key: 'driverName', label: 'Driver' },
      { key: 'capacity', label: 'Capacity' },
      { key: 'allocatedRiders', label: 'Allocated Students' },
      { key: 'stopsCount', label: 'Stops' },
      { key: 'annualFee', label: 'Annual Fee (INR)' },
      { key: 'status', label: 'Status' },
    ];

    const rows = routes
      .map((r) => {
        const veh = r.vehicle ? vehicleById.get(String(r.vehicle)) : null;
        return {
          _id: r._id,
          routeCode: r.routeCode || '—',
          routeName: r.routeName || '—',
          busNumber: r.busNumber || veh?.busNumber || '—',
          driverName: veh?.driverName || '—',
          capacity: Number(veh?.capacity || 40),
          allocatedRiders: riderCountByRoute.get(r.routeName) || 0,
          stopsCount: Array.isArray(r.stops) ? r.stops.length : 0,
          annualFee: Number(r.annualFee || 0),
          status: r.status || 'ACTIVE',
        };
      })
      .filter((row) => matchSearch(row, columns));

    return {
      reportType,
      title: 'Transport Fleet & Route Allocation Report',
      columns,
      rows,
      summary: {
        totalRoutes: rows.length,
        totalVehicles: vehicles.length,
        allocatedRiders: riders.length,
      },
    };
  }

  if (reportType === 'FACULTY') {
    const filter = {};
    if (statusFilter) filter.status = statusFilter;

    const docs = await Teacher.find(filter).sort({ fullName: 1 }).limit(500).lean();

    const columns = [
      { key: 'employeeId', label: 'Employee ID' },
      { key: 'fullName', label: 'Faculty Name' },
      { key: 'designation', label: 'Designation' },
      { key: 'department', label: 'Department' },
      { key: 'phone', label: 'Phone' },
      { key: 'email', label: 'Email' },
      { key: 'qualification', label: 'Qualification' },
      { key: 'employmentType', label: 'Employment Type' },
      { key: 'classTeacherOf', label: 'Class Teacher' },
      { key: 'status', label: 'Status' },
    ];

    const rows = docs
      .map((t) => {
        const ct = (t.assignedClasses || []).find((c) => c.isClassTeacher);
        return {
          _id: t._id,
          employeeId: t.employeeId || '—',
          fullName: t.fullName || 'Faculty',
          designation: t.designation || 'Teacher',
          department: t.department || 'General',
          phone: t.phone || '—',
          email: t.email || '—',
          qualification: t.qualification || '—',
          employmentType: t.employmentType || 'FULL_TIME',
          classTeacherOf: ct ? `${ct.class}-${ct.section}` : '—',
          status: t.status || 'ACTIVE',
        };
      })
      .filter((row) => matchSearch(row, columns));

    return {
      reportType,
      title: 'Faculty & Staff Directory Report',
      columns,
      rows,
      summary: {
        totalFaculty: rows.length,
        activeCount: rows.filter((r) => r.status === 'ACTIVE').length,
      },
    };
  }

  if (reportType === 'ADMISSIONS') {
    const filter = {};
    if (academicYear) filter.academicYear = academicYear;
    if (classFilter) filter.applyingClass = classFilter;
    if (statusFilter) filter.status = statusFilter;

    const docs = await Admission.find(filter).sort({ createdAt: -1 }).limit(500).lean();

    const columns = [
      { key: 'applicationNumber', label: 'Application No' },
      { key: 'studentName', label: 'Applicant Name' },
      { key: 'applyingClass', label: 'Applying Class' },
      { key: 'academicYear', label: 'Academic Year' },
      { key: 'gender', label: 'Gender' },
      { key: 'parentName', label: 'Parent / Guardian' },
      { key: 'phone', label: 'Phone' },
      { key: 'admissionSource', label: 'Source' },
      { key: 'status', label: 'Status' },
      { key: 'submittedAt', label: 'Submitted Date' },
    ];

    const rows = docs
      .map((a) => ({
        _id: a._id,
        applicationNumber: a.applicationNumber || '—',
        studentName: a.studentName || 'Applicant',
        applyingClass: a.applyingClass || '—',
        academicYear: a.academicYear || '2026-2027',
        gender: a.gender || '—',
        parentName: a.parentName || '—',
        phone: a.phone || '—',
        admissionSource: a.admissionSource || 'ONLINE',
        status: a.status || 'SUBMITTED',
        submittedAt: fmtDate(a.createdAt),
      }))
      .filter((row) => matchSearch(row, columns));

    return {
      reportType,
      title: 'Admissions & Application Report',
      columns,
      rows,
      summary: {
        totalApplications: rows.length,
        approvedCount: rows.filter((r) => r.status === 'APPROVED').length,
        pendingCount: rows.filter((r) => ['SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_VERIFICATION'].includes(r.status)).length,
      },
    };
  }

  // Default: STUDENTS
  const filter = {};
  if (classFilter) filter.class = classFilter;
  if (sectionFilter) filter.section = sectionFilter;
  if (statusFilter) filter.status = statusFilter;

  const docs = await Student.find(filter).sort({ class: 1, section: 1, fullName: 1 }).limit(600).lean();

  const columns = [
    { key: 'admissionNo', label: 'Admission No' },
    { key: 'fullName', label: 'Student Name' },
    { key: 'class', label: 'Class' },
    { key: 'section', label: 'Section' },
    { key: 'rollNo', label: 'Roll No' },
    { key: 'gender', label: 'Gender' },
    { key: 'parentName', label: 'Parent / Guardian' },
    { key: 'parentPhone', label: 'Contact Phone' },
    { key: 'transportRoute', label: 'Transport Route' },
    { key: 'status', label: 'Status' },
  ];

  const rows = docs
    .map((s) => ({
      _id: s._id,
      admissionNo: s.admissionNo || '—',
      fullName: s.fullName || 'Student',
      class: s.class || '—',
      section: s.section || 'A',
      rollNo: s.rollNo || '—',
      gender: s.gender || '—',
      parentName: s.parentName || s.fatherName || '—',
      parentPhone: s.parentPhone || '—',
      transportRoute: s.transportDetails?.isApplicable ? (s.transportDetails.assignedRoute || 'Opted') : 'Not Opted',
      status: s.status || 'ACTIVE',
    }))
    .filter((row) => matchSearch(row, columns));

  return {
    reportType: 'STUDENTS',
    title: 'Student Directory Roster',
    columns,
    rows,
    summary: {
      totalStudents: rows.length,
      activeCount: rows.filter((r) => r.status === 'ACTIVE').length,
    },
  };
}

router.get(
  '/reports-exports',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  authorizeModulePermission('reports', 'view'),
  asyncHandler(async (req, res) => {
    const rawType = String(req.query.type || 'STUDENTS').toUpperCase();
    const reportType = REPORT_TYPES.includes(rawType) ? rawType : 'STUDENTS';

    const [dataset, policyDocs, permDoc] = await Promise.all([
      buildReportExportDataset(reportType, req.query),
      ReportExportPolicy.find().lean(),
      SubAdminPermission.findOne({ user: req.user._id }).lean(),
    ]);

    const policyMap = new Map(policyDocs.map((p) => [p.reportType, p]));
    const permissions = computeReportExportPermission(
      req.user,
      reportType,
      policyMap.get(reportType),
      permDoc
    );

    const allPermissions = REPORT_TYPES.reduce((acc, rt) => {
      acc[rt] = computeReportExportPermission(req.user, rt, policyMap.get(rt), permDoc);
      return acc;
    }, {});

    res.status(200).json({
      success: true,
      message: `${dataset.title} generated`,
      data: {
        ...dataset,
        total: dataset.rows.length,
        permissions,
        allPermissions,
      },
    });
  })
);

router.get(
  '/reports-exports/download',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  authorizeModulePermission('reports', 'export'),
  asyncHandler(async (req, res) => {
    const rawType = String(req.query.type || 'STUDENTS').toUpperCase();
    const reportType = REPORT_TYPES.includes(rawType) ? rawType : 'STUDENTS';
    const format = String(req.query.format || 'CSV').toUpperCase();

    if (!['CSV', 'EXCEL', 'PDF'].includes(format)) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported export format. Use CSV, EXCEL, or PDF.',
      });
    }

    const [policyDoc, permDoc] = await Promise.all([
      ReportExportPolicy.findOne({ reportType }).lean(),
      SubAdminPermission.findOne({ user: req.user._id }).lean(),
    ]);
    const perm = computeReportExportPermission(req.user, reportType, policyDoc, permDoc);

    const isAllowed =
      (format === 'CSV' && perm.canExportCsv) ||
      (format === 'EXCEL' && perm.canExportExcel) ||
      (format === 'PDF' && perm.canExportPdf);

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: `You are not authorised to export ${reportType} reports to ${format}. Higher administrative authorization is required.`,
      });
    }

    const dataset = await buildReportExportDataset(reportType, req.query);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const baseName = `${reportType.toLowerCase()}-report-${dateStamp}`;

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Staff',
      userId: req.user._id,
      role: req.user.role,
      action: `EXPORTED_${reportType}_${format}`,
      module: 'REPORTS',
      recordReference: baseName,
      reason: `Exported ${dataset.rows.length} ${reportType} records as ${format}`,
      result: 'SUCCESS',
    }).catch(() => {});

    if (format === 'CSV') {
      const csv = generateCsv(dataset.columns, dataset.rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.csv"`);
      return res.status(200).send(csv);
    }

    if (format === 'EXCEL') {
      const xml = generateExcelXml(dataset.title, dataset.columns, dataset.rows);
      res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.xls"`);
      return res.status(200).send(xml);
    }

    const pdfBuf = generateSimplePdf(
      `Sri Vidya E.M. High School - ${dataset.title}`,
      `Generated on ${dateStamp} | Total Records: ${dataset.rows.length}`,
      dataset.columns,
      dataset.rows
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.pdf"`);
    return res.status(200).send(pdfBuf);
  })
);

router.patch(
  '/reports-exports/permissions',
  authenticateUser,
  authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'),
  asyncHandler(async (req, res) => {
    const reportType = String(req.body.reportType || '').toUpperCase();
    if (!REPORT_TYPES.includes(reportType)) {
      return res.status(400).json({ success: false, message: 'Invalid reportType' });
    }

    if (
      reportType === 'FEES' &&
      !['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(String(req.user.role || '').toUpperCase())
    ) {
      return res.status(403).json({
        success: false,
        message: 'Sensitive financial export permissions (Fee Reports) can only be modified by Principal or Super Admin.',
      });
    }

    const defaults = DEFAULT_EXPORT_POLICIES[reportType];
    const allowedRoles = Array.isArray(req.body.allowedRoles)
      ? req.body.allowedRoles.map((r) => String(r).toUpperCase())
      : defaults.allowedRoles;
    const allowedFormats = Array.isArray(req.body.allowedFormats)
      ? req.body.allowedFormats.map((f) => String(f).toUpperCase()).filter((f) => EXPORT_FORMATS.includes(f))
      : defaults.allowedFormats;

    const updated = await ReportExportPolicy.findOneAndUpdate(
      { reportType },
      {
        $set: {
          reportType,
          allowedRoles,
          allowedFormats,
          authorizedUsers: Array.isArray(req.body.authorizedUsers) ? req.body.authorizedUsers : [],
          notes: String(req.body.notes || '').trim(),
          updatedBy: req.user._id,
        },
      },
      { upsert: true, new: true }
    ).lean();

    res.status(200).json({
      success: true,
      message: `Export authorization updated for ${reportType}`,
      data: { policy: updated },
    });
  })
);

const ROLE_DEFAULT_RESPONSIBILITIES = {
  SUPER_ADMIN: [
    'Full Institutional Governance & Policy Approval',
    'System Access, Role Provisioning & Security Auditing',
    'Financial Oversight, Fee Structure & Refund Approvals',
    'Board Reporting & Statutory Compliance',
  ],
  PLATFORM_ADMIN: [
    'Multi-Module ERP Administration & Audit Governance',
    'Role Access Matrix & Data Security Compliance',
    'Academic Session Setup & Institutional Oversight',
  ],
  PRINCIPAL: [
    'Academic Quality, Examination Result Publication & Promotions',
    'Faculty Appraisal, Leave Sign-Off & Certificate Authority',
    'Parent Escalations, Discipline Review & Campus Supervision',
  ],
  VICE_PRINCIPAL: [
    'Timetable Coordination, Syllabus Progress & Examination Control',
    'Staff Substitution, Attendance Review & Merit Endorsements',
    'Approval Centre Oversight, Leave Reviews & Certificate Approvals',
    'Sub Admin Permission Governance & Student Welfare Oversight',
  ],
  SUB_SUPER_ADMIN: [
    'Timetable Coordination, Syllabus Progress & Examination Control',
    'Staff Substitution, Attendance Review & Merit Endorsements',
    'Approval Centre Oversight, Leave Reviews & Certificate Approvals',
    'Sub Admin Permission Governance & Student Welfare Oversight',
  ],
  SUB_ADMIN: [
    'Student Admissions, Enrolment Dossiers & Section Allocation',
    'Daily Student & Staff Attendance Operations Coordination',
    'Fee Counter Receipts, Transport Routes & Asset Tracking',
    'Notices, Events & Administrative Communication Support',
  ],
  ADMIN: [
    'Administrative Operations, Enrolment & Timetable Support',
    'Facility, Inventory, Transport & Event Coordination',
    'Parent & Staff Helpdesk Communication',
  ],
  OFFICE: [
    'Student Admissions Processing & Academic Record Maintenance',
    'Daily Attendance Logs, Leave Requests & Enquiry Handling',
    'Fee Receipt Counter Entries & Certificate Draft Preparation',
    'Transport Allocation, Campus Inventory & Circular Dispatch',
  ],
};

function defaultDesignationForRole(role) {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'Principal · Super Admin';
    case 'PLATFORM_ADMIN':
      return 'Platform Administrator';
    case 'PRINCIPAL':
      return 'Principal';
    case 'VICE_PRINCIPAL':
    case 'SUB_SUPER_ADMIN':
      return 'Vice Principal';
    case 'SUB_ADMIN':
      return 'Sub Administrator';
    case 'ADMIN':
      return 'School Administrator';
    case 'OFFICE':
      return 'Sub Admin / Office Administrator';
    default:
      return role || 'Staff Member';
  }
}

async function buildManagementProfilePayload(userDoc) {
  const teacherQuery = userDoc.email
    ? { $or: [{ user: userDoc._id }, { email: userDoc.email.toLowerCase() }] }
    : { user: userDoc._id };

  const taskOr = [{ assignedToUser: userDoc._id }];
  if (userDoc.fullName) {
    taskOr.push({
      assignedToName: new RegExp(
        `^${String(userDoc.fullName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
        'i'
      ),
    });
  }

  const [teacherProfile, assignedTasks] = await Promise.all([
    Teacher.findOne(teacherQuery)
      .select('employeeId designation department qualification joiningDate assignedClasses assignedSubjects phone email profilePhoto')
      .lean(),
    StaffTask.find({ $or: taskOr })
      .sort({ deadline: 1, createdAt: -1 })
      .limit(20)
      .select('taskCode title category priority status progressPercent deadline department responsibilities')
      .lean(),
  ]);

  const role = userDoc.role || 'OFFICE';
  const employeeId =
    userDoc.employeeId ||
    teacherProfile?.employeeId ||
    `EMP-${role.slice(0, 3)}-${String(userDoc._id).slice(-5).toUpperCase()}`;
  const designation =
    userDoc.designation || teacherProfile?.designation || defaultDesignationForRole(role);
  const department =
    userDoc.department || teacherProfile?.department || 'School Administration';
  const avatarUrl = userDoc.avatarUrl || teacherProfile?.profilePhoto || '';

  const customResp = Array.isArray(userDoc.responsibilities) && userDoc.responsibilities.length > 0
    ? userDoc.responsibilities
    : [];
  const defaultResp = ROLE_DEFAULT_RESPONSIBILITIES[role] || ROLE_DEFAULT_RESPONSIBILITIES.OFFICE;
  const responsibilities = Array.from(new Set([...customResp, ...defaultResp]));

  return {
    _id: userDoc._id,
    username: userDoc.username,
    fullName: userDoc.fullName,
    email: userDoc.email,
    alternateEmail: userDoc.alternateEmail || '',
    phone: userDoc.phone || teacherProfile?.phone || '',
    role,
    accountStatus: userDoc.accountStatus || 'Active',
    employeeId,
    designation,
    department,
    joiningDate: userDoc.joiningDate || teacherProfile?.joiningDate || userDoc.createdAt,
    qualification: userDoc.qualification || teacherProfile?.qualification || '',
    bloodGroup: userDoc.bloodGroup || '',
    address: userDoc.address || '',
    city: userDoc.city || '',
    state: userDoc.state || '',
    pincode: userDoc.pincode || '',
    emergencyContact: userDoc.emergencyContact || '',
    emergencyPhone: userDoc.emergencyPhone || '',
    bio: userDoc.bio || '',
    avatarUrl,
    lastLogin: userDoc.lastLogin || null,
    responsibilities,
    customResponsibilities: customResp,
    defaultResponsibilities: defaultResp,
    assignedTasks,
    assignedClasses: teacherProfile?.assignedClasses || [],
    assignedSubjects: teacherProfile?.assignedSubjects || [],
  };
}

router.get(
  '/profile',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const userDoc = await User.findById(req.user._id).lean();
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'Profile user not found' });
    }
    const profile = await buildManagementProfilePayload(userDoc);
    res.status(200).json({
      success: true,
      message: 'Employee profile retrieved',
      data: { profile },
    });
  })
);

router.patch(
  '/profile',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const userDoc = await User.findById(req.user._id);
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'Profile user not found' });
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
      employeeId,
      designation,
      department,
      responsibilities,
    } = req.body;

    if (fullName !== undefined && String(fullName).trim()) {
      userDoc.fullName = String(fullName).trim();
    }
    if (phone !== undefined) userDoc.phone = String(phone).trim();
    if (alternateEmail !== undefined) userDoc.alternateEmail = String(alternateEmail).trim();
    if (address !== undefined) userDoc.address = String(address).trim();
    if (city !== undefined) userDoc.city = String(city).trim();
    if (state !== undefined) userDoc.state = String(state).trim();
    if (pincode !== undefined) userDoc.pincode = String(pincode).trim();
    if (bloodGroup !== undefined) userDoc.bloodGroup = String(bloodGroup).trim();
    if (emergencyContact !== undefined) userDoc.emergencyContact = String(emergencyContact).trim();
    if (emergencyPhone !== undefined) userDoc.emergencyPhone = String(emergencyPhone).trim();
    if (qualification !== undefined) userDoc.qualification = String(qualification).trim();
    if (bio !== undefined) userDoc.bio = String(bio).trim();

    if (avatarUrl !== undefined) {
      const cleanAvatar = String(avatarUrl).trim();
      if (cleanAvatar.length > 750000) {
        return res.status(400).json({
          success: false,
          message: 'Profile photograph payload is too large (max ~500 KB image)',
        });
      }
      userDoc.avatarUrl = cleanAvatar;
    }

    const canEditHrFields = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'].includes(
      req.user.role
    );
    if (canEditHrFields) {
      if (employeeId !== undefined) userDoc.employeeId = String(employeeId).trim().toUpperCase();
      if (designation !== undefined) userDoc.designation = String(designation).trim();
      if (department !== undefined) userDoc.department = String(department).trim();
      if (Array.isArray(responsibilities)) {
        userDoc.responsibilities = responsibilities
          .map((r) => String(r || '').trim())
          .filter(Boolean);
      }
    }

    await userDoc.save();
    AuditLog.create({
      user: userDoc.fullName || userDoc.username || 'Staff',
      userId: userDoc._id,
      role: userDoc.role,
      action: 'UPDATED_MY_PROFILE',
      module: 'SETTINGS',
      recordReference: String(userDoc._id),
      reason: 'Updated employee profile, contact details, or responsibilities',
      result: 'SUCCESS',
      ipAddress: req.ip || req.connection?.remoteAddress || '',
    }).catch(() => {});
    const profile = await buildManagementProfilePayload(userDoc.toObject());

    res.status(200).json({
      success: true,
      message: 'My Profile updated successfully',
      data: { profile, user: userDoc.toJSON() },
    });
  })
);

function buildAccessAndPermissionsSummary(userDoc, policyDocs = [], permDoc = null) {
  const role = userDoc.role || 'OFFICE';
  const isSuper = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(role);
  const isExecutive = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'].includes(role);
  const policyMap = new Map(policyDocs.map((p) => [p.reportType, p]));

  const reportExportRights = REPORT_TYPES.map((rt) => {
    const perm = computeReportExportPermission(userDoc, rt, policyMap.get(rt), permDoc);
    return {
      reportType: rt,
      canExportCsv: perm.canExportCsv,
      canExportExcel: perm.canExportExcel,
      canExportPdf: perm.canExportPdf,
      canPrint: perm.canPrint,
    };
  });

  const resolvedMatrix = resolveEffectivePermissions(userDoc, permDoc);
  const canPublishResults = Boolean(
    isSuper || resolvedMatrix?.modules?.examinations?.publish || userDoc.permissions?.canPublishResults
  );

  return {
    role,
    accountStatus: userDoc.accountStatus || 'Active',
    capabilities: [
      {
        area: 'Student & Academic Records',
        access: 'Read & Edit Allowed',
        restricted: false,
        note: 'Admissions, student profiles, class allocations, and attendance logs.',
      },
      {
        area: 'Faculty Account Creation & Role Permissions',
        access: isSuper
          ? 'Full Provisioning Authority'
          : isExecutive
          ? 'Sub Admin Permission Governance (Account Creation Reserved for Super Admin)'
          : 'Restricted (Profile Directory Only)',
        restricted: !isExecutive,
        note: isSuper
          ? 'Can create user accounts and assign system roles.'
          : isExecutive
          ? 'Can manage Sub Admin presets and permissions; account creation remains with Principal / Super Admin.'
          : 'Login account creation and role escalation require Principal / Super Admin approval.',
      },
      {
        area: 'Examination Result Publication',
        access: canPublishResults
          ? 'Authorised to Publish'
          : 'Marks Entry & Verification Only',
        restricted: !canPublishResults,
        note: canPublishResults
          ? 'Can publish verified examination results to portals.'
          : 'Can verify subject marks; final publication requires authorized permission.',
      },
      {
        area: 'Fee Adjustments, Waivers & Refunds',
        access: isExecutive ? 'Direct Financial Approval' : 'Counter Receipts Only (Approval Required)',
        restricted: !isExecutive,
        note: isExecutive
          ? 'Can approve fee structure changes, refunds, and waivers.'
          : 'Refunds, concessions, and fee structure edits require Principal / Finance approval.',
      },
      {
        area: 'Certificates & Transfer Certificates',
        access: isExecutive ? 'Issuance & Signatory Authority' : 'Prepare Drafts & Submit for Verification',
        restricted: !isExecutive,
        note: isExecutive
          ? 'Can issue and finalize Transfer, Bonafide, Study, and Merit certificates.'
          : 'Draft preparation allowed; issuance follows explicit certificate permission rules.',
      },
      {
        area: 'Employee Leave Approvals',
        access: isExecutive ? 'Full Leave Approval Authority' : 'Policy-Scoped Review Only',
        restricted: !isExecutive,
        note: isExecutive
          ? 'Can approve or reject employee leave across departments.'
          : 'Approval rights depend on configured Leave Approval Policies.',
      },
      {
        area: 'Internal Administrative Messages',
        access: ADMIN_PORTAL_ROLES.includes(role) ? 'Authorised (Private Admin Channel)' : 'Restricted',
        restricted: !ADMIN_PORTAL_ROLES.includes(role),
        note: 'Confidential communication channel isolated from student, parent, and faculty portals.',
      },
    ],
    flags: {
      canPublishResults: Boolean(isExecutive || userDoc.permissions?.canPublishResults),
      canVerifyMarks: Boolean(userDoc.permissions?.canVerifyMarks ?? true),
      isExecutiveAuthority: isExecutive,
    },
    reportExportRights,
  };
}

function deriveCurrentSessionInfo(req) {
  const ua = String(req.headers['user-agent'] || 'Web Portal Browser');
  const rawIp = String(req.ip || req.connection?.remoteAddress || '127.0.0.1');
  const deviceLabel = /edg/i.test(ua)
    ? 'Microsoft Edge Session'
    : /chrome/i.test(ua)
    ? 'Chrome Web Session'
    : /firefox/i.test(ua)
    ? 'Firefox Web Session'
    : /safari/i.test(ua)
    ? 'Safari Web Session'
    : 'Management Portal Browser';
  const sessionId =
    String(req.headers['x-session-id'] || '').trim() ||
    `SES-${Buffer.from(`${rawIp}-${ua.slice(0, 24)}`).toString('hex').slice(0, 12).toUpperCase()}`;
  return { sessionId, deviceLabel, ipAddress: rawIp, userAgent: ua.slice(0, 140) };
}

router.get(
  '/settings-security',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const userDoc = await User.findById(req.user._id);
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }

    const current = deriveCurrentSessionInfo(req);
    const existingIdx = (userDoc.activeSessions || []).findIndex(
      (s) => s.sessionId === current.sessionId
    );
    if (existingIdx >= 0) {
      userDoc.activeSessions[existingIdx].lastActiveAt = new Date();
      userDoc.activeSessions[existingIdx].ipAddress = current.ipAddress;
    } else {
      userDoc.activeSessions = [
        {
          sessionId: current.sessionId,
          deviceLabel: current.deviceLabel,
          ipAddress: current.ipAddress,
          userAgent: current.userAgent,
          createdAt: new Date(),
          lastActiveAt: new Date(),
        },
        ...(userDoc.activeSessions || []),
      ].slice(0, 10);
    }
    await userDoc.save();

    const identifierRefs = [userDoc.username, userDoc.email, userDoc.employeeId, String(userDoc._id)].filter(Boolean);
    const [policyDocs, permDoc, accessLogs] = await Promise.all([
      ReportExportPolicy.find().lean(),
      SubAdminPermission.findOne({ user: userDoc._id }).lean(),
      AuditLog.find({
        module: { $in: ['AUTH', 'SETTINGS'] },
        $or: [
          { userId: userDoc._id },
          { recordReference: { $in: identifierRefs } },
        ],
      })
        .sort({ timestamp: -1, createdAt: -1 })
        .limit(40)
        .lean(),
    ]);
    const accessAndPermissions = buildAccessAndPermissionsSummary(userDoc, policyDocs, permDoc);

    const sessions = (userDoc.activeSessions || []).map((s) => ({
      sessionId: s.sessionId,
      deviceLabel: s.deviceLabel,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      isCurrent: s.sessionId === current.sessionId,
    }));

    const accountAccessHistory = accessLogs.map((log) => ({
      _id: log._id,
      action: log.action,
      module: log.module,
      reason: log.reason,
      result: log.result || 'SUCCESS',
      ipAddress: log.ipAddress || '—',
      timestamp: log.timestamp || log.createdAt,
    }));

    res.status(200).json({
      success: true,
      message: 'Settings and security overview retrieved',
      data: {
        currentSessionId: current.sessionId,
        languagePreference: userDoc.languagePreference || 'en-IN',
        notificationPreferences: userDoc.notificationPreferences || {},
        accountSecurity: {
          username: userDoc.username,
          email: userDoc.email,
          role: userDoc.role,
          accountStatus: userDoc.accountStatus || 'Active',
          isEmailVerified: Boolean(userDoc.isEmailVerified),
          failedLoginAttempts: Number(userDoc.failedLoginAttempts || 0),
          lastLogin: userDoc.lastLogin || null,
          twoFactorEnabled: Boolean(userDoc.securitySettings?.twoFactorEnabled),
          loginAlerts: userDoc.securitySettings?.loginAlerts ?? true,
          sessionTimeoutMinutes: userDoc.securitySettings?.sessionTimeoutMinutes || 240,
          passwordChangedAt: userDoc.securitySettings?.passwordChangedAt || null,
        },
        activeSessions: sessions,
        accountAccessHistory,
        accessAndPermissions,
      },
    });
  })
);

router.patch(
  '/settings-security',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const userDoc = await User.findById(req.user._id);
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }

    const { languagePreference, notificationPreferences, securitySettings } = req.body;

    if (languagePreference !== undefined) {
      const allowedLangs = ['en-IN', 'te-IN', 'hi-IN', 'en-US'];
      if (!allowedLangs.includes(languagePreference)) {
        return res.status(400).json({ success: false, message: 'Unsupported languagePreference' });
      }
      userDoc.languagePreference = languagePreference;
    }

    if (notificationPreferences && typeof notificationPreferences === 'object') {
      const currentNoti = userDoc.notificationPreferences?.toObject
        ? userDoc.notificationPreferences.toObject()
        : { ...(userDoc.notificationPreferences || {}) };
      ['inApp', 'email', 'sms', 'eventReminders', 'leaveAlerts', 'feeAlerts', 'enquiryAlerts'].forEach(
        (key) => {
          if (notificationPreferences[key] !== undefined) {
            currentNoti[key] = Boolean(notificationPreferences[key]);
          }
        }
      );
      if (
        notificationPreferences.digestFrequency &&
        ['IMMEDIATE', 'DAILY', 'WEEKLY'].includes(notificationPreferences.digestFrequency)
      ) {
        currentNoti.digestFrequency = notificationPreferences.digestFrequency;
      }
      userDoc.notificationPreferences = currentNoti;
    }

    if (securitySettings && typeof securitySettings === 'object') {
      const currentSec = userDoc.securitySettings?.toObject
        ? userDoc.securitySettings.toObject()
        : { ...(userDoc.securitySettings || {}) };
      if (securitySettings.twoFactorEnabled !== undefined) {
        currentSec.twoFactorEnabled = Boolean(securitySettings.twoFactorEnabled);
      }
      if (securitySettings.loginAlerts !== undefined) {
        currentSec.loginAlerts = Boolean(securitySettings.loginAlerts);
      }
      if (securitySettings.sessionTimeoutMinutes !== undefined) {
        const mins = Number(securitySettings.sessionTimeoutMinutes);
        if (Number.isFinite(mins) && mins >= 15 && mins <= 1440) {
          currentSec.sessionTimeoutMinutes = mins;
        }
      }
      userDoc.securitySettings = currentSec;
    }

    await userDoc.save();

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Staff',
      userId: req.user._id,
      role: req.user.role,
      action: 'UPDATED_SECURITY_PREFERENCES',
      module: 'SETTINGS',
      recordReference: String(req.user._id),
      reason: 'Updated portal language, notification, or account security preferences',
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: 'Settings and security preferences updated',
      data: {
        languagePreference: userDoc.languagePreference,
        notificationPreferences: userDoc.notificationPreferences,
        accountSecurity: {
          twoFactorEnabled: Boolean(userDoc.securitySettings?.twoFactorEnabled),
          loginAlerts: userDoc.securitySettings?.loginAlerts ?? true,
          sessionTimeoutMinutes: userDoc.securitySettings?.sessionTimeoutMinutes || 240,
          passwordChangedAt: userDoc.securitySettings?.passwordChangedAt || null,
        },
      },
    });
  })
);

router.delete(
  '/settings-security/sessions/:sessionId',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const userDoc = await User.findById(req.user._id);
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }

    const beforeLen = (userDoc.activeSessions || []).length;
    userDoc.activeSessions = (userDoc.activeSessions || []).filter(
      (s) => s.sessionId !== req.params.sessionId
    );
    if (userDoc.activeSessions.length === beforeLen) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }
    await userDoc.save();

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Staff',
      userId: req.user._id,
      role: req.user.role,
      action: 'REVOKED_ACTIVE_SESSION',
      module: 'AUTH',
      recordReference: String(req.params.sessionId),
      reason: 'Revoked active portal session from Settings & Security',
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: 'Session revoked successfully',
      data: { activeSessions: userDoc.activeSessions },
    });
  })
);

router.post(
  '/settings-security/sessions/revoke-others',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const userDoc = await User.findById(req.user._id);
    if (!userDoc) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }

    const current = deriveCurrentSessionInfo(req);
    const keepId = String(req.body.keepSessionId || current.sessionId);
    const kept = (userDoc.activeSessions || []).filter((s) => s.sessionId === keepId);
    userDoc.activeSessions =
      kept.length > 0
        ? kept
        : [
            {
              sessionId: current.sessionId,
              deviceLabel: current.deviceLabel,
              ipAddress: current.ipAddress,
              userAgent: current.userAgent,
              createdAt: new Date(),
              lastActiveAt: new Date(),
            },
          ];
    userDoc.refreshToken = undefined;
    await userDoc.save();

    res.status(200).json({
      success: true,
      message: 'All other active sessions revoked',
      data: { activeSessions: userDoc.activeSessions },
    });
  })
);

const HIERARCHY_MANAGERS = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
];

router.get(
  '/permissions/my',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    const permDoc = await SubAdminPermission.findOne({ user: req.user._id }).lean();
    const resolved = resolveEffectivePermissions(req.user, permDoc);

    res.status(200).json({
      success: true,
      message: 'Effective Sub Admin hierarchy and module permissions retrieved',
      data: {
        ...resolved,
        hierarchyTiers: HIERARCHY_TIERS,
        authorityMatrix: AUTHORITY_COMPARISON_MATRIX,
        actionsCatalog: PERMISSION_ACTIONS,
        modulesCatalog: MODULES_CATALOG,
      },
    });
  })
);

router.get(
  '/permissions/users',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const [users, permDocs, teacherProfiles] = await Promise.all([
      User.find({
        role: {
          $in: [
            'SUB_ADMIN',
            'OFFICE',
            'ADMIN',
            'TEACHER',
            'SUB_SUPER_ADMIN',
            'VICE_PRINCIPAL',
            'PRINCIPAL',
            'SUPER_ADMIN',
          ],
        },
        isActive: { $ne: false },
      })
        .select('fullName username email role employeeId designation department accountStatus')
        .sort({ role: 1, fullName: 1 })
        .lean(),
      SubAdminPermission.find().lean(),
      Teacher.find().select('user employeeId designation department').lean(),
    ]);

    const permMap = new Map(permDocs.map((p) => [String(p.user), p]));
    const teacherByUserId = new Map(
      teacherProfiles.filter((t) => t.user).map((t) => [String(t.user), t])
    );
    const callerTier = getHierarchyTierForRole(req.user.role);

    const directory = users.map((u) => {
      const pDoc = permMap.get(String(u._id)) || null;
      const tp = teacherByUserId.get(String(u._id));
      const enrichedUser = {
        ...u,
        employeeId: u.employeeId || tp?.employeeId || '—',
        designation: u.designation || tp?.designation || (u.role === 'OFFICE' ? 'Office Staff' : u.role),
        department: u.department || tp?.department || 'Administration',
      };
      const effective = resolveEffectivePermissions(enrichedUser, pDoc);
      const targetTier = getHierarchyTierForRole(u.role);
      const canConfigure =
        String(u._id) !== String(req.user._id) &&
        (callerTier === 'SUPER_ADMIN'
          ? targetTier !== 'SUPER_ADMIN'
          : callerTier === 'SUB_SUPER_ADMIN'
          ? targetTier === 'SUB_ADMIN'
          : false);

      return {
        user: enrichedUser,
        canConfigure,
        subAdminCategory: effective.subAdminCategory,
        hierarchyTier: effective.hierarchyTier,
        hierarchyTitle: effective.hierarchyTitle,
        delegationStatus: effective.delegationStatus || 'ACTIVE',
        suspendedAt: pDoc?.suspendedAt || null,
        suspendedReason: pDoc?.suspendedReason || '',
        recordScope: effective.recordScope,
        assignedClasses: effective.assignedClasses,
        assignedDepartments: effective.assignedDepartments,
        hasCustomConfig: effective.hasCustomConfig,
        platformAdminAccess: effective.platformAdminAccess,
        modules: effective.modules,
        notes: pDoc?.notes || '',
      };
    });

    res.status(200).json({
      success: true,
      message: 'Sub Admin permissions directory retrieved',
      data: {
        callerTier,
        hierarchyTiers: HIERARCHY_TIERS,
        authorityMatrix: AUTHORITY_COMPARISON_MATRIX,
        actionsCatalog: PERMISSION_ACTIONS,
        modulesCatalog: MODULES_CATALOG,
        presets: SUB_ADMIN_PRESETS,
        categories: SUB_ADMIN_CATEGORIES,
        recordScopes: RECORD_SCOPES,
        users: directory,
      },
    });
  })
);

router.get(
  '/permissions/history',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const filter = { module: 'PERMISSIONS' };
    if (req.query.userId && String(req.query.userId).trim()) {
      filter.recordReference = String(req.query.userId).trim();
    }

    const logs = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    const targetIds = Array.from(
      new Set(logs.map((l) => l.recordReference).filter((ref) => /^[a-f0-9]{24}$/i.test(String(ref || ''))))
    );
    const targetUsers = targetIds.length
      ? await User.find({ _id: { $in: targetIds } }).select('_id fullName role employeeId designation').lean()
      : [];
    const targetMap = new Map(targetUsers.map((u) => [String(u._id), u]));

    const history = logs.map((l) => {
      const targetUser = targetMap.get(String(l.recordReference));
      return {
        ...l,
        targetName: targetUser?.fullName || l.recordReference || '—',
        targetRole: targetUser?.role || '',
        targetEmployeeId: targetUser?.employeeId || '',
      };
    });

    res.status(200).json({
      success: true,
      message: 'Permission change history retrieved',
      data: { history },
    });
  })
);

router.put(
  '/permissions/users/:userId',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const targetUser = await User.findById(req.params.userId).select('fullName role email employeeId designation department');
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target user not found' });
    }

    if (String(targetUser._id) === String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Self-modification denied: You cannot alter or elevate your own delegated permissions.',
      });
    }

    const callerTier = getHierarchyTierForRole(req.user.role);
    const targetTier = getHierarchyTierForRole(targetUser.role);

    if (targetTier === 'SUPER_ADMIN' && callerTier !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Hierarchy violation: Sub Super Admin cannot modify Super Admin / Principal permissions.',
      });
    }
    if (targetTier === 'SUB_SUPER_ADMIN' && callerTier !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Hierarchy violation: Only Super Admin (Principal) can manage Sub Super Admin authority.',
      });
    }

    const {
      subAdminCategory = 'CUSTOM',
      recordScope = 'ALL_RECORDS',
      assignedClasses = [],
      assignedDepartments = [],
      modulePermissions = {},
      platformAdminAccess = false,
      notes = '',
    } = req.body;

    if (
      platformAdminAccess === true ||
      Object.values(modulePermissions?.platform_admin || {}).some(Boolean)
    ) {
      AuditLog.create({
        user: req.user.fullName || req.user.username || 'Executive',
        userId: req.user._id,
        role: req.user.role,
        action: 'DENIED_PLATFORM_ADMIN_ESCALATION',
        module: 'PERMISSIONS',
        recordReference: String(targetUser._id),
        reason: `Blocked attempt to grant Platform Administration access to ${targetUser.fullName}`,
        result: 'DENIED',
      }).catch(() => {});
      return res.status(403).json({
        success: false,
        message: 'Platform Administration access cannot be granted to Sub Admin or Coordinator accounts.',
      });
    }

    const validCategory = SUB_ADMIN_CATEGORIES.includes(subAdminCategory) ? subAdminCategory : 'CUSTOM';
    const validScope = RECORD_SCOPES.includes(recordScope) ? recordScope : 'ALL_RECORDS';

    const sanitizedModules = {};
    MODULES_CATALOG.forEach((m) => {
      const incoming = modulePermissions[m.key];
      if (incoming && typeof incoming === 'object') {
        sanitizedModules[m.key] = {
          view: Boolean(incoming.view),
          create: Boolean(incoming.create),
          edit: Boolean(incoming.edit),
          delete: Boolean(incoming.delete),
          approve: Boolean(incoming.approve),
          publish: Boolean(incoming.publish),
          export: Boolean(incoming.export),
          manage: Boolean(incoming.manage),
        };
      }
    });

    if (callerTier === 'SUB_SUPER_ADMIN') {
      const callerPermDoc = await SubAdminPermission.findOne({ user: req.user._id }).lean();
      const callerEffective = resolveEffectivePermissions(req.user, callerPermDoc);
      for (const m of MODULES_CATALOG) {
        const requested = sanitizedModules[m.key];
        if (!requested) continue;
        for (const act of ['view', 'create', 'edit', 'delete', 'approve', 'publish', 'export', 'manage']) {
          if (requested[act] && callerEffective.modules?.[m.key]?.[act] === false) {
            AuditLog.create({
              user: req.user.fullName || req.user.username || 'Executive',
              userId: req.user._id,
              role: req.user.role,
              action: 'DENIED_DELEGATION_SCOPE_EXCEEDED',
              module: 'PERMISSIONS',
              recordReference: String(targetUser._id),
              reason: `Blocked granting ${m.key}.${act} exceeding Principal delegation for ${targetUser.fullName}`,
              result: 'DENIED',
            }).catch(() => {});
            return res.status(403).json({
              success: false,
              code: 'DELEGATION_SCOPE_EXCEEDED',
              message: `Permissions cannot exceed the authority delegated by the Principal (${m.key}.${act}).`,
            });
          }
        }
      }
    }

    const saved = await SubAdminPermission.findOneAndUpdate(
      { user: targetUser._id },
      {
        $set: {
          user: targetUser._id,
          subAdminCategory: validCategory,
          recordScope: validScope,
          assignedClasses: Array.isArray(assignedClasses) ? assignedClasses : [],
          assignedDepartments: Array.isArray(assignedDepartments) ? assignedDepartments : [],
          modulePermissions: sanitizedModules,
          platformAdminAccess: false,
          delegationStatus: 'ACTIVE',
          suspendedAt: null,
          suspendedReason: '',
          suspendedBy: null,
          notes: String(notes || '').trim(),
          updatedBy: req.user._id,
        },
      },
      { upsert: true, new: true }
    ).lean();

    const effective = resolveEffectivePermissions(targetUser.toObject(), saved);

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Executive',
      userId: req.user._id,
      role: req.user.role,
      action: `UPDATED_SUBADMIN_PERMISSIONS_${validCategory}`,
      module: 'PERMISSIONS',
      recordReference: String(targetUser._id),
      reason: `Configured ${validCategory} (${validScope}) permissions for ${targetUser.fullName}`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Permissions updated for ${targetUser.fullName}`,
      data: {
        user: targetUser.toObject(),
        ...effective,
      },
    });
  })
);

router.post(
  '/permissions/users/:userId/apply-preset',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const targetUser = await User.findById(req.params.userId).select('fullName role email');
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target user not found' });
    }

    if (String(targetUser._id) === String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Self-modification denied: You cannot alter your own delegated permissions.',
      });
    }

    const callerTier = getHierarchyTierForRole(req.user.role);
    const targetTier = getHierarchyTierForRole(targetUser.role);
    if (targetTier !== 'SUB_ADMIN' && callerTier !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Hierarchy violation: Insufficient authority to assign preset to higher-tier user.',
      });
    }

    const category = String(req.body.subAdminCategory || 'OFFICE_STAFF').toUpperCase();
    const preset = SUB_ADMIN_PRESETS[category];
    if (!preset) {
      return res.status(400).json({ success: false, message: 'Unknown preset category' });
    }

    let modulesToSave = JSON.parse(JSON.stringify(preset.modules));
    if (callerTier === 'SUB_SUPER_ADMIN') {
      const callerPermDoc = await SubAdminPermission.findOne({ user: req.user._id }).lean();
      const callerEffective = resolveEffectivePermissions(req.user, callerPermDoc);
      Object.keys(modulesToSave).forEach((modKey) => {
        Object.keys(modulesToSave[modKey] || {}).forEach((act) => {
          if (callerEffective.modules?.[modKey]?.[act] === false) {
            modulesToSave[modKey][act] = false;
          }
        });
      });
    }

    const appliedScope = RECORD_SCOPES.includes(req.body.recordScope)
      ? req.body.recordScope
      : preset.defaultScope;

    const saved = await SubAdminPermission.findOneAndUpdate(
      { user: targetUser._id },
      {
        $set: {
          user: targetUser._id,
          subAdminCategory: preset.key,
          recordScope: appliedScope,
          assignedClasses: Array.isArray(req.body.assignedClasses) ? req.body.assignedClasses : [],
          assignedDepartments: Array.isArray(req.body.assignedDepartments) ? req.body.assignedDepartments : [],
          modulePermissions: modulesToSave,
          platformAdminAccess: false,
          delegationStatus: 'ACTIVE',
          suspendedAt: null,
          suspendedReason: '',
          suspendedBy: null,
          notes: `Preset ${preset.label} applied`,
          updatedBy: req.user._id,
        },
      },
      { upsert: true, new: true }
    ).lean();

    const effective = resolveEffectivePermissions(targetUser.toObject(), saved);

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Executive',
      userId: req.user._id,
      role: req.user.role,
      action: `APPLIED_PRESET_${preset.key}`,
      module: 'PERMISSIONS',
      recordReference: String(targetUser._id),
      reason: `Applied ${preset.label} preset (${appliedScope}) to ${targetUser.fullName}`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `${preset.label} preset applied to ${targetUser.fullName}`,
      data: {
        user: targetUser.toObject(),
        ...effective,
      },
    });
  })
);

router.patch(
  '/permissions/users/:userId/delegation-status',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const targetUser = await User.findById(req.params.userId).select('fullName role email');
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target user not found' });
    }

    if (String(targetUser._id) === String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Self-modification denied: You cannot suspend or revoke your own access.',
      });
    }

    const callerTier = getHierarchyTierForRole(req.user.role);
    const targetTier = getHierarchyTierForRole(targetUser.role);
    if (
      (targetTier === 'SUPER_ADMIN' && callerTier !== 'SUPER_ADMIN') ||
      (targetTier === 'SUB_SUPER_ADMIN' && callerTier !== 'SUPER_ADMIN')
    ) {
      return res.status(403).json({
        success: false,
        message: 'Hierarchy violation: Insufficient authority to suspend or revoke this tier.',
      });
    }

    const nextStatus = String(req.body.status || '').trim().toUpperCase();
    if (!['ACTIVE', 'SUSPENDED', 'REVOKED'].includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid delegation status. Must be ACTIVE, SUSPENDED, or REVOKED.',
      });
    }

    const reason = String(req.body.reason || '').trim() || `Delegated access marked ${nextStatus}`;
    const updateDoc = {
      delegationStatus: nextStatus,
      suspendedAt: nextStatus === 'ACTIVE' ? null : new Date(),
      suspendedReason: nextStatus === 'ACTIVE' ? '' : reason,
      suspendedBy: nextStatus === 'ACTIVE' ? null : req.user._id,
      updatedBy: req.user._id,
    };
    if (nextStatus === 'REVOKED') {
      updateDoc.modulePermissions = {};
    }

    const saved = await SubAdminPermission.findOneAndUpdate(
      { user: targetUser._id },
      { $set: updateDoc },
      { upsert: true, new: true }
    ).lean();

    const effective = resolveEffectivePermissions(targetUser.toObject(), saved);
    const actionMap = {
      SUSPENDED: 'SUSPENDED_DELEGATED_ACCESS',
      REVOKED: 'REVOKED_DELEGATED_ACCESS',
      ACTIVE: 'RESTORED_DELEGATED_ACCESS',
    };

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Executive',
      userId: req.user._id,
      role: req.user.role,
      action: actionMap[nextStatus],
      module: 'PERMISSIONS',
      recordReference: String(targetUser._id),
      reason: `${nextStatus} delegated access for ${targetUser.fullName}: ${reason}`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Delegated access ${nextStatus.toLowerCase()} for ${targetUser.fullName}`,
      data: {
        user: targetUser.toObject(),
        delegationStatus: saved.delegationStatus,
        ...effective,
      },
    });
  })
);

router.get(
  '/approvals/centre',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const [
      pendingLeaves,
      pendingFeeApprovals,
      pendingCertificates,
      pendingAdmissions,
      pendingAppointments,
      pendingStructureReqs,
      pendingCorrections,
      draftTimetables,
      pendingExams,
      pendingEnquiries,
      pendingInventoryTasks,
      pendingTransportTickets,
    ] = await Promise.all([
      Leave.find({ status: { $in: ['PENDING', 'UNDER_REVIEW', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'] } })
        .populate('teacher', 'fullName employeeId department designation')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      FeeApprovalRequest.find({ status: { $in: ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'] } })
        .populate('student', 'admissionNo fullName class section')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      CertificateRecord.find({ status: { $in: ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'] } })
        .populate('student', 'admissionNo fullName class section')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Admission.find({ status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_VERIFICATION'] } })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Appointment.find({ status: { $in: ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'] } })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      AcademicStructureRequest.find({ status: { $in: ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'] } })
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      CorrectionRequest.find({ status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'RETURNED_FOR_CORRECTION'] } })
        .populate('student', 'admissionNo fullName class section')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      Timetable.find({ status: 'ACTIVE', publicationStatus: 'DRAFT' })
        .sort({ updatedAt: -1 })
        .limit(60)
        .lean(),
      Exam.find({ isPublished: { $ne: true }, status: { $in: ['ONGOING', 'COMPLETED'] } })
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean(),
      ContactEnquiry.find({ status: { $in: ['NEW', 'IN_REVIEW'] } })
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      StaffTask.find({
        status: { $in: ['PENDING', 'IN_PROGRESS', 'FORWARDED_TO_PRINCIPAL'] },
        $or: [
          { category: /inventory|purchase|procurement|asset/i },
          { title: /purchase|procure|restock|inventory|lab equipment|smart board|furniture/i },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      SupportTicket.find({
        status: { $in: ['OPEN', 'IN_PROGRESS', 'PENDING'] },
        $or: [
          { category: /transport/i },
          { subject: /transport|bus|route|driver|pickup|drop/i },
          { message: /transport|bus|route|driver|pickup|drop/i },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean()
        .catch(() => []),
    ]);

    const draftByClass = new Map();
    draftTimetables.forEach((t) => {
      const k = `${t.className}::${t.section || 'A'}::${t.academicYear || '2026-2027'}`;
      if (!draftByClass.has(k)) {
        draftByClass.set(k, {
          id: t._id,
          className: t.className,
          section: t.section || 'A',
          academicYear: t.academicYear || '2026-2027',
          slotCount: 0,
          updatedAt: t.updatedAt || t.createdAt,
        });
      }
      draftByClass.get(k).slotCount += 1;
    });
    const timetableChangeItems = Array.from(draftByClass.values());

    const callerRoleUpper = String(req.user.role || '').toUpperCase();
    const isPrincipalActor = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(callerRoleUpper);
    const forwardActionKey = isPrincipalActor ? 'FORWARD_FOR_REVIEW' : 'FORWARD_TO_PRINCIPAL';

    const buildActions = (domain, rawObj = {}) => {
      if (!isPrincipalActor && domain === 'FEE' && rawObj.requestType === 'FEE_STRUCTURE_CHANGE') {
        return ['REJECT', 'SEND_BACK', forwardActionKey, 'ADD_REMARKS'];
      }
      return ['APPROVE', 'REJECT', 'SEND_BACK', forwardActionKey, 'ADD_REMARKS'];
    };

    const transportRegex = /transport|bus|route|driver|pickup|drop/i;
    const transportEnquiries = pendingEnquiries.filter(
      (e) => transportRegex.test(`${e.category || ''} ${e.subject || ''} ${e.message || ''}`)
    );
    const nonTransportEnquiries = pendingEnquiries.filter(
      (e) => !transportRegex.test(`${e.category || ''} ${e.subject || ''} ${e.message || ''}`)
    );

    const items = [
      ...pendingLeaves.map((l) => ({
        domain: 'LEAVE',
        categoryLabel: 'Staff Leave Request',
        id: l._id,
        reference: `LV-${String(l._id).slice(-6).toUpperCase()}`,
        title: `${l.employeeName || l.teacher?.fullName || 'Staff'} — ${l.leaveType} (${l.daysCount || 1}d)`,
        subtitle: l.reason || '',
        requestedBy: l.employeeName || l.teacher?.fullName || 'Faculty/Staff',
        status: l.status,
        createdAt: l.createdAt,
        supportingDocuments: Array.isArray(l.supportingDocuments) ? l.supportingDocuments : [],
        approvalHistory: Array.isArray(l.approvalHistory) ? l.approvalHistory : [],
        availableActions: buildActions('LEAVE', l),
        raw: l,
      })),
      ...pendingFeeApprovals.map((f) => ({
        domain: 'FEE',
        categoryLabel:
          f.requestType === 'REFUND'
            ? 'Refund Request'
            : f.requestType === 'FEE_STRUCTURE_CHANGE'
            ? 'Fee Structure Change'
            : 'Fee Concession / Adjustment',
        id: f._id,
        reference: f.requestId,
        title: `${f.requestType} — ${f.student?.fullName || 'Student'} (INR ${f.amount || 0})`,
        subtitle: f.reason || '',
        requestedBy: f.requestedByName || 'Sub Admin',
        status: f.status,
        createdAt: f.createdAt,
        supportingDocuments: Array.isArray(f.supportingDocuments) ? f.supportingDocuments : [],
        approvalHistory: Array.isArray(f.approvalHistory) ? f.approvalHistory : [],
        availableActions: buildActions('FEE', f),
        raw: f,
      })),
      ...pendingCertificates.map((c) => ({
        domain: 'CERTIFICATE',
        categoryLabel: 'Certificate Approval',
        id: c._id,
        reference: c.requestId,
        title: `${c.certificateType} Certificate — ${c.student?.fullName || c.studentName || 'Student'}`,
        subtitle: c.purpose || c.remarks || '',
        requestedBy: c.requestedByName || 'Office / Parent',
        status: c.status,
        createdAt: c.createdAt,
        supportingDocuments: Array.isArray(c.supportingDocuments) ? c.supportingDocuments : [],
        approvalHistory: Array.isArray(c.approvalHistory) ? c.approvalHistory : [],
        availableActions: buildActions('CERTIFICATE', c),
        raw: c,
      })),
      ...pendingCorrections.map((cr) => ({
        domain: 'STUDENT_ADMIN',
        categoryLabel: 'Student Administrative Request',
        id: cr._id,
        reference: cr.requestId,
        title: `${cr.module} Correction — ${cr.student?.fullName || cr.requesterName || 'Student'}`,
        subtitle: cr.reason || `Field: ${cr.fieldToCorrect || 'Record'} -> ${cr.requestedValue || ''}`,
        requestedBy: cr.requesterName || cr.requesterRole || 'Parent / Office',
        status: cr.status,
        createdAt: cr.createdAt,
        supportingDocuments: [],
        approvalHistory: Array.isArray(cr.history) ? cr.history : [],
        availableActions: buildActions('STUDENT_ADMIN', cr),
        raw: cr,
      })),
      ...pendingStructureReqs.map((sr) => ({
        domain: 'ACADEMIC_CHANGE',
        categoryLabel: 'Academic Structure Change',
        id: sr._id,
        reference: sr.requestId,
        title: `${sr.requestType} — Class ${sr.className}-${sr.section}`,
        subtitle: sr.reason || '',
        requestedBy: sr.requestedByName || 'Academic Office',
        status: sr.status,
        createdAt: sr.createdAt,
        supportingDocuments: [],
        approvalHistory: Array.isArray(sr.approvalHistory) ? sr.approvalHistory : [],
        availableActions: buildActions('ACADEMIC_CHANGE', sr),
        raw: sr,
      })),
      ...timetableChangeItems.map((tt) => ({
        domain: 'TIMETABLE_CHANGE',
        categoryLabel: 'Timetable Change',
        id: tt.id,
        reference: `TT-${tt.className}-${tt.section}`,
        title: `Draft Timetable Publication — ${tt.className} Sec ${tt.section}`,
        subtitle: `${tt.slotCount} active draft period slots awaiting review/publication (${tt.academicYear})`,
        requestedBy: 'Timetable Coordinator',
        status: 'DRAFT',
        createdAt: tt.updatedAt,
        supportingDocuments: [],
        approvalHistory: [],
        availableActions: buildActions('TIMETABLE_CHANGE', tt),
        raw: tt,
      })),
      ...pendingExams.map((ex) => ({
        domain: 'EXAM_REQUEST',
        categoryLabel: 'Examination Request',
        id: ex._id,
        reference: `EXM-${String(ex._id).slice(-6).toUpperCase()}`,
        title: `${ex.name} (${ex.examType}) — Result Publication / Verification`,
        subtitle: `Status: ${ex.status} • Academic Year ${ex.academicYear}`,
        requestedBy: 'Examination Cell',
        status: ex.status,
        createdAt: ex.updatedAt || ex.createdAt,
        supportingDocuments: [],
        approvalHistory: [],
        availableActions: buildActions('EXAM_REQUEST', ex),
        raw: ex,
      })),
      ...pendingAdmissions.map((a) => ({
        domain: 'ADMISSION',
        categoryLabel: 'Admission Application',
        id: a._id,
        reference: a.applicationNumber,
        title: `Admission — ${a.studentName} (Class ${a.applyingClass})`,
        subtitle: `Parent: ${a.parentName || '—'} · Source: ${a.admissionSource || 'ONLINE'}`,
        requestedBy: a.parentName || a.studentName,
        status: a.status,
        createdAt: a.createdAt,
        supportingDocuments: [],
        approvalHistory: [],
        availableActions: buildActions('ADMISSION', a),
        raw: a,
      })),
      ...pendingAppointments.map((ap) => ({
        domain: 'APPOINTMENT',
        categoryLabel: 'Appointments & Campus Visit',
        id: ap._id,
        reference: ap.appointmentId || 'APT',
        title: `${ap.appointmentCategory || 'Appointment'} — ${ap.parentName || 'Visitor'}`,
        subtitle: ap.agenda || '',
        requestedBy: ap.parentName || 'Visitor',
        status: ap.status,
        createdAt: ap.createdAt,
        supportingDocuments: [],
        approvalHistory: Array.isArray(ap.approvalHistory) ? ap.approvalHistory : [],
        availableActions: buildActions('APPOINTMENT', ap),
        raw: ap,
      })),
      ...pendingInventoryTasks.map((tk) => ({
        domain: 'INVENTORY_PURCHASE',
        categoryLabel: 'Inventory Purchase Request',
        id: tk._id,
        reference: tk.taskCode || `INV-${String(tk._id).slice(-6).toUpperCase()}`,
        title: tk.title,
        subtitle: tk.description || `Dept: ${tk.department || 'Operations'} • Priority: ${tk.priority}`,
        requestedBy: tk.createdByName || tk.assignedToName || 'Asset Coordinator',
        status: tk.status,
        createdAt: tk.createdAt,
        supportingDocuments: [],
        approvalHistory: (tk.managementRemarks || []).map((r) => ({
          action: r.actionType || 'REMARK',
          actorName: r.authorName,
          actorRole: r.authorRole,
          remarks: r.remark,
          timestamp: r.createdAt,
        })),
        availableActions: buildActions('INVENTORY_PURCHASE', tk),
        raw: tk,
      })),
      ...transportEnquiries.map((enq) => ({
        domain: 'TRANSPORT_REQUEST',
        categoryLabel: 'Transport-Related Request',
        id: enq._id,
        reference: enq.enquiryRef || `TRN-${String(enq._id).slice(-6).toUpperCase()}`,
        title: `Transport Request — ${enq.fullName || 'Parent'} (${enq.subject || 'Route / Bus'})`,
        subtitle: enq.message || enq.subject || '',
        requestedBy: enq.fullName || 'Parent / Guardian',
        status: enq.status,
        createdAt: enq.createdAt,
        supportingDocuments: [],
        approvalHistory: (enq.followUps || []).map((f) => ({
          action: f.statusAfter || 'FOLLOW_UP',
          actorName: f.recordedBy || 'Staff',
          actorRole: 'TRANSPORT_DESK',
          remarks: f.note,
          timestamp: f.date || f.createdAt,
        })),
        availableActions: buildActions('TRANSPORT_REQUEST', enq),
        raw: enq,
      })),
      ...pendingTransportTickets.map((tk) => ({
        domain: 'TRANSPORT_REQUEST',
        categoryLabel: 'Transport-Related Request',
        id: tk._id,
        reference: tk.ticketId || `TRK-${String(tk._id).slice(-6).toUpperCase()}`,
        title: `Transport Ticket — ${tk.subject || tk.category || 'Route / Bus'}`,
        subtitle: tk.description || tk.message || '',
        requestedBy: tk.createdByName || tk.parentName || 'Parent / Staff',
        status: tk.status,
        createdAt: tk.createdAt,
        supportingDocuments: [],
        approvalHistory: [],
        availableActions: buildActions('TRANSPORT_REQUEST', tk),
        raw: tk,
      })),
      ...nonTransportEnquiries.map((enq) => ({
        domain: 'OTHER',
        categoryLabel: 'Enquiry / Other Management Request',
        id: enq._id,
        reference: enq.enquiryRef || `ENQ-${String(enq._id).slice(-6).toUpperCase()}`,
        title: `${enq.enquiryType || 'ENQUIRY'} — ${enq.fullName || 'Parent'}`,
        subtitle: enq.subject || enq.message || '',
        requestedBy: enq.fullName || 'Visitor',
        status: enq.status,
        createdAt: enq.createdAt,
        supportingDocuments: [],
        approvalHistory: (enq.followUps || []).map((f) => ({
          action: f.statusAfter || 'FOLLOW_UP',
          actorName: f.recordedBy || 'Staff',
          actorRole: 'ADMIN',
          remarks: f.note,
          timestamp: f.date || f.createdAt,
        })),
        availableActions: buildActions('OTHER', enq),
        raw: enq,
      })),
    ].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    res.status(200).json({
      success: true,
      message: isPrincipalActor
        ? 'Executive Approval Centre retrieved'
        : 'Sub Super Admin Approval Centre retrieved',
      data: {
        summary: {
          totalPending: items.length,
          leaves: pendingLeaves.length,
          fees: pendingFeeApprovals.length,
          certificates: pendingCertificates.length,
          admissions: pendingAdmissions.length,
          appointments: pendingAppointments.length,
          studentAdmin: pendingCorrections.length,
          academicChanges: pendingStructureReqs.length,
          timetableChanges: timetableChangeItems.length,
          examRequests: pendingExams.length,
          inventoryPurchases: pendingInventoryTasks.length,
          transportRequests: transportEnquiries.length + pendingTransportTickets.length,
          otherRequests: nonTransportEnquiries.length,
        },
        items,
      },
    });
  })
);

router.post(
  '/approvals/centre/:domain/:id/action',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const domain = String(req.params.domain || '').toUpperCase();
    const { id } = req.params;
    const rawAction = String(req.body.action || '').toUpperCase();
    const action = rawAction === 'FORWARD_FOR_REVIEW' ? 'FORWARD_TO_PRINCIPAL' : rawAction;
    const remarks = String(req.body.remarks || '').trim();

    if (!['APPROVE', 'REJECT', 'SEND_BACK', 'FORWARD_TO_PRINCIPAL', 'ADD_REMARKS'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be APPROVE, REJECT, SEND_BACK, FORWARD_TO_PRINCIPAL, FORWARD_FOR_REVIEW, or ADD_REMARKS',
      });
    }

    const actorName = req.user.fullName || req.user.username || 'Sub Super Admin';
    const actorRole = req.user.role;
    const isVicePrincipalActor = ['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(
      String(actorRole || '').toUpperCase()
    );
    const guardPrincipalFinalDecision = async (doc, refLabel, moduleName) => {
      if (!isVicePrincipalActor || action === 'ADD_REMARKS' || !doc) return null;
      const curStatus = String(doc.status || '').toUpperCase();
      const decidedByPrincipalHistory =
        Array.isArray(doc.approvalHistory) &&
        doc.approvalHistory.some(
          (h) =>
            ['PRINCIPAL', 'SUPER_ADMIN', 'PLATFORM_ADMIN'].includes(
              String(h.actorRole || '').toUpperCase()
            ) && ['APPROVE', 'REJECT'].includes(String(h.action || '').toUpperCase())
        );
      let decidedByPrincipalUser = false;
      if (doc.reviewedBy && ['APPROVED', 'REJECTED', 'ISSUED', 'REVOKED'].includes(curStatus)) {
        const revUser = await User.findById(doc.reviewedBy).select('role').lean();
        if (revUser && ['PRINCIPAL', 'SUPER_ADMIN', 'PLATFORM_ADMIN'].includes(revUser.role)) {
          decidedByPrincipalUser = true;
        }
      }
      if (decidedByPrincipalHistory || decidedByPrincipalUser) {
        AuditLog.create({
          user: actorName,
          userId: req.user._id,
          role: actorRole,
          action: `DENIED_OVERRIDE_PRINCIPAL_${domain}`,
          module: moduleName,
          recordReference: refLabel,
          reason: 'Blocked Vice Principal attempt to override Principal decision',
          result: 'DENIED',
        }).catch(() => {});
        return res.status(403).json({
          success: false,
          code: 'PRINCIPAL_AUTHORITY_OVERRIDE_DENIED',
          message: 'Vice Principal cannot override or reverse a Principal or Super Admin decision.',
        });
      }
      return null;
    };
    const historyEntry = (statusAfter) => ({
      action,
      actorName,
      actorRole,
      remarks: remarks || `${action} by ${actorRole}`,
      statusAfter,
      timestamp: new Date(),
    });

    let updatedRecord = null;
    let statusAfter = action;
    let reference = String(id);
    let auditModule = 'SYSTEM';

    if (domain === 'LEAVE') {
      auditModule = 'STAFF';
      const leave = await Leave.findById(id).populate('teacher', 'department category');
      if (!leave) return res.status(404).json({ success: false, message: 'Leave request not found' });
      reference = `LV-${String(leave._id).slice(-6).toUpperCase()}`;
      const blocked = await guardPrincipalFinalDecision(leave, reference, auditModule);
      if (blocked) return blocked;
      if (action === 'APPROVE' || action === 'REJECT') {
        const perm = await leaveService.checkLeaveApprovalPermission(req.user, leave);
        if (!perm.allowed) {
          return res.status(403).json({
            success: false,
            code: 'LEAVE_APPROVAL_POLICY_DENIED',
            message: perm.reason,
          });
        }
      }
      if (action === 'APPROVE') statusAfter = 'APPROVED';
      else if (action === 'REJECT') statusAfter = 'REJECTED';
      else if (action === 'SEND_BACK') statusAfter = 'RETURNED_FOR_CORRECTION';
      else if (action === 'FORWARD_TO_PRINCIPAL') statusAfter = 'FORWARDED_TO_PRINCIPAL';
      else statusAfter = leave.status;

      if (action !== 'ADD_REMARKS') {
        leave.status = statusAfter;
        leave.reviewedBy = req.user._id;
        leave.reviewedByName = actorName;
        leave.reviewedAt = new Date();
      }
      if (remarks) leave.reviewRemarks = remarks;
      leave.approvalHistory = Array.isArray(leave.approvalHistory) ? leave.approvalHistory : [];
      leave.approvalHistory.push(historyEntry(statusAfter));
      await leave.save();
      updatedRecord = leave;
    } else if (domain === 'FEE') {
      auditModule = 'FEES';
      const feeReq = await FeeApprovalRequest.findById(id);
      if (!feeReq) return res.status(404).json({ success: false, message: 'Fee approval request not found' });
      reference = feeReq.requestId;
      const blocked = await guardPrincipalFinalDecision(feeReq, reference, auditModule);
      if (blocked) return blocked;

      if (action === 'APPROVE' || action === 'REJECT') {
        const result = await feeService.reviewFeeApprovalRequest(
          id,
          { decision: action === 'APPROVE' ? 'APPROVED' : 'REJECTED', remarks },
          req.user
        );
        statusAfter = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
        await FeeApprovalRequest.findByIdAndUpdate(id, {
          $push: { approvalHistory: historyEntry(statusAfter) },
        });
        updatedRecord = result.request || result;
      } else {
        if (action === 'SEND_BACK') statusAfter = 'RETURNED_FOR_CORRECTION';
        else if (action === 'FORWARD_TO_PRINCIPAL') statusAfter = 'FORWARDED_TO_PRINCIPAL';
        else statusAfter = feeReq.status;

        if (action !== 'ADD_REMARKS') {
          feeReq.status = statusAfter;
          feeReq.reviewedBy = req.user._id;
          feeReq.reviewedByName = actorName;
          feeReq.reviewedAt = new Date();
        }
        if (remarks) feeReq.reviewRemarks = remarks;
        feeReq.approvalHistory = Array.isArray(feeReq.approvalHistory) ? feeReq.approvalHistory : [];
        feeReq.approvalHistory.push(historyEntry(statusAfter));
        await feeReq.save();
        updatedRecord = feeReq;
      }
    } else if (domain === 'CERTIFICATE') {
      auditModule = 'TRANSFERS';
      const cert = await CertificateRecord.findById(id);
      if (!cert) return res.status(404).json({ success: false, message: 'Certificate request not found' });
      reference = cert.requestId;
      const blocked = await guardPrincipalFinalDecision(cert, reference, auditModule);
      if (blocked) return blocked;

      if (action === 'APPROVE' || action === 'REJECT') {
        const resCert = await certificateService.reviewCertificateRequest(
          id,
          { decision: action === 'APPROVE' ? 'APPROVED' : 'REJECTED', remarks },
          req.user
        );
        statusAfter = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
        await CertificateRecord.findByIdAndUpdate(id, {
          $push: { approvalHistory: historyEntry(statusAfter) },
        });
        updatedRecord = resCert.certificate || resCert;
      } else {
        if (action === 'SEND_BACK') statusAfter = 'RETURNED_FOR_CORRECTION';
        else if (action === 'FORWARD_TO_PRINCIPAL') statusAfter = 'FORWARDED_TO_PRINCIPAL';
        else statusAfter = cert.status;

        if (action !== 'ADD_REMARKS') cert.status = statusAfter;
        if (remarks) cert.remarks = remarks;
        cert.approvalHistory = Array.isArray(cert.approvalHistory) ? cert.approvalHistory : [];
        cert.approvalHistory.push(historyEntry(statusAfter));
        await cert.save();
        updatedRecord = cert;
      }
    } else if (domain === 'ACADEMIC_CHANGE') {
      const sr = await AcademicStructureRequest.findById(id);
      if (!sr) return res.status(404).json({ success: false, message: 'Academic structure request not found' });
      reference = sr.requestId;
      if (action === 'APPROVE') statusAfter = 'APPROVED';
      else if (action === 'REJECT') statusAfter = 'REJECTED';
      else if (action === 'SEND_BACK') statusAfter = 'RETURNED_FOR_CORRECTION';
      else if (action === 'FORWARD_TO_PRINCIPAL') statusAfter = 'FORWARDED_TO_PRINCIPAL';
      else statusAfter = sr.status;

      if (action !== 'ADD_REMARKS') {
        sr.status = statusAfter;
        sr.reviewedBy = req.user._id;
        sr.reviewedByName = actorName;
        sr.reviewedByRole = actorRole;
        sr.reviewedAt = new Date();
      }
      if (remarks) sr.reviewRemarks = remarks;
      sr.approvalHistory = Array.isArray(sr.approvalHistory) ? sr.approvalHistory : [];
      sr.approvalHistory.push(historyEntry(statusAfter));
      await sr.save();
      updatedRecord = sr;
    } else if (domain === 'STUDENT_ADMIN') {
      auditModule = 'STUDENTS';
      const cr = await CorrectionRequest.findById(id);
      if (!cr) return res.status(404).json({ success: false, message: 'Correction request not found' });
      reference = cr.requestId;
      if (action === 'APPROVE') statusAfter = 'APPROVED';
      else if (action === 'REJECT') statusAfter = 'REJECTED';
      else if (action === 'SEND_BACK') statusAfter = 'RETURNED_FOR_CORRECTION';
      else statusAfter = cr.status;
      if (action !== 'ADD_REMARKS') cr.status = statusAfter;
      cr.history = Array.isArray(cr.history) ? cr.history : [];
      cr.history.push({
        stage: action,
        action: statusAfter,
        performedBy: req.user._id,
        performedByName: actorName,
        remarks: remarks || `${action} by ${actorRole}`,
      });
      await cr.save();
      updatedRecord = cr;
    } else if (domain === 'ADMISSION') {
      auditModule = 'ADMISSIONS';
      const adm = await Admission.findById(id);
      if (!adm) return res.status(404).json({ success: false, message: 'Admission application not found' });
      reference = adm.applicationNumber;
      if (action === 'APPROVE') statusAfter = 'APPROVED';
      else if (action === 'REJECT') statusAfter = 'REJECTED';
      else if (action === 'SEND_BACK') statusAfter = 'DOCUMENT_VERIFICATION';
      else if (action === 'FORWARD_TO_PRINCIPAL') statusAfter = 'UNDER_REVIEW';
      else statusAfter = adm.status;
      if (action !== 'ADD_REMARKS') adm.status = statusAfter;
      if (remarks) adm.reviewerRemarks = remarks;
      await adm.save();
      updatedRecord = adm;
    } else if (domain === 'APPOINTMENT') {
      auditModule = 'COMMUNICATION';
      const apt = await Appointment.findById(id);
      if (!apt) return res.status(404).json({ success: false, message: 'Appointment request not found' });
      reference = apt.appointmentId;
      if (action === 'APPROVE') statusAfter = 'CONFIRMED';
      else if (action === 'REJECT') statusAfter = 'REJECTED';
      else if (action === 'SEND_BACK') statusAfter = 'RETURNED_FOR_CORRECTION';
      else if (action === 'FORWARD_TO_PRINCIPAL') statusAfter = 'FORWARDED_TO_PRINCIPAL';
      else statusAfter = apt.status;
      if (action !== 'ADD_REMARKS') apt.status = statusAfter;
      if (remarks) apt.decisionNote = remarks;
      apt.approvalHistory = Array.isArray(apt.approvalHistory) ? apt.approvalHistory : [];
      apt.approvalHistory.push(historyEntry(statusAfter));
      await apt.save();
      try {
        const { dispatchAppointmentUpdated } = require('../services/notificationDispatcher.service');
        await dispatchAppointmentUpdated({ appointment: apt });
      } catch (_) {}
      updatedRecord = apt;
    } else if (domain === 'TIMETABLE_CHANGE') {
      const slot = await Timetable.findById(id);
      if (!slot) return res.status(404).json({ success: false, message: 'Timetable slot not found' });
      reference = `${slot.className}-${slot.section}`;
      if (action === 'APPROVE') {
        await timetableService.publishTimetable(
          { className: slot.className, section: slot.section, academicYear: slot.academicYear, status: 'PUBLISHED' },
          req.user
        );
        statusAfter = 'PUBLISHED';
      } else {
        statusAfter = action;
      }
      updatedRecord = slot;
    } else if (domain === 'EXAM_REQUEST') {
      auditModule = 'MARKS';
      const exam = await Exam.findById(id);
      if (!exam) return res.status(404).json({ success: false, message: 'Examination not found' });
      reference = exam.name;
      if (action === 'APPROVE') {
        updatedRecord = await examService.publishExamResults(id, req.user, { publish: true });
        statusAfter = 'PUBLISHED';
      } else {
        if (remarks) exam.description = `${exam.description ? `${exam.description} | ` : ''}[${action}] ${remarks}`;
        await exam.save();
        statusAfter = action;
        updatedRecord = exam;
      }
    } else if (domain === 'INVENTORY_PURCHASE') {
      auditModule = 'SYSTEM';
      const tk = await StaffTask.findById(id);
      if (!tk) return res.status(404).json({ success: false, message: 'Inventory purchase request not found' });
      reference = tk.taskCode || String(tk._id);
      if (action === 'APPROVE') {
        statusAfter = 'COMPLETED';
        tk.progressPercent = 100;
        tk.completedAt = new Date();
      } else if (action === 'REJECT') {
        statusAfter = 'CANCELLED';
      } else if (action === 'SEND_BACK') {
        statusAfter = 'PENDING';
      } else if (action === 'FORWARD_TO_PRINCIPAL') {
        statusAfter = 'FORWARDED_TO_PRINCIPAL';
        tk.forwardedToPrincipal = true;
        tk.forwardedByName = actorName;
        tk.forwardedAt = new Date();
      } else {
        statusAfter = tk.status;
      }
      if (action !== 'ADD_REMARKS') tk.status = statusAfter;
      tk.managementRemarks = Array.isArray(tk.managementRemarks) ? tk.managementRemarks : [];
      tk.managementRemarks.push({
        remark: remarks || `${action} by ${actorRole}`,
        authorName: actorName,
        authorRole: actorRole,
        actionType: action,
        createdAt: new Date(),
      });
      tk.historyLogs = Array.isArray(tk.historyLogs) ? tk.historyLogs : [];
      tk.historyLogs.push({
        action: `APPROVAL_${action}`,
        actorName,
        actorRole,
        actorUser: req.user._id,
        note: remarks || `${action} by ${actorRole}`,
        previousStatus: tk.status,
        newStatus: statusAfter,
        progressPercent: tk.progressPercent || 0,
      });
      await tk.save();
      updatedRecord = tk;
    } else if (domain === 'TRANSPORT_REQUEST') {
      auditModule = 'COMMUNICATION';
      const enq = await ContactEnquiry.findById(id);
      if (enq) {
        reference = enq.enquiryRef || String(enq._id);
        if (action === 'APPROVE') statusAfter = 'RESPONDED';
        else if (action === 'REJECT') statusAfter = 'CLOSED';
        else if (action === 'SEND_BACK') statusAfter = 'IN_REVIEW';
        else statusAfter = enq.status;
        if (action !== 'ADD_REMARKS') enq.status = statusAfter;
        if (remarks) {
          enq.followUps.push({
            channel: 'CAMPUS_MEETING',
            note: remarks,
            statusAfter,
            recordedBy: actorName,
            recordedByUser: req.user._id,
          });
        }
        await enq.save();
        updatedRecord = enq;
      } else {
        const ticket = await SupportTicket.findById(id);
        if (!ticket) return res.status(404).json({ success: false, message: 'Transport request not found' });
        reference = ticket.ticketId || String(ticket._id);
        if (action === 'APPROVE') statusAfter = 'RESOLVED';
        else if (action === 'REJECT') statusAfter = 'CLOSED';
        else if (action === 'SEND_BACK') statusAfter = 'IN_PROGRESS';
        else statusAfter = ticket.status;
        if (action !== 'ADD_REMARKS') ticket.status = statusAfter;
        if (remarks) ticket.resolutionNotes = remarks;
        await ticket.save();
        updatedRecord = ticket;
      }
    } else if (domain === 'OTHER') {
      auditModule = 'COMMUNICATION';
      const enq = await ContactEnquiry.findById(id);
      if (!enq) return res.status(404).json({ success: false, message: 'Enquiry request not found' });
      reference = enq.enquiryRef || String(enq._id);
      if (action === 'APPROVE') statusAfter = 'RESPONDED';
      else if (action === 'REJECT') statusAfter = 'CLOSED';
      else if (action === 'SEND_BACK') statusAfter = 'IN_REVIEW';
      else statusAfter = enq.status;
      if (action !== 'ADD_REMARKS') enq.status = statusAfter;
      if (remarks) {
        enq.followUps.push({
          channel: 'CAMPUS_MEETING',
          note: remarks,
          statusAfter,
          recordedBy: actorName,
          recordedByUser: req.user._id,
        });
      }
      await enq.save();
      updatedRecord = enq;
    } else {
      return res.status(400).json({ success: false, message: `Unsupported approval domain: ${domain}` });
    }

    await AuditLog.create({
      user: actorName,
      userId: req.user._id,
      role: actorRole,
      action: `APPROVAL_CENTRE_${domain}_${action}`,
      module: auditModule,
      recordReference: reference,
      reason: remarks || `${action} performed in Approval Centre`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `${domain} request ${reference}: ${action} (${statusAfter})`,
      data: {
        domain,
        id,
        reference,
        action,
        statusAfter,
        record: updatedRecord,
      },
    });
  })
);

router.get(
  '/approvals/history',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const domainFilter = String(req.query.domain || 'ALL').toUpperCase();
    const statusFilter = String(req.query.status || 'ALL').toUpperCase();
    const search = String(req.query.search || '').trim().toLowerCase();

    const [
      leaves,
      feeApprovals,
      certificates,
      admissions,
      appointments,
      structureReqs,
      correctionReqs,
    ] = await Promise.all([
      Leave.find()
        .populate('teacher', 'fullName employeeId')
        .sort({ updatedAt: -1 })
        .limit(80)
        .lean(),
      FeeApprovalRequest.find()
        .populate('student', 'admissionNo fullName class')
        .sort({ updatedAt: -1 })
        .limit(80)
        .lean(),
      CertificateRecord.find()
        .populate('student', 'admissionNo fullName class')
        .sort({ updatedAt: -1 })
        .limit(80)
        .lean(),
      Admission.find()
        .sort({ updatedAt: -1 })
        .limit(80)
        .lean(),
      Appointment.find()
        .sort({ updatedAt: -1 })
        .limit(80)
        .lean(),
      AcademicStructureRequest.find()
        .sort({ updatedAt: -1 })
        .limit(60)
        .lean(),
      CorrectionRequest.find()
        .populate('student', 'admissionNo fullName class section')
        .sort({ updatedAt: -1 })
        .limit(60)
        .lean(),
    ]);

    const categorizeStatus = (raw) => {
      const st = String(raw || '').toUpperCase();
      if (['APPROVED', 'ISSUED', 'CONFIRMED', 'COMPLETED', 'PUBLISHED', 'RESOLVED'].includes(st)) {
        return 'APPROVED';
      }
      if (['REJECTED', 'REVOKED', 'CANCELLED'].includes(st)) {
        return 'REJECTED';
      }
      if (st === 'FORWARDED_TO_PRINCIPAL') {
        return 'FORWARDED';
      }
      if (st === 'RETURNED_FOR_CORRECTION') {
        return 'RETURNED';
      }
      return 'PENDING';
    };

    const allItems = [
      ...leaves.map((l) => {
        const cat = categorizeStatus(l.status);
        return {
          id: l._id,
          domain: 'LEAVE',
          reference: `LV-${String(l._id).slice(-6).toUpperCase()}`,
          title: `${l.leaveType} — ${l.employeeName || l.teacher?.fullName || 'Staff'} (${l.daysCount || 1}d)`,
          decision: l.status,
          statusCategory: cat,
          reviewedBy: l.reviewedByName || (cat === 'PENDING' ? 'Awaiting Vice Principal / Principal' : 'Administration'),
          remarks: l.reviewRemarks || l.reviewRecommendation || l.reason || '',
          decidedAt: cat === 'PENDING' ? null : (l.reviewedAt || l.updatedAt),
          submittedAt: l.createdAt,
        };
      }),
      ...feeApprovals.map((f) => {
        const cat = categorizeStatus(f.status);
        return {
          id: f._id,
          domain: 'FEE',
          reference: f.requestId || `FEE-${String(f._id).slice(-6).toUpperCase()}`,
          title: `${f.requestType} — ${f.student?.fullName || 'Student'} (INR ${f.amount || 0})`,
          decision: f.status,
          statusCategory: cat,
          reviewedBy: f.reviewedByName || (cat === 'PENDING' ? 'Awaiting Approval' : 'Administration'),
          remarks: f.reviewRemarks || f.reason || '',
          decidedAt: cat === 'PENDING' ? null : (f.reviewedAt || f.updatedAt),
          submittedAt: f.createdAt,
        };
      }),
      ...certificates.map((c) => {
        const cat = categorizeStatus(c.status);
        return {
          id: c._id,
          domain: 'CERTIFICATE',
          reference: c.certificateNumber || c.requestId || `CERT-${String(c._id).slice(-6).toUpperCase()}`,
          title: `${c.certificateType} — ${c.student?.fullName || c.studentName || 'Student'}`,
          decision: c.status,
          statusCategory: cat,
          reviewedBy: c.approvedByName || c.issuedByName || (cat === 'PENDING' ? 'Awaiting Signatory' : 'Signatory'),
          remarks: c.remarks || c.purpose || '',
          decidedAt: cat === 'PENDING' ? null : (c.issuedAt || c.approvedAt || c.updatedAt),
          submittedAt: c.createdAt,
        };
      }),
      ...admissions.map((a) => {
        const cat = categorizeStatus(a.status);
        return {
          id: a._id,
          domain: 'ADMISSION',
          reference: a.applicationNumber || `ADM-${String(a._id).slice(-6).toUpperCase()}`,
          title: `${a.studentName} (Class ${a.applyingClass})`,
          decision: a.status,
          statusCategory: cat,
          reviewedBy: cat === 'PENDING' ? 'Admissions Desk' : (a.reviewedByName || 'Admissions Committee'),
          remarks: a.reviewerRemarks || a.rejectionReason || '',
          decidedAt: cat === 'PENDING' ? null : (a.approvedAt || a.reviewedAt || a.updatedAt),
          submittedAt: a.createdAt,
        };
      }),
      ...appointments.map((ap) => {
        const cat = categorizeStatus(ap.status);
        return {
          id: ap._id,
          domain: 'APPOINTMENT',
          reference: ap.appointmentId || `APT-${String(ap._id).slice(-6).toUpperCase()}`,
          title: `${ap.appointmentCategory || 'Appointment'} — ${ap.parentName || 'Visitor'}`,
          decision: ap.status,
          statusCategory: cat,
          reviewedBy: ap.scheduledByName || (cat === 'PENDING' ? 'Pending Review' : 'Office / Leadership'),
          remarks: ap.decisionNote || ap.agenda || '',
          decidedAt: cat === 'PENDING' ? null : ap.updatedAt,
          submittedAt: ap.createdAt,
        };
      }),
      ...structureReqs.map((sr) => {
        const cat = categorizeStatus(sr.status);
        return {
          id: sr._id,
          domain: 'ACADEMIC_CHANGE',
          reference: sr.requestId || `ACS-${String(sr._id).slice(-6).toUpperCase()}`,
          title: `${sr.requestType} — Class ${sr.className}-${sr.section}`,
          decision: sr.status,
          statusCategory: cat,
          reviewedBy: sr.reviewedByName || (cat === 'PENDING' ? 'Awaiting Vice Principal' : 'Sub Super Admin'),
          remarks: sr.reviewRemarks || sr.reason || '',
          decidedAt: cat === 'PENDING' ? null : (sr.reviewedAt || sr.updatedAt),
          submittedAt: sr.createdAt,
        };
      }),
      ...correctionReqs.map((cr) => {
        const cat = categorizeStatus(cr.status);
        return {
          id: cr._id,
          domain: 'ATTENDANCE',
          reference: cr.requestCode || `ATT-${String(cr._id).slice(-6).toUpperCase()}`,
          title: `${cr.student?.fullName || 'Student'} (${cr.class || ''}-${cr.section || ''})`,
          decision: cr.status,
          statusCategory: cat,
          reviewedBy: cr.reviewedByName || (cat === 'PENDING' ? 'Awaiting Review' : 'Academic Admin'),
          remarks: cr.reviewRemarks || cr.reason || '',
          decidedAt: cat === 'PENDING' ? null : (cr.reviewedAt || cr.updatedAt),
          submittedAt: cr.createdAt,
        };
      }),
    ].sort(
      (a, b) =>
        new Date(b.decidedAt || b.submittedAt || 0) -
        new Date(a.decidedAt || a.submittedAt || 0)
    );

    const summary = {
      total: allItems.length,
      approved: allItems.filter((h) => h.statusCategory === 'APPROVED').length,
      rejected: allItems.filter((h) => h.statusCategory === 'REJECTED').length,
      forwarded: allItems.filter((h) => h.statusCategory === 'FORWARDED').length,
      returned: allItems.filter((h) => h.statusCategory === 'RETURNED').length,
      pending: allItems.filter((h) => h.statusCategory === 'PENDING').length,
    };

    let history = allItems;
    if (domainFilter !== 'ALL') {
      history = history.filter((h) => h.domain === domainFilter);
    }
    if (statusFilter !== 'ALL') {
      history = history.filter(
        (h) => h.decision === statusFilter || h.statusCategory === statusFilter
      );
    }
    if (search) {
      history = history.filter((h) =>
        `${h.reference} ${h.title} ${h.reviewedBy} ${h.remarks} ${h.decision}`
          .toLowerCase()
          .includes(search)
      );
    }

    res.status(200).json({
      success: true,
      message: 'Approval decision history retrieved',
      data: {
        total: history.length,
        summary,
        history: history.slice(0, 200),
      },
    });
  })
);

router.get(
  '/admin-activity',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const days = Math.min(365, Math.max(1, parseInt(req.query.days, 10) || 30));
    let since = new Date(Date.now() - days * 86400000);
    let until = null;
    if (req.query.fromDate && String(req.query.fromDate).trim()) {
      const df = new Date(String(req.query.fromDate).trim());
      if (!Number.isNaN(df.getTime())) since = df;
    }
    if (req.query.toDate && String(req.query.toDate).trim()) {
      const dt = new Date(String(req.query.toDate).trim());
      if (!Number.isNaN(dt.getTime())) {
        dt.setHours(23, 59, 59, 999);
        until = dt;
      }
    }
    const createdAtFilter = until ? { $gte: since, $lte: until } : { $gte: since };

    const filter = { createdAt: createdAtFilter };
    if (req.query.module && req.query.module !== 'ALL') filter.module = req.query.module;
    if (req.query.result && req.query.result !== 'ALL') filter.result = req.query.result;
    if (req.query.role && req.query.role !== 'ALL') filter.role = req.query.role;

    const [logs, allWindowLogs, noticesCount, tasksCompleted, overdueTasksCount, stalePendingLeavesCount] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).limit(200).lean(),
      AuditLog.find({ createdAt: createdAtFilter }).select('user userId module role result').lean(),
      SchoolNotice.countDocuments({ createdAt: createdAtFilter }),
      StaffTask.countDocuments({ status: 'COMPLETED', updatedAt: createdAtFilter }),
      StaffTask.countDocuments({
        status: { $in: ['PENDING', 'IN_PROGRESS', 'FORWARDED_TO_PRINCIPAL'] },
        deadline: { $lt: new Date() },
      }),
      Leave.countDocuments({ status: 'PENDING', createdAt: { $lt: new Date(Date.now() - 3 * 86400000) } }),
    ]);

    const empMap = await resolveAuditEmployeeIds(logs);
    const enrichedLogs = logs.map((l) => ({
      ...l,
      employeeId: (l.userId && empMap.get(String(l.userId))) || '—',
    }));

    let filteredLogs = enrichedLogs;
    if (req.query.search && String(req.query.search).trim()) {
      const q = String(req.query.search).trim().toLowerCase();
      filteredLogs = enrichedLogs.filter((l) =>
        `${l.user || ''} ${l.employeeId || ''} ${l.role || ''} ${l.action || ''} ${l.module || ''} ${l.recordReference || ''} ${l.reason || ''}`
          .toLowerCase()
          .includes(q)
      );
    }

    const byModule = {};
    let deniedCount = 0;
    let reversedCount = 0;
    const deniedByUser = {};
    allWindowLogs.forEach((l) => {
      const m = l.module || 'SYSTEM';
      byModule[m] = (byModule[m] || 0) + 1;
      if (l.result === 'DENIED') {
        deniedCount += 1;
        const uname = l.user || 'Unknown';
        deniedByUser[uname] = (deniedByUser[uname] || 0) + 1;
      }
      if (l.result === 'REVERSED') reversedCount += 1;
    });

    const flaggedUsers = Object.entries(deniedByUser)
      .filter(([, count]) => count >= 2)
      .map(([user, deniedCountForUser]) => ({ user, deniedCount: deniedCountForUser }));

    res.status(200).json({
      success: true,
      message: 'Administrative activity logs retrieved',
      data: {
        readOnlyOversight: true,
        summary: {
          totalEvents: allWindowLogs.length,
          deniedEvents: deniedCount,
          reversedEvents: reversedCount,
          noticesPublished: noticesCount,
          tasksCompleted,
        },
        oversightAlerts: {
          overdueTasksCount,
          stalePendingLeavesCount,
          deniedEventsCount: deniedCount,
          reversedEventsCount: reversedCount,
          flaggedUsers,
        },
        byModule: Object.entries(byModule).map(([module, count]) => ({ module, count })),
        logs: filteredLogs,
      },
    });
  })
);

router.get(
  '/admin-activity/my',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const days = Math.min(365, Math.max(1, parseInt(req.query.days, 10) || 30));
    const since = new Date(Date.now() - days * 86400000);
    const logs = await AuditLog.find({
      createdAt: { $gte: since },
      $or: [
        { userId: req.user._id },
        ...(req.user.fullName ? [{ user: req.user.fullName }] : []),
      ],
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const empMap = await resolveAuditEmployeeIds(logs);
    const enrichedLogs = logs.map((l) => ({
      ...l,
      employeeId: (l.userId && empMap.get(String(l.userId))) || req.user.employeeId || '—',
    }));

    res.status(200).json({
      success: true,
      message: 'Personal administrative activity retrieved',
      data: {
        scope: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(req.user.role)
          ? 'FULL'
          : ['SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'].includes(req.user.role)
          ? 'OPERATIONAL_OVERSIGHT'
          : 'OWN_ASSIGNED_ACTIVITY',
        logs: enrichedLogs,
      },
    });
  })
);

router.all(
  ['/admin-activity', '/admin-activity/*'],
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  (req, res) => {
    return res.status(403).json({
      success: false,
      code: 'AUDIT_LOG_IMMUTABLE',
      message: 'Administrative Activity is a read-only oversight view. Audit records cannot be altered or deleted.',
    });
  }
);

router.get(
  '/sub-super-admin/dashboard',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const nowIst = new Date(Date.now() + istOffsetMs);
    const istStart = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 0, 0, 0, 0) - istOffsetMs
    );
    const istEnd = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 23, 59, 59, 999) - istOffsetMs
    );
    const utcStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    const utcEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    const todayStart = new Date(Math.min(istStart.getTime(), utcStart.getTime()));
    const todayEnd = new Date(Math.max(istEnd.getTime(), utcEnd.getTime()));

    const [
      students,
      teachers,
      classSections,
      studentAttendanceToday,
      staffAttendanceToday,
      exams,
      examMarks,
      pendingLeaves,
      pendingFeeApprovals,
      pendingCertificates,
      pendingAdmissions,
      pendingAppointments,
      upcomingEvents,
      recentAuditLogs,
      notifications,
      urgentNotices,
    ] = await Promise.all([
      Student.find().select('class section status').lean(),
      Teacher.find().select('status department designation').lean(),
      ClassSection.find({ isActive: { $ne: false } }).select('className sectionName currentStrength maxCapacity').lean(),
      AttendanceRecord.find({ date: { $gte: todayStart, $lte: todayEnd } }).select('status class section').lean(),
      StaffAttendance.find({ date: { $gte: todayStart, $lte: todayEnd } }).select('status department arrivalTime').lean(),
      Exam.find().select('name examType status resultsPublished startDate endDate classes academicYear').sort({ startDate: 1 }).lean(),
      ExamMark.find().select('percentage overallGrade resultStatus').lean(),
      Leave.find({ status: { $in: ['PENDING', 'UNDER_REVIEW'] } })
        .populate('teacher', 'fullName employeeId department designation')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      FeeApprovalRequest.find({ status: 'PENDING_APPROVAL' })
        .populate('student', 'admissionNo fullName class section')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      CertificateRecord.find({ status: 'PENDING_APPROVAL' })
        .populate('student', 'admissionNo fullName class section')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      Admission.find({ status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_VERIFICATION'] } })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      Appointment.find({ status: 'PENDING_APPROVAL' })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      SchoolEvent.find({ status: { $ne: 'COMPLETED' } })
        .sort({ startDate: 1 })
        .limit(8)
        .lean(),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .select('user role action module recordReference reason result createdAt timestamp')
        .lean(),
      Notification.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .select('title message priority type targetRole createdAt')
        .lean(),
      SchoolNotice.find({ publicationStatus: 'PUBLISHED' })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title category priority audience createdAt')
        .lean(),
    ]);

    const activeStudents = students.filter((s) => !s.status || String(s.status).toUpperCase() === 'ACTIVE');
    const activeTeachers = teachers.filter((t) => !t.status || String(t.status).toUpperCase() === 'ACTIVE');

    const classOrder = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    const strengthMap = new Map();
    const ensureClassRow = (cls) => {
      const key = String(cls || 'Unassigned').trim();
      if (!strengthMap.has(key)) {
        strengthMap.set(key, { className: key, sections: new Set(), studentCount: 0, capacity: 0 });
      }
      return strengthMap.get(key);
    };

    classSections.forEach((cs) => {
      const row = ensureClassRow(cs.className);
      if (cs.sectionName) row.sections.add(cs.sectionName);
      row.capacity += Number(cs.maxCapacity || 40);
    });
    activeStudents.forEach((s) => {
      const row = ensureClassRow(s.class);
      if (s.section) row.sections.add(s.section);
      row.studentCount += 1;
    });

    const classBreakdown = Array.from(strengthMap.values())
      .map((r) => ({
        className: r.className,
        sectionCount: r.sections.size || 1,
        studentCount: r.studentCount,
        capacity: r.capacity || r.sections.size * 40 || 40,
      }))
      .sort((a, b) => {
        const ia = classOrder.indexOf(a.className);
        const ib = classOrder.indexOf(b.className);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.className.localeCompare(b.className);
      });

    const stuPresent = studentAttendanceToday.filter((a) => ['PRESENT', 'LATE'].includes(String(a.status || '').toUpperCase())).length;
    const stuAbsent = studentAttendanceToday.filter((a) => String(a.status || '').toUpperCase() === 'ABSENT').length;
    const stuLeave = studentAttendanceToday.filter((a) => ['LEAVE', 'EXCUSED'].includes(String(a.status || '').toUpperCase())).length;
    const stuMarked = studentAttendanceToday.length;

    const stfPresent = staffAttendanceToday.filter((a) => ['PRESENT', 'LATE'].includes(String(a.status || '').toUpperCase())).length;
    const stfLate = staffAttendanceToday.filter((a) => String(a.status || '').toUpperCase() === 'LATE').length;
    const stfLeave = staffAttendanceToday.filter((a) => String(a.status || '').toUpperCase() === 'LEAVE').length;
    const stfAbsent = staffAttendanceToday.filter((a) => String(a.status || '').toUpperCase() === 'ABSENT').length;
    const stfMarked = staffAttendanceToday.length;

    const evaluatedMarks = examMarks.length;
    const passedMarks = examMarks.filter((m) => String(m.resultStatus || '').toUpperCase() === 'PASSED').length;
    const avgPercentage = evaluatedMarks > 0
      ? Number((examMarks.reduce((acc, m) => acc + Number(m.percentage || 0), 0) / evaluatedMarks).toFixed(1))
      : 0;
    const passRate = evaluatedMarks > 0 ? Number(((passedMarks / evaluatedMarks) * 100).toFixed(1)) : 0;

    const upcomingExams = exams
      .filter((ex) => ['UPCOMING', 'ONGOING', 'POSTPONED'].includes(String(ex.status || 'UPCOMING').toUpperCase()))
      .slice(0, 6);

    const approvalQueue = [
      ...pendingLeaves.map((l) => ({
        domain: 'LEAVE',
        id: l._id,
        title: `${l.employeeName || l.teacher?.fullName || 'Faculty/Staff'} — ${l.leaveType} (${l.daysCount || 1}d)`,
        subtitle: l.reason || '',
        status: l.status,
        targetTab: 'leaves',
        createdAt: l.createdAt,
      })),
      ...pendingFeeApprovals.map((f) => ({
        domain: 'FEE',
        id: f._id,
        title: `${f.requestType} — ${f.student?.fullName || 'Student'} (INR ${f.amount || 0})`,
        subtitle: f.reason || '',
        status: f.status,
        targetTab: 'fee-approvals',
        createdAt: f.createdAt,
      })),
      ...pendingCertificates.map((c) => ({
        domain: 'CERTIFICATE',
        id: c._id,
        title: `${c.certificateType} Certificate — ${c.student?.fullName || c.studentName || 'Student'}`,
        subtitle: c.purpose || c.remarks || '',
        status: c.status,
        targetTab: 'certificates',
        createdAt: c.createdAt,
      })),
      ...pendingAdmissions.map((a) => ({
        domain: 'ADMISSION',
        id: a._id,
        title: `Admission — ${a.studentName} (Class ${a.applyingClass})`,
        subtitle: `Parent: ${a.parentName || '—'}`,
        status: a.status,
        targetTab: 'approvals',
        createdAt: a.createdAt,
      })),
      ...pendingAppointments.map((ap) => ({
        domain: 'APPOINTMENT',
        id: ap._id,
        title: `${ap.category || 'Appointment'} — ${ap.visitorName || ap.fullName || 'Visitor'}`,
        subtitle: ap.purpose || ap.subject || '',
        status: ap.status,
        targetTab: 'appointments',
        createdAt: ap.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 10);

    const totalPendingApprovals =
      pendingLeaves.length +
      pendingFeeApprovals.length +
      pendingCertificates.length +
      pendingAdmissions.length +
      pendingAppointments.length;

    const mergedNotifications = [
      ...notifications.map((n) => ({
        id: n._id,
        title: n.title || 'Administrative Alert',
        message: n.message || '',
        priority: n.priority || 'NORMAL',
        source: 'NOTIFICATION',
        createdAt: n.createdAt,
      })),
      ...urgentNotices.map((n) => ({
        id: n._id,
        title: n.title,
        message: `${n.category || 'Circular'} • Target: ${n.audience || 'School'}`,
        priority: n.priority || 'HIGH',
        source: 'NOTICE',
        createdAt: n.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 8);

    res.status(200).json({
      success: true,
      message: 'Sub Super Admin dashboard retrieved',
      data: {
        totalStudents: {
          active: activeStudents.length,
          total: students.length,
        },
        totalFacultyAndStaff: {
          active: activeTeachers.length,
          total: teachers.length,
        },
        classSectionStrength: {
          totalClasses: classBreakdown.length,
          totalSections: classSections.length || classBreakdown.reduce((s, r) => s + r.sectionCount, 0),
          breakdown: classBreakdown,
        },
        studentAttendanceToday: {
          marked: stuMarked,
          present: stuPresent,
          absent: stuAbsent,
          onLeave: stuLeave,
          percentage: stuMarked > 0 ? Number(((stuPresent / stuMarked) * 100).toFixed(1)) : 0,
        },
        staffAttendanceSummary: {
          totalStaff: activeTeachers.length,
          marked: stfMarked,
          present: stfPresent,
          late: stfLate,
          onLeave: stfLeave,
          absent: stfAbsent,
          percentage: stfMarked > 0 ? Number(((stfPresent / stfMarked) * 100).toFixed(1)) : 0,
        },
        academicPerformance: {
          averagePercentage: avgPercentage,
          passRate,
          evaluatedEntries: evaluatedMarks,
          totalExams: exams.length,
          publishedExams: exams.filter((e) => e.resultsPublished).length,
        },
        upcomingExams,
        approvals: {
          totalPending: totalPendingApprovals,
          pendingLeaves: pendingLeaves.length,
          feeApprovalRequests: pendingFeeApprovals.length,
          certificateRequests: pendingCertificates.length,
          pendingAdmissions: pendingAdmissions.length,
          pendingAppointments: pendingAppointments.length,
          queue: approvalQueue,
        },
        upcomingEvents,
        recentAdminActivities: recentAuditLogs,
        importantNotifications: mergedNotifications,
        lastUpdated: new Date().toISOString(),
      },
    });
  })
);

// ---------------------------------------------------------------------------
// GROUP B — SUB SUPER ADMIN SCHOOL MANAGEMENT OVERSIGHT ENDPOINTS
// ---------------------------------------------------------------------------

// 02. Student Management Oversight: Status changes, TC monitoring & student admin issues
router.get(
  '/sub-super-admin/students-oversight',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const [
      students,
      admissions,
      tcCertificates,
      studentExits,
      statusAuditLogs,
      disciplineIssues,
      supportTickets,
      correctionRequests,
    ] = await Promise.all([
      Student.find().select('admissionNo fullName class section status parentName parentPhone createdAt').lean(),
      Admission.find().select('applicationNumber studentName applyingClass status admissionSource createdAt').sort({ createdAt: -1 }).limit(100).lean(),
      CertificateRecord.find({ certificateType: 'TRANSFER' })
        .populate('student', 'admissionNo fullName class section status')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      StudentExit.find()
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      AuditLog.find({ module: { $in: ['STUDENTS', 'TRANSFERS'] } })
        .sort({ createdAt: -1 })
        .limit(60)
        .select('user role action module recordReference reason changedFields result createdAt timestamp')
        .lean(),
      DisciplineIncident.find({
        recordType: 'DISCIPLINE',
        status: { $in: ['OPEN', 'UNDER_REVIEW', 'ESCALATED'] },
      })
        .sort({ createdAt: -1 })
        .limit(40)
        .select('incidentId studentName admissionNo class section category severity status description date parentNotified')
        .lean(),
      SupportTicket.find({ status: { $in: ['OPEN', 'IN_PROGRESS', 'ESCALATED'] } })
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      CorrectionRequest.find({
        module: { $in: ['STUDENT_RECORD', 'ATTENDANCE', 'RESULTS', 'FEES'] },
        status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] },
      })
        .populate('student', 'admissionNo fullName class section')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
    ]);

    const statusCounts = {
      ACTIVE: 0,
      INACTIVE: 0,
      SUSPENDED: 0,
      TRANSFERRED: 0,
      WITHDRAWN: 0,
      ALUMNI: 0,
      ARCHIVED: 0,
    };
    students.forEach((s) => {
      const st = String(s.status || 'ACTIVE').toUpperCase();
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    });

    const nonActiveStudents = students
      .filter((s) => String(s.status || 'ACTIVE').toUpperCase() !== 'ACTIVE')
      .slice(0, 60);

    const administrativeIssues = [
      ...disciplineIssues.map((d) => ({
        issueType: 'DISCIPLINE',
        id: d._id,
        reference: d.incidentId,
        studentName: d.studentName,
        admissionNo: d.admissionNo || '',
        classSection: d.class ? `${d.class}-${d.section || 'A'}` : '—',
        title: `${d.category} (${d.severity})`,
        description: d.description,
        status: d.status,
        createdAt: d.date || d.createdAt,
      })),
      ...correctionRequests.map((c) => ({
        issueType: 'CORRECTION',
        id: c._id,
        reference: c.requestId,
        studentName: c.student?.fullName || c.requesterName || 'Student',
        admissionNo: c.student?.admissionNo || '',
        classSection: c.student?.class ? `${c.student.class}-${c.student.section || 'A'}` : '—',
        title: `${c.module} Correction Request`,
        description: c.reason || c.description || c.recordReference || '',
        status: c.status,
        createdAt: c.createdAt,
      })),
      ...supportTickets.map((t) => ({
        issueType: 'SUPPORT_TICKET',
        id: t._id,
        reference: t.ticketNumber || String(t._id).slice(-6).toUpperCase(),
        studentName: t.studentName || t.requesterName || 'Parent / Student',
        admissionNo: t.admissionNo || '',
        classSection: t.className || '—',
        title: t.subject || t.category || 'Administrative Support Issue',
        description: t.description || t.message || '',
        status: t.status,
        createdAt: t.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    res.status(200).json({
      success: true,
      message: 'Sub Super Admin student management oversight retrieved',
      data: {
        summary: {
          totalStudents: students.length,
          activeStudents: statusCounts.ACTIVE,
          nonActiveCount: students.length - statusCounts.ACTIVE,
          pendingAdmissions: admissions.filter((a) =>
            ['SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_VERIFICATION'].includes(String(a.status || '').toUpperCase())
          ).length,
          pendingTcRequests:
            tcCertificates.filter((c) => c.status === 'PENDING_APPROVAL').length +
            studentExits.filter((e) => !['ISSUED', 'COMPLETED', 'REJECTED'].includes(String(e.status || '').toUpperCase())).length,
          statusChangesCount: statusAuditLogs.length,
          openAdminIssuesCount: administrativeIssues.length,
        },
        statusCounts,
        nonActiveStudents,
        statusChanges: statusAuditLogs,
        tcRequests: tcCertificates,
        studentExits,
        administrativeIssues,
      },
    });
  })
);

// 03. Faculty & Staff Supervision: Staff availability, allocations, coordination & restriction flags
router.get(
  '/sub-super-admin/faculty-supervision',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const nowIst = new Date(Date.now() + istOffsetMs);
    const istStart = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 0, 0, 0, 0) - istOffsetMs
    );
    const istEnd = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 23, 59, 59, 999) - istOffsetMs
    );
    const utcStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    const utcEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    const todayStart = new Date(Math.min(istStart.getTime(), utcStart.getTime()));
    const todayEnd = new Date(Math.max(istEnd.getTime(), utcEnd.getTime()));

    const [teachers, staffAttendanceToday, activeLeavesToday, classSections] = await Promise.all([
      Teacher.find()
        .select('employeeId fullName staffCategory designation department employmentType email phone status accountStatus assignedClasses assignedSubjects permissions')
        .sort({ fullName: 1 })
        .lean(),
      StaffAttendance.find({ date: { $gte: todayStart, $lte: todayEnd } })
        .select('teacher employeeId status arrivalTime remarks')
        .lean(),
      Leave.find({
        status: { $in: ['APPROVED', 'PENDING'] },
        startDate: { $lte: todayEnd },
        endDate: { $gte: todayStart },
      })
        .select('teacher employeeId leaveType status startDate endDate daysCount')
        .lean(),
      ClassSection.find({ status: 'ACTIVE' })
        .select('className section classTeacher')
        .lean(),
    ]);

    const attByTeacherId = new Map();
    staffAttendanceToday.forEach((a) => {
      if (a.teacher) attByTeacherId.set(String(a.teacher), a);
    });

    const leaveByTeacherId = new Map();
    activeLeavesToday.forEach((l) => {
      if (l.teacher) leaveByTeacherId.set(String(l.teacher), l);
    });

    const classTeacherSectionsByTeacherId = new Map();
    classSections.forEach((cs) => {
      if (cs.classTeacher) {
        const tid = String(cs.classTeacher);
        if (!classTeacherSectionsByTeacherId.has(tid)) classTeacherSectionsByTeacherId.set(tid, []);
        classTeacherSectionsByTeacherId.get(tid).push(`${cs.className}-${cs.section}`);
      }
    });

    const deptMap = new Map();
    let presentToday = 0;
    let lateToday = 0;
    let onLeaveToday = 0;
    let absentToday = 0;
    let notMarkedToday = 0;

    const staffList = teachers.map((t) => {
      const tid = String(t._id);
      const att = attByTeacherId.get(tid);
      const leave = leaveByTeacherId.get(tid);
      const ctFromModel = (t.assignedClasses || [])
        .filter((ac) => ac.isClassTeacher)
        .map((ac) => `${ac.class}-${ac.section || 'A'}`);
      const ctSections = Array.from(
        new Set([...(classTeacherSectionsByTeacherId.get(tid) || []), ...ctFromModel])
      );

      let availability = 'NOT_MARKED';
      if (att) {
        availability = String(att.status || 'PRESENT').toUpperCase();
      } else if (leave && leave.status === 'APPROVED') {
        availability = 'ON_APPROVED_LEAVE';
      } else if (String(t.status || '').toUpperCase() === 'ON_LEAVE') {
        availability = 'ON_LEAVE';
      } else if (['INACTIVE', 'RESIGNED'].includes(String(t.status || '').toUpperCase())) {
        availability = 'UNAVAILABLE';
      }

      if (availability === 'PRESENT') presentToday += 1;
      else if (availability === 'LATE') lateToday += 1;
      else if (['LEAVE', 'ON_LEAVE', 'ON_APPROVED_LEAVE'].includes(availability)) onLeaveToday += 1;
      else if (availability === 'ABSENT') absentToday += 1;
      else notMarkedToday += 1;

      const dept = t.department || 'General';
      if (!deptMap.has(dept)) {
        deptMap.set(dept, { department: dept, total: 0, active: 0, onLeave: 0, classTeachers: 0 });
      }
      const dRow = deptMap.get(dept);
      dRow.total += 1;
      if (String(t.status || 'ACTIVE').toUpperCase() === 'ACTIVE') dRow.active += 1;
      if (String(t.status || '').toUpperCase() === 'ON_LEAVE') dRow.onLeave += 1;
      if (ctSections.length > 0) dRow.classTeachers += 1;

      return {
        _id: t._id,
        employeeId: t.employeeId,
        fullName: t.fullName,
        staffCategory: t.staffCategory || 'TEACHING',
        department: dept,
        designation: t.designation || 'Faculty',
        employmentType: t.employmentType || 'Permanent',
        status: t.status || 'ACTIVE',
        accountStatus: t.accountStatus || 'PENDING_PROVISIONING',
        availabilityToday: availability,
        arrivalTime: att?.arrivalTime || '',
        hasPendingLeave: Boolean(leave && leave.status === 'PENDING'),
        classTeacherOf: ctSections,
        assignedSubjects: Array.isArray(t.assignedSubjects) ? t.assignedSubjects : [],
        assignedClassesCount: Array.isArray(t.assignedClasses) ? t.assignedClasses.length : 0,
      };
    });

    const callerRole = String(req.user.role || '').toUpperCase();
    const canManagePrivilegedAccounts = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(callerRole);

    res.status(200).json({
      success: true,
      message: 'Sub Super Admin faculty supervision data retrieved',
      data: {
        canManagePrivilegedAccounts,
        privilegeRestrictionNote:
          'Account creation and privileged account permission changes remain strictly restricted to Super Admin / Principal.',
        availabilitySummary: {
          totalStaff: staffList.length,
          presentToday,
          lateToday,
          onLeaveToday,
          absentToday,
          notMarkedToday,
          availableCount: presentToday + lateToday,
        },
        departmentSummary: Array.from(deptMap.values()).sort((a, b) => b.total - a.total),
        staff: staffList,
      },
    });
  })
);

// 04. Academic Structure Change Requests (Classes & Sections Governance)
router.get(
  '/academic-structure-requests',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status && req.query.status !== 'ALL') {
      filter.status = String(req.query.status).toUpperCase();
    }
    const requests = await AcademicStructureRequest.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const summary = {
      total: requests.length,
      pending: requests.filter((r) => r.status === 'PENDING_APPROVAL').length,
      approved: requests.filter((r) => r.status === 'APPROVED').length,
      rejected: requests.filter((r) => r.status === 'REJECTED').length,
    };

    res.status(200).json({
      success: true,
      message: 'Academic structure change requests retrieved',
      data: { summary, requests, requestTypes: STRUCTURE_REQUEST_TYPES },
    });
  })
);

router.post(
  '/academic-structure-requests',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const {
      requestType,
      className,
      section = 'A',
      academicYear = '2026-2027',
      targetClassSection = null,
      requestedChanges = {},
      reason,
    } = req.body;

    if (!requestType || !STRUCTURE_REQUEST_TYPES.includes(requestType)) {
      return res.status(400).json({ success: false, message: 'Valid requestType is required' });
    }
    if (!className || !String(className).trim()) {
      return res.status(400).json({ success: false, message: 'className is required' });
    }
    if (!reason || String(reason).trim().length < 3) {
      return res.status(400).json({ success: false, message: 'Justification reason is required (min 3 characters)' });
    }

    const doc = await AcademicStructureRequest.create({
      requestType,
      className: String(className).trim(),
      section: String(section || 'A').trim().toUpperCase(),
      academicYear: String(academicYear || '2026-2027').trim(),
      targetClassSection: targetClassSection || null,
      requestedChanges,
      reason: String(reason).trim(),
      status: 'PENDING_APPROVAL',
      requestedBy: req.user._id,
      requestedByName: req.user.fullName || req.user.username || 'Staff',
      requestedByRole: req.user.role,
    });

    await AuditLog.create({
      user: req.user.fullName || req.user.username,
      userId: req.user._id,
      role: req.user.role,
      action: 'SUBMIT_STRUCTURE_CHANGE_REQUEST',
      module: 'SYSTEM',
      recordReference: `${doc.requestId} (${doc.className}-${doc.section})`,
      reason: doc.reason,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: 'Academic structure change request submitted for review',
      data: { request: doc },
    });
  })
);

router.patch(
  '/academic-structure-requests/:id/review',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const doc = await AcademicStructureRequest.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Academic structure change request not found' });
    }

    const decision = String(req.body.status || '').toUpperCase();
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Decision status must be APPROVED or REJECTED' });
    }

    doc.status = decision;
    doc.reviewedBy = req.user._id;
    doc.reviewedByName = req.user.fullName || req.user.username || 'Sub Super Admin';
    doc.reviewedByRole = req.user.role;
    doc.reviewRemarks = String(req.body.reviewRemarks || '').trim();
    doc.reviewedAt = new Date();

    let appliedSection = null;
    if (decision === 'APPROVED') {
      const clsFilter = doc.targetClassSection
        ? { _id: doc.targetClassSection }
        : { className: doc.className, section: doc.section, academicYear: doc.academicYear };

      if (doc.requestType === 'NEW_SECTION') {
        appliedSection = await ClassSection.findOneAndUpdate(
          { className: doc.className, section: doc.section, academicYear: doc.academicYear },
          {
            $setOnInsert: {
              className: doc.className,
              section: doc.section,
              academicYear: doc.academicYear,
            },
            $set: {
              capacity: doc.requestedChanges?.capacity || 40,
              roomNumber: doc.requestedChanges?.roomNumber || `Room ${doc.className}${doc.section}`,
              status: 'ACTIVE',
            },
          },
          { upsert: true, new: true }
        );
      } else if (doc.requestType === 'SECTION_CAPACITY_CHANGE' && doc.requestedChanges?.capacity) {
        appliedSection = await ClassSection.findOneAndUpdate(
          clsFilter,
          { $set: { capacity: Number(doc.requestedChanges.capacity) } },
          { new: true }
        );
      } else if (doc.requestType === 'DEACTIVATE_SECTION') {
        appliedSection = await ClassSection.findOneAndUpdate(
          clsFilter,
          { $set: { status: 'INACTIVE' } },
          { new: true }
        );
      } else if (doc.requestType === 'ACTIVATE_SECTION') {
        appliedSection = await ClassSection.findOneAndUpdate(
          clsFilter,
          { $set: { status: 'ACTIVE' } },
          { new: true }
        );
      } else if (doc.requestType === 'ADD_GRADE') {
        const rawName = String(doc.className).trim();
        const label = /^\d+$/.test(rawName) ? `Class ${rawName}` : rawName;
        await SchoolClass.findOneAndUpdate(
          { schoolId: process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001', name: rawName },
          { $set: { label, sections: [doc.section || 'A'], isActive: true } },
          { upsert: true, new: true }
        );
      }
      if (appliedSection) {
        doc.targetClassSection = appliedSection._id;
      }
    }

    await doc.save();

    await AuditLog.create({
      user: req.user.fullName || req.user.username,
      userId: req.user._id,
      role: req.user.role,
      action: `REVIEW_STRUCTURE_REQUEST_${decision}`,
      module: 'SYSTEM',
      recordReference: `${doc.requestId} (${doc.className}-${doc.section})`,
      reason: doc.reviewRemarks || doc.reason,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Structure request ${decision.toLowerCase()}`,
      data: { request: doc, appliedSection },
    });
  })
);

// 05. Subjects & Syllabus Supervision: Delays, class-wise academic progress & academic year review
router.get(
  '/sub-super-admin/syllabus-oversight',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const academicYearFilter =
      req.query.academicYear && req.query.academicYear !== 'ALL'
        ? String(req.query.academicYear).trim()
        : null;

    const planFilter = {};
    if (academicYearFilter) planFilter.academicYear = academicYearFilter;

    const [plans, subjects, academicYears] = await Promise.all([
      SyllabusPlan.find(planFilter)
        .populate('subject', 'code name type department weeklyPeriods')
        .populate('teacher', 'fullName employeeId department designation')
        .lean(),
      Subject.find({ status: { $ne: 'INACTIVE' } }).select('code name type department applicableClasses weeklyPeriods').lean(),
      AcademicYear.find().sort({ startDate: -1 }).lean(),
    ]);

    const today = new Date();
    const classOrder = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    const classMap = new Map();
    const delayedChapters = [];
    let totalChapters = 0;
    let completedChapters = 0;
    let sumCompletion = 0;
    const delayedPlanIds = new Set();

    plans.forEach((plan) => {
      const pct = Number(plan.completionPercentage || 0);
      sumCompletion += pct;
      const cls = String(plan.className || 'Unassigned').trim();
      if (!classMap.has(cls)) {
        classMap.set(cls, {
          className: cls,
          plansCount: 0,
          totalCompletionSum: 0,
          totalChapters: 0,
          completedChapters: 0,
          delayedChapters: 0,
          teachers: new Set(),
        });
      }
      const cRow = classMap.get(cls);
      cRow.plansCount += 1;
      cRow.totalCompletionSum += pct;
      if (plan.teacher?.fullName) cRow.teachers.add(plan.teacher.fullName);

      const chaps = Array.isArray(plan.chapters) ? plan.chapters : [];
      totalChapters += chaps.length;
      cRow.totalChapters += chaps.length;

      chaps.forEach((ch) => {
        if (ch.status === 'COMPLETED') {
          completedChapters += 1;
          cRow.completedChapters += 1;
        } else if (ch.targetDate && new Date(ch.targetDate) < today) {
          const daysDelayed = Math.max(
            1,
            Math.ceil((today.getTime() - new Date(ch.targetDate).getTime()) / 86400000)
          );
          cRow.delayedChapters += 1;
          delayedPlanIds.add(String(plan._id));
          delayedChapters.push({
            planId: plan._id,
            subjectName: plan.subject?.name || 'Subject',
            subjectCode: plan.subject?.code || '',
            className: cls,
            section: plan.section || 'A',
            academicYear: plan.academicYear || '2026-2027',
            teacherName: plan.teacher?.fullName || 'Unassigned',
            chapterNumber: ch.chapterNumber,
            chapterTitle: ch.title,
            targetDate: ch.targetDate,
            status: ch.status,
            completionPercentage: Number(ch.completionPercentage || 0),
            daysDelayed,
          });
        }
      });
    });

    delayedChapters.sort((a, b) => b.daysDelayed - a.daysDelayed);

    const classWiseProgress = Array.from(classMap.values())
      .map((r) => ({
        className: r.className,
        plansCount: r.plansCount,
        averageCompletion: r.plansCount > 0 ? Math.round(r.totalCompletionSum / r.plansCount) : 0,
        totalChapters: r.totalChapters,
        completedChapters: r.completedChapters,
        delayedChapters: r.delayedChapters,
        teacherCount: r.teachers.size,
      }))
      .sort((a, b) => {
        const ia = classOrder.indexOf(a.className);
        const ib = classOrder.indexOf(b.className);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.className.localeCompare(b.className);
      });

    const currentAcademicYear =
      academicYears.find((y) => y.isCurrent) || academicYears[0] || null;

    res.status(200).json({
      success: true,
      message: 'Sub Super Admin syllabus oversight retrieved',
      data: {
        overallSummary: {
          activeSubjects: subjects.length,
          totalPlans: plans.length,
          averageCompletion: plans.length > 0 ? Math.round(sumCompletion / plans.length) : 0,
          totalChapters,
          completedChapters,
          delayedChaptersCount: delayedChapters.length,
          delayedPlansCount: delayedPlanIds.size,
        },
        academicYearConfig: {
          current: currentAcademicYear,
          years: academicYears,
        },
        classWiseProgress,
        delayedChapters: delayedChapters.slice(0, 60),
      },
    });
  })
);

// ---------------------------------------------------------------------------
// GROUP C — SUB SUPER ADMIN ACADEMIC MANAGEMENT OVERSIGHT ENDPOINTS
// ---------------------------------------------------------------------------

// 06. Attendance Oversight: Irregularities, Unmarked Registers & Audit Trail
router.get(
  '/sub-super-admin/attendance-oversight',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const days = Math.min(90, Math.max(7, parseInt(req.query.days, 10) || 30));
    const sinceDate = new Date(Date.now() - days * 86400000);

    const now = new Date();
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const nowIst = new Date(Date.now() + istOffsetMs);
    const istStart = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 0, 0, 0, 0) - istOffsetMs
    );
    const istEnd = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 23, 59, 59, 999) - istOffsetMs
    );
    const utcStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    const utcEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    const todayStart = new Date(Math.min(istStart.getTime(), utcStart.getTime()));
    const todayEnd = new Date(Math.max(istEnd.getTime(), utcEnd.getTime()));

    const [
      studentRecords,
      todayStudentRecords,
      todayRegisters,
      activeSections,
      staffRecords,
      pendingCorrections,
      auditHistory,
      permProfiles,
    ] = await Promise.all([
      AttendanceRecord.find({ date: { $gte: sinceDate } })
        .populate('student', 'admissionNo fullName class section status')
        .select('student class section status date')
        .lean(),
      AttendanceRecord.find({ date: { $gte: todayStart, $lte: todayEnd } })
        .select('class section status')
        .lean(),
      AttendanceRegister.find({ date: { $gte: todayStart, $lte: todayEnd } })
        .select('class section status submittedAt')
        .lean(),
      ClassSection.find({ status: 'ACTIVE' })
        .select('className section academicYear')
        .lean(),
      StaffAttendance.find({ date: { $gte: sinceDate } })
        .populate('teacher', 'fullName employeeId department designation')
        .select('teacher employeeId department status lateMinutes arrivalTime date')
        .lean(),
      CorrectionRequest.find({
        module: 'ATTENDANCE',
        status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] },
      })
        .populate('student', 'admissionNo fullName class section')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      AuditLog.find({ module: 'ATTENDANCE' })
        .sort({ createdAt: -1 })
        .limit(40)
        .select('user role action module recordReference reason changedFields result createdAt timestamp')
        .lean(),
      SubAdminPermission.find()
        .populate('user', 'fullName role email')
        .select('user subAdminCategory modulePermissions')
        .lean(),
    ]);

    // 1. Student Chronic Low Attendance / Absences
    const stuStats = new Map();
    studentRecords.forEach((rec) => {
      if (!rec.student?._id) return;
      const sid = String(rec.student._id);
      if (!stuStats.has(sid)) {
        stuStats.set(sid, {
          studentId: rec.student._id,
          admissionNo: rec.student.admissionNo || '',
          fullName: rec.student.fullName || 'Student',
          className: rec.class || rec.student.class || '',
          section: rec.section || rec.student.section || 'A',
          totalDays: 0,
          presentDays: 0,
          absentDays: 0,
          leaveDays: 0,
        });
      }
      const row = stuStats.get(sid);
      row.totalDays += 1;
      const st = String(rec.status || '').toUpperCase();
      if (['PRESENT', 'LATE'].includes(st)) row.presentDays += 1;
      else if (st === 'ABSENT') row.absentDays += 1;
      else if (['LEAVE', 'EXCUSED'].includes(st)) row.leaveDays += 1;
    });

    const studentIrregularities = Array.from(stuStats.values())
      .map((r) => ({
        ...r,
        attendanceRate: r.totalDays > 0 ? Math.round((r.presentDays / r.totalDays) * 1000) / 10 : 100,
      }))
      .filter((r) => r.attendanceRate < 75 || r.absentDays >= 3)
      .sort((a, b) => a.attendanceRate - b.attendanceRate || b.absentDays - a.absentDays)
      .slice(0, 50);

    // 2. Unmarked Registers Today
    const markedSet = new Set();
    todayRegisters.forEach((reg) => markedSet.add(`${reg.class}-${reg.section || 'A'}`.toUpperCase()));
    todayStudentRecords.forEach((rec) => markedSet.add(`${rec.class}-${rec.section || 'A'}`.toUpperCase()));
    const unmarkedRegistersToday = activeSections
      .filter((cs) => !markedSet.has(`${cs.className}-${cs.section || 'A'}`.toUpperCase()))
      .map((cs) => ({
        className: cs.className,
        section: cs.section || 'A',
        academicYear: cs.academicYear || '2026-2027',
      }));

    // 3. Staff Late Arrival / Absence Irregularities
    const staffStats = new Map();
    staffRecords.forEach((sr) => {
      const tid = String(sr.teacher?._id || sr.employeeId || sr._id);
      if (!staffStats.has(tid)) {
        staffStats.set(tid, {
          teacherId: sr.teacher?._id || null,
          employeeId: sr.teacher?.employeeId || sr.employeeId || '',
          fullName: sr.teacher?.fullName || 'Employee',
          department: sr.teacher?.department || sr.department || 'General',
          lateCount: 0,
          absentCount: 0,
          totalLateMinutes: 0,
          totalDays: 0,
        });
      }
      const row = staffStats.get(tid);
      row.totalDays += 1;
      const st = String(sr.status || '').toUpperCase();
      if (st === 'LATE') {
        row.lateCount += 1;
        row.totalLateMinutes += Number(sr.lateMinutes || 0);
      } else if (st === 'ABSENT') {
        row.absentCount += 1;
      }
    });

    const staffIrregularities = Array.from(staffStats.values())
      .filter((s) => s.lateCount >= 2 || s.absentCount >= 2)
      .sort((a, b) => (b.lateCount + b.absentCount) - (a.lateCount + a.absentCount))
      .slice(0, 40);

    const authorizedSubAdmins = permProfiles
      .filter((p) => p.modulePermissions?.attendance?.edit || p.modulePermissions?.attendance?.approve)
      .map((p) => ({
        fullName: p.user?.fullName || 'Sub Admin',
        role: p.user?.role || 'SUB_ADMIN',
        category: p.subAdminCategory,
        canEdit: Boolean(p.modulePermissions?.attendance?.edit),
        canApprove: Boolean(p.modulePermissions?.attendance?.approve),
      }));

    res.status(200).json({
      success: true,
      message: 'Sub Super Admin attendance oversight retrieved',
      data: {
        summary: {
          windowDays: days,
          studentIrregularitiesCount: studentIrregularities.length,
          unmarkedRegistersCount: unmarkedRegistersToday.length,
          staffIrregularitiesCount: staffIrregularities.length,
          pendingCorrectionsCount: pendingCorrections.length,
          auditEventsCount: auditHistory.length,
        },
        studentIrregularities,
        unmarkedRegistersToday,
        staffIrregularities,
        pendingCorrections,
        auditHistory,
        permissionPolicy: {
          executiveRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'],
          authorizedSubAdmins,
        },
      },
    });
  })
);

// 07. Timetable Oversight: Changes, Draft Approvals, Conflicts & Publish Authority
router.get(
  '/sub-super-admin/timetable-oversight',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const academicYear =
      req.query.academicYear && req.query.academicYear !== 'ALL'
        ? String(req.query.academicYear).trim()
        : null;
    const slotFilter = { status: 'ACTIVE' };
    if (academicYear) slotFilter.academicYear = academicYear;

    const [slots, substitutions, conflictReport, auditLogs, dbPerm] = await Promise.all([
      Timetable.find(slotFilter).sort({ updatedAt: -1 }).lean(),
      Substitution.find().sort({ createdAt: -1 }).limit(30).lean(),
      timetableService.scanConflicts(academicYear),
      AuditLog.find({
        $or: [
          { action: /TIMETABLE|SUBSTITUTION/i },
          { recordReference: /Class|Timetable/i },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(30)
        .select('user role action module recordReference reason result createdAt timestamp')
        .lean(),
      SubAdminPermission.findOne({ user: req.user._id }).select('modulePermissions').lean(),
    ]);

    const draftByClass = new Map();
    let publishedSlots = 0;
    let draftSlots = 0;

    slots.forEach((s) => {
      if (s.publicationStatus === 'PUBLISHED') publishedSlots += 1;
      else {
        draftSlots += 1;
        const key = `${s.className}::${s.section || 'A'}`;
        if (!draftByClass.has(key)) {
          draftByClass.set(key, {
            className: s.className,
            section: s.section || 'A',
            academicYear: s.academicYear,
            draftCount: 0,
            lastUpdatedAt: s.updatedAt,
          });
        }
        const entry = draftByClass.get(key);
        entry.draftCount += 1;
      }
    });

    const callerRole = String(req.user.role || '').toUpperCase();
    const canPublishTimetable =
      ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(callerRole) ||
      (dbPerm?.modulePermissions?.timetable ? Boolean(dbPerm.modulePermissions.timetable.publish) : true);

    res.status(200).json({
      success: true,
      message: 'Sub Super Admin timetable oversight retrieved',
      data: {
        canPublishTimetable,
        summary: {
          totalSlots: slots.length,
          publishedSlots,
          draftSlots,
          draftSectionsCount: draftByClass.size,
          totalConflicts: conflictReport?.totalConflicts || 0,
          recentSubstitutionsCount: substitutions.length,
        },
        draftClasses: Array.from(draftByClass.values()),
        conflicts: conflictReport?.conflicts || [],
        recentSlotChanges: slots.slice(0, 20).map((s) => ({
          id: s._id,
          className: s.className,
          section: s.section,
          day: s.day,
          periodNumber: s.periodNumber,
          subject: s.subject,
          teacher: s.teacher,
          room: s.room,
          publicationStatus: s.publicationStatus,
          updatedAt: s.updatedAt,
        })),
        substitutions,
        auditLogs,
      },
    });
  })
);

// 16. Transport Oversight: Vehicle Compliance Status & Transport-Related Complaints
router.get(
  '/sub-super-admin/transport-oversight',
  authenticateUser,
  authorizeRoles(...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const [vehicles, routes, enquiries, tickets] = await Promise.all([
      TransportVehicle.find().sort({ vehicleCode: 1 }).lean(),
      TransportRoute.find().lean(),
      ContactEnquiry.find({
        $or: [
          { category: /transport/i },
          { subject: /transport|bus|route|driver|pickup|drop/i },
          { message: /transport|bus|route|driver|pickup|drop/i },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      SupportTicket.find({
        $or: [
          { category: /transport/i },
          { subject: /transport|bus|route|driver|pickup|drop/i },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const now = Date.now();
    const soonThreshold = now + 30 * 86400000;
    const REQUIRED_DOCS = ['INSURANCE', 'FITNESS_CERTIFICATE', 'PERMIT', 'POLLUTION_PUC'];

    let totalVerified = 0;
    let totalExpiringSoon = 0;
    let totalExpired = 0;
    let totalMissingMandatory = 0;

    const vehicleCompliance = vehicles.map((v) => {
      const docs = Array.isArray(v.documents) ? v.documents : [];
      const docTypesPresent = new Set(docs.map((d) => String(d.docType || '').toUpperCase()));
      const missingMandatory = REQUIRED_DOCS.filter((rt) => !docTypesPresent.has(rt));
      totalMissingMandatory += missingMandatory.length;

      let expired = 0;
      let expiringSoon = 0;
      let verified = 0;

      docs.forEach((d) => {
        const expMs = d.expiryDate ? new Date(d.expiryDate).getTime() : null;
        if (d.status === 'EXPIRED' || (expMs && expMs < now)) {
          expired += 1;
          totalExpired += 1;
        } else if (d.status === 'EXPIRING_SOON' || (expMs && expMs <= soonThreshold)) {
          expiringSoon += 1;
          totalExpiringSoon += 1;
        } else {
          verified += 1;
          totalVerified += 1;
        }
      });

      return {
        vehicleId: v._id,
        vehicleCode: v.vehicleCode,
        busNumber: v.busNumber,
        driverName: v.driverName,
        driverPhone: v.driverPhone,
        status: v.status,
        totalDocs: docs.length,
        verifiedDocs: verified,
        expiringSoonDocs: expiringSoon,
        expiredDocs: expired,
        missingMandatory,
        isCompliant: expired === 0 && missingMandatory.length === 0,
      };
    });

    const complaints = [
      ...enquiries.map((e) => ({
        source: 'ENQUIRY',
        id: e._id,
        reference: e.enquiryRef || String(e._id).slice(-6).toUpperCase(),
        submittedBy: e.fullName || 'Parent',
        phone: e.phone || '',
        subject: e.subject || 'Transport Enquiry / Complaint',
        description: e.message || '',
        status: e.status,
        assignedToName: e.assignedToName || '',
        createdAt: e.createdAt,
      })),
      ...tickets.map((t) => ({
        source: 'SUPPORT_TICKET',
        id: t._id,
        reference: t.ticketNumber || String(t._id).slice(-6).toUpperCase(),
        submittedBy: t.requesterName || t.studentName || 'Parent / Student',
        phone: t.phone || '',
        subject: t.subject || t.category || 'Transport Ticket',
        description: t.description || t.message || '',
        status: t.status,
        assignedToName: t.assignedToName || '',
        createdAt: t.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    res.status(200).json({
      success: true,
      message: 'Sub Super Admin transport oversight retrieved',
      data: {
        complianceSummary: {
          totalVehicles: vehicles.length,
          compliantVehicles: vehicleCompliance.filter((v) => v.isCompliant).length,
          totalVerified,
          totalExpiringSoon,
          totalExpired,
          totalMissingMandatory,
          activeRoutes: routes.length,
          complaintsCount: complaints.length,
          openComplaintsCount: complaints.filter((c) => !['CLOSED', 'RESOLVED', 'RESPONDED'].includes(String(c.status || '').toUpperCase())).length,
        },
        vehicleCompliance,
        complaints,
      },
    });
  })
);

const SUPER_ADMIN_ONLY_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'];

router.get(
  '/super-admin/users',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const roleFilter = req.query.role && req.query.role !== 'ALL' ? String(req.query.role).toUpperCase() : null;
    const statusFilter = req.query.status && req.query.status !== 'ALL' ? String(req.query.status) : null;
    const search = String(req.query.search || '').trim().toLowerCase();

    const filter = {};
    if (roleFilter) filter.role = roleFilter;
    if (statusFilter) filter.accountStatus = statusFilter;

    let users = await User.find(filter)
      .select(
        'fullName username email phone role employeeId designation department accountStatus isActive lastLogin failedLoginAttempts lockUntil studentProfile children securitySettings createdAt'
      )
      .populate('children', 'admissionNo fullName class section')
      .sort({ createdAt: -1 })
      .limit(400)
      .lean();

    if (search) {
      users = users.filter((u) =>
        `${u.fullName || ''} ${u.username || ''} ${u.email || ''} ${u.employeeId || ''} ${u.role || ''} ${u.designation || ''} ${u.department || ''} ${u.studentProfile?.admissionNo || ''}`
          .toLowerCase()
          .includes(search)
      );
    }

    const byRole = {};
    users.forEach((u) => {
      const r = u.role || 'OTHER';
      byRole[r] = (byRole[r] || 0) + 1;
    });

    res.status(200).json({
      success: true,
      message: 'Super Admin user directory retrieved',
      data: {
        total: users.length,
        activeCount: users.filter((u) => u.isActive !== false && u.accountStatus !== 'Suspended').length,
        suspendedCount: users.filter((u) => u.isActive === false || u.accountStatus === 'Suspended').length,
        lockedCount: users.filter((u) => u.lockUntil && new Date(u.lockUntil) > new Date()).length,
        byRole,
        users,
      },
    });
  })
);

router.post(
  '/super-admin/users',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const {
      fullName,
      username,
      email,
      password,
      role = 'SUB_ADMIN',
      employeeId = '',
      designation = '',
      department = '',
      phone = '',
      linkedStudentId = '',
    } = req.body;

    if (!fullName || !username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'fullName, username, email, and password are required.',
      });
    }

    const upperRole = String(role || 'SUB_ADMIN').trim().toUpperCase();
    const callerRole = String(req.user.role || '').toUpperCase();
    if (['SUPER_ADMIN', 'PLATFORM_ADMIN'].includes(upperRole) && callerRole === 'PRINCIPAL') {
      return res.status(403).json({
        success: false,
        message: 'Only Platform / Super Admin may provision SUPER_ADMIN or PLATFORM_ADMIN accounts.',
      });
    }

    const existing = await User.findOne({
      $or: [
        { username: String(username).trim().toLowerCase() },
        { email: String(email).trim().toLowerCase() },
      ],
    }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A user with this username or email already exists.',
      });
    }

    const created = await User.create({
      fullName: String(fullName).trim(),
      username: String(username).trim().toLowerCase(),
      email: String(email).trim().toLowerCase(),
      password: String(password),
      role: upperRole,
      employeeId: String(employeeId || '').trim().toUpperCase(),
      designation: String(designation || '').trim() || defaultDesignationForRole(upperRole),
      department: String(department || '').trim() || 'Administration',
      phone: String(phone || '').trim(),
      ...(upperRole === 'PARENT' && linkedStudentId ? { children: [linkedStudentId] } : {}),
      accountStatus: 'Active',
      isActive: true,
    });

    if (upperRole === 'PARENT' && linkedStudentId) {
      await Student.findByIdAndUpdate(linkedStudentId, { $set: { parentUser: created._id } }).catch(() => {});
    } else if (upperRole === 'STUDENT' && linkedStudentId) {
      await Student.findByIdAndUpdate(linkedStudentId, { $set: { user: created._id } }).catch(() => {});
    }

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Principal',
      userId: req.user._id,
      role: req.user.role,
      action: `CREATED_USER_ACCOUNT_${upperRole}`,
      module: 'PERMISSIONS',
      recordReference: String(created._id),
      reason: `Provisioned ${upperRole} account for ${created.fullName} (${created.username})`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `User account ${created.username} created cleanly`,
      data: { user: created.toJSON() },
    });
  })
);

router.patch(
  '/super-admin/users/:userId/status',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.userId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }
    if (String(target._id) === String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You cannot suspend or deactivate your own executive account.' });
    }

    const nextStatus = String(req.body.accountStatus || 'Active').trim();
    const activeBool = nextStatus === 'Active';
    target.accountStatus = nextStatus;
    target.isActive = activeBool;
    await target.save();

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Principal',
      userId: req.user._id,
      role: req.user.role,
      action: `UPDATED_USER_ACCOUNT_STATUS_${nextStatus.toUpperCase()}`,
      module: 'PERMISSIONS',
      recordReference: String(target._id),
      reason: `Account status set to ${nextStatus} for ${target.fullName}`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Account status updated to ${nextStatus}`,
      data: { user: target.toJSON() },
    });
  })
);

router.patch(
  '/super-admin/users/:userId/role',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.userId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }
    if (String(target._id) === String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'You cannot change your own active executive role here.' });
    }
    const nextRole = String(req.body.role || '').trim().toUpperCase();
    const ALLOWED_ROLES = [
      'SUPER_ADMIN',
      'SUB_SUPER_ADMIN',
      'VICE_PRINCIPAL',
      'PRINCIPAL',
      'SUB_ADMIN',
      'OFFICE',
      'ADMIN',
      'TEACHER',
      'FINANCE',
      'TRANSPORT',
      'STUDENT',
      'PARENT',
    ];
    if (!ALLOWED_ROLES.includes(nextRole)) {
      return res.status(400).json({ success: false, message: `Unsupported role: ${nextRole}` });
    }
    const callerRole = String(req.user.role || '').toUpperCase();
    if (['SUPER_ADMIN', 'PLATFORM_ADMIN'].includes(nextRole) && callerRole === 'PRINCIPAL') {
      return res.status(403).json({
        success: false,
        message: 'Principal cannot escalate accounts to SUPER_ADMIN or PLATFORM_ADMIN.',
      });
    }
    const prevRole = target.role;
    target.role = nextRole;
    if (!target.designation) target.designation = defaultDesignationForRole(nextRole);
    await target.save();

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Principal',
      userId: req.user._id,
      role: req.user.role,
      action: `USER_ROLE_ASSIGNED_${nextRole}`,
      module: 'PERMISSIONS',
      recordReference: String(target._id),
      reason: `Role updated from ${prevRole} to ${nextRole} for ${target.fullName}`,
      changedFields: [{ field: 'role', oldValue: prevRole, newValue: nextRole }],
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Role updated to ${nextRole} for ${target.fullName}`,
      data: { user: target.toJSON() },
    });
  })
);

router.post(
  '/super-admin/users/:userId/reset-recovery',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.userId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }
    const { newPassword = '', unlockAccount = true, reason = '' } = req.body;
    const actionsPerformed = [];

    if (newPassword) {
      if (String(newPassword).length < 6) {
        return res.status(400).json({ success: false, message: 'Reset password must be at least 6 characters.' });
      }
      target.password = String(newPassword);
      actionsPerformed.push('Password Reset');
    }
    if (unlockAccount) {
      target.failedLoginAttempts = 0;
      target.lockUntil = null;
      target.accountStatus = 'Active';
      target.isActive = true;
      actionsPerformed.push('Account Unlocked & Activated');
    }
    await target.save();

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Principal',
      userId: req.user._id,
      role: req.user.role,
      action: 'USER_ACCOUNT_RESET_RECOVERY',
      module: 'AUTH',
      recordReference: String(target._id),
      reason: reason || `${actionsPerformed.join(' + ')} for ${target.username}`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Account recovery completed for ${target.username}: ${actionsPerformed.join(', ')}`,
      data: { user: target.toJSON() },
    });
  })
);

router.get(
  '/super-admin/users/:userId/activity',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.userId)
      .select('fullName username email role lastLogin accountStatus isActive failedLoginAttempts lockUntil')
      .lean();
    if (!target) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }

    const logs = await AuditLog.find({
      $or: [
        { userId: target._id },
        { recordReference: String(target._id) },
        { user: target.fullName },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    res.status(200).json({
      success: true,
      message: 'Account activity retrieved',
      data: { user: target, logs },
    });
  })
);

router.post(
  '/super-admin/users/provision-student-parent',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const {
      studentId,
      createStudentLogin = true,
      createParentLogin = true,
      studentPassword,
      parentPassword,
      parentName,
      parentEmail,
      parentPhone,
    } = req.body;

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'studentId is required.' });
    }
    const stu = await Student.findById(studentId);
    if (!stu) {
      return res.status(404).json({ success: false, message: 'Student record not found.' });
    }

    const crypto = require('crypto');
    const summary = {
      studentAccount: null,
      parentAccount: null,
      studentSkipped: false,
      parentSkipped: false,
    };

    if (createStudentLogin) {
      const stuUsername = String(stu.admissionNo || `stu_${String(stu._id).slice(-6)}`).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
      const existingStuUser = stu.user
        ? await User.findById(stu.user)
        : await User.findOne({ $or: [{ username: stuUsername }, ...(stu.email ? [{ email: stu.email.toLowerCase() }] : [])] });

      if (existingStuUser) {
        if (!stu.user) {
          stu.user = existingStuUser._id;
          await stu.save();
        }
        summary.studentSkipped = true;
        summary.studentAccount = { username: existingStuUser.username, alreadyExisted: true };
      } else {
        const stuEmail = (stu.email && stu.email.trim()) || `${stuUsername}@students.srividya.edu.in`;
        const pwd = studentPassword && String(studentPassword).length >= 6 ? String(studentPassword) : `Sv@${stu.admissionNo || '2026'}`;
        const createdStu = await User.create({
          fullName: stu.fullName,
          username: stuUsername,
          email: stuEmail.toLowerCase(),
          password: pwd,
          role: 'STUDENT',
          phone: stu.phone || stu.parentPhone || '',
          studentProfile: { admissionNo: stu.admissionNo, class: stu.class, section: stu.section || 'A' },
          accountStatus: 'Active',
          isActive: true,
        });
        stu.user = createdStu._id;
        await stu.save();
        summary.studentAccount = { username: createdStu.username, email: createdStu.email, alreadyExisted: false };
      }
    }

    if (createParentLogin) {
      const pUsername = `p_${String(stu.admissionNo || String(stu._id).slice(-6)).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')}`;
      const resolvedEmail = String(parentEmail || stu.parentEmail || `${pUsername}@parents.srividya.edu.in`).trim().toLowerCase();
      const existingParent = stu.parentUser
        ? await User.findById(stu.parentUser)
        : await User.findOne({ $or: [{ username: pUsername }, { email: resolvedEmail }] });

      if (existingParent) {
        await User.findByIdAndUpdate(existingParent._id, { $addToSet: { children: stu._id } });
        if (!stu.parentUser || String(stu.parentUser) !== String(existingParent._id)) {
          stu.parentUser = existingParent._id;
          await stu.save();
        }
        summary.parentSkipped = true;
        summary.parentAccount = { username: existingParent.username, linked: true, alreadyExisted: true };
      } else {
        const pwd = parentPassword && String(parentPassword).length >= 6
          ? String(parentPassword)
          : crypto.randomBytes(6).toString('base64url') + '9!';
        const createdParent = await User.create({
          fullName: String(parentName || stu.parentName || stu.fatherName || `Parent of ${stu.fullName}`).trim(),
          username: pUsername,
          email: resolvedEmail,
          password: pwd,
          role: 'PARENT',
          phone: String(parentPhone || stu.parentPhone || '').trim(),
          children: [stu._id],
          accountStatus: 'Active',
          isActive: true,
        });
        stu.parentUser = createdParent._id;
        await stu.save();
        summary.parentAccount = { username: createdParent.username, email: createdParent.email, linked: true, alreadyExisted: false };
      }
    }

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Principal',
      userId: req.user._id,
      role: req.user.role,
      action: 'PROVISIONED_STUDENT_PARENT_ACCOUNTS',
      module: 'PERMISSIONS',
      recordReference: `${stu.admissionNo} (${stu.fullName})`,
      reason: `Student skipped=${summary.studentSkipped}, Parent skipped=${summary.parentSkipped}`,
      result: 'SUCCESS',
    }).catch(() => {});

    try {
      const { dispatchAccountsProvisioned } = require('../services/notificationDispatcher.service');
      await dispatchAccountsProvisioned({
        student: stu,
        studentUserId: stu.user || null,
        parentUserId: stu.parentUser || null,
      });
    } catch (_) {}

    res.status(200).json({
      success: true,
      message: `Student/Parent provisioning processed for ${stu.fullName} (${stu.admissionNo}) without duplicates.`,
      data: summary,
    });
  })
);

router.post(
  '/super-admin/users/bulk-provision',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const targetGroup = String(req.body.targetGroup || 'STUDENTS').toUpperCase();
    const defaultPassword = String(req.body.defaultPassword || 'SriVidya@2026');
    if (defaultPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Default password must be at least 6 characters.' });
    }

    let createdCount = 0;
    let skippedExistingCount = 0;
    const sampleLogins = [];

    if (targetGroup === 'STUDENTS' || targetGroup === 'PARENTS') {
      const students = await Student.find({ status: 'ACTIVE' }).limit(400);
      for (const stu of students) {
        if (targetGroup === 'STUDENTS') {
          const uname = String(stu.admissionNo || `stu_${String(stu._id).slice(-6)}`).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
          const mail = ((stu.email && stu.email.trim()) || `${uname}@students.srividya.edu.in`).toLowerCase();
          const exists = stu.user || (await User.findOne({ $or: [{ username: uname }, { email: mail }] }).select('_id').lean());
          if (exists) {
            skippedExistingCount += 1;
            continue;
          }
          const created = await User.create({
            fullName: stu.fullName,
            username: uname,
            email: mail,
            password: defaultPassword,
            role: 'STUDENT',
            phone: stu.phone || stu.parentPhone || '',
            studentProfile: { admissionNo: stu.admissionNo, class: stu.class, section: stu.section || 'A' },
            accountStatus: 'Active',
            isActive: true,
          });
          stu.user = created._id;
          await stu.save();
          createdCount += 1;
          if (sampleLogins.length < 5) sampleLogins.push(created.username);
        } else {
          const pUname = `p_${String(stu.admissionNo || String(stu._id).slice(-6)).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')}`;
          const pMail = String(stu.parentEmail || `${pUname}@parents.srividya.edu.in`).trim().toLowerCase();
          const exists = stu.parentUser
            ? await User.findById(stu.parentUser)
            : await User.findOne({ $or: [{ username: pUname }, { email: pMail }] });
          if (exists) {
            await User.findByIdAndUpdate(exists._id, { $addToSet: { children: stu._id } });
            if (!stu.parentUser) {
              stu.parentUser = exists._id;
              await stu.save();
            }
            skippedExistingCount += 1;
            continue;
          }
          const created = await User.create({
            fullName: stu.parentName || stu.fatherName || `Parent of ${stu.fullName}`,
            username: pUname,
            email: pMail,
            password: defaultPassword,
            role: 'PARENT',
            phone: stu.parentPhone || '',
            children: [stu._id],
            accountStatus: 'Active',
            isActive: true,
          });
          stu.parentUser = created._id;
          await stu.save();
          createdCount += 1;
          if (sampleLogins.length < 5) sampleLogins.push(created.username);
        }
      }
    } else if (targetGroup === 'FACULTY') {
      const faculty = await Teacher.find({ status: { $ne: 'INACTIVE' } }).limit(300);
      for (const t of faculty) {
        const uname = String(t.employeeId || t.email?.split('@')[0] || `emp_${String(t._id).slice(-6)}`).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        const mail = String(t.email || `${uname}@srividya.edu.in`).trim().toLowerCase();
        const exists = t.user || (await User.findOne({ $or: [{ username: uname }, { email: mail }] }).select('_id').lean());
        if (exists) {
          skippedExistingCount += 1;
          continue;
        }
        const created = await User.create({
          fullName: t.fullName,
          username: uname,
          email: mail,
          password: defaultPassword,
          role: 'TEACHER',
          employeeId: t.employeeId,
          designation: t.designation || 'Teacher',
          department: t.department || 'Academics',
          phone: t.phone || '',
          accountStatus: 'Active',
          isActive: true,
        });
        t.user = created._id;
        t.accountStatus = 'ACTIVE';
        await t.save();
        createdCount += 1;
        if (sampleLogins.length < 5) sampleLogins.push(created.username);
      }
    } else {
      return res.status(400).json({ success: false, message: 'targetGroup must be STUDENTS, PARENTS, or FACULTY.' });
    }

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Principal',
      userId: req.user._id,
      role: req.user.role,
      action: `BULK_PROVISIONED_${targetGroup}`,
      module: 'PERMISSIONS',
      recordReference: targetGroup,
      reason: `Created ${createdCount} new login(s); skipped ${skippedExistingCount} existing account(s)`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Bulk provisioning (${targetGroup}): ${createdCount} new account(s) created, ${skippedExistingCount} existing account(s) skipped (no duplicates).`,
      data: { targetGroup, createdCount, skippedExistingCount, sampleLogins },
    });
  })
);

router.get(
  '/super-admin/platform-overview',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const BackupService = require('../services/backup.service');
    const schoolConfigService = require('../services/schoolConfig.service');

    const [
      totalUsers,
      activeStudents,
      activeTeachers,
      auditCount30d,
      deniedCount30d,
      backupOverview,
      schoolCfg,
    ] = await Promise.all([
      User.countDocuments(),
      Student.countDocuments({ status: 'ACTIVE' }),
      Teacher.countDocuments({ status: { $ne: 'INACTIVE' } }),
      AuditLog.countDocuments({ createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } }),
      AuditLog.countDocuments({ result: 'DENIED', createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } }),
      BackupService.getBackupOverview().catch(() => ({ success: false, data: null })),
      schoolConfigService.getConfigByInstitution('INST-001').catch(() => ({ success: false, data: null })),
    ]);

    res.status(200).json({
      success: true,
      message: 'Super Admin platform & system overview retrieved',
      data: {
        totalUsers,
        activeStudents,
        activeTeachers,
        auditCount30d,
        deniedCount30d,
        backups: backupOverview?.data || backupOverview || {},
        schoolConfig: schoolCfg?.data || schoolCfg || {},
        platformConsoleUrl: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(String(req.user.role || '').toUpperCase())
          ? '/platform-admin'
          : null,
      },
    });
  })
);

router.get(
  '/super-admin/executive-dashboard',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const nowIst = new Date(Date.now() + istOffsetMs);
    const istTodayStart = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 0, 0, 0, 0) - istOffsetMs
    );
    const istTodayEnd = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate(), 23, 59, 59, 999) - istOffsetMs
    );
    const utcTodayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
    const utcTodayEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    const todayStart = new Date(Math.min(istTodayStart.getTime(), utcTodayStart.getTime()));
    const todayEnd = new Date(Math.max(istTodayEnd.getTime(), utcTodayEnd.getTime()));

    const monthStart = new Date(
      Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), 1, 0, 0, 0, 0) - istOffsetMs
    );
    const sevenDaysAgo = new Date(istTodayStart.getTime() - 6 * 86400000);

    const [
      students,
      teachers,
      classSections,
      admissions,
      studentAttendanceToday,
      staffAttendanceToday,
      exams,
      examSchedules,
      examMarks,
      syllabusPlans,
      fees,
      paymentsMonth,
      feeApprovalRequests,
      leaves,
      certificates,
      enquiries,
      supportTickets,
      appointments,
      tasks,
      notices,
      events,
      recentAuditLogs,
      deniedAuditLogs,
      securityEvents,
      breachIncidents,
    ] = await Promise.all([
      Student.find().select('admissionNo fullName class section status createdAt').lean(),
      Teacher.find().select('fullName employeeId department designation status').lean(),
      ClassSection.find({ isActive: { $ne: false } }).select('className sectionName currentStrength maxCapacity').lean(),
      Admission.find().select('applicationNumber studentName applyingClass parentName status createdAt').sort({ createdAt: -1 }).lean(),
      AttendanceRecord.find({ date: { $gte: todayStart, $lte: todayEnd } }).select('status class section').lean(),
      StaffAttendance.find({ date: { $gte: todayStart, $lte: todayEnd } }).select('status department').lean(),
      Exam.find().select('name examType academicYear startDate endDate classes status resultsPublished isPublished publishedAt').sort({ startDate: 1 }).lean(),
      ExamSchedule.find({ examDate: { $gte: todayStart } }).populate('exam', 'name examType status').sort({ examDate: 1 }).limit(10).lean(),
      ExamMark.find().populate('student', 'fullName admissionNo class section').select('student class section percentage overallGrade resultStatus subjectMarks isPublished exam').lean(),
      SyllabusPlan.find({ status: 'ACTIVE' }).select('className section subjectName totalChapters completedChapters completionPercentage academicYear').lean(),
      Fee.find().select('totalAmount concessionAmount paidAmount dueAmount status payments academicYear').lean(),
      Payment.find({ status: 'SUCCESS', createdAt: { $gte: monthStart } }).select('amount paymentMethod paymentChannel createdAt verifiedAt').lean(),
      FeeApprovalRequest.find().populate('student', 'fullName admissionNo class section').sort({ createdAt: -1 }).lean(),
      Leave.find().populate('teacher', 'fullName employeeId department designation').sort({ createdAt: -1 }).lean(),
      CertificateRecord.find().populate('student', 'fullName admissionNo class section').sort({ createdAt: -1 }).lean(),
      ContactEnquiry.find().sort({ createdAt: -1 }).lean(),
      SupportTicket.find({ status: { $in: ['OPEN', 'IN_PROGRESS', 'PENDING'] } }).sort({ createdAt: -1 }).limit(15).lean().catch(() => []),
      Appointment.find().sort({ date: 1, createdAt: -1 }).lean(),
      StaffTask.find().sort({ deadline: 1 }).lean(),
      SchoolNotice.find({ publicationStatus: { $in: ['PUBLISHED', 'SCHEDULED'] } }).sort({ publishedAt: -1, createdAt: -1 }).limit(8).lean(),
      SchoolEvent.find({ status: { $ne: 'COMPLETED' } }).sort({ startDate: 1 }).limit(8).lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(12).select('user role action module recordReference reason result createdAt timestamp').lean(),
      AuditLog.find({ result: 'DENIED' }).sort({ createdAt: -1 }).limit(8).select('user role action module recordReference reason result createdAt timestamp').lean(),
      SecurityEvent.find({ status: { $ne: 'Close' } }).sort({ timestamp: -1 }).limit(10).lean().catch(() => []),
      DataBreachIncident.find({ status: { $ne: 'RESOLVED' } }).sort({ detectedAt: -1 }).limit(5).lean().catch(() => []),
    ]);

    // A. Institutional Overview
    const activeStudents = students.filter((s) => !s.status || String(s.status).toUpperCase() === 'ACTIVE');
    const pendingAdmissionStatuses = ['SUBMITTED', 'UNDER_REVIEW', 'DOCUMENT_VERIFICATION'];
    const newAdmissionsList = admissions.filter((a) =>
      pendingAdmissionStatuses.includes(String(a.status || '').toUpperCase())
    );
    const activeTeachers = teachers.filter((t) => !t.status || String(t.status).toUpperCase() === 'ACTIVE');

    const classOrder = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    const strengthMap = new Map();
    const ensureClassRow = (cls) => {
      const key = String(cls || 'Unassigned').trim();
      if (!strengthMap.has(key)) {
        strengthMap.set(key, { className: key, sections: new Set(), studentCount: 0, capacity: 0 });
      }
      return strengthMap.get(key);
    };
    classSections.forEach((cs) => {
      const row = ensureClassRow(cs.className);
      if (cs.sectionName) row.sections.add(cs.sectionName);
      row.capacity += Number(cs.maxCapacity || 40);
    });
    activeStudents.forEach((s) => {
      const row = ensureClassRow(s.class);
      if (s.section) row.sections.add(s.section);
      row.studentCount += 1;
    });
    const classBreakdown = Array.from(strengthMap.values())
      .map((r) => ({
        className: r.className,
        sectionCount: r.sections.size || 1,
        studentCount: r.studentCount,
        capacity: r.capacity || (r.sections.size || 1) * 40,
      }))
      .sort((a, b) => {
        const ia = classOrder.indexOf(a.className);
        const ib = classOrder.indexOf(b.className);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.className.localeCompare(b.className);
      });
    const totalCapacity = classBreakdown.reduce((sum, r) => sum + Number(r.capacity || 0), 0);

    const stuMarked = studentAttendanceToday.length;
    const stuPresent = studentAttendanceToday.filter((a) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(String(a.status || '').toUpperCase())).length;
    const stuAbsent = studentAttendanceToday.filter((a) => String(a.status || '').toUpperCase() === 'ABSENT').length;
    const stuLeave = studentAttendanceToday.filter((a) => ['LEAVE', 'EXCUSED'].includes(String(a.status || '').toUpperCase())).length;

    const stfMarked = staffAttendanceToday.length;
    const stfPresent = staffAttendanceToday.filter((a) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(String(a.status || '').toUpperCase())).length;
    const stfLate = staffAttendanceToday.filter((a) => String(a.status || '').toUpperCase() === 'LATE').length;
    const stfLeave = staffAttendanceToday.filter((a) => String(a.status || '').toUpperCase() === 'LEAVE').length;
    const stfAbsent = staffAttendanceToday.filter((a) => String(a.status || '').toUpperCase() === 'ABSENT').length;

    // B. Academic Overview
    const upcomingExams = exams.filter((ex) =>
      ['UPCOMING', 'ONGOING', 'POSTPONED'].includes(String(ex.status || 'UPCOMING').toUpperCase())
    );
    const publishedExams = exams.filter((ex) => Boolean(ex.resultsPublished || ex.isPublished));

    const classPerfMap = new Map();
    const subjectPerfMap = new Map();
    const attentionMap = new Map();
    let passedMarksCount = 0;
    let totalPercentageSum = 0;

    examMarks.forEach((m) => {
      const pct = Number(m.percentage || 0);
      totalPercentageSum += pct;
      const st = String(m.resultStatus || 'PENDING').toUpperCase();
      if (st === 'PASSED') passedMarksCount += 1;

      const clsKey = String(m.class || 'Unassigned').trim();
      if (!classPerfMap.has(clsKey)) {
        classPerfMap.set(clsKey, { className: clsKey, evaluated: 0, passed: 0, pctSum: 0 });
      }
      const cp = classPerfMap.get(clsKey);
      cp.evaluated += 1;
      cp.pctSum += pct;
      if (st === 'PASSED') cp.passed += 1;

      (m.subjectMarks || []).forEach((sm) => {
        const subName = String(sm.subject || '').trim();
        if (!subName) return;
        if (!subjectPerfMap.has(subName)) {
          subjectPerfMap.set(subName, { subject: subName, evaluated: 0, passed: 0, pctSum: 0 });
        }
        const sp = subjectPerfMap.get(subName);
        const maxM = Number(sm.maxMarks || 100);
        const passM = Number(sm.passMarks || 35);
        const subPct = maxM > 0 ? (Number(sm.marksObtained || 0) / maxM) * 100 : 0;
        sp.evaluated += 1;
        sp.pctSum += subPct;
        if (!sm.isAbsent && Number(sm.marksObtained || 0) >= passM) {
          sp.passed += 1;
        }
      });

      if (st === 'FAILED' || pct < 45) {
        const stuId = String(m.student?._id || m.student || '');
        const prev = attentionMap.get(stuId);
        if (!prev || pct < prev.percentage) {
          attentionMap.set(stuId, {
            studentId: stuId,
            fullName: m.student?.fullName || 'Student',
            admissionNo: m.student?.admissionNo || 'N/A',
            className: m.student?.class || m.class || '—',
            section: m.student?.section || m.section || 'A',
            percentage: Number(pct.toFixed(1)),
            overallGrade: m.overallGrade || 'F',
            resultStatus: st,
          });
        }
      }
    });

    const classWisePerformance = Array.from(classPerfMap.values())
      .map((c) => ({
        className: c.className,
        evaluated: c.evaluated,
        passRate: c.evaluated > 0 ? Number(((c.passed / c.evaluated) * 100).toFixed(1)) : 0,
        averagePercentage: c.evaluated > 0 ? Number((c.pctSum / c.evaluated).toFixed(1)) : 0,
      }))
      .sort((a, b) => {
        const ia = classOrder.indexOf(a.className);
        const ib = classOrder.indexOf(b.className);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.className.localeCompare(b.className);
      });

    const subjectWisePerformance = Array.from(subjectPerfMap.values())
      .map((s) => ({
        subject: s.subject,
        evaluated: s.evaluated,
        passRate: s.evaluated > 0 ? Number(((s.passed / s.evaluated) * 100).toFixed(1)) : 0,
        averagePercentage: s.evaluated > 0 ? Number((s.pctSum / s.evaluated).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.averagePercentage - a.averagePercentage);

    const studentsRequiringAttention = Array.from(attentionMap.values())
      .sort((a, b) => a.percentage - b.percentage);

    const totalSyllabusChapters = syllabusPlans.reduce((sum, p) => sum + Number(p.totalChapters || 0), 0);
    const completedSyllabusChapters = syllabusPlans.reduce((sum, p) => sum + Number(p.completedChapters || 0), 0);
    const avgSyllabusCompletion = syllabusPlans.length > 0
      ? Number(
          (
            syllabusPlans.reduce((sum, p) => sum + Number(p.completionPercentage || 0), 0) /
            syllabusPlans.length
          ).toFixed(1)
        )
      : 0;
    const behindSyllabusPlans = syllabusPlans.filter((p) => Number(p.completionPercentage || 0) < 40).length;

    // C. Financial Overview
    let totalBilled = 0;
    let totalCollected = 0;
    let outstandingBalance = 0;
    let totalConcessions = 0;
    let concessionLedgersCount = 0;
    let overdueLedgersCount = 0;

    fees.forEach((f) => {
      totalBilled += Number(f.totalAmount || 0);
      totalCollected += Number(f.paidAmount || 0);
      outstandingBalance += Number(f.dueAmount || 0);
      const conc = Number(f.concessionAmount || 0);
      if (conc > 0) {
        totalConcessions += conc;
        concessionLedgersCount += 1;
      }
      if (String(f.status || '') === 'Overdue' || (Number(f.dueAmount || 0) > 0 && String(f.status || '') !== 'Paid')) {
        if (String(f.status || '') === 'Overdue') overdueLedgersCount += 1;
      }
    });

    const refundRequestsAll = feeApprovalRequests.filter((r) => r.requestType === 'REFUND');
    const pendingRefunds = refundRequestsAll.filter((r) =>
      ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'].includes(r.status)
    );
    const pendingConcessionRequests = feeApprovalRequests.filter(
      (r) =>
        ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'].includes(r.status) &&
        (r.requestType === 'FINANCIAL_ADJUSTMENT' || ['CONCESSION', 'WAIVER'].includes(r.adjustmentType))
    );

    let dailyCollectionAmount = 0;
    let dailyCollectionCount = 0;
    let monthlyCollectionAmount = 0;
    let monthlyCollectionCount = 0;

    const paymentSourceRows =
      paymentsMonth.length > 0
        ? paymentsMonth.map((p) => ({ amount: Number(p.amount || 0), date: new Date(p.verifiedAt || p.createdAt) }))
        : fees.flatMap((f) =>
            (f.payments || [])
              .filter((p) => p.date && new Date(p.date) >= monthStart)
              .map((p) => ({ amount: Number(p.amount || 0), date: new Date(p.date) }))
          );

    const dailyBucketMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(istTodayStart.getTime() - i * 86400000 + istOffsetMs);
      const key = d.toISOString().slice(0, 10);
      dailyBucketMap.set(key, { date: key, amount: 0, count: 0 });
    }

    paymentSourceRows.forEach((row) => {
      if (!row.date || Number.isNaN(row.date.getTime())) return;
      monthlyCollectionAmount += row.amount;
      monthlyCollectionCount += 1;
      if (row.date >= todayStart && row.date <= todayEnd) {
        dailyCollectionAmount += row.amount;
        dailyCollectionCount += 1;
      }
      if (row.date >= sevenDaysAgo) {
        const istDateKey = new Date(row.date.getTime() + istOffsetMs).toISOString().slice(0, 10);
        if (dailyBucketMap.has(istDateKey)) {
          const b = dailyBucketMap.get(istDateKey);
          b.amount += row.amount;
          b.count += 1;
        }
      }
    });

    // D. Administrative Overview
    const pendingLeaves = leaves.filter((l) => ['PENDING', 'UNDER_REVIEW'].includes(String(l.status || '').toUpperCase()));
    const pendingCertificates = certificates.filter((c) =>
      ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'].includes(String(c.status || '').toUpperCase())
    );
    const pendingFeeRequests = feeApprovalRequests.filter((f) =>
      ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'].includes(String(f.status || '').toUpperCase())
    );
    const pendingAppointments = appointments.filter((ap) =>
      ['PENDING_APPROVAL', 'FORWARDED_TO_PRINCIPAL', 'RETURNED_FOR_CORRECTION'].includes(String(ap.status || '').toUpperCase())
    );
    const upcomingAppointmentsList = appointments.filter(
      (ap) =>
        new Date(ap.date) >= todayStart &&
        !['REJECTED', 'COMPLETED', 'CANCELLED'].includes(String(ap.status || '').toUpperCase())
    );

    const openEnquiryStatuses = ['NEW', 'IN_REVIEW', 'FOLLOW_UP_SCHEDULED'];
    const admissionEnquiries = enquiries.filter(
      (e) => e.enquiryType === 'ADMISSION_ENQUIRY' || e.category === 'Admission Enquiry'
    );
    const openAdmissionEnquiries = admissionEnquiries.filter((e) => openEnquiryStatuses.includes(e.status));
    const parentEnquiriesList = enquiries.filter(
      (e) => e.enquiryType === 'PARENT_ENQUIRY' || e.category === 'Parent Enquiry'
    );
    const openParentEnquiries = parentEnquiriesList.filter((e) => openEnquiryStatuses.includes(e.status));

    const openTasks = tasks.filter((t) =>
      ['PENDING', 'IN_PROGRESS', 'FORWARDED_TO_PRINCIPAL'].includes(String(t.status || '').toUpperCase())
    );
    const overdueTasks = openTasks.filter((t) => t.deadline && new Date(t.deadline) < now);

    const pendingApprovalsTotal =
      pendingLeaves.length +
      pendingFeeRequests.length +
      pendingCertificates.length +
      newAdmissionsList.length +
      pendingAppointments.length;

    const approvalQueue = [
      ...pendingFeeRequests.slice(0, 5).map((f) => ({
        domain: 'FINANCIAL',
        id: f._id,
        title: `${f.requestType} — ${f.student?.fullName || 'Student'} (₹${Number(f.amount || 0).toLocaleString('en-IN')})`,
        subtitle: f.reason || 'Financial authorization pending',
        status: f.status,
        targetTab: 'financial-approvals',
        createdAt: f.createdAt,
      })),
      ...pendingLeaves.slice(0, 5).map((l) => ({
        domain: 'LEAVE',
        id: l._id,
        title: `${l.employeeName || l.teacher?.fullName || 'Employee'} — ${l.leaveType} (${l.daysCount || 1}d)`,
        subtitle: l.reason || '',
        status: l.status,
        targetTab: 'leaves',
        createdAt: l.createdAt,
      })),
      ...pendingCertificates.slice(0, 5).map((c) => ({
        domain: 'CERTIFICATE',
        id: c._id,
        title: `${c.certificateType} — ${c.student?.fullName || c.studentName || 'Student'}`,
        subtitle: c.purpose || c.remarks || '',
        status: c.status,
        targetTab: 'certificates',
        createdAt: c.createdAt,
      })),
      ...newAdmissionsList.slice(0, 5).map((a) => ({
        domain: 'ADMISSION',
        id: a._id,
        title: `Admission ${a.applicationNumber} — ${a.studentName} (${a.applyingClass})`,
        subtitle: `Parent: ${a.parentName || '—'}`,
        status: a.status,
        targetTab: 'students',
        createdAt: a.createdAt,
      })),
      ...pendingAppointments.slice(0, 5).map((ap) => ({
        domain: 'APPOINTMENT',
        id: ap._id,
        title: `${ap.appointmentCategory || 'PRINCIPAL'} — ${ap.parentName}`,
        subtitle: ap.agenda || '',
        status: ap.status,
        targetTab: 'appointments',
        createdAt: ap.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 10);

    // E. School Activity & Security Alerts
    const securityAlertsMerged = [
      ...breachIncidents.map((b) => ({
        id: b.incidentId || String(b._id),
        title: b.title,
        severity: b.severity || 'HIGH',
        status: b.status || 'DETECTED',
        detail: b.description || 'Unresolved data incident',
        timestamp: b.detectedAt || b.createdAt,
        source: 'BREACH_INCIDENT',
      })),
      ...securityEvents.map((se) => ({
        id: se.eventId || String(se._id),
        title: se.eventType || 'Security Alert',
        severity: se.riskClassification || 'MEDIUM',
        status: se.status || 'Alert Detected',
        detail: `${se.userName || 'System'} • ${se.telemetry?.ipAddress || 'Internal'}`,
        timestamp: se.timestamp || se.createdAt,
        source: 'SECURITY_EVENT',
      })),
      ...deniedAuditLogs.slice(0, 5).map((dl) => ({
        id: String(dl._id),
        title: `Access Denied: ${dl.action}`,
        severity: 'MEDIUM',
        status: 'LOGGED',
        detail: `${dl.user} (${dl.role}) • Module: ${dl.module}`,
        timestamp: dl.createdAt || dl.timestamp,
        source: 'AUDIT_DENIED',
      })),
    ]
      .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
      .slice(0, 8);

    res.status(200).json({
      success: true,
      message: 'Super Admin executive dashboard retrieved successfully',
      data: {
        refreshedAt: now.toISOString(),
        institutional: {
          totalStudents: students.length,
          totalEnrolledStudents: activeStudents.length,
          inactiveOrExitedStudents: Math.max(0, students.length - activeStudents.length),
          totalActiveFacultyAndStaff: activeTeachers.length,
          totalFacultyAndStaff: teachers.length,
          totalClasses: classBreakdown.length,
          totalSections: classSections.length || classBreakdown.reduce((s, r) => s + r.sectionCount, 0),
          totalSeatCapacity: totalCapacity,
          newAdmissionApplications: newAdmissionsList.length,
          totalAdmissions: admissions.length,
          classStrengthBreakdown: classBreakdown,
          studentAttendanceToday: {
            isMarkedToday: stuMarked > 0,
            marked: stuMarked,
            present: stuPresent,
            absent: stuAbsent,
            onLeave: stuLeave,
            percentage: stuMarked > 0 ? Number(((stuPresent / stuMarked) * 100).toFixed(1)) : 0,
          },
          staffAttendanceToday: {
            isMarkedToday: stfMarked > 0,
            totalStaff: teachers.length,
            marked: stfMarked,
            present: stfPresent,
            late: stfLate,
            onLeave: stfLeave,
            absent: stfAbsent,
            percentage: stfMarked > 0 ? Number(((stfPresent / stfMarked) * 100).toFixed(1)) : 0,
          },
        },
        academic: {
          totalExams: exams.length,
          upcomingExamsCount: upcomingExams.length,
          upcomingSchedulesCount: examSchedules.length,
          publishedExamsCount: publishedExams.length,
          evaluatedMarkSheets: examMarks.length,
          overallPassRate: examMarks.length > 0 ? Number(((passedMarksCount / examMarks.length) * 100).toFixed(1)) : 0,
          overallAveragePercentage:
            examMarks.length > 0 ? Number((totalPercentageSum / examMarks.length).toFixed(1)) : 0,
          upcomingExams: upcomingExams.slice(0, 6),
          upcomingSchedules: examSchedules.slice(0, 6),
          publishedExams: publishedExams.slice(0, 6),
          classWisePerformance,
          subjectWisePerformance: subjectWisePerformance.slice(0, 10),
          syllabusCompletion: {
            averagePercentage: avgSyllabusCompletion,
            totalPlans: syllabusPlans.length,
            totalChapters: totalSyllabusChapters,
            completedChapters: completedSyllabusChapters,
            behindPlansCount: behindSyllabusPlans,
          },
          studentsRequiringAttentionCount: studentsRequiringAttention.length,
          studentsRequiringAttention: studentsRequiringAttention.slice(0, 8),
        },
        financial: {
          totalFeesBilled: totalBilled,
          totalFeesCollected: totalCollected,
          outstandingFeeBalance: outstandingBalance,
          overdueLedgersCount,
          feeConcessionsTotal: totalConcessions,
          concessionLedgersCount,
          pendingConcessionRequestsCount: pendingConcessionRequests.length,
          refundRequestsPendingCount: pendingRefunds.length,
          refundRequestsTotalCount: refundRequestsAll.length,
          refundRequestsPendingAmount: pendingRefunds.reduce((s, r) => s + Number(r.amount || 0), 0),
          dailyCollectionAmount,
          dailyCollectionCount,
          monthlyCollectionAmount,
          monthlyCollectionCount,
          monthLabel: nowIst.toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
          dailyCollectionSeries: Array.from(dailyBucketMap.values()),
        },
        administrative: {
          pendingApprovalsTotal,
          staffLeaveRequestsPending: pendingLeaves.length,
          staffLeaveRequestsTotal: leaves.length,
          certificateRequestsPending: pendingCertificates.length,
          certificateRequestsTotal: certificates.length,
          admissionEnquiriesOpen: openAdmissionEnquiries.length,
          admissionEnquiriesTotal: admissionEnquiries.length,
          parentEnquiriesOpen: openParentEnquiries.length + supportTickets.length,
          parentEnquiriesTotal: parentEnquiriesList.length + supportTickets.length,
          upcomingAppointmentsCount: upcomingAppointmentsList.length,
          pendingAppointmentsCount: pendingAppointments.length,
          pendingTasksCount: openTasks.length,
          overdueTasksCount: overdueTasks.length,
          approvalQueue,
          upcomingAppointments: upcomingAppointmentsList.slice(0, 5),
          pendingTasks: openTasks.slice(0, 5),
        },
        activity: {
          latestNotices: notices.slice(0, 6),
          upcomingEvents: events.slice(0, 6),
          recentAdminActions: recentAuditLogs.slice(0, 8),
          importantSecurityAlerts: securityAlertsMerged,
          securityAlertCount: securityAlertsMerged.length,
        },
      },
    });
  })
);

// B.02 & B.04 — Student / Class Promotion & Student Record Archival (Super Admin Authority)
router.post(
  '/students/promote',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const {
      studentIds,
      fromClass,
      fromSection,
      toClass,
      toSection,
      graduateToAlumni = false,
      academicYear = '2026-2027',
      reason = '',
    } = req.body;

    if (!graduateToAlumni && !toClass) {
      return res.status(400).json({
        success: false,
        message: 'Destination class (toClass) or graduateToAlumni=true is required.',
      });
    }

    const filter = { status: 'ACTIVE' };
    if (Array.isArray(studentIds) && studentIds.length > 0) {
      filter._id = { $in: studentIds };
    } else if (fromClass) {
      filter.class = String(fromClass).trim().replace(/^class\s+/i, '');
      if (fromSection && fromSection !== 'ALL') {
        filter.section = String(fromSection).trim().toUpperCase();
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'Provide either studentIds or fromClass to run promotion.',
      });
    }

    const candidates = await Student.find(filter).select('_id admissionNo fullName class section status').lean();
    if (candidates.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No matching active students found for promotion.',
      });
    }

    const updateDoc = graduateToAlumni
      ? { $set: { status: 'ALUMNI', academicYear: String(academicYear).trim() } }
      : {
          $set: {
            class: String(toClass).trim().replace(/^class\s+/i, ''),
            ...(toSection && toSection !== 'KEEP' ? { section: String(toSection).trim().toUpperCase() } : {}),
            academicYear: String(academicYear).trim(),
          },
        };

    const result = await Student.updateMany({ _id: { $in: candidates.map((s) => s._id) } }, updateDoc);
    const actorName = req.user.fullName || req.user.username || 'Principal';

    AuditLog.create({
      user: actorName,
      userId: req.user._id,
      role: req.user.role,
      action: graduateToAlumni ? 'STUDENTS_GRADUATED_TO_ALUMNI' : 'STUDENTS_PROMOTED',
      module: 'STUDENTS',
      recordReference: fromClass ? `Class ${fromClass}${fromSection ? `-${fromSection}` : ''}` : `${candidates.length} Students`,
      reason:
        reason ||
        (graduateToAlumni
          ? `Graduated ${candidates.length} student(s) to ALUMNI for ${academicYear}`
          : `Promoted ${candidates.length} student(s) to ${toClass} for ${academicYear}`),
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: graduateToAlumni
        ? `Graduated ${result.modifiedCount || candidates.length} student(s) to Alumni.`
        : `Promoted ${result.modifiedCount || candidates.length} student(s) to ${toClass}.`,
      data: {
        promotedCount: result.modifiedCount || candidates.length,
        targetClass: graduateToAlumni ? 'ALUMNI' : String(toClass),
        academicYear,
      },
    });
  })
);

router.post(
  '/students/:id/archive',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES),
  asyncHandler(async (req, res) => {
    const stu = await Student.findById(req.params.id);
    if (!stu) {
      return res.status(404).json({ success: false, message: 'Student record not found' });
    }
    const prevStatus = stu.status || 'ACTIVE';
    const reason = String(req.body.reason || 'Archived by Principal / Super Admin for permanent retention').trim();
    stu.status = 'ARCHIVED';
    stu.remarks = `${stu.remarks ? `${stu.remarks} | ` : ''}[ARCHIVED ${new Date().toISOString().slice(0, 10)}] ${reason}`;
    await stu.save();

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Principal',
      userId: req.user._id,
      role: req.user.role,
      action: 'STUDENT_RECORD_ARCHIVED',
      module: 'STUDENTS',
      recordReference: `${stu.admissionNo} (${stu.fullName})`,
      reason,
      changedFields: [{ field: 'status', oldValue: prevStatus, newValue: 'ARCHIVED' }],
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Student ${stu.fullName} (${stu.admissionNo}) archived with permanent record retention.`,
      data: { student: stu },
    });
  })
);

// C.08 — Result Correction Requests
router.get(
  '/exams/correction-requests',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES),
  asyncHandler(async (req, res) => {
    const requests = await CorrectionRequest.find({ module: 'RESULTS' })
      .populate('student', 'admissionNo fullName class section')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({
      success: true,
      message: 'Result correction requests retrieved',
      data: { requests },
    });
  })
);

router.post(
  '/exams/correction-requests',
  authenticateUser,
  authorizeRoles(...ADMIN_PORTAL_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    const { studentId, examName = '', subject = '', currentValue = '', requestedValue = '', reason = '', priority = 'HIGH' } = req.body;
    if (!studentId || !requestedValue || !reason) {
      return res.status(400).json({
        success: false,
        message: 'studentId, requestedValue, and reason are required.',
      });
    }
    const created = await CorrectionRequest.create({
      requestId: `RCR-${Date.now().toString().slice(-6)}`,
      module: 'RESULTS',
      student: studentId,
      requesterUser: req.user._id,
      requesterRole: req.user.role,
      requesterName: req.user.fullName || req.user.username || 'Staff',
      recordReference: examName || 'Examination Marks',
      fieldToCorrect: subject || 'Marks / Grade',
      currentValue: String(currentValue || 'Recorded Score'),
      requestedValue: String(requestedValue).trim(),
      reason: String(reason).trim(),
      priority: ['LOW', 'NORMAL', 'HIGH', 'URGENT'].includes(priority) ? priority : 'HIGH',
      status: 'SUBMITTED',
      history: [
        {
          stage: 'SUBMITTED',
          action: 'CREATED',
          performedBy: req.user._id,
          performedByName: req.user.fullName || req.user.username || 'Staff',
          remarks: String(reason).trim(),
        },
      ],
    });

    const populated = await CorrectionRequest.findById(created._id)
      .populate('student', 'admissionNo fullName class section')
      .lean();

    res.status(201).json({
      success: true,
      message: `Result correction request ${created.requestId} logged for review.`,
      data: { request: populated },
    });
  })
);

router.patch(
  '/exams/correction-requests/:id/decision',
  authenticateUser,
  authorizeRoles(...SUPER_ADMIN_ONLY_ROLES, ...HIERARCHY_MANAGERS),
  asyncHandler(async (req, res) => {
    const { decision, remarks = '' } = req.body;
    const normDecision = String(decision || '').toUpperCase();
    if (!['APPROVED', 'REJECTED', 'RETURNED_FOR_CORRECTION'].includes(normDecision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be APPROVED, REJECTED, or RETURNED_FOR_CORRECTION.',
      });
    }
    const doc = await CorrectionRequest.findById(req.params.id);
    if (!doc || doc.module !== 'RESULTS') {
      return res.status(404).json({ success: false, message: 'Result correction request not found.' });
    }
    doc.status = normDecision;
    doc.history = Array.isArray(doc.history) ? doc.history : [];
    doc.history.push({
      stage: 'DECISION',
      action: normDecision,
      performedBy: req.user._id,
      performedByName: req.user.fullName || req.user.username || 'Principal',
      remarks: remarks || `${normDecision} by ${req.user.role}`,
    });
    await doc.save();

    AuditLog.create({
      user: req.user.fullName || req.user.username || 'Principal',
      userId: req.user._id,
      role: req.user.role,
      action: `RESULT_CORRECTION_${normDecision}`,
      module: 'MARKS',
      recordReference: doc.requestId,
      reason: remarks || `${doc.fieldToCorrect}: ${doc.currentValue} -> ${doc.requestedValue}`,
      result: 'SUCCESS',
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Result correction ${doc.requestId} marked ${normDecision}.`,
      data: { request: doc },
    });
  })
);

module.exports = router;
