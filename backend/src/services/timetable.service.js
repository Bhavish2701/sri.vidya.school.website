const mongoose = require('mongoose');
const Timetable = require('../models/timetable.model');
const { PeriodTiming, DEFAULT_PERIOD_TIMINGS } = require('../models/periodTiming.model');
const Substitution = require('../models/substitution.model');
const { Student, normalizeClassName, normalizeSectionName } = require('../models/student.model');
const { ClassSection } = require('../models/classSection.model');
const { SchoolClass, DEFAULT_SCHOOL_GRADES } = require('../models/schoolClass.model');
const { Teacher } = require('../models/teacher.model');
const AcademicYear = require('../models/academicYear.model');
const ApiError = require('../utils/apiError');

const DAY_ORDER = {
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = (match[3] || '').toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

function buildCanonicalClassKey(rawClass, rawSection = 'A') {
  const s = String(rawClass || '').trim();
  if (!s) return '';
  // If already formatted like 'Class 10-A' or 'Nursery-A'
  const suffixMatch = s.match(/^(.*?)-([A-Za-z])$/);
  if (suffixMatch) {
    const cls = normalizeClassName(suffixMatch[1]);
    const sec = normalizeSectionName(rawSection || suffixMatch[2]);
    return /^(Nursery|LKG|UKG)$/i.test(cls) ? `${cls}-${sec}` : `Class ${cls}-${sec}`;
  }
  const cls = normalizeClassName(s);
  const sec = normalizeSectionName(rawSection || 'A');
  return /^(Nursery|LKG|UKG)$/i.test(cls) ? `${cls}-${sec}` : `Class ${cls}-${sec}`;
}

async function resolveDefaultAcademicYear() {
  const current = await AcademicYear.findOne({ isCurrent: true }).lean();
  return current?.name || '2026-2027';
}

async function getPeriodTimings({ academicYear, wing = 'ALL' } = {}) {
  const targetYear = academicYear || (await resolveDefaultAcademicYear());
  const schoolId = (process.env.DEFAULT_SCHOOL_ID || 'SRIVIDYA-EM-01').toUpperCase();

  let timings = await PeriodTiming.find({ academicYear: targetYear, wing })
    .sort({ periodNumber: 1 })
    .lean();

  if (timings.length === 0 && wing !== 'ALL') {
    timings = await PeriodTiming.find({ academicYear: targetYear, wing: 'ALL' })
      .sort({ periodNumber: 1 })
      .lean();
  }

  if (timings.length === 0) {
    const toInsert = DEFAULT_PERIOD_TIMINGS.map((p) => ({
      schoolId,
      academicYear: targetYear,
      wing: 'ALL',
      ...p,
      startMinutes: parseTimeToMinutes(p.startTime),
      endMinutes: parseTimeToMinutes(p.endTime),
      isActive: true,
    }));
    await PeriodTiming.insertMany(toInsert);
    timings = await PeriodTiming.find({ academicYear: targetYear, wing: 'ALL' })
      .sort({ periodNumber: 1 })
      .lean();
  }

  return {
    academicYear: targetYear,
    wing,
    periods: timings,
  };
}

async function savePeriodTimings({ academicYear, wing = 'ALL', periods = [] } = {}) {
  if (!Array.isArray(periods) || periods.length === 0) {
    throw ApiError.badRequest('Periods array is required');
  }
  const targetYear = academicYear || (await resolveDefaultAcademicYear());
  const schoolId = (process.env.DEFAULT_SCHOOL_ID || 'SRIVIDYA-EM-01').toUpperCase();

  const normalizedPeriods = [];
  for (let i = 0; i < periods.length; i += 1) {
    const p = periods[i];
    const startMinutes = parseTimeToMinutes(p.startTime);
    const endMinutes = parseTimeToMinutes(p.endTime);
    if (endMinutes <= startMinutes) {
      throw ApiError.badRequest(
        `Period '${p.periodName || p.periodNumber}' end time (${p.endTime}) must be after start time (${p.startTime})`
      );
    }
    normalizedPeriods.push({
      schoolId,
      academicYear: targetYear,
      wing,
      periodNumber: Number(p.periodNumber) || i + 1,
      periodName: String(p.periodName || `Period ${i + 1}`).trim(),
      startTime: String(p.startTime).trim(),
      endTime: String(p.endTime).trim(),
      startMinutes,
      endMinutes,
      isBreak: Boolean(p.isBreak),
      breakType: p.isBreak ? (p.breakType || 'SHORT_BREAK') : 'NONE',
      isActive: p.isActive !== false,
    });
  }

  await PeriodTiming.deleteMany({ schoolId, academicYear: targetYear, wing });
  const saved = await PeriodTiming.insertMany(normalizedPeriods);

  return {
    academicYear: targetYear,
    wing,
    periods: saved.sort((a, b) => a.periodNumber - b.periodNumber),
  };
}

async function checkConflict({
  className,
  section = 'A',
  day,
  periodNumber,
  startTime,
  endTime,
  teacher,
  teacherId,
  room,
  academicYear,
  isBreak = false,
  excludeId = null,
}) {
  if (isBreak) {
    return { hasConflict: false, conflicts: [] };
  }
  const targetYear = academicYear || (await resolveDefaultAcademicYear());
  const canonicalClass = buildCanonicalClassKey(className, section);
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);

  if (!startMins || !endMins || endMins <= startMins) {
    return {
      hasConflict: true,
      conflictType: 'TIME_RANGE',
      message: `Invalid period timing: end time (${endTime}) must be after start time (${startTime}).`,
      conflicts: [],
    };
  }

  const baseFilter = {
    academicYear: targetYear,
    day,
    status: 'ACTIVE',
    isBreak: { $ne: true },
    startMinutes: { $lt: endMins },
    endMinutes: { $gt: startMins },
  };
  if (excludeId && mongoose.Types.ObjectId.isValid(excludeId)) {
    baseFilter._id = { $ne: excludeId };
  }

  const conflicts = [];

  // 1. Class-Section period overlap check (exclude exact same class+day+periodNumber if updating same slot)
  const classOverlapFilter = {
    ...baseFilter,
    className: canonicalClass,
  };
  if (periodNumber !== undefined && periodNumber !== null) {
    classOverlapFilter.periodNumber = { $ne: Number(periodNumber) };
  }
  const classOverlap = await Timetable.findOne(classOverlapFilter).lean();
  if (classOverlap) {
    conflicts.push({
      conflictType: 'CLASS_TIME',
      message: `${canonicalClass} already has ${classOverlap.subject} scheduled at ${classOverlap.startTime} – ${classOverlap.endTime} (${classOverlap.periodName}) on ${day}.`,
      conflictingRecord: classOverlap,
    });
  }

  // 2. Teacher conflict (check by teacherId OR teacher name on a DIFFERENT class or overlapping period)
  const cleanTeacher = String(teacher || '').trim();
  const teacherOr = [];
  if (teacherId && mongoose.Types.ObjectId.isValid(teacherId)) {
    teacherOr.push({ teacherId });
  }
  if (cleanTeacher && cleanTeacher.toLowerCase() !== 'unassigned') {
    teacherOr.push({ teacher: cleanTeacher });
  }

  if (teacherOr.length > 0) {
    const teacherConflict = await Timetable.findOne({
      ...baseFilter,
      $or: teacherOr,
      $nor: [{ className: canonicalClass, periodNumber: Number(periodNumber) }],
    }).lean();

    if (teacherConflict) {
      conflicts.push({
        conflictType: 'TEACHER',
        message: `Teacher ${teacherConflict.teacher} has an overlapping class in ${teacherConflict.className} (${teacherConflict.startTime} – ${teacherConflict.endTime}) on ${day}.`,
        conflictingRecord: teacherConflict,
      });
    }
  }

  // 3. Classroom conflict (ignore generic placeholders like 'Room TBD' / 'TBD')
  const cleanRoom = String(room || '').trim();
  if (cleanRoom && !['room tbd', 'tbd', 'unassigned', ''].includes(cleanRoom.toLowerCase())) {
    const roomConflict = await Timetable.findOne({
      ...baseFilter,
      room: cleanRoom,
      className: { $ne: canonicalClass },
    }).lean();

    if (roomConflict) {
      conflicts.push({
        conflictType: 'ROOM',
        message: `Classroom ${cleanRoom} is already allocated to ${roomConflict.className} (${roomConflict.startTime} – ${roomConflict.endTime}) on ${day}.`,
        conflictingRecord: roomConflict,
      });
    }
  }

  if (conflicts.length > 0) {
    return {
      hasConflict: true,
      conflictType: conflicts[0].conflictType,
      message: conflicts[0].message,
      conflictingRecord: conflicts[0].conflictingRecord,
      conflicts,
    };
  }

  return { hasConflict: false, conflicts: [] };
}

async function getClassTimetable(className, query = {}) {
  const targetYear =
    typeof query === 'string'
      ? query
      : query.academicYear || (await resolveDefaultAcademicYear());
  const section = typeof query === 'object' ? query.section : undefined;
  const includeDrafts = typeof query === 'object' ? query.includeDrafts !== 'false' : true;

  const canonical = buildCanonicalClassKey(className, section || 'A');
  const rawMatch = [canonical, className];

  const filter = {
    className: { $in: rawMatch },
    academicYear: targetYear,
    status: 'ACTIVE',
  };
  if (!includeDrafts) {
    filter.publicationStatus = 'PUBLISHED';
  }

  const items = await Timetable.find(filter)
    .populate('teacherId', 'fullName employeeId department designation')
    .sort({ periodNumber: 1 })
    .lean();

  items.sort((a, b) => {
    const dDiff = (DAY_ORDER[a.day] || 99) - (DAY_ORDER[b.day] || 99);
    if (dDiff !== 0) return dDiff;
    return (a.periodNumber || 0) - (b.periodNumber || 0);
  });

  const publishedCount = items.filter((i) => i.publicationStatus === 'PUBLISHED').length;
  const draftCount = items.length - publishedCount;
  const latestPublished = items.find((i) => i.publishedAt)?.publishedAt || null;

  return {
    className: canonical,
    academicYear: targetYear,
    totalPeriods: items.length,
    publishedCount,
    draftCount,
    publicationStatus: items.length === 0 ? 'EMPTY' : draftCount === 0 ? 'PUBLISHED' : publishedCount > 0 ? 'PARTIAL' : 'DRAFT',
    publishedAt: latestPublished,
    schedule: items,
  };
}

async function getTeacherTimetable(teacherRef, query = {}) {
  const targetYear = query.academicYear || (await resolveDefaultAcademicYear());
  const includeDrafts = query.includeDrafts !== 'false';

  let teacherDoc = null;
  if (mongoose.Types.ObjectId.isValid(teacherRef)) {
    teacherDoc = await Teacher.findById(teacherRef)
      .select('fullName employeeId department designation specialization')
      .lean();
  }

  const orClauses = [];
  if (teacherDoc) {
    orClauses.push({ teacherId: teacherDoc._id });
    if (teacherDoc.fullName) orClauses.push({ teacher: teacherDoc.fullName });
  } else if (teacherRef) {
    orClauses.push({ teacher: String(teacherRef).trim() });
  }

  const filter = {
    academicYear: targetYear,
    status: 'ACTIVE',
    isBreak: { $ne: true },
  };
  if (orClauses.length > 0) filter.$or = orClauses;
  if (!includeDrafts) filter.publicationStatus = 'PUBLISHED';

  const slots = await Timetable.find(filter).sort({ periodNumber: 1 }).lean();
  slots.sort((a, b) => {
    const dDiff = (DAY_ORDER[a.day] || 99) - (DAY_ORDER[b.day] || 99);
    if (dDiff !== 0) return dDiff;
    return (a.periodNumber || 0) - (b.periodNumber || 0);
  });

  const classesCovered = Array.from(new Set(slots.map((s) => s.className)));
  const subjectsTaught = Array.from(new Set(slots.map((s) => s.subject)));

  return {
    teacher: teacherDoc || { fullName: String(teacherRef || '') },
    academicYear: targetYear,
    totalWeeklyPeriods: slots.length,
    classesCovered,
    subjectsTaught,
    schedule: slots,
  };
}

async function getRoomAllocations(query = {}) {
  const targetYear = query.academicYear || (await resolveDefaultAcademicYear());
  const [classSections, slots] = await Promise.all([
    ClassSection.find({ status: 'ACTIVE' }).select('className section roomNumber capacity').lean(),
    Timetable.find({
      academicYear: targetYear,
      status: 'ACTIVE',
      isBreak: { $ne: true },
      ...(query.day && query.day !== 'ALL' ? { day: query.day } : {}),
    })
      .sort({ periodNumber: 1 })
      .lean(),
  ]);

  const roomSet = new Set();
  classSections.forEach((cs) => {
    if (cs.roomNumber && cs.roomNumber.trim()) roomSet.add(cs.roomNumber.trim());
  });
  slots.forEach((s) => {
    if (s.room && s.room.trim()) roomSet.add(s.room.trim());
  });

  const rooms = Array.from(roomSet)
    .filter((r) => !query.room || query.room === 'ALL' || r === query.room)
    .sort()
    .map((roomName) => {
      const roomSlots = slots
        .filter((s) => String(s.room || '').trim() === roomName)
        .sort((a, b) => (DAY_ORDER[a.day] || 99) - (DAY_ORDER[b.day] || 99) || (a.periodNumber || 0) - (b.periodNumber || 0));
      return {
        room: roomName,
        totalPeriodsAllocated: roomSlots.length,
        classesUsing: Array.from(new Set(roomSlots.map((s) => s.className))),
        slots: roomSlots,
      };
    });

  return {
    academicYear: targetYear,
    totalRooms: rooms.length,
    rooms,
  };
}

async function assignPeriod(data, user = null) {
  const targetYear = data.academicYear || (await resolveDefaultAcademicYear());
  const canonicalClass = buildCanonicalClassKey(data.className, data.section || 'A');
  const section = normalizeSectionName(data.section || (canonicalClass.split('-').pop() || 'A'));

  let teacherName = String(data.teacher || data.teacherName || '').trim();
  let teacherObjId = data.teacherId && mongoose.Types.ObjectId.isValid(data.teacherId) ? data.teacherId : undefined;
  if (teacherObjId && !teacherName) {
    const tDoc = await Teacher.findById(teacherObjId).select('fullName').lean();
    if (tDoc) teacherName = tDoc.fullName;
  }
  if (!teacherName && data.isBreak) {
    teacherName = 'All Staff';
  }
  if (!teacherName) {
    throw ApiError.badRequest('Teacher assignment is required for instructional periods');
  }

  const periodNumber = Number(data.periodNumber) || 1;
  const periodName = String(data.periodName || `Period ${periodNumber}`).trim();
  const startTime = String(data.startTime || '08:45').trim();
  const endTime = String(data.endTime || '09:30').trim();
  const room = String(data.room || 'Room 101').trim();
  const isBreak = Boolean(data.isBreak);

  const conflictCheck = await checkConflict({
    className: canonicalClass,
    section,
    day: data.day,
    periodNumber,
    startTime,
    endTime,
    teacher: teacherName,
    teacherId: teacherObjId,
    room,
    academicYear: targetYear,
    isBreak,
  });

  if (conflictCheck.hasConflict) {
    throw new ApiError(409, conflictCheck.message, 'TIMETABLE_CONFLICT', { conflict: conflictCheck });
  }

  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);

  const updatePayload = {
    className: canonicalClass,
    section,
    academicYear: targetYear,
    day: data.day,
    periodNumber,
    periodName,
    startTime,
    endTime,
    startMinutes,
    endMinutes,
    subject: String(data.subject || (isBreak ? periodName : '')).trim(),
    subjectId: data.subjectId && mongoose.Types.ObjectId.isValid(data.subjectId) ? data.subjectId : undefined,
    teacher: teacherName,
    teacherId: teacherObjId,
    room,
    wing: data.wing || (/^(Nursery|LKG|UKG)/i.test(canonicalClass) ? 'Pre-Primary' : 'High School'),
    isBreak,
    isCoaching: Boolean(data.isCoaching),
    status: 'ACTIVE',
    publicationStatus: data.publicationStatus === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
  };

  if (updatePayload.publicationStatus === 'PUBLISHED') {
    updatePayload.publishedAt = new Date();
    if (user?._id) updatePayload.publishedBy = user._id;
  }

  const assignment = await Timetable.findOneAndUpdate(
    { className: canonicalClass, day: data.day, periodNumber, academicYear: targetYear },
    { $set: updatePayload },
    { upsert: true, new: true, runValidators: true }
  );

  return assignment;
}

async function updatePeriod(id, data, user = null) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw ApiError.badRequest('Invalid timetable slot ID');
  }
  const existing = await Timetable.findById(id);
  if (!existing) throw ApiError.notFound('Timetable slot not found');

  let teacherName = data.teacher !== undefined ? String(data.teacher).trim() : existing.teacher;
  let teacherObjId = data.teacherId !== undefined
    ? (data.teacherId && mongoose.Types.ObjectId.isValid(data.teacherId) ? data.teacherId : undefined)
    : existing.teacherId;

  if (data.teacherId && mongoose.Types.ObjectId.isValid(data.teacherId) && !data.teacher) {
    const tDoc = await Teacher.findById(data.teacherId).select('fullName').lean();
    if (tDoc) teacherName = tDoc.fullName;
  }

  const nextClass = data.className
    ? buildCanonicalClassKey(data.className, data.section || existing.section)
    : existing.className;
  const nextDay = data.day || existing.day;
  const nextPeriodNumber = data.periodNumber !== undefined ? Number(data.periodNumber) : existing.periodNumber;
  const nextStart = data.startTime || existing.startTime;
  const nextEnd = data.endTime || existing.endTime;
  const nextRoom = data.room !== undefined ? String(data.room).trim() : existing.room;
  const nextIsBreak = data.isBreak !== undefined ? Boolean(data.isBreak) : existing.isBreak;

  const conflictCheck = await checkConflict({
    className: nextClass,
    day: nextDay,
    periodNumber: nextPeriodNumber,
    startTime: nextStart,
    endTime: nextEnd,
    teacher: teacherName,
    teacherId: teacherObjId,
    room: nextRoom,
    academicYear: data.academicYear || existing.academicYear,
    isBreak: nextIsBreak,
    excludeId: existing._id,
  });

  if (conflictCheck.hasConflict) {
    throw new ApiError(409, conflictCheck.message, 'TIMETABLE_CONFLICT', { conflict: conflictCheck });
  }

  existing.className = nextClass;
  if (data.section) existing.section = normalizeSectionName(data.section);
  existing.day = nextDay;
  existing.periodNumber = nextPeriodNumber;
  if (data.periodName) existing.periodName = String(data.periodName).trim();
  existing.startTime = nextStart;
  existing.endTime = nextEnd;
  existing.startMinutes = parseTimeToMinutes(nextStart);
  existing.endMinutes = parseTimeToMinutes(nextEnd);
  if (data.subject !== undefined) existing.subject = String(data.subject).trim();
  if (data.subjectId !== undefined) {
    existing.subjectId = data.subjectId && mongoose.Types.ObjectId.isValid(data.subjectId) ? data.subjectId : undefined;
  }
  existing.teacher = teacherName;
  existing.teacherId = teacherObjId;
  existing.room = nextRoom;
  existing.isBreak = nextIsBreak;
  if (data.publicationStatus && ['DRAFT', 'PUBLISHED'].includes(data.publicationStatus)) {
    existing.publicationStatus = data.publicationStatus;
    if (data.publicationStatus === 'PUBLISHED') {
      existing.publishedAt = new Date();
      if (user?._id) existing.publishedBy = user._id;
    }
  }

  await existing.save();
  return existing;
}

async function deletePeriod(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw ApiError.badRequest('Invalid timetable slot ID');
  }
  const deleted = await Timetable.findByIdAndDelete(id);
  if (!deleted) throw ApiError.notFound('Timetable slot not found');
  return { id: deleted._id, deleted: true };
}

async function scanConflicts(query = {}) {
  const targetYear = query.academicYear || (await resolveDefaultAcademicYear());
  const slots = await Timetable.find({
    academicYear: targetYear,
    status: 'ACTIVE',
    isBreak: { $ne: true },
  })
    .sort({ day: 1, startMinutes: 1 })
    .lean();

  const conflicts = [];
  const seenPairs = new Set();

  for (let i = 0; i < slots.length; i += 1) {
    for (let j = i + 1; j < slots.length; j += 1) {
      const a = slots[i];
      const b = slots[j];
      if (a.day !== b.day) continue;
      const overlaps = a.startMinutes < b.endMinutes && a.endMinutes > b.startMinutes;
      if (!overlaps) continue;

      const pairKey = [String(a._id), String(b._id)].sort().join(':');
      if (seenPairs.has(pairKey)) continue;

      // Teacher clash
      const sameTeacherId = a.teacherId && b.teacherId && String(a.teacherId) === String(b.teacherId);
      const sameTeacherName = a.teacher && b.teacher && a.teacher.trim().toLowerCase() === b.teacher.trim().toLowerCase();
      if ((sameTeacherId || sameTeacherName) && a.teacher.toLowerCase() !== 'unassigned') {
        seenPairs.add(pairKey);
        conflicts.push({
          conflictType: 'TEACHER',
          day: a.day,
          timeRange: `${a.startTime} – ${a.endTime}`,
          resource: a.teacher,
          message: `Teacher ${a.teacher} double-booked on ${a.day} (${a.startTime}–${a.endTime}): ${a.className} & ${b.className}.`,
          slots: [a, b],
        });
        continue;
      }

      // Room clash
      const rA = String(a.room || '').trim();
      const rB = String(b.room || '').trim();
      if (
        rA &&
        rB &&
        rA.toLowerCase() === rB.toLowerCase() &&
        !['room tbd', 'tbd', 'unassigned'].includes(rA.toLowerCase()) &&
        a.className !== b.className
      ) {
        seenPairs.add(pairKey);
        conflicts.push({
          conflictType: 'ROOM',
          day: a.day,
          timeRange: `${a.startTime} – ${a.endTime}`,
          resource: rA,
          message: `Room ${rA} double-booked on ${a.day} (${a.startTime}–${a.endTime}): ${a.className} & ${b.className}.`,
          slots: [a, b],
        });
      }
    }
  }

  return {
    academicYear: targetYear,
    totalSlotsScanned: slots.length,
    totalConflicts: conflicts.length,
    teacherConflicts: conflicts.filter((c) => c.conflictType === 'TEACHER').length,
    roomConflicts: conflicts.filter((c) => c.conflictType === 'ROOM').length,
    conflicts,
  };
}

async function publishTimetable(payload = {}, user = null) {
  const {
    className,
    section = 'A',
    academicYear,
    publishAll = false,
    status = 'PUBLISHED',
  } = payload;
  const targetYear = academicYear || (await resolveDefaultAcademicYear());
  const pubStatus = status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED';

  const filter = { academicYear: targetYear, status: 'ACTIVE' };
  let targetCanonical = null;
  if (!publishAll) {
    if (!className) throw ApiError.badRequest('className is required unless publishAll is true');
    targetCanonical = buildCanonicalClassKey(className, section);
    filter.className = targetCanonical;
  }

  const targetCount = await Timetable.countDocuments(filter);
  if (targetCount === 0) {
    throw ApiError.badRequest(
      publishAll
        ? `No timetable periods found for Academic Year ${targetYear}`
        : `No timetable periods found for ${targetCanonical}`
    );
  }

  if (pubStatus === 'PUBLISHED') {
    const scan = await scanConflicts({ academicYear: targetYear });
    const blocking = publishAll
      ? scan.conflicts
      : scan.conflicts.filter((c) => c.slots.some((s) => s.className === targetCanonical));
    if (blocking.length > 0) {
      throw new ApiError(
        409,
        `Cannot publish timetable: ${blocking.length} unresolved conflict(s) detected (${blocking[0].message})`,
        'TIMETABLE_CONFLICT',
        { conflicts: blocking }
      );
    }
  }

  const updateFields = {
    publicationStatus: pubStatus,
    publishedAt: pubStatus === 'PUBLISHED' ? new Date() : null,
    publishedBy: pubStatus === 'PUBLISHED' && user?._id ? user._id : null,
  };

  const result = await Timetable.updateMany(filter, { $set: updateFields });

  return {
    academicYear: targetYear,
    className: targetCanonical || 'ALL_CLASSES',
    publicationStatus: pubStatus,
    modifiedCount: result.modifiedCount,
    matchedCount: result.matchedCount,
    publishedAt: updateFields.publishedAt,
  };
}

async function getTodayTimetable(day, className = 'Class 10-A', academicYear) {
  const targetYear = academicYear || (await resolveDefaultAcademicYear());
  const canonical = buildCanonicalClassKey(className);
  const query = {
    day: day === 'Sunday' ? 'Monday' : day,
    academicYear: targetYear,
    status: 'ACTIVE',
    isBreak: false,
    publicationStatus: 'PUBLISHED',
  };
  if (className) query.className = { $in: [canonical, className] };

  const periods = await Timetable.find(query).sort({ periodNumber: 1 }).lean();

  const now = new Date();
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
  const endOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));

  const activeSub = await Substitution.findOne({
    date: { $gte: startOfToday, $lte: endOfToday },
    status: 'CONFIRMED',
  }).sort({ createdAt: -1 }).lean();

  return {
    day,
    isSunday: day === 'Sunday',
    className: canonical,
    academicYear: targetYear,
    periods,
    activeSubstitution: activeSub,
  };
}

async function createSubstitution(data) {
  const date = data.date ? new Date(data.date) : new Date();
  const dateUtc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const subId = data.substitutionId || `SUB-${date.getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

  const sub = await Substitution.findOneAndUpdate(
    { substitutionId: subId },
    {
      ...data,
      substitutionId: subId,
      date: dateUtc,
      status: data.status || 'CONFIRMED',
    },
    { upsert: true, new: true, runValidators: true }
  );

  return sub;
}

async function getSubstitutions(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const startOfDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
  const endOfDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));

  return Substitution.find({
    date: { $gte: startOfDay, $lte: endOfDay },
  }).sort({ periodNumber: 1 }).lean();
}

async function getManagementTimetableOverview(query = {}) {
  const targetYear = query.academicYear || (await resolveDefaultAcademicYear());
  const [activeStudentGroups, classSections, schoolClasses, teachers, dbPeriods, timingsData] = await Promise.all([
    Student.aggregate([
      { $match: { status: 'ACTIVE' } },
      { $group: { _id: { class: '$class', section: '$section' }, count: { $sum: 1 } } },
    ]),
    ClassSection.find({ status: 'ACTIVE' }).populate('classTeacher', 'fullName').lean(),
    SchoolClass.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
    Teacher.find({ status: 'ACTIVE', isActive: { $ne: false } })
      .select('fullName employeeId department designation qualification specialization assignedClasses')
      .lean(),
    Timetable.find({ academicYear: targetYear, status: 'ACTIVE' }).sort({ periodNumber: 1 }).lean(),
    getPeriodTimings({ academicYear: targetYear }),
  ]);

  const studentCountMap = new Map();
  activeStudentGroups.forEach((g) => {
    const cls = g._id?.class ? normalizeClassName(g._id.class) : '';
    const sec = g._id?.section ? normalizeSectionName(g._id.section) : 'A';
    if (cls) {
      const k = `${cls}-${sec}`;
      studentCountMap.set(k, (studentCountMap.get(k) || 0) + g.count);
    }
  });

  const csMap = new Map();
  classSections.forEach((cs) => {
    const normCls = normalizeClassName(cs.className);
    const normSec = normalizeSectionName(cs.section);
    csMap.set(`${normCls}-${normSec}`, cs);
  });

  const allKeys = new Set([...studentCountMap.keys(), ...csMap.keys()]);

  const configuredGrades = schoolClasses.length > 0 ? schoolClasses : DEFAULT_SCHOOL_GRADES;
  configuredGrades.forEach((gc) => {
    const gName = normalizeClassName(gc.name);
    if (!gName) return;
    const hasAnyForGrade = Array.from(allKeys).some((k) => k.startsWith(`${gName}-`));
    if (!hasAnyForGrade) {
      const defaultSec = (Array.isArray(gc.sections) && gc.sections[0]) ? normalizeSectionName(gc.sections[0]) : 'A';
      allKeys.add(`${gName}-${defaultSec}`);
    }
  });

  const getWing = (cls) => {
    const u = String(cls || '').trim().toUpperCase();
    if (['NURSERY', 'LKG', 'UKG'].includes(u)) return 'Pre-Primary';
    const n = parseInt(u, 10);
    if (!isNaN(n) && n >= 6) return 'High School';
    return 'Primary Wing';
  };

  const getSortWeight = (cls) => {
    const u = String(cls || '').trim().toUpperCase();
    if (u === 'NURSERY') return -3;
    if (u === 'LKG') return -2;
    if (u === 'UKG') return -1;
    const n = parseInt(u, 10);
    return isNaN(n) ? 0 : n;
  };

  const classes = Array.from(allKeys).map((k) => {
    const [cls, sec] = k.split('-');
    const cs = csMap.get(k);
    const strength = studentCountMap.get(k) || 0;
    const key = buildCanonicalClassKey(cls, sec);
    const savedSlots = dbPeriods.filter((p) => p.className === key || p.className === `${cls}-${sec}`);
    const publishedSlots = savedSlots.filter((p) => p.publicationStatus === 'PUBLISHED').length;
    const publicationStatus =
      savedSlots.length === 0
        ? 'EMPTY'
        : publishedSlots === savedSlots.length
        ? 'PUBLISHED'
        : publishedSlots > 0
        ? 'PARTIAL'
        : 'DRAFT';

    return {
      key,
      class: cls,
      section: sec,
      wing: getWing(cls),
      strength,
      room: cs?.roomNumber || 'Room TBD',
      classTeacher: cs?.classTeacher?.fullName || 'Unassigned',
      totalSlots: savedSlots.length,
      publishedSlots,
      publicationStatus,
      dbSlots: savedSlots,
    };
  }).sort((a, b) => {
    const diff = getSortWeight(a.class) - getSortWeight(b.class);
    return diff !== 0 ? diff : String(a.section).localeCompare(String(b.section));
  });

  return {
    academicYear: targetYear,
    periodTimings: timingsData.periods,
    classes,
    teachers: teachers.map((t) => ({
      _id: t._id,
      employeeId: t.employeeId,
      fullName: t.fullName,
      department: t.department || 'General',
      designation: t.designation || 'Teacher',
      qualification: t.qualification || '',
      specialization: t.specialization || '',
      assignedClasses: Array.isArray(t.assignedClasses) ? t.assignedClasses : [],
    })),
  };
}

module.exports = {
  buildCanonicalClassKey,
  parseTimeToMinutes,
  getPeriodTimings,
  savePeriodTimings,
  checkConflict,
  getClassTimetable,
  getTeacherTimetable,
  getRoomAllocations,
  assignPeriod,
  updatePeriod,
  deletePeriod,
  scanConflicts,
  publishTimetable,
  getTodayTimetable,
  createSubstitution,
  getSubstitutions,
  getManagementTimetableOverview,
};
