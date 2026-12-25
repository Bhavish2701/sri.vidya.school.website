const mongoose = require('mongoose');
const studentService = require('../services/student.service');
const { Student } = require('../models/student.model');
const { StudentDocument, DOC_STATUS_VALUES } = require('../models/studentDocument.model');
const SmsLog = require('../models/smsLog.model');
const { PtmRecord } = require('../models/ptmRecord.model');
const { AuditLog } = require('../models/auditLog.model');
const ApiError = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

function maskPhoneDigits(val) {
  const s = String(val || '').trim();
  if (!s || s.length < 4) return s ? '****' : '';
  return `${'*'.repeat(Math.max(4, s.length - 4))}${s.slice(-4)}`;
}

function protectStudentPiiIfScoped(studentObj, req) {
  const eff = req?.effectivePermissions;
  if (!eff || eff.hierarchyTier !== 'SUB_ADMIN') return studentObj;
  const canEditStudents = Boolean(eff.modules?.students?.edit);
  if (canEditStudents && eff.recordScope === 'ALL_RECORDS') return studentObj;

  const copy = typeof studentObj.toObject === 'function' ? studentObj.toObject() : { ...studentObj };
  if (copy.parentPhone) copy.parentPhone = maskPhoneDigits(copy.parentPhone);
  if (copy.phone) copy.phone = maskPhoneDigits(copy.phone);
  if (copy.parentEmail) copy.parentEmail = '***@protected';
  if (copy.address) copy.address = 'Protected (Restricted PII)';
  if (copy.guardianDetails && typeof copy.guardianDetails === 'object') {
    copy.guardianDetails = {
      ...copy.guardianDetails,
      phone: copy.guardianDetails.phone ? maskPhoneDigits(copy.guardianDetails.phone) : '',
      email: copy.guardianDetails.email ? '***@protected' : '',
      address: copy.guardianDetails.address ? 'Protected (Restricted PII)' : '',
    };
  }
  return copy;
}

const getStudents = asyncHandler(async (req, res) => {
  const result = await studentService.getStudents(req.query, req.user, req.effectivePermissions);
  const protectedRecords = Array.isArray(result.records)
    ? result.records.map((r) => protectStudentPiiIfScoped(r, req))
    : result.records;
  sendSuccess(
    res,
    {
      students: protectedRecords,
      pagination: result.pagination,
    },
    'Students retrieved successfully',
    200
  );
});

const getStudentById = asyncHandler(async (req, res) => {
  const student = await studentService.getStudentById(req.params.id, req.user);
  const eff = req?.effectivePermissions;
  if (eff && eff.hierarchyTier === 'SUB_ADMIN') {
    if (eff.recordScope === 'ASSIGNED_CLASSES') {
      const assigned = (eff.assignedClasses && eff.assignedClasses.length > 0)
        ? eff.assignedClasses
        : req.user?.assignedClasses || [];
      const matches = assigned.some(
        (a) =>
          String(a.class || '').replace(/^class\s+/i, '').toLowerCase() ===
            String(student.class || '').replace(/^class\s+/i, '').toLowerCase() &&
          (!a.section || String(a.section).toUpperCase() === String(student.section || 'A').toUpperCase())
      );
      if (!matches) {
        throw ApiError.forbidden(
          `Record scope restriction (ASSIGNED_CLASSES): Class ${student.class}-${student.section || 'A'} is outside your assigned classes.`
        );
      }
    } else if (eff.recordScope === 'OWN_RECORDS') {
      if (!student.createdBy || String(student.createdBy) !== String(req.user._id)) {
        throw ApiError.forbidden(
          'Record scope restriction (OWN_RECORDS): You can only view student records you created.'
        );
      }
    }
  }
  sendSuccess(res, { student: protectStudentPiiIfScoped(student, req) }, 'Student details retrieved successfully', 200);
});

const createStudent = asyncHandler(async (req, res) => {
  const student = await studentService.createStudent(req.body, req.user);
  sendSuccess(res, { student }, 'Student registered successfully', 201);
});

const updateStudent = asyncHandler(async (req, res) => {
  const student = await studentService.updateStudent(req.params.id, req.body, req.user);
  sendSuccess(res, { student }, 'Student updated successfully', 200);
});

const deleteStudent = asyncHandler(async (req, res) => {
  const result = await studentService.deleteStudent(req.params.id, req.user);
  sendSuccess(res, result, 'Student deleted successfully', 200);
});

const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await studentService.getStudentDashboardStats(req.user);
  sendSuccess(res, { stats }, 'Student dashboard statistics retrieved successfully', 200);
});

const resolvePublicFileUrl = (fileUrl, req) => {
  if (!fileUrl) return '';
  const trimmed = String(fileUrl).trim();
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  const baseUrl = (process.env.PUBLIC_BASE_URL || process.env.APP_URL || (req && req.get && req.get('host') ? `${req.protocol}://${req.get('host')}` : '')).replace(/\/$/, '');
  if (!baseUrl) return trimmed;
  return `${baseUrl}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
};

const formatStudentDocForClient = (doc, req) => {
  if (!doc) return doc;
  const out = { ...doc };
  if (out.fileUrl) {
    out.fileUrl = resolvePublicFileUrl(out.fileUrl, req);
  }
  if (Array.isArray(out.versions)) {
    out.versions = out.versions.map((v) => ({
      ...v,
      fileUrl: v.fileUrl ? resolvePublicFileUrl(v.fileUrl, req) : '',
    }));
  }
  return out;
};

const getAllStudentDocuments = asyncHandler(async (req, res) => {
  const { studentId, admissionNo, status, category, search, limit = 500 } = req.query;
  const filter = {};
  if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
    filter.student = studentId;
  }
  if (admissionNo) {
    filter.admissionNo = String(admissionNo).trim().toUpperCase();
  }
  if (status) {
    filter.status = status;
  }
  if (category) {
    filter.category = category;
  }
  if (search) {
    const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { studentName: rx },
      { admissionNo: rx },
      { title: rx },
      { docType: rx },
      { docNumber: rx },
    ];
  }

  const maxLimit = Math.min(Math.max(parseInt(limit, 10) || 500, 1), 2000);
  const rawDocuments = await StudentDocument.find(filter)
    .populate('student', 'admissionNo fullName class section rollNo status')
    .sort({ updatedAt: -1, createdAt: -1 })
    .limit(maxLimit)
    .lean();

  const documents = rawDocuments.map((d) => formatStudentDocForClient(d, req));
  sendSuccess(res, { documents, total: documents.length }, 'Student documents retrieved successfully', 200);
});

const getStudentDocumentsByStudent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let student = null;
  if (mongoose.Types.ObjectId.isValid(id)) {
    student = await Student.findById(id).lean();
  }
  if (!student) {
    student = await Student.findOne({ admissionNo: String(id).trim().toUpperCase() }).lean();
  }
  if (!student) {
    throw ApiError.notFound(`Student '${id}' not found`);
  }

  const userRole = String(req.user?.role || '').toUpperCase();
  if (userRole === 'STUDENT') {
    const isSelf =
      (student.user && String(student.user) === String(req.user._id)) ||
      (req.user.studentProfile?.admissionNo &&
        String(student.admissionNo).toUpperCase() ===
          String(req.user.studentProfile.admissionNo).toUpperCase());
    if (!isSelf) {
      throw ApiError.forbidden('Students may only access their own protected documents.');
    }
  } else if (userRole === 'PARENT') {
    const linkedIds = (req.user.children || []).map(String);
    const isParent =
      (student.parentUser && String(student.parentUser) === String(req.user._id)) ||
      linkedIds.includes(String(student._id)) ||
      (student.user && linkedIds.includes(String(student.user)));
    if (!isParent) {
      throw ApiError.forbidden('Parents may only access protected documents for their linked children.');
    }
  } else if (userRole === 'TEACHER') {
    const assigned = req.user.assignedClasses || [];
    const matches = assigned.some(
      (a) =>
        String(a.class || '').replace(/^class\s+/i, '').toLowerCase() ===
          String(student.class || '').replace(/^class\s+/i, '').toLowerCase() &&
        (!a.section || String(a.section).toUpperCase() === String(student.section || 'A').toUpperCase())
    );
    if (!matches) {
      throw ApiError.forbidden('Teachers may only view documents for their allocated classes.');
    }
  } else if (req.effectivePermissions?.hierarchyTier === 'SUB_ADMIN' && req.effectivePermissions.recordScope === 'ASSIGNED_CLASSES') {
    const assigned = req.effectivePermissions.assignedClasses || req.user.assignedClasses || [];
    const matches = assigned.some(
      (a) =>
        String(a.class || '').replace(/^class\s+/i, '').toLowerCase() ===
          String(student.class || '').replace(/^class\s+/i, '').toLowerCase() &&
        (!a.section || String(a.section).toUpperCase() === String(student.section || 'A').toUpperCase())
    );
    if (!matches) {
      throw ApiError.forbidden('Document access restricted to assigned classes.');
    }
  }

  const rawDocuments = await StudentDocument.find({ student: student._id })
    .populate('student', 'admissionNo fullName class section rollNo status')
    .sort({ createdAt: -1 })
    .lean();

  const documents = rawDocuments.map((d) => formatStudentDocForClient(d, req));
  sendSuccess(res, { documents, student }, 'Student documents retrieved successfully', 200);
});

const uploadStudentDocument = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let student = null;
  if (mongoose.Types.ObjectId.isValid(id)) {
    student = await Student.findById(id);
  }
  if (!student) {
    student = await Student.findOne({ admissionNo: String(id).trim().toUpperCase() });
  }
  if (!student) {
    throw ApiError.notFound(`Student '${id}' not found`);
  }

  const {
    category = 'Identification',
    docType,
    title,
    docNumber = '',
    fileName = '',
    fileSize = '',
    mimeType = 'application/pdf',
    fileUrl = '',
    docSource = 'Uploaded Online',
    notes = '',
    status = 'Pending Verification',
  } = req.body || {};

  if (!docType && !title) {
    throw ApiError.badRequest('Document type or title is required');
  }

  const ALLOWED_MIME_TYPES = new Set([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
  ]);
  const cleanMime = String(mimeType || 'application/pdf').toLowerCase().trim();
  if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
    throw ApiError.badRequest('Unsupported document MIME type. Allowed: PDF, PNG, JPG, WebP.');
  }
  if (fileName) {
    const extMatch = String(fileName).toLowerCase().match(/\.[a-z0-9]+$/);
    if (extMatch && !['.pdf', '.png', '.jpg', '.jpeg', '.webp'].includes(extMatch[0])) {
      throw ApiError.badRequest('Unsupported file extension. Allowed: .pdf, .png, .jpg, .jpeg, .webp');
    }
  }
  if (fileUrl && String(fileUrl).length > 3200000) {
    throw ApiError.badRequest('Document payload exceeds maximum permitted size (2 MB).');
  }

  const actorName = (req.user && (req.user.fullName || req.user.username)) || 'Office Staff';
  const safeStatus = DOC_STATUS_VALUES.includes(status) ? status : 'Pending Verification';

  const doc = await StudentDocument.create({
    student: student._id,
    admissionNo: student.admissionNo,
    studentName: student.fullName,
    class: student.class,
    section: student.section,
    category,
    docType: docType || title,
    title: title || docType,
    docNumber,
    fileName: fileName || `${(student.fullName || 'student').replace(/[^a-zA-Z0-9]/g, '_')}_${(docType || title || 'doc').replace(/\s+/g, '_')}.pdf`,
    fileSize,
    mimeType,
    fileUrl,
    docSource,
    uploadedBy: actorName,
    uploadedByUser: req.user ? req.user._id : undefined,
    status: safeStatus,
    verifiedBy: safeStatus === 'Verified' ? actorName : 'Awaiting Review',
    verifiedByUser: safeStatus === 'Verified' && req.user ? req.user._id : undefined,
    verificationDate: safeStatus === 'Verified' ? new Date() : undefined,
    notes: notes || 'Document uploaded and linked to student profile.',
    versions: [
      {
        version: 'v1.0',
        fileName: fileName || `${(docType || title || 'document').replace(/\s+/g, '_')}.pdf`,
        fileSize,
        fileUrl,
        docSource,
        uploadedBy: actorName,
        uploadedAt: new Date(),
        status: safeStatus,
        actionBy: safeStatus === 'Verified' ? actorName : 'Awaiting Review',
        actionReason: notes || 'Initial upload',
        actionDate: new Date(),
      },
    ],
  });

  const populated = await StudentDocument.findById(doc._id)
    .populate('student', 'admissionNo fullName class section rollNo status')
    .lean();

  sendSuccess(res, { document: formatStudentDocForClient(populated, req) }, 'Student document uploaded successfully', 201);
});

const updateDocumentStatus = asyncHandler(async (req, res) => {
  const { docId } = req.params;
  const { status, remarks, reason, rejectionReason, verifiedBy, fileName, fileUrl, fileSize } = req.body || {};

  const actorName = verifiedBy || (req.user && (req.user.fullName || req.user.username)) || 'Principal';
  const nextStatus = DOC_STATUS_VALUES.includes(status) ? status : 'Verified';
  const now = new Date();

  let updatedDoc = null;
  if (mongoose.Types.ObjectId.isValid(docId)) {
    const existing = await StudentDocument.findById(docId);
    if (!existing) {
      throw ApiError.notFound(`Student document '${docId}' not found`);
    }

    existing.status = nextStatus;
    existing.verifiedBy = actorName;
    existing.verifiedByUser = req.user ? req.user._id : existing.verifiedByUser;
    existing.verificationDate = now;
    if (nextStatus === 'Rejected or Invalid') {
      existing.rejectionReason = rejectionReason || reason || remarks || 'Document rejected during review.';
    } else if (nextStatus === 'Verified') {
      existing.rejectionReason = null;
    }
    if (remarks || reason) {
      existing.notes = remarks || reason;
    }
    if (fileName) existing.fileName = fileName;
    if (fileUrl) existing.fileUrl = fileUrl;
    if (fileSize) existing.fileSize = fileSize;

    existing.versions = existing.versions || [];
    existing.versions.push({
      version: `v${existing.versions.length + 1}.0`,
      fileName: fileName || existing.fileName,
      fileSize: fileSize || existing.fileSize,
      fileUrl: fileUrl || existing.fileUrl,
      docSource: existing.docSource,
      uploadedBy: existing.uploadedBy,
      uploadedAt: existing.createdAt || now,
      status: nextStatus,
      actionBy: actorName,
      actionReason: remarks || reason || rejectionReason || `Status updated to ${nextStatus}`,
      actionDate: now,
    });

    await existing.save();
    updatedDoc = await StudentDocument.findById(existing._id)
      .populate('student', 'admissionNo fullName class section rollNo status')
      .lean();
  }

  try {
    const { AuditLog } = require('../models/auditLog.model');
    await AuditLog.create({
      user: actorName,
      userId: req.user ? req.user._id : undefined,
      role: (req.user && req.user.role) || 'PRINCIPAL',
      action: 'STUDENT_DOCUMENT_' + nextStatus.toUpperCase().replace(/[^A-Z0-9]/g, '_'),
      module: 'STUDENTS',
      recordReference: String(docId),
      reason: `Document ${docId} status updated to "${nextStatus}" by ${actorName}. Notes: ${remarks || reason || 'Statutory verification authorized'}`,
      result: 'SUCCESS',
      ipAddress: req.ip || (req.connection && req.connection.remoteAddress) || '127.0.0.1',
    });
  } catch (err) {
    console.warn('[AuditLog Warning] Could not record document status audit log:', err.message);
  }

  sendSuccess(
    res,
    {
      document: formatStudentDocForClient(updatedDoc, req),
      docId,
      status: nextStatus,
      verifiedBy: actorName,
      verificationDate: now.toISOString(),
      remarks: remarks || reason || 'Statutory institutional authorization recorded.',
    },
    `Document ${docId} marked as ${nextStatus} successfully`,
    200
  );
});

const deleteStudentDocument = asyncHandler(async (req, res) => {
  const { docId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(docId)) {
    throw ApiError.badRequest(`Invalid document ID format: '${docId}'`);
  }
  const deleted = await StudentDocument.findByIdAndDelete(docId);
  if (!deleted) {
    throw ApiError.notFound(`Student document '${docId}' not found`);
  }
  AuditLog.create({
    user: req.user?.fullName || req.user?.username || 'Staff',
    userId: req.user?._id,
    role: req.user?.role || 'OFFICE',
    action: 'STUDENT_DOCUMENT_DELETED',
    module: 'STUDENTS',
    recordReference: `${deleted.admissionNo || docId} (${deleted.docType || deleted.title || 'Document'})`,
    reason: 'Protected student document permanently deleted by authorised administrator',
    result: 'SUCCESS',
  }).catch(() => {});
  sendSuccess(res, { docId, deleted: true }, 'Student document deleted successfully', 200);
});

const getStudentCommunication = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let student = null;
  if (mongoose.Types.ObjectId.isValid(id)) student = await Student.findById(id).lean();
  if (!student) student = await Student.findOne({ admissionNo: String(id).trim().toUpperCase() }).lean();
  if (!student) throw ApiError.notFound(`Student '${id}' not found`);

  const [dispatches, ptmRecords] = await Promise.all([
    SmsLog.find({
      $or: [
        { student: student._id },
        ...(student.admissionNo ? [{ admissionNo: student.admissionNo }] : []),
      ],
    }).sort({ createdAt: -1 }).lean(),
    PtmRecord.find({ student: student._id }).sort({ date: -1, createdAt: -1 }).lean(),
  ]);

  const smsGatewayConfigured = Boolean(
    process.env.SMS_GATEWAY_API_KEY ||
    process.env.SMS_API_KEY ||
    process.env.TWILIO_ACCOUNT_SID ||
    process.env.MSG91_AUTH_KEY
  );

  sendSuccess(
    res,
    { smsGatewayConfigured, dispatches, ptmRecords },
    'Student communication logs retrieved successfully',
    200
  );
});

const createStudentPtm = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let student = null;
  if (mongoose.Types.ObjectId.isValid(id)) student = await Student.findById(id).lean();
  if (!student) student = await Student.findOne({ admissionNo: String(id).trim().toUpperCase() }).lean();
  if (!student) throw ApiError.notFound(`Student '${id}' not found`);

  const {
    meetingTitle,
    date,
    guardianName,
    teacherName,
    teacherId,
    focusNotes = '',
    guardianFeedback = '',
    attendanceStatus = 'Attended',
    academicYear,
  } = req.body || {};

  if (!meetingTitle || !String(meetingTitle).trim()) {
    throw ApiError.badRequest('Meeting title is required');
  }

  const ptm = await PtmRecord.create({
    schoolId: student.schoolId || process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
    student: student._id,
    admissionNo: student.admissionNo,
    academicYear: academicYear || student.academicYear || '2026-2027',
    teacherId: teacherId || undefined,
    teacherName: (teacherName && String(teacherName).trim()) || (req.user && req.user.fullName) || 'Class Teacher',
    meetingTitle: String(meetingTitle).trim(),
    date: date ? new Date(date) : new Date(),
    guardianName: (guardianName && String(guardianName).trim()) || student.parentName || 'Parent / Guardian',
    focusNotes: String(focusNotes || '').trim(),
    guardianFeedback: String(guardianFeedback || '').trim(),
    attendanceStatus,
    recordedBy: req.user ? req.user._id : undefined,
  });

  sendSuccess(res, { ptm }, 'PTM record logged successfully', 201);
});

const getNextAdmissionNumber = asyncHandler(async (req, res) => {
  const result = await studentService.getNextAdmissionNumber(req.query.schoolId);
  sendSuccess(res, result, 'Next admission number retrieved successfully', 200);
});

const checkAdmissionNumber = asyncHandler(async (req, res) => {
  const result = await studentService.checkAdmissionNumberAvailability(
    req.query.admissionNo,
    req.query.excludeStudentId
  );
  sendSuccess(res, result, 'Admission number availability checked', 200);
});

const updateAdmissionNumber = asyncHandler(async (req, res) => {
  const student = await studentService.updateAdmissionNumber(req.params.id, req.body, req.user);
  sendSuccess(res, { student }, 'Admission number updated successfully', 200);
});

const allocateClassAndSection = asyncHandler(async (req, res) => {
  const result = await studentService.allocateClassAndSection(req.body, req.user);
  sendSuccess(
    res,
    result,
    `Allocated ${result.updatedCount} student(s) to Class ${result.targetClass}-${result.targetSection}`,
    200
  );
});

const updateStudentStatus = asyncHandler(async (req, res) => {
  const student = await studentService.updateStudentStatus(req.params.id, req.body, req.user);
  sendSuccess(res, { student }, `Student status updated to ${student.status}`, 200);
});

module.exports = {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  getDashboardStats,
  getAllStudentDocuments,
  getStudentDocumentsByStudent,
  uploadStudentDocument,
  updateDocumentStatus,
  deleteStudentDocument,
  getStudentCommunication,
  createStudentPtm,
  getNextAdmissionNumber,
  checkAdmissionNumber,
  updateAdmissionNumber,
  allocateClassAndSection,
  updateStudentStatus,
};
