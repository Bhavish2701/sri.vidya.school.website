const Timetable = require('../models/timetable.model');
const Substitution = require('../models/substitution.model');
const { Student } = require('../models/student.model');
const { ClassSection } = require('../models/classSection.model');
const { SchoolClass, DEFAULT_SCHOOL_GRADES } = require('../models/schoolClass.model');
const { Teacher } = require('../models/teacher.model');
const { ApiError } = require('../utils/apiError');

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = (match[3] || '').toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

async function checkConflict({
  className,
  day,
  startTime,
  endTime,
  teacher,
  room,
  academicYear = '2025-2026',
  excludeId = null,
}) {
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);

  const teacherConflict = await Timetable.findOne({
    _id: { $ne: excludeId },
    academicYear,
    day,
    teacher,
    status: 'ACTIVE',
    startMinutes: { $lt: endMins },
    endMinutes: { $gt: startMins },
  });

  if (teacherConflict) {
    return {
      hasConflict: true,
      conflictType: 'TEACHER',
      message: `Teacher ${teacher} has an overlapping assignment with ${teacherConflict.className} (${teacherConflict.startTime} – ${teacherConflict.endTime}) on ${day}`,
      conflictingRecord: teacherConflict,
    };
  }

  const roomConflict = await Timetable.findOne({
    _id: { $ne: excludeId },
    academicYear,
    day,
    room,
    className: { $ne: className },
    status: 'ACTIVE',
    startMinutes: { $lt: endMins },
    endMinutes: { $gt: startMins },
  });

  if (roomConflict) {
    return {
      hasConflict: true,
      conflictType: 'ROOM',
      message: `Room ${room} is already allocated to ${roomConflict.className} (${roomConflict.startTime} – ${roomConflict.endTime}) on ${day}`,
      conflictingRecord: roomConflict,
    };
  }

  return { hasConflict: false };
}

async function getClassTimetable(className, academicYear = '2025-2026') {
  const items = await Timetable.find({
    className,
    academicYear,
    status: 'ACTIVE',
  }).sort({ periodNumber: 1 });

  return items;
}

async function assignPeriod(data) {
  const {
    className,
    day,
    periodNumber,
    periodName,
    startTime,
    endTime,
    subject,
    teacher,
    room,
    academicYear = '2025-2026',
  } = data;

  const conflictCheck = await checkConflict({
    className,
    day,
    startTime,
    endTime,
    teacher,
    room,
    academicYear,
  });

  if (conflictCheck.hasConflict) {
    throw new ApiError(409, conflictCheck.message, { conflict: conflictCheck });
  }

  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);

  const assignment = await Timetable.findOneAndUpdate(
    { className, day, periodNumber, academicYear },
    {
      ...data,
      startMinutes,
      endMinutes,
      status: 'ACTIVE',
    },
    { upsert: true, new: true, runValidators: true }
  );

  return assignment;
}

async function getTodayTimetable(day, className = 'Class X-A', academicYear = '2025-2026') {
  const query = {
    day: day === 'Sunday' ? 'Monday' : day,
    academicYear,
    status: 'ACTIVE',
    isBreak: false,
  };
  if (className) query.className = className;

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
    className,
    academicYear,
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

async function getManagementTimetableOverview() {
  const [activeStudentGroups, classSections, schoolClasses, teachers, dbPeriods] = await Promise.all([
    Student.aggregate([
      { $match: { status: 'ACTIVE' } },
      { $group: { _id: { class: '$class', section: '$section' }, count: { $sum: 1 } } },
    ]),
    ClassSection.find({}).populate('classTeacher', 'fullName').lean(),
    SchoolClass.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
    Teacher.find({ status: 'ACTIVE' }).select('fullName qualification specialization assignedClasses').lean(),
    Timetable.find({ status: 'ACTIVE' }).sort({ periodNumber: 1 }).lean(),
  ]);

  const studentCountMap = new Map();
  activeStudentGroups.forEach((g) => {
    const cls = g._id?.class ? String(g._id.class).trim() : '';
    const sec = g._id?.section ? String(g._id.section).trim().toUpperCase() : 'A';
    if (cls) {
      const k = `${cls}-${sec}`;
      studentCountMap.set(k, (studentCountMap.get(k) || 0) + g.count);
    }
  });

  const csMap = new Map();
  classSections.forEach((cs) => {
    csMap.set(`${cs.className}-${cs.section}`, cs);
  });

  const allKeys = new Set([...studentCountMap.keys(), ...csMap.keys()]);

  // Ensure every active Principal-configured grade (Nursery to 10) is represented
  const configuredGrades = schoolClasses.length > 0 ? schoolClasses : DEFAULT_SCHOOL_GRADES;
  configuredGrades.forEach((gc) => {
    const gName = String(gc.name || '').trim();
    if (!gName) return;
    const hasAnyForGrade = Array.from(allKeys).some((k) => k.startsWith(`${gName}-`));
    if (!hasAnyForGrade) {
      const defaultSec = (Array.isArray(gc.sections) && gc.sections[0]) ? String(gc.sections[0]).trim().toUpperCase() : 'A';
      allKeys.add(`${gName}-${defaultSec}`);
    }
  });

  const getWing = (cls) => {
    const u = String(cls || '').trim().toUpperCase();
    if (['NURSERY', 'LKG', 'UKG', 'PP', 'PRE-PRIMARY'].includes(u)) return 'Pre-Primary';
    const n = parseInt(u, 10);
    if (!isNaN(n) && n >= 6) return 'High School';
    return 'Primary';
  };

  const getSortWeight = (cls) => {
    const u = String(cls || '').trim().toUpperCase();
    if (u === 'NURSERY') return -3;
    if (u === 'LKG') return -2;
    if (u === 'UKG' || u === 'PP' || u === 'PRE-PRIMARY') return -1;
    const n = parseInt(u, 10);
    return isNaN(n) ? 0 : n;
  };

  const classes = Array.from(allKeys).map((k) => {
    const [cls, sec] = k.split('-');
    const cs = csMap.get(k);
    const strength = studentCountMap.get(k) || 0;
    const key = /^(nursery|lkg|ukg)$/i.test(cls) ? `${cls}-${sec}` : `Class ${cls}-${sec}`;
    const savedSlots = dbPeriods.filter((p) => p.className === key || p.className === `${cls}-${sec}`);
    return {
      key,
      class: cls,
      section: sec,
      wing: getWing(cls),
      strength,
      room: cs?.roomNumber || 'Room TBD',
      classTeacher: cs?.classTeacher?.fullName || 'Unassigned',
      dbSlots: savedSlots,
    };
  }).sort((a, b) => {
    const diff = getSortWeight(b.class) - getSortWeight(a.class);
    return diff !== 0 ? diff : String(a.section).localeCompare(String(b.section));
  });

  return {
    classes,
    teachers: teachers.map((t) => ({
      fullName: t.fullName,
      qualification: t.qualification || '',
      specialization: t.specialization || '',
      assignedClasses: Array.isArray(t.assignedClasses) ? t.assignedClasses : [],
    })),
  };
}

module.exports = {
  checkConflict,
  getClassTimetable,
  assignPeriod,
  parseTimeToMinutes,
  getTodayTimetable,
  createSubstitution,
  getSubstitutions,
  getManagementTimetableOverview,
};
