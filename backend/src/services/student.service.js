const mongoose = require('mongoose');
const { Student, STATUS_VALUES, normalizeClassName, normalizeSectionName } = require('../models/student.model');
const { User } = require('../models/user.model');
const { Teacher } = require('../models/teacher.model');
const ClassSection = require('../models/classSection.model');
const { AttendanceRecord } = require('../models/attendance.model');
const { Exam, ExamMark } = require('../models/exam.model');
const Fee = require('../models/fee.model');
const Receipt = require('../models/receipt.model');
const { StudentDocument } = require('../models/studentDocument.model');
const StudentExit = require('../models/studentExit.model');
const SmsLog = require('../models/smsLog.model');
const { PtmRecord } = require('../models/ptmRecord.model');
const QueryFeatures = require('../utils/queryFeatures');
const ApiError = require('../utils/apiError');
const { calculateAttendancePercentage, buildMonthlyAttendanceBreakdown, getAcademicYearBounds } = require('../utils/attendanceCalculator');

const PRESENT_STATUSES = new Set(['PRESENT', 'LATE', 'HALF_DAY']);

async function computeStudentDossierMetrics(student) {
  const studentId = student._id;
  const enrolmentDate = student.createdAt ? new Date(student.createdAt) : null;
  const attendanceFilter = enrolmentDate
    ? { student: studentId, date: { $gte: new Date(enrolmentDate.getFullYear(), enrolmentDate.getMonth(), enrolmentDate.getDate()) } }
    : { student: studentId };

  const [attendanceRecords, examMarks, classExams, feeRecords, latestReceipts, assignedTeacher, classSecDoc, studentDocs, smsDispatches, ptmRecords] = await Promise.all([
    AttendanceRecord.find(attendanceFilter).select('status date').lean(),
    ExamMark.find({ student: studentId })
      .populate('exam', 'name examType academicYear startDate endDate status isPublished')
      .sort({ createdAt: 1 })
      .lean(),
    Exam.find({
      $or: [{ classes: student.class }, { classes: { $size: 0 } }],
    })
      .select('name examType academicYear startDate endDate status isPublished classes')
      .sort({ startDate: 1 })
      .lean(),
    Fee.find({ student: studentId }).sort({ academicYear: -1, createdAt: -1 }).lean(),
    Receipt.find({ student: studentId }).sort({ paymentDate: -1, createdAt: -1 }).limit(1).lean(),
    Teacher.findOne({
      status: 'ACTIVE',
      assignedClasses: {
        $elemMatch: {
          class: student.class,
          section: student.section || 'A',
          isClassTeacher: true,
        },
      },
    }).select('fullName').lean(),
    ClassSection.findOne({
      class: student.class,
      section: student.section || 'A',
    }).populate('classTeacher', 'fullName').lean(),
    StudentDocument.find({ student: studentId }).sort({ createdAt: -1 }).lean(),
    SmsLog.find({
      $or: [
        { student: studentId },
        ...(student.admissionNo ? [{ admissionNo: student.admissionNo }] : []),
      ],
    }).sort({ createdAt: -1 }).lean(),
    PtmRecord.find({ student: studentId }).sort({ date: -1, createdAt: -1 }).lean(),
  ]);

  const currentClassTeacher =
    (assignedTeacher && assignedTeacher.fullName) ||
    (classSecDoc && classSecDoc.classTeacher && classSecDoc.classTeacher.fullName) ||
    '';

  const monthlyAtt = buildMonthlyAttendanceBreakdown(attendanceRecords, {
    academicYear: student.academicYear,
    enrolmentDate: student.createdAt,
  });
  const attendancePercentage = monthlyAtt.percentage;

  let gpa = null;
  if (examMarks.length > 0) {
    const validGpas = examMarks
      .map((m) => {
        if (typeof m.gpa === 'number' && m.gpa > 0) return m.gpa;
        if (typeof m.percentage === 'number' && m.percentage > 0) return Number((m.percentage / 10).toFixed(2));
        if (m.totalMaxMarks > 0) return Number((((m.totalMarksObtained || 0) / m.totalMaxMarks) * 10).toFixed(2));
        return null;
      })
      .filter((v) => v !== null);
    if (validGpas.length > 0) {
      gpa = Number((validGpas.reduce((sum, v) => sum + v, 0) / validGpas.length).toFixed(1));
    }
  }

  let totalAmount = 0;
  let previousYearDues = 0;
  let currentYearFee = 0;
  let paidAmount = 0;
  let dueAmount = 0;
  let feeStatus = 'Pending';
  let clearanceStatus = 'Unpaid';
  let nextDueDate = null;

  if (feeRecords.length > 0) {
    for (const f of feeRecords) {
      const fTotal = Number(f.totalAmount) || 0;
      const fPrev = Number(f.previousYearDues) || 0;
      const fCurr = Number(f.currentYearFee) || Math.max(0, fTotal - fPrev);
      totalAmount += fTotal;
      previousYearDues += fPrev;
      currentYearFee += fCurr;
      paidAmount += Number(f.paidAmount) || 0;
      dueAmount += Number(f.dueAmount) || 0;
      if ((Number(f.dueAmount) || 0) > 0 && f.dueDate) {
        if (!nextDueDate || new Date(f.dueDate) < new Date(nextDueDate)) {
          nextDueDate = f.dueDate;
        }
      }
    }
    if (dueAmount <= 0 && totalAmount > 0 && paidAmount > 0) {
      feeStatus = 'Paid';
      clearanceStatus = 'Paid';
    } else if (paidAmount > 0) {
      feeStatus = 'Partial';
      clearanceStatus = 'Partially Paid';
    } else {
      feeStatus = 'Pending';
      clearanceStatus = 'Unpaid';
    }
  }

  const latestRec = Array.isArray(latestReceipts) && latestReceipts[0] ? latestReceipts[0] : null;
  const latestReceipt = latestRec
    ? {
        receiptNumber: latestRec.receiptNumber,
        amountPaid: latestRec.amountPaid,
        paymentDate: latestRec.paymentDate || latestRec.createdAt,
        paymentMode: latestRec.paymentMode || 'Accounts Counter',
        reconciledBy: latestRec.issuedBy || 'Accounts Staff',
      }
    : null;

  const td = student.transportDetails || {};
  const isTransportAssigned = Boolean(td.isApplicable && td.assignedRoute && td.assignedRoute.trim());

  const smsGatewayConfigured = Boolean(
    process.env.SMS_GATEWAY_API_KEY ||
    process.env.SMS_API_KEY ||
    process.env.TWILIO_ACCOUNT_SID ||
    process.env.MSG91_AUTH_KEY
  );

  const photoDoc = (studentDocs || []).find(
    (d) => d.fileUrl && /photo|passport/i.test(`${d.docType || ''} ${d.title || ''}`)
  );
  const resolvedPhotoUrl = student.photoUrl || student.avatar || (photoDoc && photoDoc.fileUrl) || '';

  return {
    photoUrl: resolvedPhotoUrl,
    attendance: {
      attended: monthlyAtt.attended,
      total: monthlyAtt.total,
      absent: monthlyAtt.absent,
      percentage: attendancePercentage,
      presentDays: monthlyAtt.attended,
      totalWorkingDays: monthlyAtt.total,
      academicYear: monthlyAtt.academicYear,
      academicYearLabel: monthlyAtt.academicYearLabel,
      monthlyBreakdown: monthlyAtt.monthlyBreakdown,
    },
    academic: {
      gpa,
      examsCount: examMarks.length,
    },
    fee: {
      status: feeStatus,
      clearanceStatus,
      previousYearDues,
      currentYearFee,
      totalPayable: totalAmount,
      totalAmount,
      totalPaid: paidAmount,
      paidAmount,
      outstandingBalance: dueAmount,
      dueAmount,
      nextDueDate,
      latestReceipt,
      hasRecords: feeRecords.length > 0,
    },
    transport: {
      isAssigned: isTransportAssigned,
      route: isTransportAssigned ? td.assignedRoute.trim() : null,
      busNumber: isTransportAssigned ? (td.busNumber || '') : '',
      pickupStop: isTransportAssigned ? (td.pickupStop || '') : '',
    },
    currentClassTeacher,
    examResults: buildStudentExamResults(student, examMarks, classExams),
    communication: {
      smsGatewayConfigured,
      dispatches: (smsDispatches || []).map((d) => ({
        _id: d._id,
        id: String(d._id),
        category: d.category || 'GENERAL',
        channel: 'SMS',
        recipient: d.recipientPhone || '',
        recipientName: d.recipientName || '',
        message: d.message,
        gateway: d.gateway || 'SMS Gateway',
        status: d.status || 'DELIVERED',
        referenceId: `ACK #${String(d._id).slice(-6).toUpperCase()}`,
        dispatchedAt: d.deliveredAt || d.createdAt,
      })),
      ptmRecords: (ptmRecords || []).map((p) => ({
        _id: p._id,
        id: String(p._id),
        meetingTitle: p.meetingTitle,
        date: p.date,
        academicYear: p.academicYear,
        guardianName: p.guardianName,
        teacherName: p.teacherName,
        focusNotes: p.focusNotes || '',
        guardianFeedback: p.guardianFeedback || '',
        attendanceStatus: p.attendanceStatus || 'Attended',
        referenceCode: p.referenceCode || '',
      })),
    },
    documents: (studentDocs || []).map((d) => ({
      _id: d._id,
      id: String(d._id),
      category: d.category || 'Identification',
      docType: d.docType || d.title || 'Document',
      title: d.title || d.docType || 'Document',
      docNumber: d.docNumber || '',
      fileName: d.fileName || '',
      fileUrl: d.fileUrl || '',
      status: d.status || 'Pending Verification',
      uploadedAt: d.createdAt,
    })),
  };
}

function buildStudentExamResults(student, examMarks = [], classExams = []) {
  const defaultAy = student.academicYear || getAcademicYearBounds('', new Date()).academicYear;
  const markByExamId = new Map();

  for (const m of examMarks) {
    const exId = m.exam && m.exam._id ? String(m.exam._id) : String(m.exam || '');
    if (exId) markByExamId.set(exId, m);
  }

  const examMap = new Map();
  for (const ex of classExams) {
    examMap.set(String(ex._id), ex);
  }
  for (const m of examMarks) {
    if (m.exam && m.exam._id && !examMap.has(String(m.exam._id))) {
      examMap.set(String(m.exam._id), m.exam);
    }
  }

  const exams = Array.from(examMap.values()).map((ex) => {
    const exId = String(ex._id);
    const m = markByExamId.get(exId) || null;
    const subjects = m && Array.isArray(m.subjectMarks)
      ? m.subjectMarks.map((sm) => ({
          subject: sm.subject,
          maxMarks: Number(sm.maxMarks) || 100,
          marksScored: sm.isAbsent ? 'AB' : (Number(sm.marksObtained) || 0),
          isAbsent: Boolean(sm.isAbsent),
          grade: sm.grade || '—',
          gradePoint: sm.gradePoint !== undefined ? sm.gradePoint : null,
        }))
      : [];

    const hasMarks = subjects.length > 0;
    const totalMaxMarks = hasMarks
      ? subjects.reduce((sum, s) => sum + s.maxMarks, 0)
      : (m && m.totalMaxMarks ? Number(m.totalMaxMarks) : 0);
    const totalMarksScored = hasMarks
      ? subjects.reduce((sum, s) => sum + (s.isAbsent ? 0 : (Number(s.marksScored) || 0)), 0)
      : (m && m.totalMarksObtained ? Number(m.totalMarksObtained) : 0);
    const percentage = totalMaxMarks > 0
      ? Number(((totalMarksScored / totalMaxMarks) * 100).toFixed(1))
      : null;

    let standing = 'No Marks Recorded';
    if (hasMarks && percentage !== null) {
      if (percentage >= 90) standing = 'Outstanding';
      else if (percentage >= 75) standing = 'Distinction';
      else if (percentage >= 60) standing = 'First Class';
      else if (percentage >= 35) standing = 'Pass';
      else standing = 'Needs Improvement';
    }

    let approvalStatus = 'Pending Marks Entry';
    if (hasMarks) {
      if (m && m.resultStatus === 'PENDING') approvalStatus = 'Pending Principal Approval';
      else if (ex.isPublished) approvalStatus = 'Approved & Published';
      else approvalStatus = 'Draft / Recorded';
    } else if (ex.status && ex.status !== 'COMPLETED') {
      approvalStatus = ex.status;
    }

    return {
      examId: exId,
      examName: ex.name || 'Assessment',
      examType: ex.examType || 'UNIT_TEST',
      academicYear: ex.academicYear || defaultAy,
      examStatus: ex.status || 'UPCOMING',
      isPublished: Boolean(ex.isPublished),
      approvalStatus,
      hasMarks,
      subjects,
      totalMaxMarks,
      totalMarksScored,
      percentage,
      standing,
    };
  });

  const yearSet = new Set([defaultAy, ...exams.map((e) => e.academicYear).filter(Boolean)]);
  const availableAcademicYears = Array.from(yearSet).sort((a, b) => b.localeCompare(a));

  return {
    defaultAcademicYear: defaultAy,
    availableAcademicYears,
    exams,
  };
}

function buildLiveEnrolmentHistory(student, dossierMetrics) {
  const currentAy = student.academicYear || '2026-2027';
  const currentClass = normalizeClassName(student.class);
  const currentSec = normalizeSectionName(student.section || 'A');
  const currentTeacher = (dossierMetrics && dossierMetrics.currentClassTeacher) || '';
  const currentAtt = dossierMetrics && dossierMetrics.attendance ? dossierMetrics.attendance.percentage : null;
  const currentClearance = dossierMetrics && dossierMetrics.fee && dossierMetrics.fee.status === 'Paid' ? 'Cleared' : 'Pending';
  const currentStanding = student.status === 'ACTIVE' ? 'Current Active' : (student.status || 'Inactive');

  const rawHistory = Array.isArray(student.enrolmentHistory) ? student.enrolmentHistory : [];
  const byAy = new Map();

  for (const h of rawHistory) {
    if (!h || !h.academicYear) continue;
    const ay = String(h.academicYear).trim();
    byAy.set(ay, {
      academicYear: ay,
      class: normalizeClassName(h.class),
      section: normalizeSectionName(h.section || 'A'),
      classTeacher: h.classTeacher || '',
      attendancePercentage: h.attendancePercentage !== undefined ? h.attendancePercentage : null,
      finalStanding: h.finalStanding || 'Promoted',
      clearance: h.clearance || 'Pending',
      isCurrent: ay === currentAy,
    });
  }

  byAy.set(currentAy, {
    academicYear: currentAy,
    class: currentClass,
    section: currentSec,
    classTeacher: currentTeacher || (byAy.get(currentAy) && byAy.get(currentAy).classTeacher) || '',
    attendancePercentage: currentAtt,
    finalStanding: currentStanding,
    clearance: currentClearance,
    isCurrent: true,
  });

  return Array.from(byAy.values()).sort((a, b) => b.academicYear.localeCompare(a.academicYear));
}

class StudentService {
  async recalculateSectionRollNumbers({ academicYear, className, section = 'A', schoolId } = {}) {
    if (!className) return [];

    const filter = {
      status: 'ACTIVE',
      class: String(className).trim(),
      section: String(section || 'A').trim(),
    };
    if (academicYear) filter.academicYear = String(academicYear).trim();
    if (schoolId) filter.schoolId = String(schoolId).trim().toUpperCase();

    const students = await Student.find(filter)
      .select('_id fullName admissionNo')
      .lean();

    if (students.length === 0) return [];

    students.sort((a, b) => {
      const nameA = (a.fullName || '').trim();
      const nameB = (b.fullName || '').trim();
      const cmp = nameA.localeCompare(nameB, 'en', { sensitivity: 'base' });
      if (cmp !== 0) return cmp;
      return (a.admissionNo || '').localeCompare(b.admissionNo || '', 'en', { sensitivity: 'base' });
    });

    const ops = students.map((stu, index) => ({
      updateOne: {
        filter: { _id: stu._id },
        update: { $set: { rollNo: String(index + 1) } },
      },
    }));

    await Student.bulkWrite(ops);

    return students.map((stu, index) => ({
      _id: stu._id,
      admissionNo: stu.admissionNo,
      fullName: stu.fullName,
      rollNo: String(index + 1),
    }));
  }

  async getStudents(queryString = {}, currentUser = null, effectivePermissions = null) {
    const baseFilter = {};

    if (currentUser) {
      if (currentUser.role === 'STUDENT') {
        baseFilter.$or = [
          { user: currentUser._id },
          { admissionNo: currentUser.studentProfile?.admissionNo || '__NONE__' },
        ];
      } else if (currentUser.role === 'PARENT') {
        const childrenIds = currentUser.children || [];
        baseFilter.$or = [
          { parentUser: currentUser._id },
          { user: { $in: childrenIds } },
          { _id: { $in: childrenIds } },
        ];
      } else if (currentUser.role === 'TEACHER') {
        const assigned = currentUser.assignedClasses || [];
        if (assigned.length === 0) {
          baseFilter._id = null;
        } else {
          baseFilter.$or = assigned.map((a) => ({
            class: a.class,
            ...(a.section ? { section: a.section } : {}),
          }));
        }
      } else if (effectivePermissions?.hierarchyTier === 'SUB_ADMIN') {
        if (effectivePermissions.recordScope === 'ASSIGNED_CLASSES') {
          const assigned = (effectivePermissions.assignedClasses && effectivePermissions.assignedClasses.length > 0)
            ? effectivePermissions.assignedClasses
            : currentUser.assignedClasses || [];
          if (assigned.length === 0) {
            baseFilter._id = null;
          } else {
            baseFilter.$or = assigned.map((a) => ({
              class: String(a.class || '').replace(/^class\s+/i, '').trim(),
              ...(a.section ? { section: String(a.section).trim().toUpperCase() } : {}),
            }));
          }
        } else if (effectivePermissions.recordScope === 'OWN_RECORDS') {
          baseFilter.createdBy = currentUser._id;
        }
      }
    }

    const mongooseQuery = Student.find(baseFilter).populate(
      'parentUser',
      'fullName phone email'
    );

    const queryFeatures = new QueryFeatures(mongooseQuery, queryString)
      .search(['fullName', 'admissionNo', 'rollNo', 'parentName', 'phone', 'address'])
      .filter()
      .sort('class:asc,rollNo:asc')
      .paginate(10, 2000);

    const result = await queryFeatures.execute();
    const records = result.records || [];
    if (records.length === 0) return result;

    const studentIds = records.map((r) => r._id);
    const [attAgg, markAgg, feeAgg] = await Promise.all([
      AttendanceRecord.aggregate([
        { $match: { student: { $in: studentIds } } },
        {
          $group: {
            _id: '$student',
            totalDays: { $sum: 1 },
            presentDays: {
              $sum: {
                $cond: [{ $in: [{ $toUpper: '$status' }, ['PRESENT', 'LATE', 'HALF_DAY']] }, 1, 0],
              },
            },
          },
        },
      ]),
      ExamMark.aggregate([
        { $match: { student: { $in: studentIds } } },
        {
          $group: {
            _id: '$student',
            examsCount: { $sum: 1 },
            avgGpa: { $avg: '$gpa' },
            avgPct: { $avg: '$percentage' },
          },
        },
      ]),
      Fee.aggregate([
        { $match: { student: { $in: studentIds } } },
        {
          $group: {
            _id: '$student',
            totalAmount: { $sum: '$totalAmount' },
            paidAmount: { $sum: '$paidAmount' },
            dueAmount: { $sum: '$dueAmount' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const attMap = new Map(attAgg.map((a) => [String(a._id), a]));
    const markMap = new Map(markAgg.map((m) => [String(m._id), m]));
    const feeMap = new Map(feeAgg.map((f) => [String(f._id), f]));

    result.records = records.map((doc) => {
      const s = doc.toObject ? doc.toObject() : { ...doc };
      const sid = String(s._id);

      const att = attMap.get(sid);
      const totalWorkingDays = att ? att.totalDays : 0;
      const presentDays = att ? att.presentDays : 0;
      const attCalc = calculateAttendancePercentage(presentDays, totalWorkingDays);
      const attPct = attCalc.percentage;

      const mk = markMap.get(sid);
      let gpa = null;
      if (mk && mk.examsCount > 0) {
        if (typeof mk.avgGpa === 'number' && mk.avgGpa > 0) gpa = Number(mk.avgGpa.toFixed(1));
        else if (typeof mk.avgPct === 'number' && mk.avgPct > 0) gpa = Number((mk.avgPct / 10).toFixed(1));
      }

      const fe = feeMap.get(sid);
      let feeStatus = 'Pending';
      if (fe && fe.count > 0) {
        if (fe.dueAmount <= 0 && fe.totalAmount > 0) feeStatus = 'Paid';
        else if (fe.paidAmount > 0) feeStatus = 'Partial';
        else feeStatus = 'Pending';
      }

      const td = s.transportDetails || {};
      const isTransportAssigned = Boolean(td.isApplicable && td.assignedRoute && td.assignedRoute.trim());

      s.attendancePercentage = attPct;
      s.gpa = gpa;
      s.feeStatus = feeStatus;
      s.dossierMetrics = {
        attendance: { attended: attCalc.attended, total: attCalc.total, percentage: attPct, presentDays: attCalc.attended, totalWorkingDays: attCalc.total },
        academic: { gpa, examsCount: mk ? mk.examsCount : 0 },
        fee: {
          status: feeStatus,
          totalAmount: fe ? fe.totalAmount : 0,
          paidAmount: fe ? fe.paidAmount : 0,
          dueAmount: fe ? fe.dueAmount : 0,
          hasRecords: Boolean(fe && fe.count > 0),
        },
        transport: {
          isAssigned: isTransportAssigned,
          route: isTransportAssigned ? td.assignedRoute.trim() : null,
          busNumber: isTransportAssigned ? (td.busNumber || '') : '',
          pickupStop: isTransportAssigned ? (td.pickupStop || '') : '',
        },
      };
      return s;
    });

    return result;
  }

  async getStudentById(id, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid student ID format: '${id}'`);
    }

    const student = await Student.findById(id)
      .populate('parentUser', 'fullName phone email role')
      .populate('user', 'username email isActive lastLogin');

    if (!student) {
      throw ApiError.notFound(`Student with ID '${id}' not found`);
    }

    if (currentUser) {
      const userRole = currentUser.role;
      const userId = currentUser._id.toString();

      if (userRole === 'STUDENT') {
        const isOwn =
          (student.user && student.user._id.toString() === userId) ||
          student.admissionNo === currentUser.studentProfile?.admissionNo;
        if (!isOwn) {
          throw ApiError.forbidden('Object-level authorization failed: Students can view only their own profile.');
        }
      } else if (userRole === 'PARENT') {
        const parentChildren = (currentUser.children || []).map((c) => c.toString());
        const isChild =
          (student.parentUser && student.parentUser._id.toString() === userId) ||
          parentChildren.includes(student._id.toString()) ||
          (student.user && parentChildren.includes(student.user._id.toString()));
        if (!isChild) {
          throw ApiError.forbidden("Object-level authorization failed: Parents can view only their children's profiles.");
        }
      } else if (userRole === 'TEACHER') {
        const assigned = currentUser.assignedClasses || [];
        const isAssigned = assigned.some(
          (a) => a.class === student.class && (!a.section || a.section === student.section)
        );
        if (!isAssigned) {
          throw ApiError.forbidden(
            `Object-level authorization failed: Teachers can access only students in assigned classes (Class ${student.class}-${student.section} is not assigned).`
          );
        }
      }
    }

    const dossierMetrics = await computeStudentDossierMetrics(student);
    const enriched = student.toObject ? student.toObject() : { ...student };
    enriched.attendancePercentage = dossierMetrics.attendance.percentage;
    enriched.gpa = dossierMetrics.academic.gpa;
    enriched.feeStatus = dossierMetrics.fee.status;
    enriched.enrolmentHistory = buildLiveEnrolmentHistory(enriched, dossierMetrics);
    enriched.documents = dossierMetrics.documents || [];
    enriched.photoUrl = dossierMetrics.photoUrl || enriched.photoUrl || '';
    enriched.examResults = dossierMetrics.examResults || { defaultAcademicYear: enriched.academicYear || '2026-2027', availableAcademicYears: [enriched.academicYear || '2026-2027'], exams: [] };
    enriched.communication = dossierMetrics.communication || { smsGatewayConfigured: false, dispatches: [], ptmRecords: [] };
    enriched.dossierMetrics = dossierMetrics;

    return enriched;
  }

  async createStudent(studentData, currentUser = null) {
    const admissionNo = (studentData.admissionNo || '').trim().toUpperCase();

    const existing = await Student.findOne({ admissionNo });
    if (existing) {
      throw ApiError.conflict(`Student with admission number '${admissionNo}' already exists`, 'DUPLICATE_ADMISSION_NO', {
        admissionNo: 'Admission number already registered',
      });
    }

    if (!studentData.parentUser && studentData.parentPhone) {
      const parentUser = await User.findOne({
        role: 'PARENT',
        phone: studentData.parentPhone.trim(),
      });
      if (parentUser) {
        studentData.parentUser = parentUser._id;
      }
    }

    const normClass = normalizeClassName(studentData.class);
    const normSec = normalizeSectionName(studentData.section || 'A');
    const normAy = studentData.academicYear || '2026-2027';

    const cleanPayload = { ...studentData };
    if (!cleanPayload.bloodGroup) delete cleanPayload.bloodGroup;
    if (!cleanPayload.guardianDetails && (cleanPayload.parentName || cleanPayload.parentPhone || cleanPayload.email)) {
      cleanPayload.guardianDetails = {
        name: cleanPayload.parentName || '',
        relation: cleanPayload.guardianRelationship || 'Parent',
        phone: cleanPayload.parentPhone || cleanPayload.phone || '',
        email: cleanPayload.email || '',
        isVerified: true,
        verifiedAt: new Date(),
        verifiedBy: currentUser ? currentUser._id : undefined,
      };
    }

    const newStudent = await Student.create({
      ...cleanPayload,
      admissionNo,
      studentId: studentData.studentId || `STU-${admissionNo}`,
      class: normClass,
      section: normSec,
      academicYear: normAy,
      admissionAcademicYear: studentData.admissionAcademicYear || normAy,
      admissionClass: studentData.admissionClass || normClass,
      enrolmentHistory: Array.isArray(studentData.enrolmentHistory) && studentData.enrolmentHistory.length > 0
        ? studentData.enrolmentHistory
        : [
            {
              academicYear: normAy,
              class: normClass,
              section: normSec,
              finalStanding: 'Current Active',
              clearance: 'Pending',
              isCurrent: true,
            },
          ],
    });

    if (newStudent.parentUser) {
      await User.findByIdAndUpdate(newStudent.parentUser, {
        $addToSet: { children: newStudent._id },
      });
    }

    if (newStudent.status === 'ACTIVE') {
      await this.recalculateSectionRollNumbers({
        academicYear: newStudent.academicYear,
        className: newStudent.class,
        section: newStudent.section,
        schoolId: newStudent.schoolId,
      });
      const refreshed = await Student.findById(newStudent._id);
      if (refreshed) return refreshed;
    }

    return newStudent;
  }

  async updateStudent(id, updateData, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid student ID format: '${id}'`);
    }

    const student = await Student.findById(id);
    if (!student) {
      throw ApiError.notFound(`Student with ID '${id}' not found`);
    }

    if (currentUser && currentUser.role === 'TEACHER') {
      const assigned = currentUser.assignedClasses || [];
      const isAssigned = assigned.some(
        (a) => a.class === student.class && (!a.section || a.section === student.section)
      );
      if (!isAssigned) {
        throw ApiError.forbidden('Teachers can only update records of students in their assigned classes');
      }

      const allowedFields = ['attendancePercentage', 'gpa', 'emergencyContact'];
      Object.keys(updateData).forEach((key) => {
        if (!allowedFields.includes(key)) {
          delete updateData[key];
        }
      });
    }

    // Enforce strict immutability of admissionNo and studentId on generic PATCH
    const auditReason = updateData.auditReason || updateData.reason || '';
    delete updateData.auditReason;
    delete updateData.reason;
    delete updateData.admissionNo;
    delete updateData.studentId;
    if (updateData.bloodGroup === '') delete updateData.bloodGroup;
    if (updateData.class !== undefined) updateData.class = normalizeClassName(updateData.class);
    if (updateData.section !== undefined) updateData.section = normalizeSectionName(updateData.section);

    if (updateData.guardianDetails && typeof updateData.guardianDetails === 'object') {
      const existingGd = student.guardianDetails ? (student.guardianDetails.toObject ? student.guardianDetails.toObject() : { ...student.guardianDetails }) : {};
      updateData.guardianDetails = {
        ...existingGd,
        ...updateData.guardianDetails,
      };
      if (updateData.guardianDetails.name && updateData.parentName === undefined) {
        updateData.parentName = updateData.guardianDetails.name;
      }
      if (updateData.guardianDetails.phone && updateData.parentPhone === undefined) {
        updateData.parentPhone = updateData.guardianDetails.phone;
      }
    } else if (updateData.parentName !== undefined || updateData.parentPhone !== undefined || updateData.guardianRelationship !== undefined) {
      const existingGd = student.guardianDetails ? (student.guardianDetails.toObject ? student.guardianDetails.toObject() : { ...student.guardianDetails }) : {};
      updateData.guardianDetails = {
        ...existingGd,
        name: updateData.parentName !== undefined ? updateData.parentName : (existingGd.name || student.parentName || ''),
        relation: updateData.guardianRelationship || existingGd.relation || 'Parent',
        phone: updateData.parentPhone !== undefined ? updateData.parentPhone : (existingGd.phone || student.parentPhone || student.phone || ''),
        email: updateData.email !== undefined ? updateData.email : (existingGd.email || student.email || ''),
      };
    }
    delete updateData.guardianRelationship;

    const prevClass = student.class;
    const prevSection = student.section;
    const prevAcademicYear = student.academicYear;
    const prevName = student.fullName;
    const prevStatus = student.status;

    Object.assign(student, updateData);
    await student.save();

    if (auditReason && currentUser) {
      try {
        const auditLogService = require('./auditLog.service');
        await auditLogService.logSensitiveChange({
          user: currentUser.fullName || currentUser.username || 'Staff',
          userId: currentUser._id,
          role: currentUser.role || 'OFFICE',
          action: 'STUDENT_RECORD_UPDATED',
          module: 'STUDENTS',
          recordReference: `${student.admissionNo} (${student.fullName})`,
          reason: auditReason,
          changedFields: Object.keys(updateData).map((k) => ({ field: k, oldValue: 'Previous', newValue: String(updateData[k] ?? '') })),
          result: 'SUCCESS',
        });
      } catch (_) {}
    }

    const sectionChanged =
      prevClass !== student.class ||
      prevSection !== student.section ||
      prevAcademicYear !== student.academicYear;
    const nameOrStatusChanged =
      prevName !== student.fullName ||
      prevStatus !== student.status;

    if (sectionChanged) {
      await this.recalculateSectionRollNumbers({
        academicYear: prevAcademicYear,
        className: prevClass,
        section: prevSection,
        schoolId: student.schoolId,
      });
    }
    if (sectionChanged || nameOrStatusChanged) {
      await this.recalculateSectionRollNumbers({
        academicYear: student.academicYear,
        className: student.class,
        section: student.section,
        schoolId: student.schoolId,
      });
      const updatedRollDoc = await Student.findById(student._id).select('rollNo').lean();
      if (updatedRollDoc) student.rollNo = updatedRollDoc.rollNo;
    }

    const dossierMetrics = await computeStudentDossierMetrics(student);
    const enriched = student.toObject ? student.toObject() : { ...student };
    enriched.attendancePercentage = dossierMetrics.attendance.percentage;
    enriched.gpa = dossierMetrics.academic.gpa;
    enriched.feeStatus = dossierMetrics.fee.status;
    enriched.enrolmentHistory = buildLiveEnrolmentHistory(enriched, dossierMetrics);
    enriched.documents = dossierMetrics.documents || [];
    enriched.photoUrl = dossierMetrics.photoUrl || enriched.photoUrl || '';
    enriched.examResults = dossierMetrics.examResults || { defaultAcademicYear: enriched.academicYear || '2026-2027', availableAcademicYears: [enriched.academicYear || '2026-2027'], exams: [] };
    enriched.communication = dossierMetrics.communication || { smsGatewayConfigured: false, dispatches: [], ptmRecords: [] };
    enriched.dossierMetrics = dossierMetrics;

    return enriched;
  }

  async deleteStudent(id, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid student ID format: '${id}'`);
    }

    const student = await Student.findById(id);
    if (!student) {
      throw ApiError.notFound(`Student with ID '${id}' not found`);
    }

    await Student.findByIdAndDelete(id);

    if (student.parentUser) {
      await User.findByIdAndUpdate(student.parentUser, {
        $pull: { children: student._id },
      });
    }

    if (student.status === 'ACTIVE') {
      await this.recalculateSectionRollNumbers({
        academicYear: student.academicYear,
        className: student.class,
        section: student.section,
        schoolId: student.schoolId,
      });
    }

    return {
      id: student._id,
      admissionNo: student.admissionNo,
      fullName: student.fullName,
      deleted: true,
    };
  }

  async getStudentDashboardStats(currentUser = null) {
    const activeFilter = { status: 'ACTIVE' };
    const totalStudents = await Student.countDocuments({ status: { $ne: 'DELETED' } });
    const activeStudents = await Student.countDocuments(activeFilter);
    const inactiveStudents = await Student.countDocuments({ status: { $in: ['INACTIVE', 'SUSPENDED', 'TRANSFERRED', 'WITHDRAWN', 'ARCHIVED'] } });

    const maleCount = await Student.countDocuments({ ...activeFilter, gender: 'male' });
    const femaleCount = await Student.countDocuments({ ...activeFilter, gender: 'female' });

    const paidCount = await Student.countDocuments({ ...activeFilter, feeStatus: 'Paid' });
    const partialCount = await Student.countDocuments({ ...activeFilter, feeStatus: 'Partial' });
    const pendingCount = await Student.countDocuments({ ...activeFilter, feeStatus: 'Pending' });

    const { AttendanceRecord } = require('../models/attendance.model');
    const activeStudentIds = await Student.find(activeFilter).distinct('_id');
    const [totalAttRecords, presentAttRecords] = activeStudentIds.length > 0
      ? await Promise.all([
          AttendanceRecord.countDocuments({ student: { $in: activeStudentIds } }),
          AttendanceRecord.countDocuments({ student: { $in: activeStudentIds }, status: { $in: ['PRESENT', 'LATE', 'EXCUSED'] } }),
        ])
      : [0, 0];
    const attendanceAverage = totalAttRecords > 0
      ? Math.round((presentAttRecords / totalAttRecords) * 1000) / 10
      : null;

    const classAggregation = await Student.aggregate([
      { $match: activeFilter },
      { $group: { _id: '$class', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const classDistribution = classAggregation.map((c) => ({
      class: c._id,
      count: c.count,
    }));

    const recentAdmissions = await Student.find(activeFilter)
      .sort({ createdAt: -1 })
      .limit(5)
      .select('admissionNo fullName class section status createdAt feeStatus');

    return {
      summary: {
        totalStudents,
        activeStudents,
        inactiveStudents,
        attendanceAverage,
      },
      genderStats: {
        male: maleCount,
        female: femaleCount,
      },
      feeDistribution: {
        paid: paidCount,
        partial: partialCount,
        pending: pendingCount,
      },
      classDistribution,
      recentAdmissions,
    };
  }

  async getNextAdmissionNumber(schoolId = process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001') {
    const normSchoolId = String(schoolId).trim().toUpperCase();
    const students = await Student.find({ schoolId: normSchoolId })
      .select('admissionNo')
      .lean();

    let maxNum = 0;
    for (const s of students) {
      const m = /^SV-(\d+)$/i.exec(String(s.admissionNo || '').trim());
      if (m) {
        const n = parseInt(m[1], 10);
        if (!Number.isNaN(n) && n > maxNum) maxNum = n;
      }
    }

    let seq = maxNum + 1;
    let candidate = `SV-${String(seq).padStart(4, '0')}`;
    while (await Student.exists({ admissionNo: candidate })) {
      seq += 1;
      candidate = `SV-${String(seq).padStart(4, '0')}`;
    }

    return {
      nextAdmissionNo: candidate,
      prefix: 'SV-',
      highestSequence: maxNum,
      totalStudents: students.length,
    };
  }

  async checkAdmissionNumberAvailability(admissionNo, excludeStudentId = null) {
    const cleaned = String(admissionNo || '').trim().toUpperCase();
    if (!cleaned || cleaned.length < 3) {
      throw ApiError.badRequest('Admission number must be at least 3 characters.');
    }

    const query = { admissionNo: cleaned };
    if (excludeStudentId && mongoose.Types.ObjectId.isValid(excludeStudentId)) {
      query._id = { $ne: excludeStudentId };
    }

    const conflict = await Student.findOne(query)
      .select('_id admissionNo fullName class section status')
      .lean();

    return {
      admissionNo: cleaned,
      available: !conflict,
      conflict: conflict || null,
    };
  }

  async updateAdmissionNumber(id, { admissionNo, reason = '' } = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid student ID format: '${id}'`);
    }

    const nextAdmNo = String(admissionNo || '').trim().toUpperCase();
    if (!nextAdmNo || nextAdmNo.length < 3) {
      throw ApiError.badRequest('New admission number must be at least 3 characters.');
    }

    const student = await Student.findById(id);
    if (!student) {
      throw ApiError.notFound(`Student with ID '${id}' not found`);
    }

    const oldAdmNo = student.admissionNo;
    if (oldAdmNo === nextAdmNo) {
      return student;
    }

    const duplicate = await Student.findOne({ admissionNo: nextAdmNo, _id: { $ne: student._id } }).lean();
    if (duplicate) {
      throw ApiError.conflict(`Admission number '${nextAdmNo}' is already assigned to ${duplicate.fullName}.`);
    }

    const nextStudentId = `STU-${nextAdmNo}`;
    await Student.updateOne(
      { _id: student._id },
      { $set: { admissionNo: nextAdmNo, studentId: nextStudentId } }
    );

    await Promise.all([
      StudentDocument.updateMany({ student: student._id }, { $set: { admissionNo: nextAdmNo } }),
      StudentExit.updateMany({ studentRef: student._id }, { $set: { admissionNo: nextAdmNo } }),
    ]);

    try {
      const auditLogService = require('./auditLog.service');
      await auditLogService.logSensitiveChange({
        user: currentUser?.fullName || currentUser?.username || 'Sub Admin',
        userId: currentUser?._id,
        role: currentUser?.role || 'OFFICE',
        action: 'ADMISSION_NUMBER_UPDATED',
        module: 'STUDENTS',
        recordReference: `${nextAdmNo} (${student.fullName})`,
        reason: reason || `Admission number updated from ${oldAdmNo} to ${nextAdmNo}`,
        changedFields: [{ field: 'admissionNo', oldValue: oldAdmNo, newValue: nextAdmNo }],
        result: 'SUCCESS',
      });
    } catch (_) {}

    return await this.getStudentById(student._id, currentUser);
  }

  async allocateClassAndSection({ studentIds = [], targetClass, targetSection = 'A', academicYear, reason = '' } = {}, currentUser = null) {
    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      throw ApiError.badRequest('Please select at least one student for class and section allocation.');
    }

    const normClass = normalizeClassName(targetClass);
    const normSec = normalizeSectionName(targetSection || 'A');
    if (!normClass) {
      throw ApiError.badRequest('Target class is required.');
    }
    if (!/^[A-Z]$/.test(normSec)) {
      throw ApiError.badRequest('Target section must be a single letter (A-Z).');
    }

    const validIds = studentIds.filter((sid) => mongoose.Types.ObjectId.isValid(sid));
    if (validIds.length === 0) {
      throw ApiError.badRequest('No valid student IDs provided.');
    }

    const students = await Student.find({ _id: { $in: validIds } });
    if (students.length === 0) {
      throw ApiError.notFound('No matching students found for allocation.');
    }

    const affectedSections = new Set();
    const updatedRecords = [];

    for (const stu of students) {
      affectedSections.add(`${stu.academicYear}|${stu.class}|${stu.section}|${stu.schoolId}`);
      const nextAy = academicYear || stu.academicYear || '2026-2027';

      stu.class = normClass;
      stu.section = normSec;
      stu.academicYear = nextAy;

      if (!Array.isArray(stu.enrolmentHistory)) stu.enrolmentHistory = [];
      const curIdx = stu.enrolmentHistory.findIndex((h) => h.isCurrent && h.academicYear === nextAy);
      if (curIdx >= 0) {
        stu.enrolmentHistory[curIdx].class = normClass;
        stu.enrolmentHistory[curIdx].section = normSec;
      } else {
        stu.enrolmentHistory.forEach((h) => { h.isCurrent = false; });
        stu.enrolmentHistory.push({
          academicYear: nextAy,
          class: normClass,
          section: normSec,
          finalStanding: stu.status === 'ACTIVE' ? 'Current Active' : stu.status,
          clearance: stu.feeStatus === 'Paid' ? 'Cleared' : 'Pending',
          isCurrent: true,
        });
      }

      await stu.save();
      affectedSections.add(`${stu.academicYear}|${stu.class}|${stu.section}|${stu.schoolId}`);
      updatedRecords.push(stu);
    }

    for (const secKey of affectedSections) {
      const [ay, cls, sec, schoolId] = secKey.split('|');
      await this.recalculateSectionRollNumbers({ academicYear: ay, className: cls, section: sec, schoolId });
    }

    try {
      const auditLogService = require('./auditLog.service');
      await auditLogService.logSensitiveChange({
        user: currentUser?.fullName || currentUser?.username || 'Sub Admin',
        userId: currentUser?._id,
        role: currentUser?.role || 'OFFICE',
        action: 'BULK_CLASS_SECTION_ALLOCATED',
        module: 'STUDENTS',
        recordReference: `${updatedRecords.length} student(s) -> Class ${normClass}-${normSec}`,
        reason: reason || `Allocated ${updatedRecords.length} student(s) to Class ${normClass}-${normSec}`,
        changedFields: [
          { field: 'class', oldValue: 'Mixed', newValue: normClass },
          { field: 'section', oldValue: 'Mixed', newValue: normSec },
        ],
        result: 'SUCCESS',
      });
    } catch (_) {}

    const refreshed = await Student.find({ _id: { $in: validIds } }).lean();
    return {
      updatedCount: refreshed.length,
      targetClass: normClass,
      targetSection: normSec,
      students: refreshed,
    };
  }

  async updateStudentStatus(id, { status, reason = '' } = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid student ID format: '${id}'`);
    }

    const nextStatus = String(status || '').trim().toUpperCase();
    if (!STATUS_VALUES.includes(nextStatus)) {
      throw ApiError.badRequest(`Invalid status '${status}'. Allowed: ${STATUS_VALUES.join(', ')}`);
    }

    const student = await Student.findById(id);
    if (!student) {
      throw ApiError.notFound(`Student with ID '${id}' not found`);
    }

    const prevStatus = student.status;
    student.status = nextStatus;

    if (Array.isArray(student.enrolmentHistory) && student.enrolmentHistory.length > 0) {
      const cur = student.enrolmentHistory.find((h) => h.isCurrent) || student.enrolmentHistory[0];
      if (cur) {
        cur.finalStanding = nextStatus === 'ACTIVE' ? 'Current Active' : nextStatus;
      }
    }

    await student.save();

    if (prevStatus !== nextStatus && (prevStatus === 'ACTIVE' || nextStatus === 'ACTIVE')) {
      await this.recalculateSectionRollNumbers({
        academicYear: student.academicYear,
        className: student.class,
        section: student.section,
        schoolId: student.schoolId,
      });
    }

    try {
      const auditLogService = require('./auditLog.service');
      await auditLogService.logSensitiveChange({
        user: currentUser?.fullName || currentUser?.username || 'Sub Admin',
        userId: currentUser?._id,
        role: currentUser?.role || 'OFFICE',
        action: 'STUDENT_STATUS_CHANGED',
        module: 'STUDENTS',
        recordReference: `${student.admissionNo} (${student.fullName})`,
        reason: reason || `Status updated from ${prevStatus} to ${nextStatus}`,
        changedFields: [{ field: 'status', oldValue: prevStatus, newValue: nextStatus }],
        result: 'SUCCESS',
      });
    } catch (_) {}

    return await this.getStudentById(student._id, currentUser);
  }
}

module.exports = new StudentService();
