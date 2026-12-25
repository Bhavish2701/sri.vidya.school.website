const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const AcademicYear = require('../models/academicYear.model');
const ClassSection = require('../models/classSection.model');
const { SchoolClass } = require('../models/schoolClass.model');
const { Subject } = require('../models/subject.model');
const { SyllabusPlan } = require('../models/syllabusPlan.model');
const { Teacher } = require('../models/teacher.model');
const { Student, normalizeClassName, normalizeSectionName } = require('../models/student.model');
const { Exam, ExamMark } = require('../models/exam.model');
const Assignment = require('../models/assignment.model');
const studentService = require('./student.service');
const QueryFeatures = require('../utils/queryFeatures');
const ApiError = require('../utils/apiError');

const SYLLABUS_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/syllabus');

const GRADE_ORDER = ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

function formatGradeDisplay(rawClass) {
  const norm = normalizeClassName(rawClass);
  if (['Nursery', 'LKG', 'UKG'].includes(norm)) return norm;
  if (/^\d+$/.test(norm)) return `Class ${norm}`;
  return norm;
}

function getGradeSortIndex(rawClass) {
  const norm = normalizeClassName(rawClass);
  const idx = GRADE_ORDER.indexOf(norm);
  if (idx !== -1) return idx;
  const parsed = parseInt(norm, 10);
  return Number.isFinite(parsed) ? parsed + 10 : 999;
}

class AcademicService {
  async getAcademicYears() {
    let years = await AcademicYear.find().sort({ startDate: -1 });
    if (years.length === 0) {
      await AcademicYear.insertMany([
        {
          name: '2025-2026',
          startDate: new Date('2025-06-01'),
          endDate: new Date('2026-04-30'),
          isCurrent: false,
          status: 'COMPLETED',
        },
        {
          name: '2026-2027',
          startDate: new Date('2026-06-01'),
          endDate: new Date('2027-04-30'),
          isCurrent: true,
          status: 'ACTIVE',
        },
        {
          name: '2027-2028',
          startDate: new Date('2027-06-01'),
          endDate: new Date('2028-04-30'),
          isCurrent: false,
          status: 'UPCOMING',
        },
      ]);
      years = await AcademicYear.find().sort({ startDate: -1 });
    }
    return years;
  }

  async createAcademicYear(yearData) {
    const name = String(yearData.name || '').trim();
    const existing = await AcademicYear.findOne({ name });
    if (existing) {
      throw ApiError.conflict(`Academic Year '${name}' already exists`, 'DUPLICATE_ACADEMIC_YEAR');
    }
    return await AcademicYear.create({ ...yearData, name });
  }

  async updateAcademicYear(id, updateData) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Academic Year ID');
    const year = await AcademicYear.findById(id);
    if (!year) throw ApiError.notFound('Academic Year not found');

    if (updateData.name) {
      const nextName = String(updateData.name).trim();
      const dup = await AcademicYear.findOne({ _id: { $ne: year._id }, name: nextName });
      if (dup) throw ApiError.conflict(`Academic Year '${nextName}' already exists`);
      year.name = nextName;
    }
    if (updateData.startDate) year.startDate = updateData.startDate;
    if (updateData.endDate) year.endDate = updateData.endDate;
    if (updateData.status && ['UPCOMING', 'ACTIVE', 'COMPLETED'].includes(updateData.status)) {
      year.status = updateData.status;
    }
    if (Array.isArray(updateData.terms)) {
      year.terms = updateData.terms;
    }
    if (updateData.isCurrent === true) {
      year.isCurrent = true;
      year.status = 'ACTIVE';
    }
    await year.save();
    return year;
  }

  async setCurrentAcademicYear(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid ID format');
    const year = await AcademicYear.findById(id);
    if (!year) throw ApiError.notFound('Academic Year not found');

    year.isCurrent = true;
    year.status = 'ACTIVE';
    await year.save();

    return year;
  }

  async getClasses(queryString = {}) {
    const normalizedQuery = { ...queryString };
    if (normalizedQuery.className) {
      normalizedQuery.className = normalizeClassName(normalizedQuery.className);
    }

    const mongooseQuery = ClassSection.find()
      .populate('classTeacher', 'fullName employeeId phone specialization email designation department')
      .populate('subjectAllocations.teacher', 'fullName employeeId specialization phone')
      .populate('subjectAllocations.subject', 'code name type');

    const queryFeatures = new QueryFeatures(mongooseQuery, normalizedQuery)
      .search(['className', 'section', 'roomNumber'])
      .filter()
      .sort('className:asc,section:asc')
      .paginate(200, 500);

    const result = await queryFeatures.execute();

    const activeSyllabusPlans = await SyllabusPlan.find({ status: 'ACTIVE' })
      .select('className section academicYear completionPercentage')
      .lean();

    const classesWithEnrollment = await Promise.all(
      result.records.map(async (cls) => {
        const normClass = normalizeClassName(cls.className);
        const normSec = normalizeSectionName(cls.section || 'A');
        const enrolledCount = await Student.countDocuments({
          class: normClass,
          section: normSec,
          status: 'ACTIVE',
        });
        const matchedPlans = activeSyllabusPlans.filter(
          (p) =>
            normalizeClassName(p.className) === normClass &&
            (p.section === 'ALL' || normalizeSectionName(p.section) === normSec)
        );
        const syllabusCompletion = matchedPlans.length
          ? Math.round(
              matchedPlans.reduce((acc, p) => acc + (Number(p.completionPercentage) || 0), 0) /
                matchedPlans.length
            )
          : 0;
        const capacity = Number(cls.capacity) || 40;
        const clsObj = cls.toJSON();
        clsObj.className = normClass;
        clsObj.gradeLabel = formatGradeDisplay(normClass);
        clsObj.section = normSec;
        clsObj.enrolledCount = enrolledCount;
        clsObj.classStrength = enrolledCount;
        clsObj.availableSeats = Math.max(0, capacity - enrolledCount);
        clsObj.occupancyPercentage = capacity > 0 ? Math.min(100, Math.round((enrolledCount / capacity) * 100)) : 0;
        clsObj.syllabusCompletion = syllabusCompletion;
        return clsObj;
      })
    );

    classesWithEnrollment.sort((a, b) => {
      const orderDiff = getGradeSortIndex(a.className) - getGradeSortIndex(b.className);
      if (orderDiff !== 0) return orderDiff;
      return String(a.section || '').localeCompare(String(b.section || ''));
    });

    const schoolId = process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001';
    const grades = await SchoolClass.ensureDefaultGrades(schoolId);

    return {
      classes: classesWithEnrollment,
      grades,
      pagination: result.pagination,
    };
  }

  async getClassById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid ClassSection ID');

    const classSection = await ClassSection.findById(id)
      .populate('classTeacher', 'fullName employeeId phone specialization email designation department')
      .populate('subjectAllocations.teacher', 'fullName employeeId specialization phone')
      .populate('subjectAllocations.subject', 'code name type');

    if (!classSection) throw ApiError.notFound('Class / Section not found');

    const normClass = normalizeClassName(classSection.className);
    const normSec = normalizeSectionName(classSection.section || 'A');
    const enrolledStudents = await Student.find({
      class: normClass,
      section: normSec,
      status: 'ACTIVE',
    })
      .select('admissionNo fullName rollNo gender phone feeStatus attendancePercentage status parentGuardian')
      .sort({ rollNo: 1, fullName: 1 });

    const obj = classSection.toJSON();
    obj.className = normClass;
    obj.gradeLabel = formatGradeDisplay(normClass);
    obj.section = normSec;
    obj.enrolledCount = enrolledStudents.length;
    obj.classStrength = enrolledStudents.length;
    obj.availableSeats = Math.max(0, (Number(classSection.capacity) || 40) - enrolledStudents.length);
    obj.students = enrolledStudents;

    return obj;
  }

  async createClass(classData) {
    const className = normalizeClassName(classData.className || classData.name);
    if (!className) {
      throw ApiError.badRequest('Class / Grade name is required');
    }
    const section = normalizeSectionName(classData.section || 'A');
    let academicYear = classData.academicYear ? String(classData.academicYear).trim() : '';
    if (!academicYear) {
      const currentYr = await AcademicYear.findOne({ isCurrent: true }).lean();
      academicYear = currentYr?.name || '2026-2027';
    }
    const capacity = classData.capacity !== undefined ? Number(classData.capacity) : 40;
    const status = classData.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

    if (!Number.isFinite(capacity) || capacity < 1 || capacity > 50) {
      throw ApiError.badRequest('Section capacity must be between 1 and 50 students');
    }

    const existing = await ClassSection.findOne({ className, section, academicYear });
    if (existing) {
      throw ApiError.conflict(
        `Class ${formatGradeDisplay(className)} - Section ${section} already exists for Academic Year ${academicYear}`,
        'DUPLICATE_CLASS_SECTION'
      );
    }

    const payload = {
      className,
      section,
      academicYear,
      roomNumber: classData.roomNumber ? String(classData.roomNumber).trim() : '',
      capacity,
      status,
    };

    if (classData.classTeacher && mongoose.Types.ObjectId.isValid(classData.classTeacher)) {
      payload.classTeacher = classData.classTeacher;
    }

    const created = await ClassSection.create(payload);

    // Ensure grade metadata in SchoolClass stays aligned
    try {
      const schoolId = process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001';
      await SchoolClass.ensureDefaultGrades(schoolId);
      const gradeDoc = await SchoolClass.findOne({ schoolId, name: className });
      if (gradeDoc) {
        if (!gradeDoc.sections.includes(section)) {
          gradeDoc.sections.push(section);
          gradeDoc.sections.sort();
          await gradeDoc.save();
        }
      } else {
        await SchoolClass.create({
          schoolId,
          name: className,
          label: formatGradeDisplay(className),
          displayOrder: getGradeSortIndex(className) + 1,
          sections: [section],
          isActive: true,
        });
      }
    } catch (e) {}

    if (payload.classTeacher) {
      await this.assignTeacher(created._id, { teacherId: payload.classTeacher, isClassTeacher: true });
    }

    return await this.getClassById(created._id);
  }

  async updateClass(id, updateData) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid ClassSection ID');

    if (updateData.capacity !== undefined) {
      const cap = Number(updateData.capacity);
      if (!Number.isFinite(cap) || cap < 1 || cap > 50) {
        throw ApiError.badRequest('Section capacity must be between 1 and 50 students');
      }
    }

    const classSection = await ClassSection.findById(id);
    if (!classSection) throw ApiError.notFound('Class / Section not found');

    const prevClassName = normalizeClassName(classSection.className);
    const prevSection = normalizeSectionName(classSection.section);

    const nextClassName = (updateData.className || updateData.name)
      ? normalizeClassName(updateData.className || updateData.name)
      : prevClassName;
    const nextSection = updateData.section
      ? normalizeSectionName(updateData.section)
      : prevSection;
    const nextAcademicYear = updateData.academicYear
      ? String(updateData.academicYear).trim()
      : classSection.academicYear;

    const conflict = await ClassSection.findOne({
      _id: { $ne: classSection._id },
      className: nextClassName,
      section: nextSection,
      academicYear: nextAcademicYear,
    });
    if (conflict) {
      throw ApiError.conflict(
        `Class ${formatGradeDisplay(nextClassName)} - Section ${nextSection} already exists for ${nextAcademicYear}`,
        'DUPLICATE_CLASS_SECTION'
      );
    }

    classSection.className = nextClassName;
    classSection.section = nextSection;
    classSection.academicYear = nextAcademicYear;

    if (updateData.roomNumber !== undefined) {
      classSection.roomNumber = String(updateData.roomNumber || '').trim();
    }
    if (updateData.capacity !== undefined) {
      classSection.capacity = Number(updateData.capacity);
    }
    if (updateData.status !== undefined) {
      if (!['ACTIVE', 'INACTIVE'].includes(updateData.status)) {
        throw ApiError.badRequest('Status must be ACTIVE or INACTIVE');
      }
      classSection.status = updateData.status;
    }

    await classSection.save();

    if (updateData.classTeacher === null || updateData.classTeacher === '') {
      classSection.classTeacher = undefined;
      await classSection.save();
    } else if (updateData.classTeacher && mongoose.Types.ObjectId.isValid(updateData.classTeacher)) {
      await this.assignTeacher(classSection._id, {
        teacherId: updateData.classTeacher,
        isClassTeacher: true,
      });
    }

    try {
      const liveSyncBus = require('../utils/liveSyncBus');
      liveSyncBus.emitSync('ACADEMIC', 'UPDATED', { entityId: classSection._id });
    } catch (e) {}

    return await this.getClassById(classSection._id);
  }

  async seedDefaultClassSections({ academicYear, sections = ['A', 'B'], capacity = 40 } = {}) {
    let targetYear = academicYear ? String(academicYear).trim() : '';
    if (!targetYear) {
      const currentYr = await AcademicYear.findOne({ isCurrent: true }).lean();
      targetYear = currentYr?.name || '2026-2027';
    }
    const cleanSections = (Array.isArray(sections) && sections.length ? sections : ['A', 'B'])
      .map((s) => normalizeSectionName(s))
      .filter(Boolean);

    const schoolId = process.env.DEFAULT_SCHOOL_ID || 'SCH-SRIVIDYA-001';
    const grades = await SchoolClass.ensureDefaultGrades(schoolId);

    let createdCount = 0;
    for (const grade of grades) {
      const gradeSections = cleanSections;
      for (const sec of gradeSections) {
        const exists = await ClassSection.findOne({
          className: grade.name,
          section: sec,
          academicYear: targetYear,
        }).lean();
        if (!exists) {
          await ClassSection.create({
            className: grade.name,
            section: sec,
            academicYear: targetYear,
            capacity: Math.min(50, Math.max(1, Number(capacity) || 40)),
            status: 'ACTIVE',
          });
          createdCount += 1;
        }
      }
    }

    const refreshed = await this.getClasses({ academicYear: targetYear });
    return {
      createdCount,
      academicYear: targetYear,
      ...refreshed,
    };
  }

  async allocateStudentsToSection(classSectionId, { studentIds = [], reason = '' } = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(classSectionId)) {
      throw ApiError.badRequest('Invalid ClassSection ID');
    }
    const classSection = await ClassSection.findById(classSectionId);
    if (!classSection) throw ApiError.notFound('Class / Section not found');

    if (classSection.status === 'INACTIVE') {
      throw ApiError.badRequest('Cannot allocate students to an inactive section. Activate the section first.');
    }

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      throw ApiError.badRequest('At least one student must be selected for allocation');
    }

    const normClass = normalizeClassName(classSection.className);
    const normSec = normalizeSectionName(classSection.section);

    const currentStudents = await Student.find({
      class: normClass,
      section: normSec,
      status: 'ACTIVE',
    }).select('_id').lean();
    const existingSet = new Set(currentStudents.map((s) => String(s._id)));
    const incomingNewCount = studentIds.filter((id) => !existingSet.has(String(id))).length;
    const capacity = Number(classSection.capacity) || 40;
    if (currentStudents.length + incomingNewCount > capacity) {
      throw ApiError.badRequest(
        `Section ${formatGradeDisplay(normClass)}-${normSec} capacity (${capacity}) exceeded: ${currentStudents.length} enrolled + ${incomingNewCount} incoming.`
      );
    }

    const allocation = await studentService.allocateClassAndSection(
      {
        studentIds,
        targetClass: normClass,
        targetSection: normSec,
        academicYear: classSection.academicYear,
        reason: reason || `Allocated to ${formatGradeDisplay(normClass)} Section ${normSec}`,
      },
      currentUser
    );

    const updatedClass = await this.getClassById(classSection._id);
    return {
      allocation,
      class: updatedClass,
    };
  }

  async getSubjects(queryString = {}) {
    const q = { ...queryString };
    const mongooseQuery = Subject.find();
    const queryFeatures = new QueryFeatures(mongooseQuery, q)
      .search(['code', 'name', 'description', 'department'])
      .filter()
      .sort('name:asc')
      .paginate(100, 300);

    const result = await queryFeatures.execute();

    // Attach allocation & syllabus summary counts per subject
    const subjectIds = result.records.map((s) => s._id);
    const plans = await SyllabusPlan.find({ subject: { $in: subjectIds } })
      .select('subject className section academicYear completionPercentage teacher totalChapters completedChapters')
      .lean();

    const planMap = new Map();
    for (const p of plans) {
      const k = String(p.subject);
      if (!planMap.has(k)) planMap.set(k, []);
      planMap.get(k).push(p);
    }

    const subjectsWithStats = result.records.map((sub) => {
      const obj = sub.toJSON();
      const subPlans = planMap.get(String(sub._id)) || [];
      obj.allocatedCount = subPlans.length;
      obj.averageCompletion = subPlans.length
        ? Math.round(subPlans.reduce((acc, p) => acc + (p.completionPercentage || 0), 0) / subPlans.length)
        : 0;
      return obj;
    });

    return {
      subjects: subjectsWithStats,
      pagination: result.pagination,
    };
  }

  async seedDefaultSubjects() {
    const defaults = [
      { code: 'TEL-101', name: 'Telugu', type: 'LANGUAGE', department: 'Languages', weeklyPeriods: 6, applicableClasses: ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], textbook: 'AP SCERT Telugu Reader' },
      { code: 'HIN-102', name: 'Hindi', type: 'LANGUAGE', department: 'Languages', weeklyPeriods: 4, applicableClasses: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], textbook: 'AP SCERT Hindi Reader' },
      { code: 'ENG-103', name: 'English', type: 'LANGUAGE', department: 'English', weeklyPeriods: 6, applicableClasses: ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], textbook: 'Blossoms / AP SCERT English' },
      { code: 'MAT-104', name: 'Mathematics', type: 'CORE', department: 'Mathematics', weeklyPeriods: 7, applicableClasses: ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], textbook: 'AP SCERT Mathematics' },
      { code: 'EVS-105', name: 'Environmental Studies', type: 'CORE', department: 'Sciences', weeklyPeriods: 4, applicableClasses: ['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5'], textbook: 'AP SCERT EVS' },
      { code: 'SCI-106', name: 'General & Physical Science', type: 'CORE', department: 'Sciences', weeklyPeriods: 6, applicableClasses: ['6', '7', '8', '9', '10'], textbook: 'AP SCERT Physical Science' },
      { code: 'BIO-107', name: 'Biological Science', type: 'CORE', department: 'Sciences', weeklyPeriods: 4, applicableClasses: ['8', '9', '10'], textbook: 'AP SCERT Biological Science' },
      { code: 'SOC-108', name: 'Social Studies', type: 'CORE', department: 'Social Sciences', weeklyPeriods: 5, applicableClasses: ['3', '4', '5', '6', '7', '8', '9', '10'], textbook: 'AP SCERT Social Studies' },
      { code: 'CMP-109', name: 'Computer Science & ICT', type: 'ELECTIVE', department: 'Computer Science', weeklyPeriods: 3, applicableClasses: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], textbook: 'Digital Foundations' },
    ];

    let createdCount = 0;
    for (const d of defaults) {
      const exists = await Subject.findOne({ code: d.code }).lean();
      if (!exists) {
        await Subject.create({ ...d, status: 'ACTIVE' });
        createdCount += 1;
      }
    }
    const refreshed = await this.getSubjects();
    return { createdCount, ...refreshed };
  }

  async createSubject(subjectData) {
    const code = String(subjectData.code || '').trim().toUpperCase();
    const existing = await Subject.findOne({ code });
    if (existing) {
      throw ApiError.conflict(`Subject with code '${code}' already exists`, 'DUPLICATE_SUBJECT_CODE');
    }

    const applicableClasses = Array.isArray(subjectData.applicableClasses)
      ? subjectData.applicableClasses.map((c) => normalizeClassName(c)).filter(Boolean)
      : [];

    return await Subject.create({
      ...subjectData,
      code,
      applicableClasses,
    });
  }

  async updateSubject(id, updateData) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Subject ID');

    const subject = await Subject.findById(id);
    if (!subject) throw ApiError.notFound('Subject not found');

    if (updateData.code) {
      const code = String(updateData.code).trim().toUpperCase();
      if (code !== subject.code) {
        const dup = await Subject.findOne({ code });
        if (dup) throw ApiError.conflict(`Subject code '${code}' is already registered`);
        updateData.code = code;
      }
    }
    if (Array.isArray(updateData.applicableClasses)) {
      updateData.applicableClasses = updateData.applicableClasses.map((c) => normalizeClassName(c)).filter(Boolean);
    }

    Object.assign(subject, updateData);
    await subject.save();

    // Sync denormalized code/name on SyllabusPlan records
    await SyllabusPlan.updateMany(
      { subject: subject._id },
      { $set: { subjectCode: subject.code, subjectName: subject.name } }
    );

    return subject;
  }

  async deleteSubject(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Subject ID');

    const subject = await Subject.findById(id);
    if (!subject) throw ApiError.notFound('Subject not found');

    await Subject.findByIdAndDelete(id);
    await SyllabusPlan.deleteMany({ subject: subject._id });
    return { id: subject._id, code: subject.code, name: subject.name, deleted: true };
  }

  async allocateSubjectToClass(payload = {}, currentUser = null) {
    const {
      classSectionId,
      className,
      section = 'A',
      academicYear,
      subjectId,
      teacherId,
      weeklyPeriods = 5,
      syllabusVersion = 'v1.0',
    } = payload;

    if (!subjectId || !mongoose.Types.ObjectId.isValid(subjectId)) {
      throw ApiError.badRequest('Valid Subject ID is required');
    }
    const subject = await Subject.findById(subjectId);
    if (!subject) throw ApiError.notFound('Subject not found');

    let targetClassSection = null;
    if (classSectionId && mongoose.Types.ObjectId.isValid(classSectionId)) {
      targetClassSection = await ClassSection.findById(classSectionId);
    }

    const normClass = normalizeClassName(targetClassSection ? targetClassSection.className : className);
    if (!normClass) throw ApiError.badRequest('Class / Grade is required');

    const rawSec = targetClassSection ? targetClassSection.section : section;
    const normSec = String(rawSec || 'A').trim().toUpperCase() === 'ALL' ? 'ALL' : normalizeSectionName(rawSec || 'A');

    let targetYear = academicYear ? String(academicYear).trim() : '';
    if (!targetYear && targetClassSection?.academicYear) targetYear = targetClassSection.academicYear;
    if (!targetYear) {
      const currentYr = await AcademicYear.findOne({ isCurrent: true }).lean();
      targetYear = currentYr?.name || '2026-2027';
    }

    if (!targetClassSection && normSec !== 'ALL') {
      targetClassSection = await ClassSection.findOne({
        className: normClass,
        section: normSec,
        academicYear: targetYear,
      });
    }

    let teacherDoc = null;
    if (teacherId) {
      if (!mongoose.Types.ObjectId.isValid(teacherId)) {
        throw ApiError.badRequest('Invalid Teacher ID');
      }
      teacherDoc = await Teacher.findById(teacherId);
      if (!teacherDoc) throw ApiError.notFound('Teacher not found');
    }

    if (targetClassSection && teacherDoc) {
      await this.assignTeacher(targetClassSection._id, {
        teacherId: teacherDoc._id,
        subjectId: subject._id,
        isClassTeacher: false,
        weeklyPeriods: Number(weeklyPeriods) || 5,
      });
    } else if (teacherDoc && normSec !== 'ALL') {
      const exists = (teacherDoc.assignedClasses || []).some(
        (a) =>
          normalizeClassName(a.class) === normClass &&
          normalizeSectionName(a.section) === normSec &&
          a.subject === subject.name
      );
      if (!exists) {
        teacherDoc.assignedClasses.push({
          class: normClass,
          section: normSec,
          subject: subject.name,
          isClassTeacher: false,
        });
        await teacherDoc.save();
        if (teacherDoc.user) {
          const { User } = require('../models/user.model');
          await User.findByIdAndUpdate(teacherDoc.user, {
            $set: {
              assignedClasses: teacherDoc.assignedClasses.map((a) => ({
                class: a.class,
                section: a.section,
                subject: a.subject,
                isClassTeacher: a.isClassTeacher,
              })),
            },
          });
        }
      }
    }

    // Ensure or update corresponding SyllabusPlan
    let plan = await SyllabusPlan.findOne({
      subject: subject._id,
      className: normClass,
      section: normSec,
      academicYear: targetYear,
    });

    if (!plan) {
      plan = await SyllabusPlan.create({
        subject: subject._id,
        subjectCode: subject.code,
        subjectName: subject.name,
        className: normClass,
        section: normSec,
        academicYear: targetYear,
        teacher: teacherDoc ? teacherDoc._id : undefined,
        weeklyPeriods: Number(weeklyPeriods) || subject.weeklyPeriods || 5,
        syllabusVersion,
        lastUpdatedBy: currentUser?._id,
      });
    } else {
      if (teacherDoc) plan.teacher = teacherDoc._id;
      else if (teacherId === null || teacherId === '') plan.teacher = undefined;
      if (weeklyPeriods) plan.weeklyPeriods = Number(weeklyPeriods);
      if (syllabusVersion) plan.syllabusVersion = syllabusVersion;
      if (currentUser?._id) plan.lastUpdatedBy = currentUser._id;
      await plan.save();
    }

    // Ensure subject lists this class in applicableClasses
    if (!subject.applicableClasses.includes(normClass)) {
      subject.applicableClasses.push(normClass);
      await subject.save();
    }

    const populated = await SyllabusPlan.findById(plan._id)
      .populate('subject', 'code name type department weeklyPeriods maxMarks passingMarks textbook')
      .populate('teacher', 'fullName employeeId email phone designation department specialization');

    return {
      plan: populated,
      classSectionId: targetClassSection?._id || null,
    };
  }

  async getSyllabusPlans(queryString = {}) {
    const filter = {};
    if (queryString.academicYear && queryString.academicYear !== 'ALL') {
      filter.academicYear = String(queryString.academicYear).trim();
    }
    if (queryString.className && queryString.className !== 'ALL') {
      filter.className = normalizeClassName(queryString.className);
    }
    if (queryString.section && queryString.section !== 'ALL') {
      filter.section = normalizeSectionName(queryString.section);
    }
    if (queryString.subjectId && mongoose.Types.ObjectId.isValid(queryString.subjectId)) {
      filter.subject = queryString.subjectId;
    }
    if (queryString.teacherId && mongoose.Types.ObjectId.isValid(queryString.teacherId)) {
      filter.teacher = queryString.teacherId;
    }
    if (queryString.status && queryString.status !== 'ALL') {
      filter.status = String(queryString.status).toUpperCase();
    }

    const plans = await SyllabusPlan.find(filter)
      .populate('subject', 'code name type department weeklyPeriods maxMarks passingMarks textbook')
      .populate('teacher', 'fullName employeeId email phone designation department specialization')
      .lean();

    const searchQ = String(queryString.search || '').trim().toLowerCase();
    const enriched = plans
      .filter((p) => {
        if (!searchQ) return true;
        const hay = `${p.subjectCode || ''} ${p.subjectName || ''} ${p.className || ''} ${p.section || ''} ${p.teacher?.fullName || ''} ${p.teacher?.employeeId || ''}`.toLowerCase();
        return hay.includes(searchQ);
      })
      .map((p) => ({
        ...p,
        gradeLabel: formatGradeDisplay(p.className),
      }))
      .sort((a, b) => {
        const gDiff = getGradeSortIndex(a.className) - getGradeSortIndex(b.className);
        if (gDiff !== 0) return gDiff;
        const sDiff = String(a.section || '').localeCompare(String(b.section || ''));
        if (sDiff !== 0) return sDiff;
        return String(a.subjectCode || '').localeCompare(String(b.subjectCode || ''));
      });

    return {
      plans: enriched,
      total: enriched.length,
    };
  }

  async getSyllabusPlanById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Syllabus Plan ID');
    const plan = await SyllabusPlan.findById(id)
      .populate('subject', 'code name type department weeklyPeriods maxMarks passingMarks textbook')
      .populate('teacher', 'fullName employeeId email phone designation department specialization');
    if (!plan) throw ApiError.notFound('Syllabus plan not found');
    const obj = plan.toJSON();
    obj.gradeLabel = formatGradeDisplay(obj.className);
    return obj;
  }

  async upsertSyllabusPlan(data = {}, currentUser = null) {
    const {
      subjectId,
      className,
      section = 'A',
      academicYear,
      teacherId,
      weeklyPeriods,
      syllabusVersion,
      termTargets,
      chapters,
      manualCompletionPercentage,
    } = data;

    if (!subjectId || !mongoose.Types.ObjectId.isValid(subjectId)) {
      throw ApiError.badRequest('Valid Subject ID is required');
    }
    const subject = await Subject.findById(subjectId);
    if (!subject) throw ApiError.notFound('Subject not found');

    const normClass = normalizeClassName(className);
    if (!normClass) throw ApiError.badRequest('Class / Grade is required');
    const normSec = String(section || 'A').trim().toUpperCase() === 'ALL' ? 'ALL' : normalizeSectionName(section || 'A');

    let targetYear = academicYear ? String(academicYear).trim() : '';
    if (!targetYear) {
      const currentYr = await AcademicYear.findOne({ isCurrent: true }).lean();
      targetYear = currentYr?.name || '2026-2027';
    }

    let plan = await SyllabusPlan.findOne({
      subject: subject._id,
      className: normClass,
      section: normSec,
      academicYear: targetYear,
    });

    if (!plan) {
      plan = new SyllabusPlan({
        subject: subject._id,
        subjectCode: subject.code,
        subjectName: subject.name,
        className: normClass,
        section: normSec,
        academicYear: targetYear,
      });
    }

    if (teacherId !== undefined) {
      if (teacherId && mongoose.Types.ObjectId.isValid(teacherId)) {
        const teacherExists = await Teacher.exists({ _id: teacherId });
        if (!teacherExists) throw ApiError.notFound('Teacher not found');
        plan.teacher = teacherId;
      } else {
        plan.teacher = undefined;
      }
    }
    if (weeklyPeriods !== undefined) plan.weeklyPeriods = Number(weeklyPeriods) || 5;
    if (syllabusVersion) plan.syllabusVersion = String(syllabusVersion).trim();
    if (termTargets && typeof termTargets === 'object') plan.termTargets = { ...plan.termTargets?.toObject?.(), ...termTargets };
    if (Array.isArray(chapters)) plan.chapters = chapters;
    if (manualCompletionPercentage !== undefined) plan.manualCompletionPercentage = manualCompletionPercentage;
    if (currentUser?._id) plan.lastUpdatedBy = currentUser._id;
    plan.lastPunchedAt = new Date();

    await plan.save();
    return await this.getSyllabusPlanById(plan._id);
  }

  async deleteSyllabusPlan(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Syllabus Plan ID');
    const plan = await SyllabusPlan.findByIdAndDelete(id);
    if (!plan) throw ApiError.notFound('Syllabus plan not found');
    return { id: plan._id, deleted: true };
  }

  async addChapter(syllabusId, chapterData = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(syllabusId)) throw ApiError.badRequest('Invalid Syllabus Plan ID');
    const plan = await SyllabusPlan.findById(syllabusId);
    if (!plan) throw ApiError.notFound('Syllabus plan not found');

    const title = String(chapterData.title || '').trim();
    if (!title) throw ApiError.badRequest('Chapter title is required');

    const nextNum = chapterData.chapterNumber
      ? Number(chapterData.chapterNumber)
      : (plan.chapters?.length || 0) + 1;

    const topics = Array.isArray(chapterData.topics)
      ? chapterData.topics.map((t) => String(t).trim()).filter(Boolean)
      : typeof chapterData.topics === 'string'
      ? chapterData.topics.split(',').map((t) => t.trim()).filter(Boolean)
      : [];

    plan.chapters.push({
      chapterNumber: nextNum,
      title,
      description: String(chapterData.description || '').trim(),
      topics,
      plannedPeriods: Math.max(1, Number(chapterData.plannedPeriods) || 8),
      completedPeriods: Math.max(0, Number(chapterData.completedPeriods) || 0),
      targetDate: chapterData.targetDate || undefined,
      status: ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'].includes(chapterData.status)
        ? chapterData.status
        : 'NOT_STARTED',
      completionPercentage: Number(chapterData.completionPercentage) || 0,
      remarks: String(chapterData.remarks || '').trim(),
    });
    plan.chapters.sort((a, b) => (a.chapterNumber || 0) - (b.chapterNumber || 0));
    if (currentUser?._id) plan.lastUpdatedBy = currentUser._id;
    plan.lastPunchedAt = new Date();

    await plan.save();
    return await this.getSyllabusPlanById(plan._id);
  }

  async updateChapter(syllabusId, chapterId, updateData = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(syllabusId)) throw ApiError.badRequest('Invalid Syllabus Plan ID');
    const plan = await SyllabusPlan.findById(syllabusId);
    if (!plan) throw ApiError.notFound('Syllabus plan not found');

    const chapter = plan.chapters.id(chapterId);
    if (!chapter) throw ApiError.notFound('Chapter not found');

    if (updateData.chapterNumber !== undefined) chapter.chapterNumber = Number(updateData.chapterNumber);
    if (updateData.title !== undefined) chapter.title = String(updateData.title).trim();
    if (updateData.description !== undefined) chapter.description = String(updateData.description).trim();
    if (updateData.topics !== undefined) {
      chapter.topics = Array.isArray(updateData.topics)
        ? updateData.topics.map((t) => String(t).trim()).filter(Boolean)
        : String(updateData.topics).split(',').map((t) => t.trim()).filter(Boolean);
    }
    if (updateData.plannedPeriods !== undefined) chapter.plannedPeriods = Math.max(1, Number(updateData.plannedPeriods) || 1);
    if (updateData.completedPeriods !== undefined) chapter.completedPeriods = Math.max(0, Number(updateData.completedPeriods) || 0);
    if (updateData.targetDate !== undefined) chapter.targetDate = updateData.targetDate || undefined;
    if (updateData.completionDate !== undefined) chapter.completionDate = updateData.completionDate || undefined;
    if (updateData.remarks !== undefined) chapter.remarks = String(updateData.remarks).trim();
    if (updateData.completionPercentage !== undefined) {
      chapter.completionPercentage = Math.min(100, Math.max(0, Number(updateData.completionPercentage) || 0));
      if (chapter.completionPercentage === 100 && !updateData.status) chapter.status = 'COMPLETED';
      else if (chapter.completionPercentage > 0 && chapter.completionPercentage < 100 && !updateData.status) chapter.status = 'IN_PROGRESS';
      else if (chapter.completionPercentage === 0 && !updateData.status) chapter.status = 'NOT_STARTED';
    }
    if (updateData.status && ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'].includes(updateData.status)) {
      chapter.status = updateData.status;
    }

    plan.chapters.sort((a, b) => (a.chapterNumber || 0) - (b.chapterNumber || 0));
    if (currentUser?._id) plan.lastUpdatedBy = currentUser._id;
    plan.lastPunchedAt = new Date();

    await plan.save();
    return await this.getSyllabusPlanById(plan._id);
  }

  async deleteChapter(syllabusId, chapterId, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(syllabusId)) throw ApiError.badRequest('Invalid Syllabus Plan ID');
    const plan = await SyllabusPlan.findById(syllabusId);
    if (!plan) throw ApiError.notFound('Syllabus plan not found');

    const chapter = plan.chapters.id(chapterId);
    if (!chapter) throw ApiError.notFound('Chapter not found');

    chapter.deleteOne();
    if (currentUser?._id) plan.lastUpdatedBy = currentUser._id;
    plan.lastPunchedAt = new Date();

    await plan.save();
    return await this.getSyllabusPlanById(plan._id);
  }

  async uploadSyllabusDocument(syllabusId, docData = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(syllabusId)) throw ApiError.badRequest('Invalid Syllabus Plan ID');
    const plan = await SyllabusPlan.findById(syllabusId);
    if (!plan) throw ApiError.notFound('Syllabus plan not found');

    const title = String(docData.title || docData.fileName || '').trim();
    if (!title) throw ApiError.badRequest('Syllabus document title is required');

    let fileUrl = String(docData.fileUrl || '').trim();
    let fileName = String(docData.fileName || '').trim();
    let mimeType = String(docData.mimeType || 'application/pdf').trim();
    let fileSize = Number(docData.fileSize) || 0;

    const rawBase64 = docData.dataUrl || docData.fileBase64 || '';
    if (rawBase64 && typeof rawBase64 === 'string') {
      let base64Body = rawBase64;
      const dataUrlMatch = rawBase64.match(/^data:([^;]+);base64,(.+)$/);
      if (dataUrlMatch) {
        mimeType = dataUrlMatch[1] || mimeType;
        base64Body = dataUrlMatch[2];
      }
      const buffer = Buffer.from(base64Body, 'base64');
      if (buffer.length > 10 * 1024 * 1024) {
        throw ApiError.badRequest('Uploaded syllabus file cannot exceed 10 MB');
      }
      fileSize = buffer.length;
      if (!fs.existsSync(SYLLABUS_UPLOAD_DIR)) {
        fs.mkdirSync(SYLLABUS_UPLOAD_DIR, { recursive: true });
      }
      const safeOriginal = path.basename(fileName || `${plan.subjectCode || 'syllabus'}-${Date.now()}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const storedName = `${Date.now()}-${safeOriginal}`;
      fs.writeFileSync(path.join(SYLLABUS_UPLOAD_DIR, storedName), buffer);
      fileName = safeOriginal;
      fileUrl = `/uploads/syllabus/${storedName}`;
    }

    if (!fileUrl && !fileName) {
      throw ApiError.badRequest('Provide a syllabus file upload or a valid document URL');
    }

    const version = String(docData.version || plan.syllabusVersion || 'v1.0').trim();
    plan.documents.unshift({
      title,
      version,
      fileName: fileName || title,
      mimeType,
      fileSize,
      fileUrl,
      notes: String(docData.notes || '').trim(),
      uploadedAt: new Date(),
      uploadedBy: currentUser?._id,
    });
    if (version) plan.syllabusVersion = version;
    if (currentUser?._id) plan.lastUpdatedBy = currentUser._id;
    plan.lastPunchedAt = new Date();

    await plan.save();
    return await this.getSyllabusPlanById(plan._id);
  }

  async deleteSyllabusDocument(syllabusId, docId, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(syllabusId)) throw ApiError.badRequest('Invalid Syllabus Plan ID');
    const plan = await SyllabusPlan.findById(syllabusId);
    if (!plan) throw ApiError.notFound('Syllabus plan not found');

    const doc = plan.documents.id(docId);
    if (!doc) throw ApiError.notFound('Syllabus document not found');

    if (doc.fileUrl && doc.fileUrl.startsWith('/uploads/syllabus/')) {
      const localPath = path.join(SYLLABUS_UPLOAD_DIR, path.basename(doc.fileUrl));
      if (fs.existsSync(localPath)) {
        try {
          fs.unlinkSync(localPath);
        } catch (e) {}
      }
    }
    doc.deleteOne();
    if (currentUser?._id) plan.lastUpdatedBy = currentUser._id;
    await plan.save();
    return await this.getSyllabusPlanById(plan._id);
  }

  async getSyllabusProgressReport(queryString = {}) {
    const { plans } = await this.getSyllabusPlans(queryString);
    const totalPlans = plans.length;
    const totalChapters = plans.reduce((acc, p) => acc + (p.totalChapters || 0), 0);
    const completedChapters = plans.reduce((acc, p) => acc + (p.completedChapters || 0), 0);
    const averageCompletion = totalPlans > 0
      ? Math.round(plans.reduce((acc, p) => acc + (p.completionPercentage || 0), 0) / totalPlans)
      : 0;

    const bySubjectMap = new Map();
    for (const p of plans) {
      const key = String(p.subject?._id || p.subjectCode || p.subjectName);
      if (!bySubjectMap.has(key)) {
        bySubjectMap.set(key, {
          subjectId: p.subject?._id || null,
          subjectCode: p.subject?.code || p.subjectCode || '',
          subjectName: p.subject?.name || p.subjectName || '',
          department: p.subject?.department || 'General',
          classesCovered: 0,
          totalChapters: 0,
          completedChapters: 0,
          completionSum: 0,
          documentsCount: 0,
        });
      }
      const agg = bySubjectMap.get(key);
      agg.classesCovered += 1;
      agg.totalChapters += p.totalChapters || 0;
      agg.completedChapters += p.completedChapters || 0;
      agg.completionSum += p.completionPercentage || 0;
      agg.documentsCount += Array.isArray(p.documents) ? p.documents.length : 0;
    }

    const subjectBreakdown = Array.from(bySubjectMap.values())
      .map((s) => ({
        ...s,
        averageCompletion: s.classesCovered > 0 ? Math.round(s.completionSum / s.classesCovered) : 0,
        status:
          s.classesCovered > 0 && s.completionSum / s.classesCovered >= 75
            ? 'Ahead / On Track'
            : s.classesCovered > 0 && s.completionSum / s.classesCovered >= 40
            ? 'In Progress'
            : 'Attention Needed',
      }))
      .sort((a, b) => a.subjectName.localeCompare(b.subjectName));

    return {
      summary: {
        totalPlans,
        totalChapters,
        completedChapters,
        averageCompletion,
        documentsCount: plans.reduce((acc, p) => acc + (p.documents?.length || 0), 0),
        onTrackCount: plans.filter((p) => (p.completionPercentage || 0) >= 75).length,
        behindCount: plans.filter((p) => (p.completionPercentage || 0) < 40).length,
      },
      subjectBreakdown,
      rows: plans,
    };
  }

  async assignTeacher(classSectionId, { teacherId, subjectId, isClassTeacher, weeklyPeriods = 5 }) {
    if (!mongoose.Types.ObjectId.isValid(classSectionId)) throw ApiError.badRequest('Invalid ClassSection ID');
    if (!mongoose.Types.ObjectId.isValid(teacherId)) throw ApiError.badRequest('Invalid Teacher ID');

    const classSection = await ClassSection.findById(classSectionId);
    if (!classSection) throw ApiError.notFound('Class / Section not found');

    const teacher = await Teacher.findById(teacherId);
    if (!teacher) throw ApiError.notFound('Teacher not found');

    const assignAsClassTeacher = isClassTeacher !== undefined ? Boolean(isClassTeacher) : !subjectId;
    const normClass = normalizeClassName(classSection.className);
    const normSec = normalizeSectionName(classSection.section || 'A');

    let assignedSubjectName = 'General';

    if (assignAsClassTeacher) {
      const previousTeacherId = classSection.classTeacher ? classSection.classTeacher.toString() : null;
      if (previousTeacherId && previousTeacherId !== teacher._id.toString()) {
        const prevTeacher = await Teacher.findById(previousTeacherId);
        if (prevTeacher) {
          let changed = false;
          prevTeacher.assignedClasses = (prevTeacher.assignedClasses || []).map((a) => {
            if (normalizeClassName(a.class) === normClass && normalizeSectionName(a.section) === normSec && a.isClassTeacher) {
              changed = true;
              return { ...(a.toObject ? a.toObject() : a), isClassTeacher: false };
            }
            return a;
          });
          if (changed) {
            await prevTeacher.save();
            if (prevTeacher.user) {
              const { User } = require('../models/user.model');
              await User.findByIdAndUpdate(prevTeacher.user, {
                $set: {
                  assignedClasses: prevTeacher.assignedClasses.map((a) => ({
                    class: a.class,
                    section: a.section,
                    subject: a.subject,
                    isClassTeacher: a.isClassTeacher,
                  })),
                },
              });
            }
          }
        }
      }
      classSection.classTeacher = teacher._id;
    }

    if (subjectId) {
      if (!mongoose.Types.ObjectId.isValid(subjectId)) throw ApiError.badRequest('Invalid Subject ID');
      const subject = await Subject.findById(subjectId);
      if (!subject) throw ApiError.notFound('Subject not found');

      assignedSubjectName = subject.name;

      classSection.subjectAllocations = classSection.subjectAllocations.filter(
        (alloc) => alloc.subject.toString() !== subjectId.toString()
      );

      classSection.subjectAllocations.push({
        subject: subject._id,
        subjectName: subject.name,
        teacher: teacher._id,
        weeklyPeriods: parseInt(weeklyPeriods, 10) || 5,
      });
    }

    await classSection.save();

    const existingIdx = (teacher.assignedClasses || []).findIndex(
      (a) =>
        normalizeClassName(a.class) === normClass &&
        normalizeSectionName(a.section) === normSec &&
        a.subject === assignedSubjectName
    );

    if (existingIdx === -1) {
      teacher.assignedClasses.push({
        class: normClass,
        section: normSec,
        subject: assignedSubjectName,
        isClassTeacher: assignAsClassTeacher,
      });
      await teacher.save();
    } else if (assignAsClassTeacher && !teacher.assignedClasses[existingIdx].isClassTeacher) {
      teacher.assignedClasses[existingIdx].isClassTeacher = true;
      await teacher.save();
    }

    if (teacher.user) {
      const { User } = require('../models/user.model');
      await User.findByIdAndUpdate(teacher.user, {
        $set: {
          assignedClasses: teacher.assignedClasses.map((a) => ({
            class: a.class,
            section: a.section,
            subject: a.subject,
            isClassTeacher: a.isClassTeacher,
          })),
        },
      });
    }

    try {
      const liveSyncBus = require('../utils/liveSyncBus');
      liveSyncBus.emitSync('ACADEMIC', 'UPDATED', { entityId: classSection._id });
    } catch (e) {}

    return await this.getClassById(classSectionId);
  }

  async getAssignments(queryString = {}) {
    const mongooseQuery = Assignment.find().populate('teacher', 'fullName employeeId specialization');

    const queryFeatures = new QueryFeatures(mongooseQuery, queryString)
      .search(['title', 'description', 'subject', 'class'])
      .filter()
      .sort('dueDate:asc')
      .paginate(10, 50);

    const result = await queryFeatures.execute();
    return {
      assignments: result.records,
      pagination: result.pagination,
    };
  }

  async getAssignmentById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Assignment ID');
    const assignment = await Assignment.findById(id).populate('teacher', 'fullName employeeId specialization');
    if (!assignment) throw ApiError.notFound('Assignment not found');
    return assignment;
  }

  async createAssignment(assignmentData, currentUser = null) {
    const created = await Assignment.create(assignmentData);
    try {
      const { dispatchHomeworkPublished } = require('./notificationDispatcher.service');
      await dispatchHomeworkPublished({ assignment: created });
    } catch (_) {}
    return created;
  }

  async updateAssignment(id, updateData, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Assignment ID');

    const assignment = await Assignment.findById(id);
    if (!assignment) throw ApiError.notFound('Assignment not found');

    Object.assign(assignment, updateData);
    await assignment.save();
    return assignment;
  }

  async deleteAssignment(id, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Assignment ID');

    const assignment = await Assignment.findById(id);
    if (!assignment) throw ApiError.notFound('Assignment not found');

    await Assignment.findByIdAndDelete(id);
    return { id: assignment._id, title: assignment.title, deleted: true };
  }

  async getAcademicDashboard() {
    const currentYear = await AcademicYear.findOne({ isCurrent: true }) || { name: '2025-2026' };

    const totalClassesCount = await ClassSection.distinct('className').then((cls) => cls.length);
    const totalSectionsCount = await ClassSection.countDocuments({ status: 'ACTIVE' });
    const totalSubjectsCount = await Subject.countDocuments({ status: 'ACTIVE' });
    const activeAssignmentsCount = await Assignment.countDocuments({ status: 'ACTIVE' });

    const sectionsWithClassTeacher = await ClassSection.countDocuments({
      status: 'ACTIVE',
      classTeacher: { $exists: true, $ne: null },
    });
    const teacherAllocationRate = totalSectionsCount > 0
      ? Math.round((sectionsWithClassTeacher / totalSectionsCount) * 100)
      : 100;

    const sections = await ClassSection.find({ status: 'ACTIVE' }).select('className section capacity');
    const classEnrollmentOverview = await Promise.all(
      sections.map(async (s) => {
        const enrolled = await Student.countDocuments({ class: s.className, section: s.section, status: 'ACTIVE' });
        return {
          classSection: `${s.className}-${s.section}`,
          capacity: s.capacity,
          enrolledCount: enrolled,
          occupancyPercentage: Math.round((enrolled / s.capacity) * 100),
        };
      })
    );

    return {
      academicYear: currentYear.name,
      metrics: {
        totalClasses: totalClassesCount,
        totalSections: totalSectionsCount,
        totalSubjects: totalSubjectsCount,
        activeAssignments: activeAssignmentsCount,
        teacherAllocationRate: `${teacherAllocationRate}%`,
      },
      classEnrollmentOverview,
    };
  }

  async getComprehensiveAcademicReports(query = {}) {
    const academicYearFilter = query.academicYear && query.academicYear !== 'ALL'
      ? String(query.academicYear).trim()
      : null;
    const classFilter = query.className && query.className !== 'ALL'
      ? normalizeClassName(query.className)
      : null;
    const sectionFilter = query.section && query.section !== 'ALL'
      ? normalizeSectionName(query.section)
      : null;
    const examFilterId = query.examId && query.examId !== 'ALL' && mongoose.Types.ObjectId.isValid(query.examId)
      ? query.examId
      : null;
    const searchQ = String(query.search || '').trim().toLowerCase();

    const studentMatch = { status: 'ACTIVE' };
    if (classFilter) studentMatch.class = classFilter;
    if (sectionFilter) studentMatch.section = sectionFilter;

    const examMatch = {};
    if (academicYearFilter) examMatch.academicYear = academicYearFilter;
    if (examFilterId) examMatch._id = examFilterId;

    const markMatch = {};
    if (academicYearFilter) markMatch.academicYear = academicYearFilter;
    if (classFilter) markMatch.class = classFilter;
    if (sectionFilter) markMatch.section = sectionFilter;
    if (examFilterId) markMatch.exam = examFilterId;

    const syllabusMatch = { status: 'ACTIVE' };
    if (academicYearFilter) syllabusMatch.academicYear = academicYearFilter;
    if (classFilter) syllabusMatch.className = classFilter;
    if (sectionFilter) syllabusMatch.section = sectionFilter;

    const [
      studentsList,
      examsList,
      marksList,
      syllabusPlansList,
      teachersList,
      classSectionsList,
    ] = await Promise.all([
      Student.find(studentMatch)
        .select('admissionNo rollNo fullName class section attendancePercentage gpa status')
        .sort({ class: 1, section: 1, rollNo: 1, fullName: 1 })
        .lean(),
      Exam.find(examMatch).sort({ startDate: 1 }).lean(),
      ExamMark.find(markMatch)
        .populate('exam', 'name examType academicYear startDate isPublished')
        .populate('student', 'admissionNo rollNo fullName class section attendancePercentage')
        .lean(),
      SyllabusPlan.find(syllabusMatch)
        .populate('subject', 'code name type department')
        .populate('teacher', 'fullName employeeId department designation')
        .lean(),
      Teacher.find({ isActive: { $ne: false }, status: { $nin: ['RESIGNED', 'RETIRED', 'INACTIVE'] } })
        .select('employeeId fullName department designation assignedClasses assignedSubjects')
        .sort({ fullName: 1 })
        .lean(),
      ClassSection.find({ status: 'ACTIVE' })
        .populate('classTeacher', 'fullName employeeId')
        .lean(),
    ]);

    // 1. Student Academic Reports & 6. Student Progress Summaries
    const marksByStudent = new Map();
    for (const m of marksList) {
      const sid = String(m.student?._id || m.student);
      if (!marksByStudent.has(sid)) marksByStudent.set(sid, []);
      marksByStudent.get(sid).push(m);
    }

    const studentReports = [];
    const studentProgressSummaries = [];

    for (const stu of studentsList) {
      const stuCls = normalizeClassName(stu.class);
      const stuSec = normalizeSectionName(stu.section || 'A');
      if (searchQ) {
        const hay = `${stu.fullName || ''} ${stu.admissionNo || ''} ${formatGradeDisplay(stuCls)} ${stuSec}`.toLowerCase();
        if (!hay.includes(searchQ)) continue;
      }

      const stuMarks = (marksByStudent.get(String(stu._id)) || []).sort(
        (a, b) => new Date(a.exam?.startDate || a.createdAt || 0) - new Date(b.exam?.startDate || b.createdAt || 0)
      );
      const examsTaken = stuMarks.length;
      const avgPct = examsTaken > 0
        ? Math.round((stuMarks.reduce((acc, m) => acc + (Number(m.percentage) || 0), 0) / examsTaken) * 10) / 10
        : null;
      const latest = examsTaken > 0 ? stuMarks[examsTaken - 1] : null;
      const first = examsTaken > 0 ? stuMarks[0] : null;

      studentReports.push({
        studentId: stu._id,
        admissionNo: stu.admissionNo,
        rollNo: stu.rollNo || '-',
        fullName: stu.fullName,
        class: stuCls,
        gradeLabel: formatGradeDisplay(stuCls),
        section: stuSec,
        attendancePercentage: stu.attendancePercentage ?? null,
        examsTaken,
        averagePercentage: avgPct,
        latestPercentage: latest ? Number(latest.percentage || 0) : null,
        latestGpa: latest ? Number(latest.gpa || 0) : (stu.gpa ?? null),
        latestGrade: latest?.overallGrade || '—',
        latestRank: latest?.rankInClass || null,
        latestResultStatus: latest?.resultStatus || 'PENDING',
        examBreakdown: stuMarks.map((m) => ({
          examId: m.exam?._id || m.exam,
          examName: m.exam?.name || 'Examination',
          examType: m.exam?.examType || '',
          totalMarksObtained: m.totalMarksObtained || 0,
          totalMaxMarks: m.totalMaxMarks || 0,
          percentage: m.percentage || 0,
          gpa: m.gpa || 0,
          overallGrade: m.overallGrade || '—',
          resultStatus: m.resultStatus || 'PENDING',
          rankInClass: m.rankInClass || null,
        })),
      });

      const baselinePct = first ? Number(first.percentage || 0) : null;
      const latestPct = latest ? Number(latest.percentage || 0) : null;
      const delta =
        baselinePct !== null && latestPct !== null && examsTaken > 1
          ? Math.round((latestPct - baselinePct) * 10) / 10
          : 0;
      const trend = delta > 2 ? 'IMPROVING' : delta < -2 ? 'DECLINING' : 'STABLE';
      const standing =
        latestPct === null
          ? 'Pending Evaluation'
          : latestPct >= 75
          ? 'Exceeding'
          : latestPct >= 45
          ? 'On Track'
          : 'Needs Attention';

      studentProgressSummaries.push({
        studentId: stu._id,
        admissionNo: stu.admissionNo,
        fullName: stu.fullName,
        class: stuCls,
        gradeLabel: formatGradeDisplay(stuCls),
        section: stuSec,
        examsCount: examsTaken,
        baselinePercentage: baselinePct,
        latestPercentage: latestPct,
        delta,
        trend,
        standing,
        attendancePercentage: stu.attendancePercentage ?? null,
      });
    }

    // 2. Subject-Wise Performance
    const subjectAggMap = new Map();
    for (const m of marksList) {
      for (const sm of m.subjectMarks || []) {
        const subName = String(sm.subject || '').trim();
        if (!subName) continue;
        const pct = sm.maxMarks > 0 ? ((sm.marksObtained || 0) / sm.maxMarks) * 100 : 0;
        const passed = !sm.isAbsent && (sm.marksObtained || 0) >= (sm.passMarks || 35);
        if (!subjectAggMap.has(subName)) {
          subjectAggMap.set(subName, {
            subject: subName,
            entriesCount: 0,
            passedCount: 0,
            pctSum: 0,
            highestPercentage: 0,
            lowestPercentage: 100,
          });
        }
        const sa = subjectAggMap.get(subName);
        sa.entriesCount += 1;
        if (passed) sa.passedCount += 1;
        sa.pctSum += pct;
        sa.highestPercentage = Math.max(sa.highestPercentage, Math.round(pct * 10) / 10);
        sa.lowestPercentage = Math.min(sa.lowestPercentage, Math.round(pct * 10) / 10);
      }
    }

    const subjectPerformance = Array.from(subjectAggMap.values())
      .map((sa) => ({
        subject: sa.subject,
        entriesCount: sa.entriesCount,
        passedCount: sa.passedCount,
        passRate: sa.entriesCount > 0 ? Math.round((sa.passedCount / sa.entriesCount) * 1000) / 10 : 0,
        averagePercentage: sa.entriesCount > 0 ? Math.round((sa.pctSum / sa.entriesCount) * 10) / 10 : 0,
        highestPercentage: sa.entriesCount > 0 ? sa.highestPercentage : 0,
        lowestPercentage: sa.entriesCount > 0 ? sa.lowestPercentage : 0,
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));

    // 3. Class-Wise Performance
    const classKeys = new Set();
    classSectionsList.forEach((cs) => {
      const c = normalizeClassName(cs.className);
      const s = normalizeSectionName(cs.section || 'A');
      if ((!classFilter || c === classFilter) && (!sectionFilter || s === sectionFilter)) {
        classKeys.add(`${c}::${s}`);
      }
    });
    studentsList.forEach((stu) => {
      classKeys.add(`${normalizeClassName(stu.class)}::${normalizeSectionName(stu.section || 'A')}`);
    });
    marksList.forEach((m) => {
      classKeys.add(`${normalizeClassName(m.class)}::${normalizeSectionName(m.section || 'A')}`);
    });

    const csLookup = new Map(
      classSectionsList.map((cs) => [
        `${normalizeClassName(cs.className)}::${normalizeSectionName(cs.section || 'A')}`,
        cs,
      ])
    );

    const classPerformance = Array.from(classKeys)
      .map((k) => {
        const [cls, sec] = k.split('::');
        const clsStudents = studentsList.filter(
          (s) => normalizeClassName(s.class) === cls && normalizeSectionName(s.section || 'A') === sec
        );
        const clsMarks = marksList.filter(
          (m) => normalizeClassName(m.class) === cls && normalizeSectionName(m.section || 'A') === sec
        );
        const clsSyllabus = syllabusPlansList.filter(
          (p) => normalizeClassName(p.className) === cls && (p.section === 'ALL' || normalizeSectionName(p.section) === sec)
        );
        const csDoc = csLookup.get(k);

        const evaluatedEntries = clsMarks.length;
        const passedEntries = clsMarks.filter((m) => m.resultStatus === 'PASSED').length;
        const avgPct = evaluatedEntries > 0
          ? Math.round((clsMarks.reduce((acc, m) => acc + (Number(m.percentage) || 0), 0) / evaluatedEntries) * 10) / 10
          : null;
        const passRate = evaluatedEntries > 0
          ? Math.round((passedEntries / evaluatedEntries) * 1000) / 10
          : null;

        const attStudents = clsStudents.filter((s) => s.attendancePercentage !== null && s.attendancePercentage !== undefined);
        const avgAtt = attStudents.length > 0
          ? Math.round((attStudents.reduce((acc, s) => acc + Number(s.attendancePercentage), 0) / attStudents.length) * 10) / 10
          : null;

        const syllabusCompletion = clsSyllabus.length > 0
          ? Math.round(clsSyllabus.reduce((acc, p) => acc + (Number(p.completionPercentage) || 0), 0) / clsSyllabus.length)
          : 0;

        return {
          className: cls,
          gradeLabel: formatGradeDisplay(cls),
          section: sec,
          classTeacher: csDoc?.classTeacher?.fullName || 'Unassigned',
          activeStudents: clsStudents.length,
          evaluatedEntries,
          passRate,
          averagePercentage: avgPct,
          averageAttendance: avgAtt,
          syllabusCompletion,
        };
      })
      .sort((a, b) => {
        const diff = getGradeSortIndex(a.className) - getGradeSortIndex(b.className);
        return diff !== 0 ? diff : a.section.localeCompare(b.section);
      });

    // 4. Examination Analysis
    const examinationAnalysis = examsList.map((ex) => {
      const exMarks = marksList.filter((m) => String(m.exam?._id || m.exam) === String(ex._id));
      const evaluated = exMarks.length;
      const passed = exMarks.filter((m) => m.resultStatus === 'PASSED').length;
      const failed = exMarks.filter((m) => m.resultStatus === 'FAILED').length;
      const avgPct = evaluated > 0
        ? Math.round((exMarks.reduce((acc, m) => acc + (Number(m.percentage) || 0), 0) / evaluated) * 10) / 10
        : 0;
      const gradeDistribution = { 'A+': 0, A: 0, 'B+': 0, B: 0, C: 0, D: 0, F: 0 };
      let topper = null;
      for (const m of exMarks) {
        const g = m.overallGrade || 'F';
        if (gradeDistribution[g] !== undefined) gradeDistribution[g] += 1;
        if (!topper || (m.percentage || 0) > (topper.percentage || 0)) {
          topper = {
            studentName: m.student?.fullName || 'Student',
            admissionNo: m.student?.admissionNo || '',
            className: formatGradeDisplay(m.class),
            percentage: m.percentage || 0,
          };
        }
      }

      return {
        examId: ex._id,
        name: ex.name,
        examType: ex.examType,
        academicYear: ex.academicYear,
        isPublished: Boolean(ex.isPublished),
        status: ex.status,
        studentsEvaluated: evaluated,
        passedCount: passed,
        failedCount: failed,
        passRate: evaluated > 0 ? Math.round((passed / evaluated) * 1000) / 10 : 0,
        averagePercentage: avgPct,
        highestPercentage: topper ? topper.percentage : 0,
        topper,
        gradeDistribution,
      };
    });

    // 5. Syllabus Completion Report
    const syllabusCompletion = await this.getSyllabusProgressReport({
      ...(academicYearFilter ? { academicYear: academicYearFilter } : {}),
      ...(classFilter ? { className: classFilter } : {}),
      ...(sectionFilter ? { section: sectionFilter } : {}),
    });

    // 7. Teacher Academic Reports
    const teacherReports = teachersList.map((t) => {
      const assigned = Array.isArray(t.assignedClasses) ? t.assignedClasses : [];
      const teacherPlans = syllabusPlansList.filter((p) => {
        if (p.teacher && String(p.teacher._id || p.teacher) === String(t._id)) return true;
        return assigned.some(
          (a) =>
            normalizeClassName(a.class) === normalizeClassName(p.className) &&
            (p.section === 'ALL' || normalizeSectionName(a.section) === normalizeSectionName(p.section)) &&
            String(a.subject || '').toLowerCase() === String(p.subjectName || '').toLowerCase()
        );
      });

      const meanSyllabusCompletion = teacherPlans.length > 0
        ? Math.round(teacherPlans.reduce((acc, p) => acc + (Number(p.completionPercentage) || 0), 0) / teacherPlans.length)
        : 0;

      // Evaluate marks for (class, section, subject) taught by this teacher
      let subjEntries = 0;
      let subjPassed = 0;
      let subjPctSum = 0;

      for (const m of marksList) {
        const mCls = normalizeClassName(m.class);
        const mSec = normalizeSectionName(m.section || 'A');
        for (const sm of m.subjectMarks || []) {
          const teaches =
            assigned.some(
              (a) =>
                normalizeClassName(a.class) === mCls &&
                (normalizeSectionName(a.section || 'A') === mSec || a.section === 'ALL') &&
                String(a.subject || '').toLowerCase() === String(sm.subject || '').toLowerCase()
            ) ||
            teacherPlans.some(
              (p) =>
                normalizeClassName(p.className) === mCls &&
                (p.section === 'ALL' || normalizeSectionName(p.section) === mSec) &&
                String(p.subjectName || '').toLowerCase() === String(sm.subject || '').toLowerCase()
            );

          if (teaches) {
            subjEntries += 1;
            if (!sm.isAbsent && (sm.marksObtained || 0) >= (sm.passMarks || 35)) subjPassed += 1;
            const pct = sm.maxMarks > 0 ? ((sm.marksObtained || 0) / sm.maxMarks) * 100 : 0;
            subjPctSum += pct;
          }
        }
      }

      return {
        teacherId: t._id,
        employeeId: t.employeeId || 'EMP',
        fullName: t.fullName,
        department: t.department || 'General',
        designation: t.designation || 'Teacher',
        classesAssignedCount: assigned.length,
        syllabusPlansCount: teacherPlans.length,
        meanSyllabusCompletion,
        studentsEvaluated: subjEntries,
        subjectPassRate: subjEntries > 0 ? Math.round((subjPassed / subjEntries) * 1000) / 10 : null,
        subjectMeanScore: subjEntries > 0 ? Math.round((subjPctSum / subjEntries) * 10) / 10 : null,
      };
    });

    const overallMeanPct = marksList.length > 0
      ? Math.round((marksList.reduce((acc, m) => acc + (Number(m.percentage) || 0), 0) / marksList.length) * 10) / 10
      : 0;
    const overallPassRate = marksList.length > 0
      ? Math.round((marksList.filter((m) => m.resultStatus === 'PASSED').length / marksList.length) * 1000) / 10
      : 0;
    const attTracked = studentsList.filter((s) => s.attendancePercentage !== null && s.attendancePercentage !== undefined);
    const meanAttendancePercentage = attTracked.length > 0
      ? Math.round((attTracked.reduce((acc, s) => acc + Number(s.attendancePercentage), 0) / attTracked.length) * 10) / 10
      : 0;

    // 8. Academic Progress Trends & Underperforming Student Monitoring
    const examById = new Map(examsList.map((e) => [String(e._id), e]));
    const chronologicalAnalyses = [...examinationAnalysis].sort((a, b) => {
      const ea = examById.get(String(a.examId));
      const eb = examById.get(String(b.examId));
      return new Date(ea?.startDate || ea?.createdAt || 0) - new Date(eb?.startDate || eb?.createdAt || 0);
    });
    const academicProgressTrends = chronologicalAnalyses.map((item, idx) => {
      const prev = idx > 0 ? chronologicalAnalyses[idx - 1] : null;
      const exDoc = examById.get(String(item.examId));
      return {
        examId: item.examId,
        examName: item.name,
        examType: item.examType,
        date: exDoc?.startDate || exDoc?.createdAt || null,
        studentsEvaluated: item.studentsEvaluated,
        meanPercentage: item.averagePercentage,
        passRate: item.passRate,
        highestPercentage: item.highestPercentage,
        deltaFromPrevious: prev
          ? Math.round((Number(item.averagePercentage || 0) - Number(prev.averagePercentage || 0)) * 10) / 10
          : 0,
      };
    });

    const progressMap = new Map(studentProgressSummaries.map((p) => [String(p.studentId), p]));
    const underperformingStudents = studentReports
      .filter((s) => s.examsTaken > 0)
      .map((s) => {
        const prog = progressMap.get(String(s.studentId));
        const reasons = [];
        if (s.averagePercentage !== null && s.averagePercentage < 50) reasons.push('Below 50% Average');
        if (s.latestResultStatus === 'FAILED') reasons.push('Latest Exam Failed');
        if (prog && Number(prog.delta) <= -10) reasons.push(`Sharp Decline (${prog.delta}%)`);
        if (s.attendancePercentage !== null && s.attendancePercentage < 75) reasons.push('Low Attendance (<75%)');
        return {
          ...s,
          delta: prog?.delta ?? 0,
          trend: prog?.trend || 'STABLE',
          riskReasons: reasons,
        };
      })
      .filter((s) => s.riskReasons.length > 0)
      .sort((a, b) => (a.averagePercentage ?? 100) - (b.averagePercentage ?? 100));

    // 9. Multi-Year Academic Comparison
    const [allYearExams, allYearMarks, allYearSyllabus, allAcademicYears] = await Promise.all([
      Exam.find().select('academicYear isPublished status').lean(),
      ExamMark.find().select('academicYear percentage resultStatus').lean(),
      SyllabusPlan.find({ status: 'ACTIVE' }).select('academicYear completionPercentage').lean(),
      AcademicYear.find().select('name isCurrent').sort({ name: -1 }).lean(),
    ]);

    const yearKeys = new Set();
    allAcademicYears.forEach((y) => y.name && yearKeys.add(String(y.name).trim()));
    allYearExams.forEach((e) => e.academicYear && yearKeys.add(String(e.academicYear).trim()));
    allYearMarks.forEach((m) => m.academicYear && yearKeys.add(String(m.academicYear).trim()));
    allYearSyllabus.forEach((s) => s.academicYear && yearKeys.add(String(s.academicYear).trim()));

    const academicYearComparisons = Array.from(yearKeys)
      .sort((a, b) => b.localeCompare(a))
      .map((yr) => {
        const yrExams = allYearExams.filter((e) => String(e.academicYear || '').trim() === yr);
        const yrMarks = allYearMarks.filter((m) => String(m.academicYear || '').trim() === yr);
        const yrSyllabus = allYearSyllabus.filter((s) => String(s.academicYear || '').trim() === yr);
        const passed = yrMarks.filter((m) => m.resultStatus === 'PASSED').length;
        const meanPct = yrMarks.length > 0
          ? Math.round((yrMarks.reduce((acc, m) => acc + (Number(m.percentage) || 0), 0) / yrMarks.length) * 10) / 10
          : 0;
        const passRate = yrMarks.length > 0 ? Math.round((passed / yrMarks.length) * 1000) / 10 : 0;
        const syllabusCompletionPct = yrSyllabus.length > 0
          ? Math.round((yrSyllabus.reduce((acc, s) => acc + (Number(s.completionPercentage) || 0), 0) / yrSyllabus.length) * 10) / 10
          : 0;
        const isCurrent = allAcademicYears.some((y) => String(y.name || '').trim() === yr && y.isCurrent);
        return {
          academicYear: yr,
          isCurrent,
          examsCount: yrExams.length,
          publishedExamsCount: yrExams.filter((e) => Boolean(e.isPublished)).length,
          studentsEvaluated: yrMarks.length,
          passedCount: passed,
          passRate,
          meanPercentage: meanPct,
          syllabusCompletion: syllabusCompletionPct,
        };
      });

    return {
      summary: {
        totalStudents: studentReports.length,
        examsEvaluatedCount: examinationAnalysis.length,
        overallMeanPercentage: overallMeanPct,
        overallPassRate,
        meanAttendancePercentage,
        meanSyllabusCompletion: syllabusCompletion.summary?.averageCompletion || 0,
        totalTeachersEvaluated: teacherReports.length,
        underperformingCount: underperformingStudents.length,
      },
      studentReports,
      subjectPerformance,
      classPerformance,
      examinationAnalysis,
      syllabusCompletion,
      studentProgressSummaries,
      teacherReports,
      academicProgressTrends,
      underperformingStudents,
      academicYearComparisons,
    };
  }
}

module.exports = new AcademicService();
