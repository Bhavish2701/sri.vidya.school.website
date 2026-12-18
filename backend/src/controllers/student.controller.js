const mongoose = require('mongoose');
const studentService = require('../services/student.service');
const { Student } = require('../models/student.model');
const { StudentDocument, DOC_STATUS_VALUES } = require('../models/studentDocument.model');
const SmsLog = require('../models/smsLog.model');
const { PtmRecord } = require('../models/ptmRecord.model');
const ApiError = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getStudents = asyncHandler(async (req, res) => {
  const result = await studentService.getStudents(req.query, req.user);
  sendSuccess(
    res,
    {
      students: result.records,
      pagination: result.pagination,
    },
    'Students retrieved successfully',
    200
  );
});

const getStudentById = asyncHandler(async (req, res) => {
  const student = await studentService.getStudentById(req.params.id, req.user);
  sendSuccess(res, { student }, 'Student details retrieved successfully', 200);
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
};
