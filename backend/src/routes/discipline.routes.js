const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');
const {
  DisciplineIncident,
  RECORD_TYPES,
  CONFIDENTIALITY_LEVELS,
  SENIOR_DISCIPLINE_ROLES,
} = require('../models/discipline.model');
const { Student } = require('../models/student.model');
const { User } = require('../models/user.model');
const { AuditLog } = require('../models/auditLog.model');
const { authenticateUser, authorizeRoles } = require('../middleware/rbac.middleware');

const OPS_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
];

const SENIOR_SET = new Set(SENIOR_DISCIPLINE_ROLES);

const canUserViewRecord = (rec, user) => {
  if (!rec) return false;
  const sensitive =
    Boolean(rec.isSensitive) ||
    ['RESTRICTED', 'CONFIDENTIAL'].includes(rec.confidentialityLevel);
  if (!sensitive) return true;
  if (!user) return false;
  if (SENIOR_SET.has(user.role)) return true;

  const uid = String(user._id);
  if (rec.reportedByUser && String(rec.reportedByUser) === uid) return true;
  if (Array.isArray(rec.authorizedUsers) && rec.authorizedUsers.some((u) => String(u?._id || u) === uid)) {
    return true;
  }
  if (Array.isArray(rec.authorizedRoles) && rec.authorizedRoles.includes(String(user.role || '').toUpperCase())) {
    return true;
  }
  return false;
};

const buildVisibilityClause = (user) => {
  if (SENIOR_SET.has(user?.role)) return null;
  return {
    $or: [
      { isSensitive: { $ne: true }, confidentialityLevel: { $nin: ['RESTRICTED', 'CONFIDENTIAL'] } },
      { reportedByUser: user._id },
      { authorizedUsers: user._id },
      { authorizedRoles: String(user.role || '').toUpperCase() },
    ],
  };
};

router.use(authenticateUser);

router.get(
  '/authorized-staff',
  authorizeRoles(...OPS_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    const users = await User.find({
      role: { $in: [...OPS_ROLES, 'TEACHER'] },
      status: { $ne: 'INACTIVE' },
    })
      .select('fullName username role email')
      .sort({ role: 1, fullName: 1 })
      .lean();
    return sendSuccess(res, { staffUsers: users, seniorRoles: SENIOR_DISCIPLINE_ROLES }, 'Authorized staff directory retrieved');
  })
);

router.get(
  '/behaviour-reports',
  authorizeRoles(...OPS_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    const andClauses = [];
    const vis = buildVisibilityClause(req.user);
    if (vis) andClauses.push(vis);

    if (req.query.academicYear && req.query.academicYear !== 'ALL') {
      andClauses.push({ academicYear: req.query.academicYear });
    }
    if (req.query.class && req.query.class !== 'ALL') {
      andClauses.push({ class: String(req.query.class).replace(/^Class\s+/i, '').trim() });
    }
    if (req.user.role === 'TEACHER') {
      const assigned = Array.isArray(req.user.assignedClasses) ? req.user.assignedClasses : [];
      if (assigned.length === 0) {
        return sendSuccess(res, { summary: {}, byStudent: [], byClass: [] }, 'No behaviour reports in scope');
      }
      andClauses.push({ $or: assigned.map((c) => ({ class: c.class, section: c.section })) });
    }

    const filter = andClauses.length > 0 ? { $and: andClauses } : {};
    const records = await DisciplineIncident.find(filter).sort({ date: -1 }).lean();

    const byStudentMap = new Map();
    const byClassMap = new Map();

    for (const r of records) {
      const key = r.admissionNo || r.studentName;
      if (!byStudentMap.has(key)) {
        byStudentMap.set(key, {
          studentId: r.student || null,
          admissionNo: r.admissionNo || '—',
          studentName: r.studentName,
          class: r.class,
          section: r.section || 'A',
          disciplineCount: 0,
          behaviourNotesCount: 0,
          meritCount: 0,
          appreciationCount: 0,
          meritPoints: 0,
          openFollowUps: 0,
          parentContactsCount: 0,
          behaviourIndex: 100,
        });
      }
      const s = byStudentMap.get(key);
      if (r.recordType === 'MERIT') {
        s.meritCount += 1;
        s.meritPoints += Number(r.meritPoints) || 10;
      } else if (r.recordType === 'APPRECIATION') {
        s.appreciationCount += 1;
        s.meritPoints += Number(r.meritPoints) || 5;
      } else if (r.recordType === 'BEHAVIOUR') {
        s.behaviourNotesCount += 1;
      } else {
        s.disciplineCount += 1;
        if (['OPEN', 'UNDER_REVIEW', 'ESCALATED'].includes(r.status)) s.openFollowUps += 1;
      }
      s.parentContactsCount += Array.isArray(r.parentCommunications) ? r.parentCommunications.length : 0;
      const penalty = s.disciplineCount * 8;
      s.behaviourIndex = Math.max(0, Math.min(100, 100 - penalty + Math.min(20, s.meritPoints)));

      const clsKey = `${r.class}-${r.section || 'A'}`;
      if (!byClassMap.has(clsKey)) {
        byClassMap.set(clsKey, {
          class: r.class,
          section: r.section || 'A',
          incidents: 0,
          merits: 0,
          appreciations: 0,
          openCases: 0,
        });
      }
      const c = byClassMap.get(clsKey);
      if (r.recordType === 'MERIT') c.merits += 1;
      else if (r.recordType === 'APPRECIATION') c.appreciations += 1;
      else if (r.recordType === 'DISCIPLINE') {
        c.incidents += 1;
        if (r.status !== 'RESOLVED') c.openCases += 1;
      }
    }

    const summary = {
      totalVisibleRecords: records.length,
      disciplineIncidents: records.filter((r) => (r.recordType || 'DISCIPLINE') === 'DISCIPLINE').length,
      behaviourReports: records.filter((r) => r.recordType === 'BEHAVIOUR').length,
      meritsAwarded: records.filter((r) => r.recordType === 'MERIT').length,
      appreciations: records.filter((r) => r.recordType === 'APPRECIATION').length,
      totalMeritPoints: records.reduce((sum, r) => sum + (Number(r.meritPoints) || 0), 0),
      openFollowUps: records.filter((r) => r.recordType === 'DISCIPLINE' && r.status !== 'RESOLVED').length,
      sensitiveRecordsVisible: records.filter((r) => r.isSensitive || ['RESTRICTED', 'CONFIDENTIAL'].includes(r.confidentialityLevel)).length,
    };

    return sendSuccess(
      res,
      {
        summary,
        byStudent: Array.from(byStudentMap.values()),
        byClass: Array.from(byClassMap.values()),
      },
      'Behaviour reports generated'
    );
  })
);

router.get(
  '/',
  authorizeRoles(...OPS_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    const andClauses = [];
    const vis = buildVisibilityClause(req.user);
    if (vis) andClauses.push(vis);

    if (req.query.status === 'UNRESOLVED') {
      andClauses.push({ status: { $in: ['OPEN', 'UNDER_REVIEW', 'ESCALATED'] } });
    } else if (req.query.status && req.query.status !== 'ALL') {
      andClauses.push({ status: req.query.status });
    }
    if (req.query.severity && req.query.severity !== 'ALL') andClauses.push({ severity: req.query.severity });
    if (req.query.recordType && req.query.recordType !== 'ALL') andClauses.push({ recordType: req.query.recordType });
    if (req.query.academicYear && req.query.academicYear !== 'ALL') andClauses.push({ academicYear: req.query.academicYear });
    if (req.query.class && req.query.class !== 'ALL') {
      andClauses.push({ class: String(req.query.class).replace(/^Class\s+/i, '').trim() });
    }
    if (req.query.confidentialityLevel && req.query.confidentialityLevel !== 'ALL') {
      andClauses.push({ confidentialityLevel: req.query.confidentialityLevel });
    }
    if (req.query.search && String(req.query.search).trim()) {
      const q = String(req.query.search).trim();
      andClauses.push({
        $or: [
          { incidentId: { $regex: q, $options: 'i' } },
          { studentName: { $regex: q, $options: 'i' } },
          { admissionNo: { $regex: q, $options: 'i' } },
          { description: { $regex: q, $options: 'i' } },
          { badgeTitle: { $regex: q, $options: 'i' } },
        ],
      });
    }

    if (req.user.role === 'TEACHER') {
      const assigned = Array.isArray(req.user.assignedClasses) ? req.user.assignedClasses : [];
      if (assigned.length === 0) {
        return sendSuccess(res, { incidents: [], summary: { total: 0, open: 0, resolved: 0 } }, 'No discipline records in scope');
      }
      andClauses.push({ $or: assigned.map((c) => ({ class: c.class, section: c.section })) });
    }

    const filter = andClauses.length > 0 ? { $and: andClauses } : {};
    const incidents = await DisciplineIncident.find(filter)
      .populate('authorizedUsers', 'fullName username role')
      .sort({ date: -1, createdAt: -1 })
      .limit(250)
      .lean();

    const summary = {
      total: incidents.length,
      open: incidents.filter((i) => i.status === 'OPEN' || i.status === 'UNDER_REVIEW').length,
      escalated: incidents.filter((i) => i.status === 'ESCALATED').length,
      resolved: incidents.filter((i) => i.status === 'RESOLVED').length,
      merits: incidents.filter((i) => i.recordType === 'MERIT').length,
      appreciations: incidents.filter((i) => i.recordType === 'APPRECIATION').length,
      behaviourReports: incidents.filter((i) => i.recordType === 'BEHAVIOUR').length,
      sensitiveCount: incidents.filter((i) => i.isSensitive || ['RESTRICTED', 'CONFIDENTIAL'].includes(i.confidentialityLevel)).length,
    };
    return sendSuccess(res, { incidents, summary }, 'Discipline records retrieved');
  })
);

router.get(
  '/:id',
  authorizeRoles(...OPS_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { incidentId: String(req.params.id).toUpperCase() };
    const doc = await DisciplineIncident.findOne(query)
      .populate('authorizedUsers', 'fullName username role')
      .lean();
    if (!doc) throw ApiError.notFound('Discipline record not found');

    if (!canUserViewRecord(doc, req.user)) {
      throw ApiError.forbidden(
        'Sensitive Record Restricted: You are not authorized to view this confidential discipline dossier.',
        'SENSITIVE_RECORD_RESTRICTED'
      );
    }

    return sendSuccess(res, { record: doc }, 'Discipline record retrieved');
  })
);

router.post(
  '/',
  authorizeRoles(...OPS_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    let {
      studentId,
      admissionNo,
      studentName,
      class: cls,
      section,
      description,
      recordType = 'DISCIPLINE',
      confidentialityLevel = 'STANDARD',
      isSensitive = false,
      authorizedUsers = [],
      authorizedRoles = [],
    } = req.body;

    if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
      const stu = await Student.findById(studentId).lean();
      if (stu) {
        studentName = studentName || stu.fullName;
        cls = cls || stu.class;
        section = section || stu.section || 'A';
        admissionNo = admissionNo || stu.admissionNo;
      }
    } else if (admissionNo) {
      const stu = await Student.findOne({ admissionNo: String(admissionNo).trim().toUpperCase() }).lean();
      if (stu) {
        studentId = stu._id;
        studentName = studentName || stu.fullName;
        cls = cls || stu.class;
        section = section || stu.section || 'A';
      }
    }

    if (!studentName || !cls || !description) {
      throw new ApiError(422, 'studentName, class, and description are required', 'VALIDATION_ERROR');
    }

    const normType = RECORD_TYPES.includes(String(recordType).toUpperCase())
      ? String(recordType).toUpperCase()
      : 'DISCIPLINE';
    const normConf = CONFIDENTIALITY_LEVELS.includes(String(confidentialityLevel).toUpperCase())
      ? String(confidentialityLevel).toUpperCase()
      : 'STANDARD';
    const sensitiveFlag = Boolean(isSensitive) || ['RESTRICTED', 'CONFIDENTIAL'].includes(normConf);

    const defaultStatus =
      normType === 'MERIT' || normType === 'APPRECIATION'
        ? 'RESOLVED'
        : req.body.status || 'OPEN';

    const doc = await DisciplineIncident.create({
      student: studentId || null,
      admissionNo: admissionNo || '',
      studentName,
      class: cls,
      section: section || 'A',
      academicYear: req.body.academicYear || '2026-2027',
      date: req.body.date ? new Date(req.body.date) : new Date(),
      location: req.body.location || '',
      recordType: normType,
      category:
        req.body.category ||
        (normType === 'MERIT' || normType === 'APPRECIATION' ? 'Positive Commendation' : 'Classroom Conduct'),
      severity: req.body.severity || 'LOW',
      meritPoints: Number(req.body.meritPoints) || (normType === 'MERIT' ? 10 : normType === 'APPRECIATION' ? 5 : 0),
      badgeTitle: req.body.badgeTitle || '',
      description,
      actionTaken: req.body.actionTaken || '',
      reportedBy: req.user.fullName || req.user.username,
      reportedByUser: req.user._id,
      reportedByRole: req.user.role,
      parentNotified: Boolean(req.body.parentNotified),
      status: defaultStatus,
      isSensitive: sensitiveFlag,
      confidentialityLevel: sensitiveFlag && normConf === 'STANDARD' ? 'RESTRICTED' : normConf,
      authorizedUsers: Array.isArray(authorizedUsers)
        ? authorizedUsers.filter((id) => mongoose.Types.ObjectId.isValid(id))
        : [],
      authorizedRoles: Array.isArray(authorizedRoles)
        ? authorizedRoles.map((r) => String(r).trim().toUpperCase()).filter(Boolean)
        : [],
    });

    return sendSuccess(res, doc, 'Discipline/merit record logged successfully', 201);
  })
);

router.patch(
  '/:id',
  authorizeRoles(...OPS_ROLES),
  asyncHandler(async (req, res) => {
    const doc = await DisciplineIncident.findById(req.params.id);
    if (!doc) throw ApiError.notFound('Discipline record not found');

    if (!canUserViewRecord(doc, req.user)) {
      throw ApiError.forbidden(
        'You are not authorized to modify this sensitive record.',
        'SENSITIVE_RECORD_RESTRICTED'
      );
    }

    const allowed = [
      'status',
      'actionTaken',
      'severity',
      'parentNotified',
      'category',
      'description',
      'meritPoints',
      'badgeTitle',
      'location',
    ];
    allowed.forEach((f) => {
      if (req.body[f] !== undefined) doc[f] = req.body[f];
    });
    if (req.body.status === 'RESOLVED') {
      doc.resolvedBy = req.user.fullName || req.user.username;
      doc.resolvedAt = new Date();
    }
    await doc.save();
    return sendSuccess(res, doc, 'Discipline record updated');
  })
);

router.post(
  '/:id/follow-ups',
  authorizeRoles(...OPS_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    const doc = await DisciplineIncident.findById(req.params.id);
    if (!doc) throw ApiError.notFound('Discipline record not found');
    if (!canUserViewRecord(doc, req.user)) {
      throw ApiError.forbidden(
        'Sensitive Record Restricted: Cannot add follow-up to an unauthorized record.',
        'SENSITIVE_RECORD_RESTRICTED'
      );
    }

    const { note, actionPlanned = '', nextFollowUpDate = null, statusAfter = 'UNDER_REVIEW' } = req.body;
    if (!note || !String(note).trim()) {
      throw ApiError.badRequest('Follow-up note is required');
    }

    doc.followUps.push({
      date: new Date(),
      note: String(note).trim(),
      actionPlanned: String(actionPlanned).trim(),
      nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate) : null,
      statusAfter,
      recordedBy: req.user.fullName || req.user.username,
      recordedByUser: req.user._id,
      recordedByRole: req.user.role,
    });

    if (['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'ESCALATED'].includes(statusAfter)) {
      doc.status = statusAfter;
      if (statusAfter === 'RESOLVED') {
        doc.resolvedBy = req.user.fullName || req.user.username;
        doc.resolvedAt = new Date();
      }
    }

    await doc.save();
    return sendSuccess(res, { record: doc }, 'Disciplinary follow-up recorded', 201);
  })
);

router.post(
  '/:id/parent-communications',
  authorizeRoles(...OPS_ROLES, 'TEACHER'),
  asyncHandler(async (req, res) => {
    const doc = await DisciplineIncident.findById(req.params.id);
    if (!doc) throw ApiError.notFound('Discipline record not found');
    if (!canUserViewRecord(doc, req.user)) {
      throw ApiError.forbidden(
        'Sensitive Record Restricted: Cannot log parent communication on an unauthorized record.',
        'SENSITIVE_RECORD_RESTRICTED'
      );
    }

    const { channel = 'CALL', contactedTo = 'Parent / Guardian', phoneOrEmail = '', summary, outcome = '' } = req.body;
    if (!summary || !String(summary).trim()) {
      throw ApiError.badRequest('Communication summary is required');
    }

    doc.parentCommunications.push({
      communicatedAt: new Date(),
      channel: String(channel).toUpperCase(),
      contactedTo: String(contactedTo).trim(),
      phoneOrEmail: String(phoneOrEmail).trim(),
      summary: String(summary).trim(),
      outcome: String(outcome).trim(),
      communicatedBy: req.user.fullName || req.user.username,
      communicatedByUser: req.user._id,
      communicatedByRole: req.user.role,
    });
    doc.parentNotified = true;

    await doc.save();
    return sendSuccess(res, { record: doc }, 'Parent communication logged', 201);
  })
);

router.patch(
  '/:id/access',
  authorizeRoles(...SENIOR_DISCIPLINE_ROLES),
  asyncHandler(async (req, res) => {
    const doc = await DisciplineIncident.findById(req.params.id);
    if (!doc) throw ApiError.notFound('Discipline record not found');

    if (req.body.isSensitive !== undefined) doc.isSensitive = Boolean(req.body.isSensitive);
    if (req.body.confidentialityLevel && CONFIDENTIALITY_LEVELS.includes(req.body.confidentialityLevel)) {
      doc.confidentialityLevel = req.body.confidentialityLevel;
      if (['RESTRICTED', 'CONFIDENTIAL'].includes(req.body.confidentialityLevel)) {
        doc.isSensitive = true;
      }
    }
    if (Array.isArray(req.body.authorizedUsers)) {
      doc.authorizedUsers = req.body.authorizedUsers.filter((id) => mongoose.Types.ObjectId.isValid(id));
    }
    if (Array.isArray(req.body.authorizedRoles)) {
      doc.authorizedRoles = req.body.authorizedRoles.map((r) => String(r).trim().toUpperCase()).filter(Boolean);
    }

    await doc.save();

    AuditLog.create({
      user: req.user._id,
      userId: req.user._id,
      role: req.user.role,
      action: 'DISCIPLINE_SENSITIVITY_ACCESS_UPDATED',
      module: 'PERMISSIONS',
      recordReference: doc.incidentId,
      reason: `Updated sensitivity (${doc.confidentialityLevel}) and access list by ${req.user.fullName || req.user.username}`,
    }).catch(() => {});

    const populated = await DisciplineIncident.findById(doc._id)
      .populate('authorizedUsers', 'fullName username role')
      .lean();
    return sendSuccess(res, { record: populated }, 'Sensitive record access controls updated');
  })
);

module.exports = router;
