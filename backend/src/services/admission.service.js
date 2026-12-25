const mongoose = require('mongoose');
const crypto = require('crypto');
const { Admission } = require('../models/admission.model');
const Counter = require('../models/counter.model');
const { Student } = require('../models/student.model');
const { User } = require('../models/user.model');
const Fee = require('../models/fee.model');
const { Notification } = require('../models/notification.model');
const { Teacher } = require('../models/teacher.model');
const ApiError = require('../utils/apiError');

const generateApplicationNumber = async (
  year = new Date().getFullYear().toString(),
  schoolId = process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001'
) => {
  const prefix = `SV${year}`;
  const counterKey = `admission:${schoolId}:${year}`;

  const getSeedFloor = async () => {
    const regex = new RegExp(`^${prefix}\\d+$`);
    const last = await Admission.findOne({ schoolId, applicationNumber: regex })
      .sort({ applicationNumber: -1 })
      .select('applicationNumber')
      .lean();
    if (!last || !last.applicationNumber) return 0;
    const numPart = parseInt(last.applicationNumber.slice(prefix.length), 10);
    return Number.isNaN(numPart) ? 0 : numPart;
  };

  let nextSeq = await Counter.getNextSequence(counterKey, getSeedFloor);
  let candidate = `${prefix}${String(nextSeq).padStart(5, '0')}`;
  while (await Admission.exists({ applicationNumber: candidate })) {
    nextSeq = await Counter.getNextSequence(counterKey, getSeedFloor);
    candidate = `${prefix}${String(nextSeq).padStart(5, '0')}`;
  }
  return candidate;
};

const submitApplication = async (applicationData) => {
  const {
    studentName,
    dob,
    gender,
    applyingClass,
    academicYear = '2025-2026',
    parentName,
    parentRelationship = '',
    declarationAccepted = false,
    phone,
    email,
    prevSchool,
    address,
    bloodGroup,
    quotaCategory = 'GENERAL',
    documents = [],
  } = applicationData;

  const schoolId = (applicationData.schoolId || process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001')
    .toString()
    .trim()
    .toUpperCase();
  const appYear = academicYear.split('-')[0] || String(new Date().getFullYear());
  const applicationNumber = await generateApplicationNumber(appYear, schoolId);

  const application = await Admission.create({
    schoolId,
    applicationNumber,
    studentName,
    dob: new Date(dob),
    gender,
    applyingClass,
    academicYear,
    parentName,
    parentRelationship: parentRelationship ? String(parentRelationship).trim() : '',
    declarationAccepted: Boolean(declarationAccepted),
    phone: phone.trim(),
    email: email ? email.toLowerCase().trim() : '',
    prevSchool: prevSchool || '',
    address: address || '',
    bloodGroup: bloodGroup || '',
    status: 'SUBMITTED',
    reviewerRemarks: 'After filling this form, please visit the school and contact the Principal or Vice Principal for the confirmation of your admission.',
    documents: documents || [],
    admissionSource: applicationData.admissionSource || 'ONLINE',
    quotaCategory: quotaCategory === 'RTE_25' ? 'RTE_25' : 'GENERAL',
  });

  try {
    const { dispatchApplicationSubmitted } = require('./notificationDispatcher.service');
    await dispatchApplicationSubmitted({ application });
  } catch (e) {
  }

  try {
    const auditLogService = require('./auditLog.service');
    await auditLogService.logSensitiveChange({
      user: application.parentName || 'Online Applicant',
      role: 'PARENT',
      action: 'ADMISSION_APPLICATION_SUBMITTED',
      module: 'ADMISSIONS',
      recordReference: `${application.applicationNumber} (${application.studentName})`,
      reason: `New ${application.admissionSource} admission application registered for Class ${application.applyingClass}`,
      changedFields: [{ field: 'status', oldValue: null, newValue: 'SUBMITTED' }],
      result: 'SUCCESS',
    });
  } catch (e) {
  }

  return application;
};

const checkApplicationStatus = async (applicationNumber, phone) => {
  const application = await Admission.findOne({
    applicationNumber: applicationNumber.toUpperCase().trim(),
    phone: phone.trim(),
  }).select(
    'applicationNumber studentName applyingClass academicYear status requestedDocuments reviewerRemarks createdAt documents rejectionReason'
  );

  if (!application) {
    throw ApiError.notFound(
      `No admission application found matching reference '${applicationNumber}' and registered phone '${phone}'. Please verify your credentials.`
    );
  }

  return {
    applicationNumber: application.applicationNumber,
    studentName: application.studentName,
    applyingClass: application.applyingClass,
    academicYear: application.academicYear,
    status: application.status,
    submissionDate: application.createdAt,
    documentsUploadedCount: application.documents ? application.documents.length : 0,
    requestedDocuments: application.requestedDocuments || [],
    reviewerRemarks: application.reviewerRemarks || '',
    rejectionReason: application.status === 'REJECTED' ? application.rejectionReason : null,
  };
};

const uploadDocument = async (applicationId, docData) => {
  let application;
  if (mongoose.Types.ObjectId.isValid(applicationId)) {
    application = await Admission.findById(applicationId);
  } else {
    application = await Admission.findOne({ applicationNumber: applicationId.toUpperCase() });
  }

  if (!application) {
    throw ApiError.notFound('Admission application not found');
  }

  const { docType = 'OTHER', docName, docUrl } = docData;

  application.documents.push({
    docType,
    docName,
    docUrl,
    uploadedAt: new Date(),
    verified: false,
  });

  if (application.status === 'DOCUMENT_VERIFICATION') {
    application.status = 'UNDER_REVIEW';
    application.reviewerRemarks = 'Additional documents received from applicant. Under review by Admissions Office.';
  }

  await application.save();
  return application;
};

const getApplications = async (query = {}) => {
  const {
    search,
    status,
    applyingClass,
    academicYear,
    startDate,
    endDate,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = -1,
  } = query;

  const filter = {};

  if (status) filter.status = status;
  if (applyingClass) filter.applyingClass = applyingClass;
  if (academicYear) filter.academicYear = academicYear;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  if (search) {
    filter.$or = [
      { studentName: { $regex: search, $options: 'i' } },
      { applicationNumber: { $regex: search, $options: 'i' } },
      { parentName: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.max(1, parseInt(limit, 10));
  const parsedLimit = Math.max(1, parseInt(limit, 10));
  const sort = { [sortBy]: parseInt(sortOrder, 10) === 1 ? 1 : -1 };

  const [applications, total] = await Promise.all([
    Admission.find(filter)
      .populate('reviewedBy', 'fullName role')
      .sort(sort)
      .skip(skip)
      .limit(parsedLimit),
    Admission.countDocuments(filter),
  ]);

  return {
    applications,
    pagination: {
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parsedLimit),
      limit: parsedLimit,
    },
  };
};

const getApplicationById = async (applicationId) => {
  const application = await Admission.findById(applicationId)
    .populate('reviewedBy', 'fullName role employeeId email')
    .populate('enrolledStudent', 'admissionNo fullName class section rollNo');

  if (!application) {
    throw ApiError.notFound('Admission application not found');
  }

  return application;
};

const updateApplicationStatus = async (applicationId, updateData, user) => {
  const application = await Admission.findById(applicationId);
  if (!application) {
    throw ApiError.notFound('Admission application not found');
  }

  const { status, reviewerRemarks, rejectionReason, requestedDocuments } = updateData;

  application.status = status;
  if (reviewerRemarks !== undefined) {
    application.reviewerRemarks = reviewerRemarks;
  } else if (status === 'APPROVED') {
    application.reviewerRemarks = 'Congratulations! Your application has been approved by the Principal / Vice Principal. Your admission is officially confirmed to go forward in Sri Vidya E.M High School.';
  }
  if (rejectionReason !== undefined) application.rejectionReason = rejectionReason;
  if (requestedDocuments && Array.isArray(requestedDocuments)) {
    application.requestedDocuments = requestedDocuments;
  }

  application.reviewedBy = user._id;
  application.reviewedAt = new Date();
  if (status === 'APPROVED') {
    application.approvedBy = user._id;
    application.approvedAt = new Date();
  }

  await application.save();

  let enrolledStudent = null;
  if (status === 'APPROVED') {
    const enrollResult = await convertToStudent(application._id, updateData, user);
    enrolledStudent = enrollResult.student || null;
  }

  try {
    const {
      dispatchAdmissionApproved,
      dispatchDocumentRejected,
      dispatchAdmissionStatusUpdated,
    } = require('./notificationDispatcher.service');
    if (status === 'APPROVED') {
      await dispatchAdmissionApproved({
        application,
        classOffered: application.applyingClass,
        approvedBy: user.fullName || 'Principal',
      });
    } else if (status === 'REJECTED') {
      await dispatchDocumentRejected({
        application,
        documentName: 'Admission Eligibility / Application Dossier',
        rejectionReason: rejectionReason || reviewerRemarks || 'Academic criteria or age eligibility threshold not satisfied',
        reviewer: user.fullName || 'Admissions Review Board',
      });
    } else {
      await dispatchAdmissionStatusUpdated({
        application,
        status,
        remarks: reviewerRemarks,
      });
    }
  } catch (e) {
  }

  try {
    const auditLogService = require('./auditLog.service');
    await auditLogService.logSensitiveChange({
      user: user.fullName || user.email || 'Admissions Officer',
      userId: user._id,
      role: user.role || 'PRINCIPAL',
      action: `ADMISSION_STATUS_${status}`,
      module: 'ADMISSIONS',
      recordReference: `${application.applicationNumber} (${application.studentName})`,
      reason: reviewerRemarks || rejectionReason || `Application status changed to ${status}`,
      changedFields: [{ field: 'status', oldValue: 'PREVIOUS', newValue: status }],
      result: 'SUCCESS',
    });
  } catch (e) {
  }

  const freshApplication = await Admission.findById(application._id);
  return { application: freshApplication || application, student: enrolledStudent };
};

const getAdmissionStatsOverview = async () => {
  const [
    totalApplications,
    submittedCount,
    underReviewCount,
    docVerificationCount,
    approvedCount,
    rejectedCount,
    waitlistedCount,
  ] = await Promise.all([
    Admission.countDocuments(),
    Admission.countDocuments({ status: 'SUBMITTED' }),
    Admission.countDocuments({ status: 'UNDER_REVIEW' }),
    Admission.countDocuments({ status: 'DOCUMENT_VERIFICATION' }),
    Admission.countDocuments({ status: 'APPROVED' }),
    Admission.countDocuments({ status: 'REJECTED' }),
    Admission.countDocuments({ status: 'WAITLISTED' }),
  ]);

  const classBreakdown = await Admission.aggregate([
    {
      $group: {
        _id: '$applyingClass',
        count: { $sum: 1 },
        approved: {
          $sum: { $cond: [{ $eq: ['$status', 'APPROVED'] }, 1, 0] },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return {
    overview: {
      totalApplications,
      submitted: submittedCount,
      underReview: underReviewCount,
      documentVerification: docVerificationCount,
      approved: approvedCount,
      rejected: rejectedCount,
      waitlisted: waitlistedCount,
    },
    classDistribution: classBreakdown,
  };
};

const generateNextAdmissionNo = async (
  schoolId = process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001'
) => {
  const counterKey = `student_admno:${schoolId}`;
  const getSeedFloor = async () => {
    const students = await Student.find({ admissionNo: /^SV-\d+$/i })
      .select('admissionNo')
      .lean();
    let maxNum = 0;
    for (const s of students) {
      const m = /^SV-(\d+)$/i.exec(s.admissionNo || '');
      if (m) {
        const n = parseInt(m[1], 10);
        if (!Number.isNaN(n) && n > maxNum) maxNum = n;
      }
    }
    return maxNum;
  };

  let nextSeq = await Counter.getNextSequence(counterKey, getSeedFloor);
  let candidate = `SV-${String(nextSeq).padStart(4, '0')}`;
  while (await Student.exists({ admissionNo: candidate })) {
    nextSeq = await Counter.getNextSequence(counterKey, getSeedFloor);
    candidate = `SV-${String(nextSeq).padStart(4, '0')}`;
  }
  return candidate;
};

const VALID_BLOOD_GROUPS = new Set(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

const convertToStudent = async (applicationId, enrollmentData = {}, user) => {
  const application = await Admission.findById(applicationId);
  if (!application) {
    throw ApiError.notFound('Admission application not found');
  }

  if (application.status !== 'APPROVED') {
    throw ApiError.badRequest(
      `Cannot enroll student: Application is currently in '${application.status}' status. Only APPROVED applications can be enrolled.`
    );
  }

  if (application.enrolledStudent) {
    const existingStudent = await Student.findById(application.enrolledStudent);
    if (existingStudent) {
      return {
        alreadyEnrolled: true,
        application,
        student: existingStudent,
        message: 'Student was already enrolled for this application',
      };
    }
  }

  const existingByAppNo = await Student.findOne({
    applicationNumber: application.applicationNumber,
  });
  if (existingByAppNo) {
    application.enrolledStudent = existingByAppNo._id;
    await application.save();
    return {
      alreadyEnrolled: true,
      application,
      student: existingByAppNo,
      message: 'Student was already enrolled for this application',
    };
  }

  const year = new Date().getFullYear();
  const admissionNo = enrollmentData.admissionNo || (await generateNextAdmissionNo(application.schoolId));

  const studentActivationCode = 'ACT-STU-' + Math.floor(100000 + Math.random() * 900000);
  const parentActivationCode = 'ACT-PAR-' + Math.floor(100000 + Math.random() * 900000);

  let parentUser = null;
  if (application.phone || application.email) {
    const queries = [];
    if (application.phone) queries.push({ phone: application.phone });
    if (application.email) queries.push({ email: application.email });
    parentUser = await User.findOne({ $or: queries, role: 'PARENT' });
  }

  const targetClass = enrollmentData.class || enrollmentData.allocatedClass || application.applyingClass;
  const targetSection = enrollmentData.section || enrollmentData.allocatedSection || 'A';
  const normalizedBloodGroup = VALID_BLOOD_GROUPS.has((application.bloodGroup || '').trim().toUpperCase())
    ? application.bloodGroup.trim().toUpperCase()
    : undefined;

  const student = await Student.create({
    schoolId: application.schoolId || process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001',
    admissionNo,
    studentId: `STU-${admissionNo}`,
    applicationNumber: application.applicationNumber,
    fullName: application.studentName,
    gender: (application.gender || 'male').toLowerCase(),
    class: targetClass,
    section: targetSection,
    rollNo: enrollmentData.rollNo || '',
    dob: application.dob ? new Date(application.dob).toISOString().split('T')[0] : '',
    bloodGroup: normalizedBloodGroup,
    parentName: application.parentName,
    parentPhone: application.phone,
    phone: application.phone,
    email: application.email,
    address: application.address || 'Visakhapatnam, Andhra Pradesh',
    academicYear: enrollmentData.academicYear || application.academicYear || `${year}-${year + 1}`,
    admissionAcademicYear: enrollmentData.academicYear || application.academicYear || `${year}-${year + 1}`,
    admissionClass: targetClass,
    enrolmentHistory: [
      {
        academicYear: enrollmentData.academicYear || application.academicYear || `${year}-${year + 1}`,
        class: targetClass,
        section: targetSection,
        finalStanding: 'Current Active',
        clearance: 'Pending',
        isCurrent: true,
      },
    ],
    status: 'ACTIVE',
    parentUser: parentUser ? parentUser._id : undefined,
    guardianDetails: {
      name: application.parentName,
      relation: 'Parent',
      phone: application.phone,
      email: application.email || '',
      isVerified: true,
      verifiedAt: new Date(),
      verifiedBy: user ? user._id : undefined,
    },
    studentPortalAccess: {
      isEligible: true,
      isActivated: false,
      username: admissionNo.toLowerCase(),
      activationToken: studentActivationCode,
    },
    parentPortalAccess: {
      isEligible: true,
      isActivated: !!parentUser,
      primaryPhone: application.phone,
      activationToken: parentActivationCode,
    },
  });

  if (parentUser) {
    if (!parentUser.children) parentUser.children = [];
    if (!parentUser.children.includes(student._id)) {
      parentUser.children.push(student._id);
      await parentUser.save({ validateBeforeSave: false });
    }
  }

  try {
    const studentService = require('./student.service');
    await studentService.recalculateSectionRollNumbers({
      academicYear: student.academicYear,
      className: student.class,
      section: student.section,
      schoolId: student.schoolId,
    });
    const refreshedStudent = await Student.findById(student._id).select('rollNo').lean();
    if (refreshedStudent) student.rollNo = refreshedStudent.rollNo;
  } catch (rollErr) {
    console.warn('[Admission RollNo Recalc Note]:', rollErr);
  }

  const FeeStructure = require('../models/feeStructure.model');
  const structure = await FeeStructure.findOne({
    class: student.class,
    academicYear: student.academicYear,
  }).lean() || await FeeStructure.findOne({ class: student.class }).sort({ createdAt: -1 }).lean();

  if (structure) {
    const totalAnnualFee = structure.totalAmount || 0;
    await Fee.create({
      student: student._id,
      feeStructure: structure._id,
      academicYear: student.academicYear,
      term: structure.name || 'Annual & Term 1',
      totalAmount: totalAnnualFee,
      concessionAmount: 0,
      paidAmount: 0,
      dueAmount: totalAnnualFee,
      dueDate: structure.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      status: totalAnnualFee > 0 ? 'Pending' : 'Paid',
      breakdown: Array.isArray(structure.breakdown) ? structure.breakdown : [],
      remarks: 'Auto-provisioned from official Fee Structure upon admission confirmation',
    });
  }

  try {
    const liveSyncBus = require('../utils/liveSyncBus');
    liveSyncBus.emitSync('ADMISSIONS', 'ENROLLED', { entityId: application._id, academicYear: student.academicYear });
    liveSyncBus.emitSync('STUDENTS', 'CREATED', { entityId: student._id, academicYear: student.academicYear });
  } catch (e) {}

  application.enrolledStudent = student._id;
  application.decisionRecord = {
    status: 'APPROVED',
    decisionBy: user ? user._id : undefined,
    decisionDate: new Date(),
    remarks: 'Formal admission confirmed; Student ID allocated and fee records created.',
    communicationSent: {
      channel: 'SMS & Email',
      sentAt: new Date(),
      status: 'DELIVERED',
    },
  };
  application.portalActivation = {
    studentAccount: {
      isEligible: true,
      isActivated: false,
      username: admissionNo.toLowerCase(),
      activationCode: studentActivationCode,
    },
    guardianAccount: {
      isEligible: true,
      isActivated: !!parentUser,
      username: application.phone,
      activationCode: parentActivationCode,
    },
  };
  await application.save();

  try {
    await Notification.create({
      title: `New Student Enrolled: ${student.fullName} (${student.admissionNo})`,
      message: `Student enrolled in Class ${student.class}-${student.section}. Guardian: ${application.parentName} (${application.phone}). Records are now accessible in teacher rosters.`,
      type: 'CLASS_UPDATE',
      scope: 'PRIVATE',
      recipientRole: 'TEACHER',
      applicationNumber: application.applicationNumber,
      metadata: {
        studentId: student._id.toString(),
        admissionNo: student.admissionNo,
        class: student.class,
        section: student.section,
      },
    });
  } catch (e) {
  }

  try {
    const auditLogService = require('./auditLog.service');
    await auditLogService.logSensitiveChange({
      user: user?.fullName || 'Registrar Office',
      userId: user?._id,
      role: user?.role || 'REGISTRAR',
      action: 'STUDENT_ENROLMENT_COMPLETED',
      module: 'STUDENTS',
      recordReference: `${student.admissionNo} (${student.fullName})`,
      reason: `Formally converted approved application ${application.applicationNumber} to enrolled student in Class ${student.class}-${student.section}`,
      changedFields: [
        { field: 'admissionNo', oldValue: null, newValue: student.admissionNo },
        { field: 'class', oldValue: null, newValue: student.class },
        { field: 'section', oldValue: null, newValue: student.section },
        { field: 'status', oldValue: null, newValue: 'ACTIVE' },
      ],
      result: 'SUCCESS',
    });
  } catch (e) {
  }

  return {
    application,
    student,
    portalActivation: {
      studentUsername: admissionNo.toLowerCase(),
      studentActivationCode,
      guardianPhone: application.phone,
      guardianActivationCode: parentActivationCode,
      guardianAccountLinked: !!parentUser,
    },
    message: `Applicant ${application.studentName} enrolled successfully as Student (${student.admissionNo}, Class ${student.class}-${student.section}). Guardian verified and fee records initialized.`,
  };
};

const scheduleAssessment = async (applicationId, payload = {}, currentUser) => {
  const {
    assessmentType,
    scheduledDate,
    scheduledTime,
    venue,
    assignedEvaluatorName,
    assignedEvaluatorTeacherId,
    instructions = '',
  } = payload;

  if (!assessmentType || !scheduledDate || !scheduledTime || !venue || !assignedEvaluatorName) {
    throw ApiError.badRequest('Assessment type, date, time, venue, and assigned evaluator are required.');
  }

  const query = mongoose.Types.ObjectId.isValid(applicationId)
    ? { _id: applicationId }
    : { applicationNumber: String(applicationId).trim().toUpperCase() };

  const admission = await Admission.findOne(query);
  if (!admission) {
    throw ApiError.notFound('Admission application not found', 'APPLICATION_NOT_FOUND');
  }

  let teacherDoc = null;
  if (assignedEvaluatorTeacherId && mongoose.Types.ObjectId.isValid(assignedEvaluatorTeacherId)) {
    teacherDoc = await Teacher.findById(assignedEvaluatorTeacherId).lean();
  }
  if (!teacherDoc && assignedEvaluatorName) {
    const cleanName = String(assignedEvaluatorName).split('(')[0].trim();
    if (cleanName) {
      teacherDoc = await Teacher.findOne({
        fullName: { $regex: new RegExp(cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      }).lean();
    }
  }

  let evaluatorUserId = teacherDoc && teacherDoc.user ? teacherDoc.user : null;
  if (!evaluatorUserId && assignedEvaluatorName) {
    const cleanName = String(assignedEvaluatorName).split('(')[0].trim();
    const userMatch = await User.findOne({
      fullName: { $regex: new RegExp(cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      role: { $in: ['TEACHER', 'VICE_PRINCIPAL', 'PRINCIPAL'] },
    }).select('_id').lean();
    if (userMatch) evaluatorUserId = userMatch._id;
  }

  const nextAttempt = ((admission.assessment && admission.assessment.attemptCount) || 0) + 1;
  const history = Array.isArray(admission.assessment && admission.assessment.history)
    ? [...admission.assessment.history]
    : [];

  history.unshift({
    attempt: nextAttempt,
    assessmentType,
    scheduledDate,
    scheduledTime,
    venue,
    assignedEvaluatorName,
    status: 'SCHEDULED',
    updatedAt: new Date(),
  });

  admission.assessment = {
    assessmentType,
    scheduledDate,
    scheduledTime,
    venue,
    assignedEvaluatorName,
    assignedEvaluatorTeacherId: teacherDoc ? teacherDoc._id : undefined,
    assignedEvaluatorUserId: evaluatorUserId || undefined,
    instructions,
    status: 'SCHEDULED',
    marksObtained: undefined,
    maxMarks: 100,
    percentage: undefined,
    gradeOrResult: '',
    evaluatorRemarks: '',
    attemptCount: nextAttempt,
    scheduledAt: new Date(),
    scheduledBy: currentUser ? currentUser._id : undefined,
    history,
  };

  if (admission.status === 'SUBMITTED' || admission.status === 'REJECTED') {
    admission.status = 'UNDER_REVIEW';
  }
  admission.eligibilityReview = {
    ...(admission.eligibilityReview || {}),
    decision: 'PENDING',
    notes: `Assessment #${nextAttempt} (${assessmentType}) scheduled for ${scheduledDate} at ${scheduledTime} (${venue}).`,
  };
  admission.decisionRecord = {
    ...(admission.decisionRecord || {}),
    communicationSent: {
      channel: 'SMS & Email',
      sentAt: new Date(),
      status: 'DELIVERED',
    },
  };

  await admission.save();

  const notifBatch = [];
  if (evaluatorUserId) {
    notifBatch.push({
      title: `Admission Assessment Assigned: ${admission.studentName}`,
      message: `You have been assigned to conduct ${assessmentType} for ${admission.studentName} (${admission.applicationNumber}, Class ${admission.applyingClass}) on ${scheduledDate} at ${scheduledTime} in ${venue}.`,
      type: 'ADMISSION_UPDATE',
      scope: 'PRIVATE',
      recipientUser: evaluatorUserId,
      recipientRole: 'TEACHER',
      senderUser: currentUser ? currentUser._id : undefined,
    });
  }
  notifBatch.push({
    title: `Admission Assessment Scheduled - ${admission.applicationNumber}`,
    message: `Dear ${admission.parentName}, ${assessmentType} for ${admission.studentName} (Class ${admission.applyingClass}) is scheduled on ${scheduledDate} at ${scheduledTime} at ${venue}. Evaluator: ${assignedEvaluatorName}.${instructions ? ' Note: ' + instructions : ''}`,
    type: 'ADMISSION_UPDATE',
    scope: 'PRIVATE',
    recipientRole: 'PARENT',
    recipientPhone: admission.phone,
    senderUser: currentUser ? currentUser._id : undefined,
  });

  await Notification.insertMany(notifBatch);

  return {
    admission,
    notificationsSent: {
      teacher: Boolean(evaluatorUserId),
      studentParent: true,
    },
  };
};

const getAssignedAssessments = async (currentUser) => {
  const filter = {
    'assessment.status': { $in: ['SCHEDULED', 'COMPLETED'] },
  };

  if (currentUser && currentUser.role === 'TEACHER') {
    const teacher = await Teacher.findOne({ user: currentUser._id }).lean();
    const orConds = [{ 'assessment.assignedEvaluatorUserId': currentUser._id }];
    if (teacher) {
      orConds.push({ 'assessment.assignedEvaluatorTeacherId': teacher._id });
      if (teacher.fullName) {
        orConds.push({
          'assessment.assignedEvaluatorName': {
            $regex: new RegExp(teacher.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
          },
        });
      }
    } else if (currentUser.fullName) {
      orConds.push({
        'assessment.assignedEvaluatorName': {
          $regex: new RegExp(currentUser.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
        },
      });
    }
    filter.$or = orConds;
  }

  const assessments = await Admission.find(filter)
    .sort({ 'assessment.scheduledAt': -1, updatedAt: -1 })
    .select('applicationNumber studentName applyingClass academicYear parentName phone status assessment eligibilityReview createdAt updatedAt')
    .lean();

  return assessments;
};

const submitAssessmentMarks = async (applicationId, payload = {}, currentUser) => {
  const marksObtained = Number(payload.marksObtained);
  const maxMarks = Number(payload.maxMarks) || 100;
  const evaluatorRemarks = String(payload.evaluatorRemarks || payload.remarks || '').trim();

  if (Number.isNaN(marksObtained) || marksObtained < 0 || maxMarks <= 0 || marksObtained > maxMarks) {
    throw ApiError.badRequest(`Marks obtained must be between 0 and ${maxMarks}.`);
  }

  const query = mongoose.Types.ObjectId.isValid(applicationId)
    ? { _id: applicationId }
    : { applicationNumber: String(applicationId).trim().toUpperCase() };

  const admission = await Admission.findOne(query);
  if (!admission) {
    throw ApiError.notFound('Admission application not found', 'APPLICATION_NOT_FOUND');
  }

  const percentage = Math.round((marksObtained / maxMarks) * 1000) / 10;
  const gradeOrResult = percentage >= 75 ? 'Distinction' : (percentage >= 40 ? 'Qualified' : 'Needs Re-Exam');

  admission.assessment = {
    ...(admission.assessment || {}),
    status: 'COMPLETED',
    marksObtained,
    maxMarks,
    percentage,
    gradeOrResult,
    evaluatorRemarks,
    evaluatedAt: new Date(),
    evaluatedBy: currentUser ? currentUser._id : undefined,
  };

  if (Array.isArray(admission.assessment.history) && admission.assessment.history.length > 0) {
    admission.assessment.history[0].marksObtained = marksObtained;
    admission.assessment.history[0].maxMarks = maxMarks;
    admission.assessment.history[0].evaluatorRemarks = evaluatorRemarks;
    admission.assessment.history[0].status = 'COMPLETED';
    admission.assessment.history[0].updatedAt = new Date();
  }

  admission.eligibilityReview = {
    reviewedBy: currentUser ? currentUser._id : undefined,
    decision: percentage >= 40 ? 'ELIGIBLE' : 'INELIGIBLE',
    reviewedAt: new Date(),
    notes: `Assessment Score: ${marksObtained}/${maxMarks} (${percentage}% - ${gradeOrResult}). ${evaluatorRemarks}`.trim(),
  };

  await admission.save();

  await Notification.create({
    title: `Assessment Marks Submitted - ${admission.studentName}`,
    message: `${(currentUser && currentUser.fullName) || 'Evaluator'} submitted assessment marks (${marksObtained}/${maxMarks} • ${percentage}%) for ${admission.studentName} (${admission.applicationNumber}, Class ${admission.applyingClass}). Ready for Principal approval or re-exam decision.`,
    type: 'ADMISSION_UPDATE',
    recipientRole: 'MANAGEMENT',
    senderUser: currentUser ? currentUser._id : undefined,
  });

  return admission;
};

module.exports = {
  submitApplication,
  checkApplicationStatus,
  uploadDocument,
  getApplications,
  getApplicationById,
  updateApplicationStatus,
  getAdmissionStatsOverview,
  convertToStudent,
  scheduleAssessment,
  getAssignedAssessments,
  submitAssessmentMarks,
};
