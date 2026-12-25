const mongoose = require('mongoose');
const crypto = require('crypto');
const {
  CertificateRecord,
  CERTIFICATE_TYPES,
  CERTIFICATE_STATUSES,
} = require('../models/certificateRecord.model');
const {
  CertificatePermission,
  SIGNATORY_AUTHORITY_ROLES,
} = require('../models/certificatePermission.model');
const { Student } = require('../models/student.model');
const { StudentDocument } = require('../models/studentDocument.model');
const { User } = require('../models/user.model');
const { AuditLog } = require('../models/auditLog.model');
const ApiError = require('../utils/apiError');

const SIGNATORY_SET = new Set(SIGNATORY_AUTHORITY_ROLES);

const PREFIX_MAP = {
  BONAFIDE: 'SV-BNF',
  STUDY: 'SV-STD',
  MERIT: 'SV-MRT',
  CONDUCT: 'SV-CND',
  TRANSFER: 'SV-TC',
};

const ensureDefaultPermissions = async () => {
  const existing = await CertificatePermission.find().lean();
  if (existing.length >= CERTIFICATE_TYPES.length) return existing;

  const defaults = [
    {
      certificateType: 'BONAFIDE',
      allowedRoles: [...SIGNATORY_AUTHORITY_ROLES],
      requireHigherApprovalBeforeIssue: true,
      allowDirectGenerationBySubAdmin: false,
      notes: 'Requires Principal/Signatory approval or explicit Sub Admin issuance grant.',
    },
    {
      certificateType: 'STUDY',
      allowedRoles: [...SIGNATORY_AUTHORITY_ROLES],
      requireHigherApprovalBeforeIssue: true,
      allowDirectGenerationBySubAdmin: false,
      notes: 'Requires Principal/Signatory approval or explicit Sub Admin issuance grant.',
    },
    {
      certificateType: 'MERIT',
      allowedRoles: [...SIGNATORY_AUTHORITY_ROLES],
      requireHigherApprovalBeforeIssue: true,
      allowDirectGenerationBySubAdmin: false,
      notes: 'Merit citations authorized by Principal/Vice Principal or explicitly delegated staff.',
    },
    {
      certificateType: 'CONDUCT',
      allowedRoles: [...SIGNATORY_AUTHORITY_ROLES],
      requireHigherApprovalBeforeIssue: true,
      allowDirectGenerationBySubAdmin: false,
      notes: 'Character & Conduct certificate requires Senior Signatory clearance.',
    },
    {
      certificateType: 'TRANSFER',
      allowedRoles: [...SIGNATORY_AUTHORITY_ROLES],
      requireHigherApprovalBeforeIssue: true,
      allowDirectGenerationBySubAdmin: false,
      notes: 'Statutory Transfer Certificate is strictly restricted to Principal / Vice Principal / Super Admin.',
    },
  ];

  for (const d of defaults) {
    await CertificatePermission.updateOne(
      { certificateType: d.certificateType },
      { $setOnInsert: d },
      { upsert: true }
    );
  }
  return CertificatePermission.find().lean();
};

const checkIssuancePermission = async (user, certificateType) => {
  if (!user) return { allowed: false, reason: 'Authentication required' };
  const role = String(user.role || '').toUpperCase();
  if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(role)) {
    return { allowed: true, reason: 'Principal / Super Admin Authority' };
  }

  if (['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(role)) {
    if (user._id) {
      const { SubAdminPermission } = require('../models/subAdminPermission.model');
      const pbac = await SubAdminPermission.findOne({ user: user._id }).select('modulePermissions').lean();
      if (pbac?.modulePermissions?.certificates?.approve === false) {
        return {
          allowed: false,
          reason: 'Certificate issuance / approval is not delegated to this Sub Super Admin profile.',
        };
      }
    }
    return { allowed: true, reason: 'Delegated Senior Signatory Authority' };
  }

  // Statutory Transfer Certificates cannot be issued by non-signatory roles
  if (certificateType === 'TRANSFER') {
    return {
      allowed: false,
      reason: 'Statutory Transfer Certificate issuance is strictly restricted to Principal, Vice Principal, or Super Admin.',
    };
  }

  await ensureDefaultPermissions();
  const perm = await CertificatePermission.findOne({ certificateType }).lean();
  if (!perm) {
    return { allowed: false, reason: `No issuance permission policy found for ${certificateType}` };
  }

  const userExplicitlyGranted = (perm.authorizedUsers || []).some(
    (uid) => String(uid) === String(user._id)
  );
  const roleGranted =
    Boolean(perm.allowDirectGenerationBySubAdmin) &&
    (perm.allowedRoles || []).includes(String(user.role || '').toUpperCase());

  if (userExplicitlyGranted || roleGranted) {
    return { allowed: true, perm };
  }

  return {
    allowed: false,
    perm,
    reason: `Explicit issuance permission is required to generate/issue ${certificateType} certificates. Request must be approved by a Senior Signatory.`,
  };
};

const getPermissions = async () => {
  await ensureDefaultPermissions();
  const [policies, staffUsers] = await Promise.all([
    CertificatePermission.find()
      .populate('authorizedUsers', 'fullName username role email')
      .populate('updatedBy', 'fullName role')
      .sort({ certificateType: 1 })
      .lean(),
    User.find({
      role: { $in: ['OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER', 'VICE_PRINCIPAL', 'PRINCIPAL', 'SUPER_ADMIN'] },
      status: { $ne: 'INACTIVE' },
    })
      .select('fullName username role email')
      .sort({ role: 1, fullName: 1 })
      .lean(),
  ]);

  return {
    policies,
    staffUsers,
    signatoryRoles: SIGNATORY_AUTHORITY_ROLES,
  };
};

const updatePermission = async (certificateType, payload = {}, user) => {
  if (!SIGNATORY_SET.has(user?.role)) {
    throw ApiError.forbidden(
      'Only Principal, Vice Principal, Super Admin, or Platform Admin can modify certificate issuance permissions.',
      'ISSUANCE_PERMISSION_CONTROL_DENIED'
    );
  }

  const normType = String(certificateType || payload.certificateType || '').trim().toUpperCase();
  if (!CERTIFICATE_TYPES.includes(normType)) {
    throw ApiError.badRequest(`Invalid certificateType '${normType}'`);
  }

  await ensureDefaultPermissions();
  const perm = await CertificatePermission.findOne({ certificateType: normType });
  if (!perm) throw ApiError.notFound('Permission policy not found');

  if (normType === 'TRANSFER' && payload.allowDirectGenerationBySubAdmin) {
    throw ApiError.badRequest('Transfer Certificate issuance cannot be delegated away from Senior Signatory roles.');
  }

  if (Array.isArray(payload.allowedRoles)) {
    const merged = new Set([
      ...SIGNATORY_AUTHORITY_ROLES,
      ...payload.allowedRoles.map((r) => String(r).trim().toUpperCase()).filter(Boolean),
    ]);
    if (normType === 'TRANSFER') {
      perm.allowedRoles = [...SIGNATORY_AUTHORITY_ROLES];
    } else {
      perm.allowedRoles = Array.from(merged);
    }
  }

  if (Array.isArray(payload.authorizedUsers)) {
    perm.authorizedUsers = payload.authorizedUsers.filter((id) => mongoose.Types.ObjectId.isValid(id));
  }

  if (payload.requireHigherApprovalBeforeIssue !== undefined) {
    perm.requireHigherApprovalBeforeIssue = Boolean(payload.requireHigherApprovalBeforeIssue);
  }
  if (payload.allowDirectGenerationBySubAdmin !== undefined && normType !== 'TRANSFER') {
    perm.allowDirectGenerationBySubAdmin = Boolean(payload.allowDirectGenerationBySubAdmin);
  }
  if (payload.notes !== undefined) {
    perm.notes = String(payload.notes).trim();
  }

  perm.updatedBy = user._id;
  perm.updatedByName = user.fullName || user.username || 'Principal';
  await perm.save();

  AuditLog.create({
    user: user._id,
    userId: user._id,
    role: user.role,
    action: 'CERTIFICATE_PERMISSION_UPDATED',
    module: 'PERMISSIONS',
    recordReference: normType,
    reason: `Updated issuance permissions for ${normType} by ${perm.updatedByName}`,
  }).catch(() => {});

  return CertificatePermission.findById(perm._id)
    .populate('authorizedUsers', 'fullName username role email')
    .lean();
};

const getCertificates = async (query = {}) => {
  await ensureDefaultPermissions();
  const filter = {};
  if (query.certificateType && query.certificateType !== 'ALL') {
    filter.certificateType = String(query.certificateType).trim().toUpperCase();
  }
  if (query.status && query.status !== 'ALL') {
    filter.status = String(query.status).trim().toUpperCase();
  }
  if (query.academicYear && query.academicYear !== 'ALL') {
    filter.academicYear = String(query.academicYear).trim();
  }
  if (query.className && query.className !== 'ALL') {
    filter.class = String(query.className).replace(/^Class\s+/i, '').trim();
  }
  if (query.studentId && mongoose.Types.ObjectId.isValid(query.studentId)) {
    filter.student = query.studentId;
  }
  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim();
    filter.$or = [
      { requestId: { $regex: q, $options: 'i' } },
      { certificateNumber: { $regex: q, $options: 'i' } },
      { studentName: { $regex: q, $options: 'i' } },
      { admissionNo: { $regex: q, $options: 'i' } },
      { purpose: { $regex: q, $options: 'i' } },
      { meritTitle: { $regex: q, $options: 'i' } },
    ];
  }

  const [records, allSummaryDocs] = await Promise.all([
    CertificateRecord.find(filter)
      .populate('student', 'fullName admissionNo class section rollNo fatherName motherName dateOfBirth academicYear')
      .populate('requestedBy approvedBy issuedBy', 'fullName role')
      .sort({ createdAt: -1 })
      .lean(),
    CertificateRecord.find().select('certificateType status').lean(),
  ]);

  const stats = {
    total: allSummaryDocs.length,
    pendingApproval: allSummaryDocs.filter((d) => d.status === 'PENDING_APPROVAL').length,
    approved: allSummaryDocs.filter((d) => d.status === 'APPROVED').length,
    issued: allSummaryDocs.filter((d) => d.status === 'ISSUED').length,
    revoked: allSummaryDocs.filter((d) => d.status === 'REVOKED').length,
    meritIssued: allSummaryDocs.filter((d) => d.certificateType === 'MERIT' && d.status === 'ISSUED').length,
  };

  return { records, stats };
};

const createCertificateRequest = async (payload = {}, user) => {
  const {
    studentId,
    admissionNo,
    certificateType,
    academicYear,
    purpose = '',
    meritTitle = '',
    meritCategory = '',
    achievementDate = '',
    conductRemarks = 'Good & Satisfactory',
    remarks = '',
    issueImmediately = false,
  } = payload;

  const normType = String(certificateType || '').trim().toUpperCase();
  if (!CERTIFICATE_TYPES.includes(normType)) {
    throw ApiError.badRequest(`certificateType must be one of: ${CERTIFICATE_TYPES.join(', ')}`);
  }

  let student = null;
  if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
    student = await Student.findById(studentId).lean();
  } else if (admissionNo || studentId) {
    const adm = String(admissionNo || studentId).trim().toUpperCase();
    student = await Student.findOne({ admissionNo: adm }).lean();
  }
  if (!student) {
    throw ApiError.notFound('Target student not found in register');
  }

  if (issueImmediately) {
    const permCheck = await checkIssuancePermission(user, normType);
    if (!permCheck.allowed) {
      throw ApiError.forbidden(permCheck.reason, 'ISSUANCE_PERMISSION_REQUIRED');
    }
  }

  const year = new Date().getFullYear();
  const requestId = `CERT-REQ-${year}-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;

  const doc = await CertificateRecord.create({
    requestId,
    certificateType: normType,
    student: student._id,
    admissionNo: student.admissionNo,
    studentName: student.fullName,
    class: student.class,
    section: student.section || 'A',
    academicYear: academicYear || student.academicYear || '2026-2027',
    purpose: String(purpose || '').trim() || (normType === 'MERIT' ? meritTitle : `${normType} Certificate`),
    meritTitle: String(meritTitle || '').trim(),
    meritCategory: String(meritCategory || '').trim(),
    achievementDate: String(achievementDate || '').trim(),
    conductRemarks: String(conductRemarks || 'Good & Satisfactory').trim(),
    status: 'PENDING_APPROVAL',
    requestedBy: user?._id,
    requestedByName: user?.fullName || user?.username || 'Office Desk',
    requestedByRole: user?.role || 'OFFICE',
    remarks: String(remarks || '').trim(),
  });

  if (issueImmediately) {
    return issueCertificate(doc._id, payload, user);
  }

  const populated = await CertificateRecord.findById(doc._id)
    .populate('student', 'fullName admissionNo class section rollNo fatherName motherName dateOfBirth')
    .lean();

  return {
    record: populated,
    message: `${normType} certificate request ${requestId} logged cleanly.`,
  };
};

const reviewCertificateRequest = async (id, { decision, remarks = '' } = {}, user) => {
  if (!SIGNATORY_SET.has(user?.role)) {
    throw ApiError.forbidden(
      'Senior Signatory authority (Principal, Vice Principal, or Super Admin) is required to approve or reject certificate requests.',
      'ISSUANCE_PERMISSION_REQUIRED'
    );
  }

  const query = mongoose.Types.ObjectId.isValid(id)
    ? { $or: [{ _id: id }, { requestId: String(id).toUpperCase() }] }
    : { requestId: String(id).toUpperCase() };
  const rec = await CertificateRecord.findOne(query);
  if (!rec) throw ApiError.notFound('Certificate request not found');
  if (rec.status === 'ISSUED' || rec.status === 'REVOKED') {
    throw ApiError.badRequest(`Certificate ${rec.requestId} is already ${rec.status}`);
  }

  const normDecision = String(decision || '').trim().toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(normDecision)) {
    throw ApiError.badRequest('Decision must be APPROVED or REJECTED');
  }

  rec.status = normDecision;
  rec.approvedBy = user._id;
  rec.approvedByName = user.fullName || user.username || 'Principal';
  rec.approvedAt = new Date();
  if (remarks) rec.remarks = String(remarks).trim();
  await rec.save();

  const populated = await CertificateRecord.findById(rec._id)
    .populate('student', 'fullName admissionNo class section rollNo fatherName motherName dateOfBirth user parentUser')
    .lean();

  try {
    const { dispatchCertificateStatusUpdated } = require('./notificationDispatcher.service');
    await dispatchCertificateStatusUpdated({
      certificate: populated,
      student: populated?.student || null,
      actorName: user.fullName || user.username || 'School Administration',
    });
  } catch (_) {}

  return {
    record: populated,
    message: `Certificate request ${rec.requestId} ${normDecision.toLowerCase()}.`,
  };
};

const issueCertificate = async (id, payload = {}, user) => {
  const query = mongoose.Types.ObjectId.isValid(id)
    ? { $or: [{ _id: id }, { requestId: String(id).toUpperCase() }] }
    : { requestId: String(id).toUpperCase() };
  const rec = await CertificateRecord.findOne(query);
  if (!rec) throw ApiError.notFound('Certificate record not found');
  if (rec.status === 'REJECTED' || rec.status === 'REVOKED') {
    throw ApiError.badRequest(`Cannot issue a ${rec.status} certificate`);
  }
  if (rec.status === 'ISSUED' && rec.certificateNumber) {
    const existingPop = await CertificateRecord.findById(rec._id)
      .populate('student', 'fullName admissionNo class section rollNo fatherName motherName dateOfBirth')
      .lean();
    return { record: existingPop, message: `Certificate ${rec.certificateNumber} already issued.` };
  }

  const permCheck = await checkIssuancePermission(user, rec.certificateType);
  if (!permCheck.allowed) {
    throw ApiError.forbidden(permCheck.reason, 'ISSUANCE_PERMISSION_REQUIRED');
  }

  const perm = permCheck.perm;
  if (
    !SIGNATORY_SET.has(user.role) &&
    perm?.requireHigherApprovalBeforeIssue &&
    rec.status !== 'APPROVED'
  ) {
    // Allow if explicit user grant or explicit role delegation + no pending gate, OR require APPROVED first
    const userExplicit = (perm.authorizedUsers || []).some((u) => String(u) === String(user._id));
    if (!userExplicit && !(perm.allowDirectGenerationBySubAdmin && (perm.allowedRoles || []).includes(user.role))) {
      throw ApiError.forbidden(
        'Principal or Senior Signatory approval is required before generating this certificate.',
        'HIGHER_APPROVAL_REQUIRED'
      );
    }
  }

  const year = new Date().getFullYear();
  const prefix = PREFIX_MAP[rec.certificateType] || 'SV-CERT';
  const serial = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const certificateNumber =
    (payload.certificateNumber && String(payload.certificateNumber).trim().toUpperCase()) ||
    `${prefix}-${year}-${serial}`;

  const signatureSeed = `${certificateNumber}:${rec.admissionNo}:${Date.now()}`;
  const digitalSignatureHash =
    'SV-SIG-' + crypto.createHash('sha256').update(signatureSeed).digest('hex').slice(0, 12).toUpperCase();

  if (payload.conductRemarks) rec.conductRemarks = String(payload.conductRemarks).trim();
  if (payload.meritTitle) rec.meritTitle = String(payload.meritTitle).trim();
  if (payload.purpose) rec.purpose = String(payload.purpose).trim();

  rec.certificateNumber = certificateNumber;
  rec.status = 'ISSUED';
  if (!rec.approvedBy && SIGNATORY_SET.has(user.role)) {
    rec.approvedBy = user._id;
    rec.approvedByName = user.fullName || user.username || 'Principal';
    rec.approvedAt = new Date();
  }
  rec.issuedBy = user._id;
  rec.issuedByName = user.fullName || user.username || 'Issuing Officer';
  rec.issuedByRole = user.role;
  rec.issuedAt = new Date();
  rec.digitalSignatureHash = digitalSignatureHash;
  await rec.save();

  // Mirror verified certificate into StudentDocument locker so Student/Parent portals receive it
  await StudentDocument.create({
    student: rec.student,
    admissionNo: rec.admissionNo,
    studentName: rec.studentName,
    class: rec.class,
    section: rec.section,
    academicYear: rec.academicYear,
    category: 'School Certificates',
    docType: `${rec.certificateType} Certificate`,
    title:
      rec.certificateType === 'MERIT' && rec.meritTitle
        ? `Merit Certificate — ${rec.meritTitle}`
        : `${rec.certificateType} Certificate (${certificateNumber})`,
    docNumber: certificateNumber,
    fileName: `${certificateNumber}.pdf`,
    docSource: 'System Generated Certificate',
    uploadedBy: rec.issuedByName,
    uploadedByUser: user._id,
    status: 'Verified',
    verifiedBy: rec.approvedByName || rec.issuedByName,
    verifiedByUser: rec.approvedBy || user._id,
    verificationDate: new Date(),
    notes: `Generated with digital hash ${digitalSignatureHash}`,
  }).catch(() => {});

  AuditLog.create({
    user: user._id,
    userId: user._id,
    role: user.role,
    action: `CERTIFICATE_ISSUED_${rec.certificateType}`,
    module: 'STUDENTS',
    recordReference: certificateNumber,
    reason: `Issued ${rec.certificateType} Certificate ${certificateNumber} for ${rec.studentName} (${rec.admissionNo})`,
  }).catch(() => {});

  const populated = await CertificateRecord.findById(rec._id)
    .populate('student', 'fullName admissionNo class section rollNo fatherName motherName dateOfBirth user parentUser')
    .populate('requestedBy approvedBy issuedBy', 'fullName role')
    .lean();

  try {
    const { dispatchCertificateStatusUpdated } = require('./notificationDispatcher.service');
    await dispatchCertificateStatusUpdated({
      certificate: populated,
      student: populated?.student || null,
      actorName: rec.issuedByName || user.fullName || 'Principal Office',
    });
  } catch (_) {}

  return {
    record: populated,
    certificateNumber,
    message: `Certificate ${certificateNumber} generated and issued successfully.`,
  };
};

const revokeCertificate = async (id, { reason = '' } = {}, user) => {
  if (!SIGNATORY_SET.has(user?.role)) {
    throw ApiError.forbidden(
      'Only Principal, Vice Principal, Super Admin, or Platform Admin can revoke an issued certificate.',
      'ISSUANCE_PERMISSION_REQUIRED'
    );
  }
  if (!String(reason || '').trim()) {
    throw ApiError.badRequest('Revocation reason is required');
  }

  const query = mongoose.Types.ObjectId.isValid(id)
    ? { $or: [{ _id: id }, { requestId: String(id).toUpperCase() }, { certificateNumber: String(id).toUpperCase() }] }
    : { $or: [{ requestId: String(id).toUpperCase() }, { certificateNumber: String(id).toUpperCase() }] };

  const rec = await CertificateRecord.findOne(query);
  if (!rec) throw ApiError.notFound('Certificate record not found');

  rec.status = 'REVOKED';
  rec.revokedReason = String(reason).trim();
  rec.revokedBy = user.fullName || user.username || 'Principal';
  rec.revokedAt = new Date();
  await rec.save();

  AuditLog.create({
    user: user._id,
    userId: user._id,
    role: user.role,
    action: 'CERTIFICATE_REVOKED',
    module: 'STUDENTS',
    recordReference: rec.certificateNumber || rec.requestId,
    reason: `Revoked ${rec.certificateNumber || rec.requestId}: ${rec.revokedReason}`,
  }).catch(() => {});

  const populatedRevoked = await CertificateRecord.findById(rec._id)
    .populate('student', 'fullName admissionNo class section user parentUser')
    .lean();

  try {
    const { dispatchCertificateStatusUpdated } = require('./notificationDispatcher.service');
    await dispatchCertificateStatusUpdated({
      certificate: populatedRevoked || rec,
      student: populatedRevoked?.student || null,
      actorName: rec.revokedBy,
    });
  } catch (_) {}

  return { record: populatedRevoked || rec, message: `Certificate ${rec.certificateNumber || rec.requestId} revoked.` };
};

module.exports = {
  ensureDefaultPermissions,
  checkIssuancePermission,
  getPermissions,
  updatePermission,
  getCertificates,
  createCertificateRequest,
  reviewCertificateRequest,
  issueCertificate,
  revokeCertificate,
};
