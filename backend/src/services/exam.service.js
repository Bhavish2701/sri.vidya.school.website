const mongoose = require('mongoose');
const {
  Exam,
  ExamSchedule,
  ExamMark,
  calculateSubjectGrade,
  calculateOverallGrade,
} = require('../models/exam.model');
const { Student, normalizeClassName, normalizeSectionName } = require('../models/student.model');
const { Teacher } = require('../models/teacher.model');
const { User } = require('../models/user.model');
const { ReportCard } = require('../models/reportCard.model');
const ApiError = require('../utils/apiError');

const AUTHORIZED_EXAM_MANAGEMENT_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'VICE_PRINCIPAL',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
]);

const DEFAULT_PUBLISH_ROLES = new Set([
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
]);

const createExam = async (examData, user) => {
  const { name, examType, category, weightage, academicYear, startDate, endDate, classes, classConfigs, description, timings, subjectsCovered } = examData;

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (start > end) {
    throw ApiError.badRequest('Exam start date cannot be after end date');
  }

  const normalizedClasses = Array.isArray(classes)
    ? classes.map((c) => normalizeClassName(c)).filter(Boolean)
    : [];

  const normalizedConfigs = Array.isArray(classConfigs)
    ? classConfigs.map((cfg) => ({
        ...cfg,
        className: normalizeClassName(cfg.className),
        section: cfg.section ? normalizeSectionName(cfg.section) : 'ALL',
      }))
    : [];

  const exam = await Exam.create({
    name,
    examType: examType || 'UNIT_TEST',
    category: category || '',
    weightage: weightage !== undefined ? Number(weightage) : 100,
    academicYear: academicYear || '2026-2027',
    startDate: start,
    endDate: end,
    classes: normalizedClasses,
    classConfigs: normalizedConfigs,
    description: description || '',
    timings: timings || '09:30 AM – 12:30 PM',
    subjectsCovered: subjectsCovered || 'All Core Subjects',
    createdBy: user._id,
  });

  return exam;
};

const getExams = async (query = {}, user) => {
  const { academicYear, examType, isPublished, search } = query;
  const filter = {};

  if (academicYear) filter.academicYear = academicYear;
  if (examType) filter.examType = examType;

  if (['STUDENT', 'PARENT'].includes(user.role)) {
    filter.isPublished = true;
  } else if (isPublished !== undefined) {
    filter.isPublished = isPublished === 'true';
  }

  if (search) {
    filter.name = { $regex: search, $options: 'i' };
  }

  const exams = await Exam.find(filter)
    .populate('createdBy', 'fullName role')
    .sort({ startDate: -1 });

  return exams;
};

const getExamById = async (examId, user) => {
  const exam = await Exam.findById(examId).populate('createdBy', 'fullName role');
  if (!exam) {
    throw ApiError.notFound('Examination not found');
  }

  if (['STUDENT', 'PARENT'].includes(user.role) && !exam.isPublished) {
    throw ApiError.forbidden('Examination results have not been published yet');
  }

  const schedules = await ExamSchedule.find({ exam: examId }).sort({ examDate: 1, startTime: 1 });

  return {
    exam,
    schedules,
  };
};

const createSchedule = async (examId, scheduleData, user) => {
  const exam = await Exam.findById(examId);
  if (!exam) {
    throw ApiError.notFound('Examination not found');
  }

  const {
    class: rawClass,
    section = 'ALL',
    subject,
    examDate,
    startTime,
    endTime,
    roomNumber,
    maxMarks = 100,
    passMarks = 35,
    syllabus = '',
  } = scheduleData;

  const className = normalizeClassName(rawClass);
  const normSec = String(section || 'ALL').trim().toUpperCase() === 'ALL' ? 'ALL' : normalizeSectionName(section);

  const schedule = await ExamSchedule.findOneAndUpdate(
    { exam: examId, class: className, subject },
    {
      exam: examId,
      class: className,
      section: normSec,
      subject,
      examDate: new Date(examDate),
      startTime,
      endTime,
      roomNumber,
      maxMarks,
      passMarks,
      syllabus,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  if (!exam.classes.includes(className)) {
    exam.classes.push(className);
    await exam.save();
  }

  try {
    const { dispatchExamSchedulePublished } = require('./notificationDispatcher.service');
    await dispatchExamSchedulePublished({ exam, schedule });
  } catch (_) {}

  return schedule;
};

const getExamSchedule = async (examId, className) => {
  const filter = { exam: examId };
  if (className && className !== 'ALL') filter.class = normalizeClassName(className);

  const schedules = await ExamSchedule.find(filter).sort({ examDate: 1, startTime: 1 });
  return schedules;
};

const verifyTeacherSubjectAccess = async (user, className, section, subjectName) => {
  if (AUTHORIZED_EXAM_MANAGEMENT_ROLES.has(user.role)) {
    return true;
  }

  if (user.role === 'TEACHER') {
    const teacher = await Teacher.findOne({ user: user._id });
    if (!teacher) {
      throw ApiError.forbidden('Teacher profile not found');
    }

    const normCls = normalizeClassName(className);
    const normSec = normalizeSectionName(section || 'A');
    const assigned = (teacher.assignedClasses || []).some((ac) => {
      const classMatch = normalizeClassName(ac.class) === normCls;
      const sectionMatch = !section || normalizeSectionName(ac.section) === normSec || ac.section === 'ALL';
      const subjectMatch = ac.subject && ac.subject.toLowerCase() === subjectName.toLowerCase();
      return classMatch && sectionMatch && subjectMatch;
    });

    if (!assigned) {
      throw ApiError.forbidden(
        `Unauthorized: You are only permitted to enter or modify marks for your assigned classes and subjects. You do not teach ${subjectName} in Class ${normCls}-${normSec}.`
      );
    }

    return true;
  }

  throw ApiError.forbidden('Your user role is strictly prohibited from entering or modifying examination marks');
};

const enterSubjectMarks = async (examId, rawClassName, rawSection, subjectName, marksList, user) => {
  const exam = await Exam.findById(examId);
  if (!exam) {
    throw ApiError.notFound('Examination not found');
  }

  const className = normalizeClassName(rawClassName);
  const section = normalizeSectionName(rawSection || 'A');

  await verifyTeacherSubjectAccess(user, className, section, subjectName);

  const schedule = await ExamSchedule.findOne({
    exam: examId,
    class: className,
    subject: { $regex: new RegExp(`^${subjectName}$`, 'i') },
  });

  const classCfg = (exam.classConfigs || []).find((c) => normalizeClassName(c.className) === className);
  const maxMarks = schedule ? schedule.maxMarks : (classCfg?.maxMarks || 100);
  const passMarks = schedule ? schedule.passMarks : (classCfg?.passMarks || 35);

  const studentIds = marksList.map((m) => m.studentId);
  const matchedStudents = await Student.find({
    _id: { $in: studentIds },
    class: className,
    section,
    status: 'ACTIVE',
  });

  if (matchedStudents.length !== marksList.length) {
    throw ApiError.badRequest(
      `Payload validation failed: Expected ${marksList.length} active students in Class ${className}-${section}, found ${matchedStudents.length}. Unauthorized student IDs detected.`
    );
  }

  const results = [];

  for (const item of marksList) {
    const isAbsent = Boolean(item.isAbsent);
    const marksObtained = isAbsent ? 0 : Number(item.marksObtained);

    const { grade, gradePoint, isPass } = calculateSubjectGrade(marksObtained, maxMarks, isAbsent);

    let examMark = await ExamMark.findOne({ exam: examId, student: item.studentId });

    if (!examMark) {
      examMark = new ExamMark({
        exam: examId,
        student: item.studentId,
        class: className,
        section,
        academicYear: exam.academicYear,
        subjectMarks: [],
      });
    }

    const existingIndex = examMark.subjectMarks.findIndex(
      (sm) => sm.subject.toLowerCase() === subjectName.toLowerCase()
    );

    const newSubjectEntry = {
      subject: subjectName,
      marksObtained,
      maxMarks,
      passMarks,
      isAbsent,
      grade,
      gradePoint,
      remarks: item.remarks || '',
      enteredBy: user._id,
      enteredAt: new Date(),
      updatedBy: user._id,
      updatedAt: new Date(),
    };

    if (existingIndex >= 0) {
      examMark.subjectMarks[existingIndex] = newSubjectEntry;
    } else {
      examMark.subjectMarks.push(newSubjectEntry);
    }

    let totalObtained = 0;
    let totalMax = 0;
    let totalGradePoints = 0;
    let hasFailedSubject = false;

    for (const sm of examMark.subjectMarks) {
      if (!sm.isAbsent) totalObtained += sm.marksObtained;
      totalMax += sm.maxMarks;
      totalGradePoints += sm.gradePoint;
      if (sm.marksObtained < sm.passMarks || sm.isAbsent) {
        hasFailedSubject = true;
      }
    }

    const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const gpa = examMark.subjectMarks.length > 0 ? Math.round((totalGradePoints / examMark.subjectMarks.length) * 10) / 10 : 0;
    const overallGrade = calculateOverallGrade(percentage);
    const resultStatus = hasFailedSubject ? 'FAILED' : 'PASSED';

    examMark.totalMarksObtained = totalObtained;
    examMark.totalMaxMarks = totalMax;
    examMark.percentage = percentage;
    examMark.gpa = gpa;
    examMark.overallGrade = overallGrade;
    examMark.resultStatus = resultStatus;
    examMark.isPublished = exam.isPublished;

    await examMark.save();
    results.push(examMark);
  }

  return {
    examId,
    class: className,
    section,
    subject: subjectName,
    studentsGraded: results.length,
    message: `Marks for ${subjectName} (Class ${className}-${section}) recorded and calculated successfully`,
  };
};

const modifyStudentMark = async (markId, subjectName, updateData, user) => {
  const examMark = await ExamMark.findById(markId);
  if (!examMark) {
    throw ApiError.notFound('Exam mark record not found');
  }

  await verifyTeacherSubjectAccess(user, examMark.class, examMark.section, subjectName);

  const subjectEntry = examMark.subjectMarks.find(
    (sm) => sm.subject.toLowerCase() === subjectName.toLowerCase()
  );

  if (!subjectEntry) {
    throw ApiError.notFound(`Subject '${subjectName}' not found in student's marks memo`);
  }

  if (updateData.marksObtained !== undefined) {
    subjectEntry.marksObtained = Number(updateData.marksObtained);
    subjectEntry.isAbsent = false;
  }
  if (updateData.isAbsent !== undefined) {
    subjectEntry.isAbsent = Boolean(updateData.isAbsent);
    if (subjectEntry.isAbsent) subjectEntry.marksObtained = 0;
  }
  if (updateData.remarks !== undefined) {
    subjectEntry.remarks = updateData.remarks;
  }

  const { grade, gradePoint } = calculateSubjectGrade(
    subjectEntry.marksObtained,
    subjectEntry.maxMarks,
    subjectEntry.isAbsent
  );
  subjectEntry.grade = grade;
  subjectEntry.gradePoint = gradePoint;
  subjectEntry.updatedBy = user._id;
  subjectEntry.updatedAt = new Date();

  let totalObtained = 0;
  let totalMax = 0;
  let totalGradePoints = 0;
  let hasFailedSubject = false;

  for (const sm of examMark.subjectMarks) {
    if (!sm.isAbsent) totalObtained += sm.marksObtained;
    totalMax += sm.maxMarks;
    totalGradePoints += sm.gradePoint;
    if (sm.marksObtained < sm.passMarks || sm.isAbsent) {
      hasFailedSubject = true;
    }
  }

  examMark.totalMarksObtained = totalObtained;
  examMark.totalMaxMarks = totalMax;
  examMark.percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
  examMark.gpa = examMark.subjectMarks.length > 0 ? Math.round((totalGradePoints / examMark.subjectMarks.length) * 10) / 10 : 0;
  examMark.overallGrade = calculateOverallGrade(examMark.percentage);
  examMark.resultStatus = hasFailedSubject ? 'FAILED' : 'PASSED';

  await examMark.save();
  return examMark;
};

const calculateExamResults = async (examId, rawClassName, rawSection) => {
  const className = normalizeClassName(rawClassName);
  const section = rawSection && rawSection !== 'ALL' ? normalizeSectionName(rawSection) : null;
  const filter = { exam: examId, class: className };
  if (section) filter.section = section;

  const marksList = await ExamMark.find(filter)
    .populate('student', 'admissionNo fullName rollNo')
    .sort({ totalMarksObtained: -1, percentage: -1 });

  if (marksList.length === 0) {
    throw ApiError.notFound(`No marks records found for Class ${className}-${section || 'ALL'}`);
  }

  let currentRank = 1;
  for (let i = 0; i < marksList.length; i++) {
    if (i > 0 && marksList[i].totalMarksObtained < marksList[i - 1].totalMarksObtained) {
      currentRank = i + 1;
    }
    marksList[i].rankInClass = currentRank;
    await marksList[i].save();
  }

  const totalStudents = marksList.length;
  const passedStudents = marksList.filter((m) => m.resultStatus === 'PASSED').length;
  const passPercentage = Math.round((passedStudents / totalStudents) * 1000) / 10;

  return {
    examId,
    class: className,
    section: section || 'ALL',
    totalStudents,
    passedStudents,
    failedStudents: totalStudents - passedStudents,
    passPercentage,
    ranks: marksList.map((m) => ({
      markId: m._id,
      studentId: m.student?._id || m.student,
      admissionNo: m.student?.admissionNo || '',
      studentName: m.student?.fullName || 'Student',
      rank: m.rankInClass,
      totalMarks: m.totalMarksObtained,
      totalMaxMarks: m.totalMaxMarks,
      percentage: m.percentage,
      gpa: m.gpa,
      grade: m.overallGrade,
      status: m.resultStatus,
      verificationStatus: m.verificationStatus || 'SUBMITTED',
      isPublished: Boolean(m.isPublished),
    })),
  };
};

const canUserPublishResults = async (user) => {
  if (!user) return false;
  const role = String(user.role || '').toUpperCase();
  if (DEFAULT_PUBLISH_ROLES.has(role)) return true;
  if (['SUB_ADMIN', 'OFFICE', 'ADMIN', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(role)) {
    const dbUser = await User.findById(user._id).select('permissions').lean();
    if (dbUser?.permissions?.canPublishResults || user.permissions?.canPublishResults) {
      return true;
    }
    const { SubAdminPermission } = require('../models/subAdminPermission.model');
    const pbac = await SubAdminPermission.findOne({ user: user._id }).select('modulePermissions').lean();
    return Boolean(pbac?.modulePermissions?.examinations?.publish);
  }
  return false;
};

const publishExamResults = async (examId, user, { publish = true } = {}) => {
  const allowed = await canUserPublishResults(user);
  if (!allowed) {
    throw ApiError.forbidden(
      'Result publication requires Super Admin / Principal authorization or explicit Result Publication permission.',
      'PUBLISH_PERMISSION_REQUIRED'
    );
  }

  const exam = await Exam.findById(examId);
  if (!exam) {
    throw ApiError.notFound('Examination not found');
  }

  exam.isPublished = Boolean(publish);
  exam.publishedAt = publish ? new Date() : null;
  exam.publishedBy = publish ? user._id : null;
  if (publish) {
    exam.status = 'COMPLETED';
  }
  await exam.save();

  await ExamMark.updateMany({ exam: examId }, { isPublished: Boolean(publish) });

  if (publish) {
    try {
      const { dispatchResultPublished } = require('./notificationDispatcher.service');
      await dispatchResultPublished({
        exam,
        classSection: (exam.classes || []).join(', ') || 'All Classes',
        term: exam.name || exam.examType || 'Examination Results',
        publishedBy: user.fullName || user.username || 'Principal',
      });
    } catch (_) {}
  }

  return {
    examId: exam._id,
    name: exam.name,
    isPublished: Boolean(publish),
    publishedAt: exam.publishedAt,
    message: publish
      ? `Results for ${exam.name} have been officially published to Students and Parents`
      : `Results for ${exam.name} have been unpublished back to Draft`,
  };
};

const updateExamPublishPermission = async (targetUserId, canPublishResults, currentUser) => {
  if (!['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(currentUser.role)) {
    throw ApiError.forbidden('Only Principal or Super Admin can grant or revoke result publication permission');
  }
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw ApiError.badRequest('Invalid User ID');
  }
  const updated = await User.findByIdAndUpdate(
    targetUserId,
    { $set: { 'permissions.canPublishResults': Boolean(canPublishResults) } },
    { new: true }
  ).select('fullName username role permissions');
  if (!updated) throw ApiError.notFound('User not found');
  return updated;
};

const updateClassExamSetup = async (examId, { classes, classConfigs } = {}) => {
  const exam = await Exam.findById(examId);
  if (!exam) throw ApiError.notFound('Examination not found');

  if (Array.isArray(classes)) {
    exam.classes = classes.map((c) => normalizeClassName(c)).filter(Boolean);
  }
  if (Array.isArray(classConfigs)) {
    exam.classConfigs = classConfigs.map((cfg) => ({
      className: normalizeClassName(cfg.className),
      section: cfg.section ? normalizeSectionName(cfg.section) : 'ALL',
      maxMarks: Number(cfg.maxMarks) || 100,
      passMarks: Number(cfg.passMarks) || 35,
      subjects: Array.isArray(cfg.subjects) ? cfg.subjects.map((s) => String(s).trim()).filter(Boolean) : [],
    }));
    // Keep exam.classes synced
    const cfgClasses = exam.classConfigs.map((c) => c.className);
    exam.classes = Array.from(new Set([...(exam.classes || []), ...cfgClasses]));
  }
  await exam.save();
  return exam;
};

const getSubjectMarksSheet = async (examId, rawClassName, rawSection, subjectName) => {
  const exam = await Exam.findById(examId).lean();
  if (!exam) throw ApiError.notFound('Examination not found');

  const className = normalizeClassName(rawClassName);
  const section = normalizeSectionName(rawSection || 'A');

  const students = await Student.find({ class: className, section, status: 'ACTIVE' })
    .select('admissionNo rollNo fullName')
    .sort({ rollNo: 1, fullName: 1 })
    .lean();

  const existingMarks = await ExamMark.find({ exam: examId, class: className, section }).lean();
  const markMap = new Map(existingMarks.map((m) => [String(m.student), m]));

  const schedule = await ExamSchedule.findOne({
    exam: examId,
    class: className,
    subject: { $regex: new RegExp(`^${String(subjectName || '').trim()}$`, 'i') },
  }).lean();

  const classCfg = (exam.classConfigs || []).find((c) => normalizeClassName(c.className) === className);
  const maxMarks = schedule ? schedule.maxMarks : (classCfg?.maxMarks || 100);
  const passMarks = schedule ? schedule.passMarks : (classCfg?.passMarks || 35);

  const roster = students.map((stu) => {
    const em = markMap.get(String(stu._id));
    const subEntry = em?.subjectMarks?.find(
      (sm) => sm.subject.toLowerCase() === String(subjectName || '').trim().toLowerCase()
    );
    return {
      studentId: stu._id,
      admissionNo: stu.admissionNo,
      rollNo: stu.rollNo || '-',
      fullName: stu.fullName,
      markId: em?._id || null,
      marksObtained: subEntry ? subEntry.marksObtained : '',
      isAbsent: subEntry ? Boolean(subEntry.isAbsent) : false,
      grade: subEntry ? subEntry.grade : '—',
      remarks: subEntry ? subEntry.remarks : '',
      verificationStatus: em?.verificationStatus || 'DRAFT',
      verifiedByName: em?.verifiedByName || '',
      hasEntry: Boolean(subEntry),
    };
  });

  return {
    examId,
    examName: exam.name,
    class: className,
    section,
    subject: subjectName,
    maxMarks,
    passMarks,
    students: roster,
  };
};

const verifyExamMarks = async (examId, { className: rawClass, section: rawSec, decision = 'VERIFIED', remarks = '' } = {}, user) => {
  if (!AUTHORIZED_EXAM_MANAGEMENT_ROLES.has(user.role)) {
    throw ApiError.forbidden('Only authorised examination personnel can verify marks');
  }
  const nextStatus = decision === 'RETURNED' ? 'RETURNED' : 'VERIFIED';
  const filter = { exam: examId };
  if (rawClass && rawClass !== 'ALL') filter.class = normalizeClassName(rawClass);
  if (rawSec && rawSec !== 'ALL') filter.section = normalizeSectionName(rawSec);

  const count = await ExamMark.countDocuments(filter);
  if (count === 0) {
    throw ApiError.notFound('No entered marks found matching this examination and class selection');
  }

  await ExamMark.updateMany(filter, {
    $set: {
      verificationStatus: nextStatus,
      verifiedBy: user._id,
      verifiedByName: user.fullName || user.username || 'Authorised Verifier',
      verifiedAt: new Date(),
      verificationRemarks: String(remarks || '').trim(),
    },
  });

  const updated = await ExamMark.find(filter)
    .populate('student', 'admissionNo fullName rollNo')
    .sort({ rankInClass: 1, totalMarksObtained: -1 })
    .lean();

  return {
    examId,
    verificationStatus: nextStatus,
    verifiedCount: updated.length,
    marks: updated,
    message: `${updated.length} student mark sheet(s) marked ${nextStatus}.`,
  };
};

const generateExamReportCards = async (examId, { className: rawClass, section: rawSec, studentId } = {}, user) => {
  const exam = await Exam.findById(examId).lean();
  if (!exam) throw ApiError.notFound('Examination not found');

  const filter = { exam: examId };
  if (rawClass && rawClass !== 'ALL') filter.class = normalizeClassName(rawClass);
  if (rawSec && rawSec !== 'ALL') filter.section = normalizeSectionName(rawSec);
  if (studentId && mongoose.Types.ObjectId.isValid(studentId)) filter.student = studentId;

  const markDocs = await ExamMark.find(filter)
    .populate('student', 'admissionNo fullName class section rollNo dateOfBirth parentGuardian parentName attendancePercentage')
    .sort({ rankInClass: 1, totalMarksObtained: -1 })
    .lean();

  if (markDocs.length === 0) {
    throw ApiError.notFound('No marks records found to generate report cards');
  }

  const generated = [];
  for (const m of markDocs) {
    const stu = m.student || {};
    const stuClass = normalizeClassName(stu.class || m.class);
    const stuSec = normalizeSectionName(stu.section || m.section || 'A');
    const reportCardNumber = `RC-${(exam.academicYear || '2026').slice(0, 4)}-${stu.admissionNo || String(stu._id).slice(-4)}-${String(exam._id).slice(-4)}`.toUpperCase();

    const subjectsPayload = (m.subjectMarks || []).map((sm) => ({
      subjectName: sm.subject,
      maxMarks: sm.maxMarks || 100,
      internalMarks: 0,
      externalMarks: sm.marksObtained || 0,
      totalMarks: sm.marksObtained || 0,
      percentage: sm.maxMarks > 0 ? Math.round(((sm.marksObtained || 0) / sm.maxMarks) * 1000) / 10 : 0,
      grade: sm.grade || 'A',
      gradePoint: sm.gradePoint || 0,
      resultStatus: sm.isAbsent || (sm.marksObtained || 0) < (sm.passMarks || 35) ? 'FAILED' : 'PASSED',
      teacherRemarks: sm.remarks || '',
    }));

    const promotionStatus = m.resultStatus === 'PASSED' ? 'Passed' : m.resultStatus === 'FAILED' ? 'Supplementary Examination Required' : 'Result Awaited';

    const rc = await ReportCard.findOneAndUpdate(
      { student: stu._id, exam: exam._id },
      {
        reportCardNumber,
        student: stu._id,
        admissionNo: stu.admissionNo || 'N/A',
        studentName: stu.fullName || 'Student',
        class: stuClass,
        section: stuSec,
        rollNo: stu.rollNo || '-',
        fatherName: stu.parentGuardian?.fatherName || stu.parentName || '',
        motherName: stu.parentGuardian?.motherName || '',
        exam: exam._id,
        examName: exam.name,
        academicYear: exam.academicYear || '2026-2027',
        subjects: subjectsPayload,
        scholasticSummary: {
          totalMaxMarks: m.totalMaxMarks || 0,
          totalObtainedMarks: m.totalMarksObtained || 0,
          overallPercentage: m.percentage || 0,
          overallGrade: m.overallGrade || 'A',
          gpa: m.gpa || 0,
          rankInClass: m.rankInClass || null,
          resultStatus: m.resultStatus || 'PASSED',
        },
        attendanceSummary: {
          attendancePercentage: stu.attendancePercentage ?? 0,
        },
        promotionDetails: {
          resultStatus: m.resultStatus === 'PASSED' ? 'Passed' : 'Failed',
          promotionStatus,
          currentClass: `${stuClass} - ${stuSec}`,
          academicYear: exam.academicYear || '2026-2027',
        },
        workflowStage: exam.isPublished ? 'PUBLISHED' : m.verificationStatus === 'VERIFIED' ? 'ACADEMIC_VERIFIED' : 'PREVIEWED',
        approval: {
          status: m.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'DRAFT',
          verifiedBy: m.verifiedByName || '',
          verifiedAt: m.verifiedAt || undefined,
        },
        publication: {
          isPublished: Boolean(exam.isPublished),
          publishedAt: exam.publishedAt || undefined,
          publishedBy: exam.publishedBy || undefined,
        },
        generatedBy: user._id,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    generated.push({
      ...rc,
      totalMarksObtained: rc.scholasticSummary?.totalObtainedMarks ?? m.totalMarksObtained ?? 0,
      totalMaxMarks: rc.scholasticSummary?.totalMaxMarks ?? m.totalMaxMarks ?? 0,
      overallPercentage: rc.scholasticSummary?.overallPercentage ?? m.percentage ?? 0,
      overallGrade: rc.scholasticSummary?.overallGrade ?? m.overallGrade ?? 'A',
      gpa: rc.scholasticSummary?.gpa ?? m.gpa ?? 0,
      rankInClass: rc.scholasticSummary?.rankInClass ?? m.rankInClass ?? null,
      promotionStatus: rc.promotionDetails?.promotionStatus || promotionStatus,
    });
  }

  return {
    examId: exam._id,
    examName: exam.name,
    academicYear: exam.academicYear,
    totalGenerated: generated.length,
    reportCards: generated,
  };
};

const getPreviousExamsArchive = async (query = {}) => {
  const filter = {
    $or: [{ isPublished: true }, { status: 'COMPLETED' }],
  };
  if (query.academicYear && query.academicYear !== 'ALL') {
    filter.academicYear = String(query.academicYear).trim();
  }
  if (query.examType && query.examType !== 'ALL') {
    filter.examType = String(query.examType).trim();
  }

  const exams = await Exam.find(filter)
    .populate('createdBy publishedBy', 'fullName role')
    .sort({ startDate: -1 })
    .lean();

  const examIds = exams.map((e) => e._id);
  const markAgg = await ExamMark.aggregate([
    { $match: { exam: { $in: examIds } } },
    {
      $group: {
        _id: '$exam',
        studentsCount: { $sum: 1 },
        passedCount: { $sum: { $cond: [{ $eq: ['$resultStatus', 'PASSED'] }, 1, 0] } },
        avgPercentage: { $avg: '$percentage' },
      },
    },
  ]);
  const aggMap = new Map(markAgg.map((a) => [String(a._id), a]));

  return {
    total: exams.length,
    exams: exams.map((ex) => {
      const a = aggMap.get(String(ex._id));
      return {
        ...ex,
        studentsEvaluated: a?.studentsCount || 0,
        passedCount: a?.passedCount || 0,
        passPercentage: a?.studentsCount ? Math.round((a.passedCount / a.studentsCount) * 1000) / 10 : 0,
        averagePercentage: a?.avgPercentage ? Math.round(a.avgPercentage * 10) / 10 : 0,
      };
    }),
  };
};

const getStudentResult = async (examId, studentId, user) => {
  const exam = await Exam.findById(examId);
  if (!exam) {
    throw ApiError.notFound('Examination not found');
  }

  if (['STUDENT', 'PARENT'].includes(user.role) && !exam.isPublished) {
    throw ApiError.forbidden('Results for this examination have not been published yet');
  }

  const mark = await ExamMark.findOne({ exam: examId, student: studentId })
    .populate('student', 'admissionNo fullName class section rollNo parentName')
    .populate('exam', 'name examType academicYear startDate endDate');

  if (!mark) {
    throw ApiError.notFound('Result record not found for this examination and student');
  }

  return mark;
};

const getStudentReportCards = async (studentId, user) => {
  const student = await Student.findById(studentId);
  if (!student) {
    throw ApiError.notFound('Student not found');
  }

  const marks = await ExamMark.find({
    student: studentId,
    isPublished: true,
  })
    .populate('exam', 'name examType academicYear startDate endDate')
    .sort({ createdAt: -1 });

  return {
    student: {
      id: student._id,
      fullName: student.fullName,
      admissionNo: student.admissionNo,
      class: student.class,
      section: student.section,
      rollNo: student.rollNo,
    },
    totalExams: marks.length,
    reportCards: marks,
  };
};

const getClassMarksDossier = async (examId, rawClassName, rawSection) => {
  const className = normalizeClassName(rawClassName);
  const section = normalizeSectionName(rawSection || 'A');
  const marks = await ExamMark.find({
    exam: examId,
    class: className,
    section,
  })
    .populate('student', 'admissionNo fullName rollNo')
    .sort({ rankInClass: 1, totalMarksObtained: -1 });

  return marks;
};

const updateExam = async (examId, updateData, user) => {
  const exam = await Exam.findById(examId);
  if (!exam) throw ApiError.notFound('Exam not found');

  const allowedFields = [
    'name', 'examType', 'academicYear', 'startDate', 'endDate',
    'classes', 'description', 'timings', 'subjectsCovered',
    'hallTicketStatus', 'actionLabel', 'status', 'isPublished'
  ];

  allowedFields.forEach((field) => {
    if (updateData[field] !== undefined) {
      if (field === 'startDate' || field === 'endDate') {
        exam[field] = new Date(updateData[field]);
      } else {
        exam[field] = updateData[field];
      }
    }
  });

  if (exam.startDate > exam.endDate) {
    throw ApiError.badRequest('Exam start date cannot be after end date');
  }

  await exam.save();
  return exam;
};

module.exports = {
  createExam,
  getExams,
  getExamById,
  updateExam,
  updateClassExamSetup,
  createSchedule,
  getExamSchedule,
  getSubjectMarksSheet,
  enterSubjectMarks,
  modifyStudentMark,
  verifyExamMarks,
  calculateExamResults,
  canUserPublishResults,
  publishExamResults,
  updateExamPublishPermission,
  generateExamReportCards,
  getPreviousExamsArchive,
  getStudentResult,
  getStudentReportCards,
  getClassMarksDossier,
};
