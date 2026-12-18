const SmsLog = require('../models/smsLog.model');
const mongoose = require('mongoose');
const { AttendanceRecord, AttendanceRegister } = require('../models/attendance.model');
const { Student } = require('../models/student.model');
const { Teacher } = require('../models/teacher.model');
const { ClassSection } = require('../models/classSection.model');
const { CorrectionRequest } = require('../models/correctionRequest.model');
const ApiError = require('../utils/apiError');
const { withSecondaryRead } = require('../utils/dbReadRouting');
const { calculateAttendancePercentage, buildMonthlyAttendanceBreakdown } = require('../utils/attendanceCalculator');

const normalizeDate = (dateInput) => {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(d.getTime())) {
    throw ApiError.badRequest('Invalid date string provided');
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
};

const recalculateStudentAttendance = async (studentId) => {
  const totalDays = await AttendanceRecord.countDocuments({ student: studentId });
  if (totalDays === 0) {
    await Student.findByIdAndUpdate(studentId, { attendancePercentage: null });
    return null;
  }

  const presentDays = await AttendanceRecord.countDocuments({
    student: studentId,
    status: { $in: ['PRESENT', 'LATE', 'HALF_DAY'] },
  });

  const { percentage } = calculateAttendancePercentage(presentDays, totalDays);

  await Student.findByIdAndUpdate(studentId, { attendancePercentage: percentage });
  return percentage;
};

const getTeacherAssignedClasses = async (user) => {
  const teacher = await Teacher.findOne({ user: user._id });
  if (!teacher) {
    throw ApiError.notFound('Teacher profile associated with your account was not found');
  }

  const today = normalizeDate(new Date());
  const classesSummary = [];

  const seenMap = new Map();
  for (const ac of teacher.assignedClasses || []) {
    const key = `${ac.class}-${ac.section}`;
    if (!seenMap.has(key)) {
      seenMap.set(key, ac);
    }
  }

  for (const ac of seenMap.values()) {
    const totalStudents = await Student.countDocuments({
      class: ac.class,
      section: ac.section,
      status: 'ACTIVE',
    });

    const register = await AttendanceRegister.findOne({
      class: ac.class,
      section: ac.section,
      date: today,
    });

    classesSummary.push({
      class: ac.class,
      section: ac.section,
      subject: ac.subject,
      isClassTeacher: Boolean(ac.isClassTeacher),
      totalStudents,
      isMarkedToday: Boolean(register),
      todayRegister: register
        ? {
            presentCount: register.presentCount,
            absentCount: register.absentCount,
            attendanceRate: register.attendanceRate,
            submittedAt: register.updatedAt,
          }
        : null,
    });
  }

  return {
    teacherId: teacher._id,
    teacherName: teacher.fullName,
    employeeId: teacher.employeeId,
    assignedCount: classesSummary.length,
    classes: classesSummary,
  };
};

const getClassStudentsForAttendance = async (className, section, dateInput, user, sessionInput = 'FULL_DAY') => {
  const targetDate = normalizeDate(dateInput);
  const session = sessionInput ? sessionInput.toUpperCase() : 'FULL_DAY';

  if (user.role === 'TEACHER') {
    const teacher = await Teacher.findOne({ user: user._id });
    if (!teacher) {
      throw ApiError.forbidden('Teacher profile not found');
    }
    const hasAccess = (teacher.assignedClasses || []).some(
      (ac) => ac.class === className && ac.section === section
    );
    if (!hasAccess) {
      throw ApiError.forbidden(`You are not assigned to Class ${className}-${section}`);
    }
  }

  const students = await Student.find({
    class: className,
    section: section,
    status: 'ACTIVE',
  }).sort({ rollNo: 1, fullName: 1 });

  const studentIds = students.map((s) => s._id);
  const existingRecords = await AttendanceRecord.find({
    student: { $in: studentIds },
    date: targetDate,
    session,
  });

  const recordMap = new Map();
  existingRecords.forEach((rec) => {
    recordMap.set(rec.student.toString(), rec);
  });

  const studentRoster = students.map((s) => {
    const record = recordMap.get(s._id.toString());
    return {
      studentId: s._id,
      admissionNo: s.admissionNo,
      rollNo: s.rollNo || '-',
      fullName: s.fullName,
      gender: s.gender,
      currentStatus: record ? record.status : 'PRESENT',
      arrivalTime: record ? record.arrivalTime : '',
      remarks: record ? record.remarks : '',
      isPermitted: record ? record.isPermitted : false,
      recordId: record ? record._id : null,
      alreadyMarked: Boolean(record),
    };
  });

  const register = await AttendanceRegister.findOne({
    class: className,
    section: section,
    date: targetDate,
    session,
  });

  return {
    class: className,
    section: section,
    date: targetDate,
    session,
    status: register ? register.status : 'PENDING',
    reopenReason: register ? register.reopenReason : '',
    totalStudents: students.length,
    isMarked: Boolean(register),
    summary: register
      ? {
          presentCount: register.presentCount,
          absentCount: register.absentCount,
          lateCount: register.lateCount,
          halfDayCount: register.halfDayCount,
          excusedCount: register.excusedCount,
          attendanceRate: register.attendanceRate,
          status: register.status,
        }
      : null,
    students: studentRoster,
  };
};

const markClassAttendance = async (className, section, dateInput, records, remarks, user, sessionInput = 'FULL_DAY', statusInput = 'SUBMITTED') => {
  const normalizedDate = normalizeDate(dateInput);
  const session = sessionInput ? sessionInput.toUpperCase() : 'FULL_DAY';
  const registerStatus = statusInput === 'DRAFT' ? 'DRAFT' : 'SUBMITTED';

  if (user.role === 'TEACHER') {
    const teacher = await Teacher.findOne({ user: user._id });
    if (!teacher) {
      throw ApiError.forbidden('Teacher profile not found');
    }
    const isClassTeacherForSection = (teacher.assignedClasses || []).some(
      (ac) => ac.class === className && ac.section === section && Boolean(ac.isClassTeacher)
    );
    if (!isClassTeacherForSection) {
      throw ApiError.forbidden(`Unauthorized: Only the assigned Class Teacher can mark attendance for Class ${className}-${section}`);
    }
  }

  const studentIds = records.map((r) => r.studentId);
  const matchedStudents = await Student.find({
    _id: { $in: studentIds },
    class: className,
    section: section,
    status: 'ACTIVE',
  });

  if (matchedStudents.length !== records.length) {
    throw ApiError.badRequest(
      `Frontend payload validation failed: Expected ${records.length} active students in Class ${className}-${section}, but found ${matchedStudents.length}. Unauthorized or tampered student IDs detected.`
    );
  }

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let halfDayCount = 0;
  let excusedCount = 0;

  const bulkOps = records.map((rec) => {
    const status = rec.status.toUpperCase();
    if (status === 'PRESENT') presentCount++;
    else if (status === 'ABSENT') absentCount++;
    else if (status === 'LATE') lateCount++;
    else if (status === 'HALF_DAY') halfDayCount++;
    else if (status === 'EXCUSED') excusedCount++;

    return {
      updateOne: {
        filter: { student: rec.studentId, date: normalizedDate, session },
        update: {
          $set: {
            student: rec.studentId,
            class: className,
            section: section,
            date: normalizedDate,
            session,
            status,
            arrivalTime: rec.arrivalTime || '',
            remarks: rec.remarks || '',
            isPermitted: Boolean(rec.isPermitted),
            markedBy: user._id,
            updatedBy: user._id,
          },
        },
        upsert: true,
      },
    };
  });

  await AttendanceRecord.bulkWrite(bulkOps);

  const totalStudents = records.length;
  const weightedPresent = presentCount + lateCount + excusedCount + halfDayCount * 0.5;
  const attendanceRate = totalStudents > 0 ? Math.round((weightedPresent / totalStudents) * 1000) / 10 : 100;

  const register = await AttendanceRegister.findOneAndUpdate(
    { class: className, section, date: normalizedDate, session },
    {
      class: className,
      section,
      date: normalizedDate,
      session,
      takenBy: user._id,
      totalStudents,
      presentCount,
      absentCount,
      lateCount,
      halfDayCount,
      excusedCount,
      attendanceRate,
      status: registerStatus,
      remarks: remarks || '',
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  for (const studentId of studentIds) {
    await recalculateStudentAttendance(studentId);
  }

  return {
    registerId: register._id,
    class: className,
    section,
    date: normalizedDate,
    session,
    status: registerStatus,
    totalStudents,
    presentCount,
    absentCount,
    lateCount,
    halfDayCount,
    excusedCount,
    attendanceRate,
    message: registerStatus === 'DRAFT'
      ? `Attendance draft for Class ${className}-${section} (${session}) saved successfully`
      : `Attendance for Class ${className}-${section} (${session}) submitted successfully (${presentCount}/${totalStudents} present)`,
  };
};

const updatePermittedAttendance = async (recordId, updateData, user) => {
  const record = await AttendanceRecord.findById(recordId);
  if (!record) {
    throw ApiError.notFound('Attendance record not found');
  }

  if (user.role === 'TEACHER') {
    const teacher = await Teacher.findOne({ user: user._id });
    if (!teacher) {
      throw ApiError.forbidden('Teacher profile not found');
    }
    const isClassTeacherForSection = (teacher.assignedClasses || []).some(
      (ac) => ac.class === record.class && ac.section === record.section && Boolean(ac.isClassTeacher)
    );
    if (!isClassTeacherForSection) {
      throw ApiError.forbidden(`Unauthorized: Only the assigned Class Teacher can modify attendance for Class ${record.class}-${record.section}`);
    }
  }

  if (updateData.status) {
    record.status = updateData.status.toUpperCase();
  }
  if (updateData.remarks !== undefined) {
    record.remarks = updateData.remarks;
  }
  if (updateData.isPermitted !== undefined) {
    record.isPermitted = Boolean(updateData.isPermitted);
  }
  record.updatedBy = user._id;

  await record.save();

  const updatedStudentPercentage = await recalculateStudentAttendance(record.student);

  const allRecords = await AttendanceRecord.find({
    class: record.class,
    section: record.section,
    date: record.date,
  });

  const total = allRecords.length;
  const present = allRecords.filter((r) => r.status === 'PRESENT').length;
  const absent = allRecords.filter((r) => r.status === 'ABSENT').length;
  const late = allRecords.filter((r) => r.status === 'LATE').length;
  const halfDay = allRecords.filter((r) => r.status === 'HALF_DAY').length;
  const excused = allRecords.filter((r) => r.status === 'EXCUSED').length;
  const rate = total > 0 ? Math.round(((present + late + excused + halfDay * 0.5) / total) * 1000) / 10 : 100;

  await AttendanceRegister.findOneAndUpdate(
    { class: record.class, section: record.section, date: record.date },
    {
      presentCount: present,
      absentCount: absent,
      lateCount: late,
      halfDayCount: halfDay,
      excusedCount: excused,
      attendanceRate: rate,
    }
  );

  return {
    record,
    studentCumulativePercentage: updatedStudentPercentage,
  };
};

const getAttendanceHistory = async (query) => {
  const { class: className, section, startDate, endDate, page = 1, limit = 20 } = query;
  const filter = {};

  if (className) filter.class = className;
  if (section) filter.section = section;

  if (startDate || endDate) {
    filter.date = {};
    if (startDate) filter.date.$gte = normalizeDate(startDate);
    if (endDate) filter.date.$lte = normalizeDate(endDate);
  }

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.max(1, parseInt(limit, 10));
  const parsedLimit = Math.max(1, parseInt(limit, 10));

  const [registers, total] = await Promise.all([
    AttendanceRegister.find(filter)
      .populate('takenBy', 'fullName employeeId')
      .sort({ date: -1 })
      .skip(skip)
      .limit(parsedLimit),
    AttendanceRegister.countDocuments(filter),
  ]);

  return {
    registers,
    pagination: {
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parsedLimit),
      limit: parsedLimit,
    },
  };
};

const getStudentAttendanceSummary = async (studentId) => {
  const student = await Student.findById(studentId);
  if (!student) {
    throw ApiError.notFound('Student not found');
  }

  const [totalDays, presentDays, absentDays, lateDays, halfDays, excusedDays] = await Promise.all([
    withSecondaryRead(AttendanceRecord.countDocuments({ student: studentId })),
    withSecondaryRead(AttendanceRecord.countDocuments({ student: studentId, status: 'PRESENT' })),
    withSecondaryRead(AttendanceRecord.countDocuments({ student: studentId, status: 'ABSENT' })),
    withSecondaryRead(AttendanceRecord.countDocuments({ student: studentId, status: 'LATE' })),
    withSecondaryRead(AttendanceRecord.countDocuments({ student: studentId, status: 'HALF_DAY' })),
    withSecondaryRead(AttendanceRecord.countDocuments({ student: studentId, status: 'EXCUSED' })),
  ]);

  const allRecords = await withSecondaryRead(
    AttendanceRecord.find({ student: studentId }).select('status date').sort({ date: 1 }).lean()
  );
  const monthlyAtt = buildMonthlyAttendanceBreakdown(allRecords, {
    academicYear: student.academicYear,
    enrolmentDate: student.createdAt,
  });

  const attendedCount = presentDays + lateDays + halfDays;
  const calc = calculateAttendancePercentage(attendedCount, totalDays);

  return {
    studentId: student._id,
    fullName: student.fullName,
    admissionNo: student.admissionNo,
    class: student.class,
    section: student.section,
    rollNo: student.rollNo,
    academicYear: monthlyAtt.academicYear,
    academicYearLabel: monthlyAtt.academicYearLabel,
    monthlyBreakdown: monthlyAtt.monthlyBreakdown,
    attended: calc.attended,
    total: calc.total,
    percentage: calc.percentage,
    totalWorkingDays: calc.total,
    attendedDays: calc.attended,
    presentDays,
    absentDays,
    lateDays,
    halfDays,
    excusedDays,
    attendanceRate: calc.percentage,
    isLowAttendance: calc.percentage !== null && calc.percentage < 75,
  };
};

const getStudentDailyAttendance = async (studentId, query = {}) => {
  const { startDate, endDate, page = 1, limit = 30 } = query;
  const filter = { student: studentId };

  if (startDate || endDate) {
    filter.date = {};
    if (startDate) filter.date.$gte = normalizeDate(startDate);
    if (endDate) filter.date.$lte = normalizeDate(endDate);
  }

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.max(1, parseInt(limit, 10));
  const parsedLimit = Math.max(1, parseInt(limit, 10));

  const [records, total] = await Promise.all([
    withSecondaryRead(AttendanceRecord.find(filter).sort({ date: -1 }).skip(skip).limit(parsedLimit)),
    withSecondaryRead(AttendanceRecord.countDocuments(filter)),
  ]);

  return {
    records,
    pagination: {
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parsedLimit),
      limit: parsedLimit,
    },
  };
};

const getStudentMonthlyAttendance = async (studentId, month, year) => {
  const currentYear = year ? parseInt(year, 10) : new Date().getUTCFullYear();
  const currentMonth = month ? parseInt(month, 10) - 1 : new Date().getUTCMonth();

  const startOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1, 0, 0, 0, 0));
  const endOfMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0, 23, 59, 59, 999));

  const records = await AttendanceRecord.find({
    student: studentId,
    date: { $gte: startOfMonth, $lte: endOfMonth },
  }).sort({ date: 1 });

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let halfDayCount = 0;
  let excusedCount = 0;

  const calendarDays = records.map((r) => {
    if (r.status === 'PRESENT') presentCount++;
    else if (r.status === 'ABSENT') absentCount++;
    else if (r.status === 'LATE') lateCount++;
    else if (r.status === 'HALF_DAY') halfDayCount++;
    else if (r.status === 'EXCUSED') excusedCount++;

    return {
      date: r.date.toISOString().split('T')[0],
      day: r.date.getUTCDate(),
      status: r.status,
      remarks: r.remarks,
      isPermitted: r.isPermitted,
    };
  });

  const totalDays = records.length;
  const weighted = presentCount + lateCount + excusedCount + halfDayCount * 0.5;
  const monthlyRate = totalDays > 0 ? Math.round((weighted / totalDays) * 1000) / 10 : 100;

  return {
    month: currentMonth + 1,
    year: currentYear,
    totalWorkingDays: totalDays,
    presentCount,
    absentCount,
    lateCount,
    halfDayCount,
    excusedCount,
    monthlyRate,
    days: calendarDays,
  };
};

const getManagementSchoolOverview = async (dateInput) => {
  const targetDate = normalizeDate(dateInput);

  const [classSections, registers, activeStudentGroups] = await Promise.all([
    ClassSection.find({}).populate('classTeacher', 'fullName employeeId').lean(),
    AttendanceRegister.find({ date: targetDate }).populate('takenBy', 'fullName employeeId').lean(),
    Student.aggregate([
      { $match: { status: 'ACTIVE' } },
      { $group: { _id: { class: '$class', section: '$section' }, count: { $sum: 1 } } },
    ]),
  ]);

  const registerMap = new Map();
  registers.forEach((reg) => {
    registerMap.set(`${reg.class}-${reg.section}`, reg);
  });

  const classSectionMap = new Map();
  classSections.forEach((cs) => {
    classSectionMap.set(`${cs.className}-${cs.section}`, cs);
  });

  const studentCountMap = new Map();
  activeStudentGroups.forEach((g) => {
    const cls = g._id?.class ? String(g._id.class).trim() : '';
    const sec = g._id?.section ? String(g._id.section).trim().toUpperCase() : 'A';
    if (cls) {
      const key = `${cls}-${sec}`;
      studentCountMap.set(key, (studentCountMap.get(key) || 0) + g.count);
    }
  });

  const allKeys = new Set([
    ...classSectionMap.keys(),
    ...studentCountMap.keys(),
    ...registerMap.keys(),
  ]);

  const getWingForClass = (cls) => {
    const upper = String(cls || '').trim().toUpperCase();
    if (['NURSERY', 'LKG', 'UKG', 'PP', 'PRE-PRIMARY'].includes(upper)) return 'Pre-Primary';
    const num = parseInt(upper, 10);
    if (!isNaN(num)) {
      if (num >= 1 && num <= 5) return 'Primary';
      if (num >= 6) return 'High School';
    }
    return 'Primary';
  };

  const getClassSortWeight = (cls) => {
    const upper = String(cls || '').trim().toUpperCase();
    if (upper === 'NURSERY') return -3;
    if (upper === 'LKG') return -2;
    if (upper === 'UKG' || upper === 'PP' || upper === 'PRE-PRIMARY') return -1;
    const num = parseInt(upper, 10);
    return isNaN(num) ? 0 : num;
  };

  let totalSchoolStudents = 0;
  let totalPresent = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let totalHalfDay = 0;
  let totalExcused = 0;

  const classBreakdown = [];

  for (const key of allKeys) {
    const [clsName, secName] = key.split('-');
    const cs = classSectionMap.get(key);
    const reg = registerMap.get(key);
    const studentCount = studentCountMap.get(key) || 0;

    totalSchoolStudents += studentCount;

    if (reg) {
      const presentCount = reg.presentCount || 0;
      const absentCount = reg.absentCount || 0;
      const lateCount = reg.lateCount || 0;
      const halfDayCount = reg.halfDayCount || 0;
      const excusedCount = reg.excusedCount || 0;
      totalPresent += presentCount;
      totalAbsent += absentCount;
      totalLate += lateCount;
      totalHalfDay += halfDayCount;
      totalExcused += excusedCount;

      const totalDenom = studentCount > 0 ? studentCount : (reg.totalStudents || 0);
      const rate = totalDenom > 0
        ? Math.round((presentCount / totalDenom) * 1000) / 10
        : reg.attendanceRate;

      classBreakdown.push({
        class: clsName,
        section: secName,
        wing: getWingForClass(clsName),
        roomNumber: cs?.roomNumber || '—',
        classTeacher: reg.takenBy?.fullName || cs?.classTeacher?.fullName || 'Unassigned',
        isMarked: true,
        totalStudents: totalDenom,
        presentCount,
        absentCount,
        lateCount,
        attendanceRate: rate,
        takenBy: reg.takenBy ? reg.takenBy.fullName : 'Admin',
      });
    } else {
      classBreakdown.push({
        class: clsName,
        section: secName,
        wing: getWingForClass(clsName),
        roomNumber: cs?.roomNumber || '—',
        classTeacher: cs?.classTeacher?.fullName || 'Unassigned',
        isMarked: false,
        totalStudents: studentCount,
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        attendanceRate: null,
        takenBy: null,
      });
    }
  }

  classBreakdown.sort((a, b) => {
    const diff = getClassSortWeight(b.class) - getClassSortWeight(a.class);
    if (diff !== 0) return diff;
    return String(a.section).localeCompare(String(b.section));
  });

  const markedRegisters = registers.length;
  const totalClasses = classBreakdown.length;
  const markedDenom = totalPresent + totalAbsent + totalLate + totalHalfDay + totalExcused;
  const overallRate =
    markedDenom > 0
      ? Math.round(((totalPresent + totalLate + totalExcused + totalHalfDay * 0.5) / markedDenom) * 1000) / 10
      : null;

  return {
    date: targetDate,
    totalClasses,
    markedClasses: markedRegisters,
    submissionRate: totalClasses > 0 ? Math.round((markedRegisters / totalClasses) * 100) : 0,
    totalSchoolStudents,
    totalPresent,
    totalAbsent,
    totalLate,
    totalHalfDay,
    totalExcused,
    overallAttendanceRate: overallRate,
    classes: classBreakdown,
  };
};

const getManagementReports = async (query = {}) => {
  const { threshold = 75, class: className, section } = query;
  const parsedThreshold = parseFloat(threshold) || 75;

  const studentFilter = { status: 'ACTIVE' };
  if (className) studentFilter.class = className;
  if (section) studentFilter.section = section;

  const lowAttendanceStudents = await Student.find({
    ...studentFilter,
    attendancePercentage: { $lt: parsedThreshold },
  }).select('admissionNo fullName class section rollNo parentName parentPhone attendancePercentage');

  const classStats = await Student.aggregate([
    { $match: { status: 'ACTIVE' } },
    {
      $group: {
        _id: { class: '$class', section: '$section' },
        avgAttendance: { $avg: '$attendancePercentage' },
        totalStudents: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        class: '$_id.class',
        section: '$_id.section',
        totalStudents: 1,
        avgAttendance: { $round: ['$avgAttendance', 1] },
      },
    },
    { $sort: { class: 1, section: 1 } },
  ]);

  return {
    threshold: parsedThreshold,
    lowAttendanceCount: lowAttendanceStudents.length,
    lowAttendanceList: lowAttendanceStudents,
    classPerformance: classStats,
  };
};

const reopenAttendanceRegister = async (className, section, dateInput, sessionInput, reason, user) => {
  const normalizedDate = normalizeDate(dateInput);
  const session = sessionInput ? sessionInput.toUpperCase() : 'FULL_DAY';

  const register = await AttendanceRegister.findOne({
    class: className,
    section,
    date: normalizedDate,
    session,
  });

  if (!register) {
    throw ApiError.notFound(`Attendance register for Class ${className}-${section} (${session}) on selected date not found`);
  }

  register.status = 'REOPENED';
  register.reopenedBy = user._id;
  register.reopenedAt = new Date();
  register.reopenReason = reason || 'Administrative correction request approved';
  await register.save();

  return {
    registerId: register._id,
    class: className,
    section,
    session,
    status: register.status,
    reopenReason: register.reopenReason,
    reopenedAt: register.reopenedAt,
    message: `Attendance register for Class ${className}-${section} reopened successfully for authorized corrections.`,
  };
};

const submitAttendanceCorrection = async (recordId, newStatus, reason, user) => {
  const record = await AttendanceRecord.findById(recordId);
  if (!record) {
    throw ApiError.notFound('Attendance record not found');
  }

  const previousStatus = record.status;
  const targetStatus = newStatus ? newStatus.toUpperCase() : previousStatus;

  record.status = targetStatus;
  record.updatedBy = user._id;
  if (!record.correctionHistory) record.correctionHistory = [];
  record.correctionHistory.push({
    previousStatus,
    newStatus: targetStatus,
    reason: reason || 'Authorized status correction',
    correctedBy: user._id,
    correctedAt: new Date(),
    approvedBy: user._id,
  });

  await record.save();
  await recalculateStudentAttendance(record.student);

  const allRecords = await AttendanceRecord.find({
    class: record.class,
    section: record.section,
    date: record.date,
    session: record.session || 'FULL_DAY',
  });

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let halfDayCount = 0;
  let excusedCount = 0;

  allRecords.forEach((r) => {
    const s = r.status.toUpperCase();
    if (s === 'PRESENT') presentCount++;
    else if (s === 'ABSENT') absentCount++;
    else if (s === 'LATE') lateCount++;
    else if (s === 'HALF_DAY') halfDayCount++;
    else if (s === 'EXCUSED') excusedCount++;
  });

  const total = allRecords.length;
  const weighted = presentCount + lateCount + excusedCount + halfDayCount * 0.5;
  const rate = total > 0 ? Math.round((weighted / total) * 1000) / 10 : 100;

  await AttendanceRegister.findOneAndUpdate(
    { class: record.class, section: record.section, date: record.date, session: record.session || 'FULL_DAY' },
    { presentCount, absentCount, lateCount, halfDayCount, excusedCount, attendanceRate: rate }
  );

  return {
    recordId: record._id,
    previousStatus,
    newStatus: targetStatus,
    reason,
    message: `Attendance status for record ${recordId} corrected from ${previousStatus} to ${targetStatus}`,
  };
};

const getTodayAbsenteesList = async (dateInput) => {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const targetDate = dateInput ? new Date(dateInput) : new Date();
  const targetIst = new Date(targetDate.getTime() + istOffsetMs);
  const minDate = new Date(Date.UTC(targetIst.getUTCFullYear(), targetIst.getUTCMonth(), targetIst.getUTCDate(), 0, 0, 0, 0) - istOffsetMs);
  const maxDate = new Date(Date.UTC(targetIst.getUTCFullYear(), targetIst.getUTCMonth(), targetIst.getUTCDate(), 23, 59, 59, 999) - istOffsetMs);

  const [records, smsLogs] = await Promise.all([
    AttendanceRecord.find({
      date: { $gte: minDate, $lte: maxDate },
      status: { $in: ['ABSENT', 'EXCUSED'] },
    })
      .populate('student', 'fullName admissionNo rollNo class section parentName parentPhone status')
      .lean(),
    SmsLog.find({
      createdAt: { $gte: minDate, $lte: maxDate },
    }).lean(),
  ]);

  const smsLogMap = new Map();
  smsLogs.forEach(log => {
    if (log.admissionNo) smsLogMap.set(log.admissionNo.toUpperCase(), log);
    if (log.recipientPhone) smsLogMap.set(log.recipientPhone.replace(/[^0-9]/g, ''), log);
  });

  const absentees = [];
  let unexcusedCount = 0;
  let medicalCount = 0;
  let excusedCount = 0;

  records.forEach(rec => {
    const student = rec.student;
    if (!student || ['DELETED', 'ARCHIVED', 'TRANSFERRED', 'WITHDRAWN', 'INACTIVE'].includes(student.status)) return;

    const status = (rec.status || '').toUpperCase();
    const remarks = (rec.remarks || '').trim();
    const remarksLower = remarks.toLowerCase();

    let category = 'unexcused';
    let displayReason = remarks || 'Uninformed Absence';

    if (
      status === 'EXCUSED' ||
      rec.isPermitted ||
      remarksLower.includes('on-duty') ||
      remarksLower.includes('tourney') ||
      remarksLower.includes('tournament') ||
      remarksLower.includes('competition') ||
      remarksLower.includes('sanctioned') ||
      remarksLower.includes('leave') ||
      remarksLower.includes('approved')
    ) {
      category = 'excused';
      displayReason = remarks || 'Authorized Leave / On-Duty';
      excusedCount++;
    } else if (
      remarksLower.includes('fever') ||
      remarksLower.includes('medical') ||
      remarksLower.includes('doctor') ||
      remarksLower.includes('hospital') ||
      remarksLower.includes('dental') ||
      remarksLower.includes('sick') ||
      remarksLower.includes('ill') ||
      remarksLower.includes('pain') ||
      remarksLower.includes('unwell')
    ) {
      category = 'medical';
      displayReason = remarks || 'Medical / Health Reason';
      medicalCount++;
    } else {
      category = 'unexcused';
      displayReason = remarks || 'Uninformed Absence';
      unexcusedCount++;
    }

    const admKey = (student.admissionNo || '').toUpperCase();
    const phoneKey = (student.parentPhone || student.phone || '').replace(/[^0-9]/g, '');
    const matchedLog = smsLogMap.get(admKey) || (phoneKey ? smsLogMap.get(phoneKey) : null);

    let smsDelivery = {
      delivered: false,
      statusText: 'Not Dispatched',
      deliveryTime: null,
      gateway: 'AP-EDUSMS',
    };

    if (matchedLog && matchedLog.status === 'DELIVERED') {
      const logDate = new Date(matchedLog.deliveredAt || matchedLog.createdAt);
      const timeStr = !isNaN(logDate.getTime())
        ? logDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
        : 'Today';
      smsDelivery = {
        delivered: true,
        statusText: `Delivered ${timeStr}`,
        deliveryTime: timeStr,
        gateway: matchedLog.gateway || 'AP-EDUSMS',
      };
    }

    absentees.push({
      recordId: rec._id,
      studentId: student._id,
      admissionNo: student.admissionNo || 'SV-0000',
      studentName: student.fullName || 'Student',
      rollNo: student.rollNo || '-',
      class: student.class || rec.class || 'X',
      section: student.section || rec.section || 'A',
      parentName: student.parentName || 'Authorized Parent',
      parentPhone: student.parentPhone || student.phone || '',
      reportedReason: displayReason,
      status: status,
      category: category,
      smsStatus: smsDelivery,
    });
  });

  return {
    date: targetDate.toISOString().split('T')[0],
    totalAbsentees: absentees.length,
    counts: {
      all: absentees.length,
      unexcused: unexcusedCount,
      medical: medicalCount,
      excused: excusedCount,
    },
    absentees,
  };
};

const getManagementMonthlySummary = async (monthInput) => {
  const now = new Date();
  const istNow = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const defaultMonthKey = `${istNow.getUTCFullYear()}-${String(istNow.getUTCMonth() + 1).padStart(2, '0')}`;
  const rawKey = (monthInput && /^\d{4}-\d{2}$/.test(String(monthInput).trim()))
    ? String(monthInput).trim()
    : defaultMonthKey;

  const [yearStr, monthStr] = rawKey.split('-');
  const selYear = parseInt(yearStr, 10);
  const selMonth = parseInt(monthStr, 10); // 1-12
  const monthStart = new Date(Date.UTC(selYear, selMonth - 1, 1, 0, 0, 0, 0));
  const monthEnd = new Date(Date.UTC(selYear, selMonth, 1, 0, 0, 0, 0));

  // June-May academic year window containing selYear/selMonth
  const acadStartYear = selMonth >= 6 ? selYear : selYear - 1;
  const acadStart = new Date(Date.UTC(acadStartYear, 5, 1, 0, 0, 0, 0));
  const acadEnd = new Date(Date.UTC(acadStartYear + 1, 5, 1, 0, 0, 0, 0));

  const [registers, records, activeStudentGroups, classSections, teachers, acadRegisters] = await Promise.all([
    AttendanceRegister.find({ date: { $gte: monthStart, $lt: monthEnd } }).lean(),
    AttendanceRecord.find({ date: { $gte: monthStart, $lt: monthEnd } }).lean(),
    Student.aggregate([
      { $match: { status: 'ACTIVE' } },
      { $group: { _id: { class: '$class', section: '$section' }, count: { $sum: 1 } } },
    ]),
    ClassSection.find({}).lean(),
    Teacher.find({}).select('fullName department designation status').lean(),
    AttendanceRegister.find({ date: { $gte: acadStart, $lt: acadEnd } }).lean(),
  ]);

  // Distinct working days in selected month
  const workingDaySet = new Set();
  registers.forEach((r) => {
    if (r.date) workingDaySet.add(new Date(r.date).toISOString().split('T')[0]);
  });
  const workingDays = workingDaySet.size;

  // Per-student attendance aggregation for selected month
  const studentStats = new Map();
  records.forEach((rec) => {
    const sid = String(rec.student);
    if (!studentStats.has(sid)) {
      studentStats.set(sid, { class: rec.class, section: rec.section, total: 0, present: 0 });
    }
    const st = studentStats.get(sid);
    st.total += 1;
    if (['PRESENT', 'LATE', 'HALF_DAY', 'EXCUSED'].includes(rec.status)) {
      st.present += 1;
    }
  });

  let fullAttendanceStudents = 0;
  let condonationRiskCount = 0;
  const classFullMap = new Map();
  const classRiskMap = new Map();

  studentStats.forEach((st) => {
    const key = `${st.class}-${st.section}`;
    if (st.total > 0 && st.present === st.total) {
      fullAttendanceStudents += 1;
      classFullMap.set(key, (classFullMap.get(key) || 0) + 1);
    }
    const attRes = calculateAttendancePercentage(st.present, st.total);
    if (attRes && attRes.percentage !== null && attRes.percentage < 75) {
      condonationRiskCount += 1;
      classRiskMap.set(key, (classRiskMap.get(key) || 0) + 1);
    }
  });

  // Per-class aggregation for selected month
  const classRegMap = new Map();
  let totalStudentPresent = 0;
  let totalStudentEntries = 0;

  registers.forEach((r) => {
    const key = `${r.class}-${r.section}`;
    if (!classRegMap.has(key)) {
      classRegMap.set(key, { days: new Set(), studentDays: 0, presentDays: 0 });
    }
    const cr = classRegMap.get(key);
    cr.days.add(new Date(r.date).toISOString().split('T')[0]);
    const dayTotal = (r.presentCount || 0) + (r.absentCount || 0) + (r.lateCount || 0) + (r.halfDayCount || 0) + (r.excusedCount || 0);
    const dayPresent = (r.presentCount || 0) + (r.lateCount || 0) + (r.excusedCount || 0) + (r.halfDayCount || 0) * 0.5;
    cr.studentDays += dayTotal;
    cr.presentDays += dayPresent;
    totalStudentEntries += dayTotal;
    totalStudentPresent += dayPresent;
  });

  const studentMonthlyTurnout = calculateAttendancePercentage(totalStudentPresent, totalStudentEntries).percentage;

  const studentCountMap = new Map();
  activeStudentGroups.forEach((g) => {
    const cls = g._id?.class ? String(g._id.class).trim() : '';
    const sec = g._id?.section ? String(g._id.section).trim().toUpperCase() : 'A';
    if (cls) {
      const key = `${cls}-${sec}`;
      studentCountMap.set(key, (studentCountMap.get(key) || 0) + g.count);
    }
  });

  const allClassKeys = new Set([
    ...classSections.map((cs) => `${cs.className}-${cs.section}`),
    ...studentCountMap.keys(),
    ...classRegMap.keys(),
  ]);

  const getClassSortWeight = (cls) => {
    const upper = String(cls || '').trim().toUpperCase();
    if (upper === 'NURSERY') return -3;
    if (upper === 'LKG') return -2;
    if (upper === 'UKG' || upper === 'PP' || upper === 'PRE-PRIMARY') return -1;
    const num = parseInt(upper, 10);
    return isNaN(num) ? 0 : num;
  };

  const classes = Array.from(allClassKeys).map((key) => {
    const [cls, sec] = key.split('-');
    const strength = studentCountMap.get(key) || 0;
    const cr = classRegMap.get(key);
    const daysCount = cr ? cr.days.size : 0;
    const studentDays = cr ? cr.studentDays : 0;
    const avgRate = cr ? calculateAttendancePercentage(cr.presentDays, cr.studentDays).percentage : null;
    const fullCount = classFullMap.get(key) || 0;
    const riskCount = classRiskMap.get(key) || 0;
    let status = 'Not Marked';
    if (daysCount > 0) {
      status = riskCount > 0 ? 'Attention' : 'Audit Cleared';
    }
    return {
      class: cls,
      section: sec,
      strength,
      days: daysCount,
      studentDays,
      avgRate,
      fullAttCount: fullCount,
      riskCount,
      status,
    };
  }).sort((a, b) => {
    const diff = getClassSortWeight(b.class) - getClassSortWeight(a.class);
    return diff !== 0 ? diff : String(a.section).localeCompare(String(b.section));
  });

  // Department breakdown from live Teacher records
  const deptMap = new Map();
  teachers.forEach((t) => {
    const deptName = (t.department && String(t.department).trim()) ? String(t.department).trim() : 'General Faculty';
    deptMap.set(deptName, (deptMap.get(deptName) || 0) + 1);
  });
  const departments = Array.from(deptMap.entries()).map(([dept, staffCount]) => ({
    dept,
    staffCount,
    days: workingDays,
    staffDays: 0,
    avgRate: null,
    fullCount: 0,
    leaveCount: 0,
    status: workingDays > 0 ? 'Pending' : 'Not Marked',
  }));

  // Academic year June-May monthly trends (up to current/selected month)
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const acadMonthAgg = new Map();
  acadRegisters.forEach((r) => {
    if (!r.date) return;
    const d = new Date(r.date);
    const mk = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    if (!acadMonthAgg.has(mk)) acadMonthAgg.set(mk, { present: 0, total: 0 });
    const agg = acadMonthAgg.get(mk);
    agg.present += (r.presentCount || 0) + (r.lateCount || 0) + (r.excusedCount || 0) + (r.halfDayCount || 0) * 0.5;
    agg.total += (r.presentCount || 0) + (r.absentCount || 0) + (r.lateCount || 0) + (r.halfDayCount || 0) + (r.excusedCount || 0);
  });

  const availableMonths = [];
  const monthTrends = [];
  const maxYear = Math.max(istNow.getUTCFullYear(), selYear);
  const maxMonth = maxYear === istNow.getUTCFullYear() ? Math.max(istNow.getUTCMonth() + 1, selMonth) : selMonth;

  for (let i = 0; i < 12; i += 1) {
    const mIdx = (5 + i) % 12; // 5 = June
    const y = 5 + i >= 12 ? acadStartYear + 1 : acadStartYear;
    const mNum = mIdx + 1;
    if (y > maxYear || (y === maxYear && mNum > maxMonth)) break;

    const mk = `${y}-${String(mNum).padStart(2, '0')}`;
    const label = `${monthNames[mIdx]} ${y}`;
    const agg = acadMonthAgg.get(mk);
    const studentPct = agg ? calculateAttendancePercentage(agg.present, agg.total).percentage : null;

    availableMonths.unshift({
      value: mk,
      label: mk === defaultMonthKey ? `${label} (Current)` : label,
    });
    monthTrends.push({
      monthKey: mk,
      month: label,
      studentPct,
      staffPct: null,
      isRecent: mk === defaultMonthKey || mk === rawKey,
      note: agg && agg.total > 0 ? 'Recorded Registers' : 'No Registers Recorded',
    });
  }

  return {
    selectedMonth: rawKey,
    academicYear: `${acadStartYear}-${acadStartYear + 1}`,
    workingDays,
    studentMonthlyTurnout,
    staffMonthlyTurnout: null,
    fullAttendanceStudents,
    fullAttendanceStaff: 0,
    condonationRiskCount,
    availableMonths,
    monthTrends,
    classes,
    departments,
  };
};

const getManagementCorrections = async () => {
  const [requests, correctedRecords] = await Promise.all([
    CorrectionRequest.find({ module: 'ATTENDANCE' })
      .populate('student', 'studentName admissionNumber class section')
      .populate('requesterUser', 'fullName role')
      .sort({ createdAt: -1 })
      .lean(),
    AttendanceRecord.find({ 'correctionHistory.0': { $exists: true } })
      .populate('student', 'studentName admissionNumber class section')
      .populate('correctionHistory.correctedBy correctionHistory.approvedBy', 'fullName')
      .sort({ updatedAt: -1 })
      .lean(),
  ]);

  const statusMap = {
    SUBMITTED: 'Pending Principal Sign-off',
    UNDER_REVIEW: 'Pending Principal Sign-off',
    APPROVED: 'Approved',
    REJECTED: 'Returned for Review',
  };

  const items = [];

  requests.forEach((req) => {
    const stu = req.student || {};
    const clsText = stu.class ? `Class ${stu.class}-${stu.section || 'A'}` : 'Attendance';
    items.push({
      id: req.requestId || String(req._id),
      date: req.createdAt ? new Date(req.createdAt).toISOString().split('T')[0] : '',
      individual: stu.studentName ? `${stu.studentName} (${stu.admissionNumber || ''})` : (req.requesterName || 'Student'),
      class: clsText,
      originalValue: req.currentValue || 'Recorded',
      originalEntry: req.currentValue || 'Recorded',
      updatedValue: req.requestedValue || '—',
      requestedChange: req.requestedValue || '—',
      reason: req.reason || '',
      proof: req.evidenceUrl || req.recordReference || 'Submitted Request',
      requestedBy: req.requesterName || req.requesterUser?.fullName || 'Parent / Staff',
      authorizedBy: req.status === 'APPROVED' ? 'Principal / Admin' : 'Awaiting Review',
      status: statusMap[req.status] || req.status || 'Pending Principal Sign-off',
    });
  });

  correctedRecords.forEach((rec) => {
    const stu = rec.student || {};
    const clsText = rec.class ? `Class ${rec.class}-${rec.section || 'A'}` : 'Attendance';
    (rec.correctionHistory || []).forEach((ch, idx) => {
      items.push({
        id: `COR-${String(rec._id).slice(-6).toUpperCase()}-${idx + 1}`,
        date: ch.correctedAt ? new Date(ch.correctedAt).toISOString().split('T')[0] : '',
        individual: stu.studentName ? `${stu.studentName} (${stu.admissionNumber || ''})` : 'Student',
        class: clsText,
        originalValue: ch.previousStatus || '—',
        originalEntry: ch.previousStatus || '—',
        updatedValue: ch.newStatus || '—',
        requestedChange: ch.newStatus || '—',
        reason: ch.reason || 'Authorized status correction',
        proof: 'Register Audit Log',
        requestedBy: ch.correctedBy?.fullName || 'Faculty / Staff',
        authorizedBy: ch.approvedBy?.fullName || 'Principal / Admin',
        status: 'Approved',
      });
    });
  });

  return {
    total: items.length,
    corrections: items,
  };
};

const getManagementAttendanceAlerts = async () => {
  const students = await Student.find({ status: 'ACTIVE' })
    .select('studentName admissionNumber class section rollNumber parentName parentPhone attendancePercentage')
    .lean();

  if (students.length === 0) {
    return {
      total: 0,
      consecutiveCount: 0,
      repeatedCount: 0,
      thresholdCount: 0,
      dispatchedCount: 0,
      alerts: [],
    };
  }

  const studentIds = students.map((s) => s._id);
  const now = new Date();
  const istNow = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const curYear = istNow.getUTCFullYear();
  const curMonth = istNow.getUTCMonth();
  const monthStart = new Date(Date.UTC(curYear, curMonth, 1, 0, 0, 0, 0));

  const [records, smsLogs] = await Promise.all([
    AttendanceRecord.find({ student: { $in: studentIds } }).sort({ date: -1 }).lean(),
    SmsLog.find({ student: { $in: studentIds }, category: 'ABSENTEE_ALERT' }).sort({ createdAt: -1 }).lean(),
  ]);

  const recordsByStudent = new Map();
  records.forEach((r) => {
    const sid = String(r.student);
    if (!recordsByStudent.has(sid)) recordsByStudent.set(sid, []);
    recordsByStudent.get(sid).push(r);
  });

  const smsByStudent = new Map();
  smsLogs.forEach((l) => {
    const sid = String(l.student);
    if (!smsByStudent.has(sid)) smsByStudent.set(sid, l);
  });

  const alerts = [];
  let consecutiveCount = 0;
  let repeatedCount = 0;
  let thresholdCount = 0;

  students.forEach((s) => {
    const sid = String(s._id);
    const stuRecs = recordsByStudent.get(sid) || [];
    if (stuRecs.length === 0) return;

    let attended = 0;
    let consecutiveAbs = 0;
    let consecutiveStreakActive = true;
    let monthAbs = 0;

    stuRecs.forEach((r) => {
      const st = String(r.status || '').toUpperCase();
      if (['PRESENT', 'LATE', 'HALF_DAY', 'EXCUSED'].includes(st)) {
        attended += 1;
        consecutiveStreakActive = false;
      } else if (st === 'ABSENT') {
        if (consecutiveStreakActive) consecutiveAbs += 1;
        if (r.date && new Date(r.date) >= monthStart) monthAbs += 1;
      } else {
        consecutiveStreakActive = false;
      }
    });

    const attCalc = calculateAttendancePercentage(attended, stuRecs.length);
    const rate = attCalc ? attCalc.percentage : null;

    let catType = null;
    let cat = '';
    let pattern = '';
    let thresholdStatus = '';

    if (consecutiveAbs >= 3) {
      catType = 'consecutive';
      cat = 'Consecutive Absences (≥3 Days)';
      pattern = `${consecutiveAbs} Consecutive Days Absent`;
      thresholdStatus = 'HIGH RISK (Consecutive ≥3 Days)';
      consecutiveCount += 1;
    } else if (rate !== null && rate < 75) {
      catType = 'threshold';
      cat = 'Critical Threshold (<75%)';
      pattern = `${stuRecs.length - attended} Days Missed of ${stuRecs.length} Recorded`;
      thresholdStatus = 'CRITICAL (<75% Condonation Limit)';
      thresholdCount += 1;
    } else if (monthAbs >= 4) {
      catType = 'repeated';
      cat = 'Repeated Absences (≥4 Times)';
      pattern = `${monthAbs} Absences This Month`;
      thresholdStatus = 'WARNING (Repeated Absences)';
      repeatedCount += 1;
    }

    if (!catType) return;

    const latestSms = smsByStudent.get(sid);
    alerts.push({
      id: `ALT-${s.admissionNumber || sid.slice(-6)}`,
      admNo: s.admissionNumber || '—',
      name: s.studentName || 'Student',
      class: `Class ${s.class}-${s.section || 'A'}`,
      roll: s.rollNumber || '—',
      cat,
      catType,
      rate: rate !== null ? rate : 0,
      pattern,
      historyDetail: `Recorded ${attended}/${stuRecs.length} days present`,
      thresholdStatus,
      parent: s.parentName || 'Guardian',
      phone: s.parentPhone || '',
      status: latestSms ? 'SMS Notice Dispatched' : 'Pending Intervention',
      statusBadge: latestSms ? 'badge-primary' : 'badge-warning',
    });
  });

  return {
    total: alerts.length,
    consecutiveCount,
    repeatedCount,
    thresholdCount,
    dispatchedCount: smsLogs.length,
    alerts,
  };
};

module.exports = {
  normalizeDate,
  getTeacherAssignedClasses,
  getClassStudentsForAttendance,
  markClassAttendance,
  updatePermittedAttendance,
  reopenAttendanceRegister,
  submitAttendanceCorrection,
  getAttendanceHistory,
  getStudentAttendanceSummary,
  getStudentDailyAttendance,
  getStudentMonthlyAttendance,
  getManagementSchoolOverview,
  getManagementReports,
  getTodayAbsenteesList,
  getManagementMonthlySummary,
  getManagementCorrections,
  getManagementAttendanceAlerts,
};
