const mongoose = require('mongoose');
const { Student } = require('../models/student.model');
const { User } = require('../models/user.model');
const { Teacher } = require('../models/teacher.model');
const { Timetable } = require('../models/timetable.model');
const StudentRecord = require('../models/studentRecord.model');
const Assignment = require('../models/assignment.model');
const Fee = require('../models/fee.model');
const { Payment } = require('../models/payment.model');
const Message = require('../models/message.model');
const { Notification } = require('../models/notification.model');
const { CorrectionRequest } = require('../models/correctionRequest.model');
const { AttendanceRecord, AttendanceRegister } = require('../models/attendance.model');
const { Exam, ExamSchedule, ExamMark } = require('../models/exam.model');
const { ReportCard } = require('../models/reportCard.model');
const { SchoolEvent } = require('../models/event.model');
const { Appointment } = require('../models/appointment.model');
const { StudentDocument } = require('../models/studentDocument.model');
const { CertificateRecord } = require('../models/certificateRecord.model');
const { SupportTicket } = require('../models/supportTicket.model');
const { FALLBACK_USERS } = require('../config/fallbackAuth');
const ApiError = require('../utils/apiError');
const { calculateAttendancePercentage, buildMonthlyAttendanceBreakdown } = require('../utils/attendanceCalculator');

const isDbReady = () => mongoose.connection.readyState === 1;

const sessionParentState = {
  appointments: [],
  messages: [],
  tickets: [],
  leaves: [],
  corrections: [],
  certificateRequests: [],
  profileUpdates: new Map(),
  settingsUpdates: new Map(),
  messageReadOverrides: new Map(),
};

const APPROVED_COMMUNICATION_CHANNELS = [
  { id: 'Class Teacher', label: 'Class Teacher', role: 'TEACHER', description: 'Linked child academic & classroom mentor' },
  { id: 'Subject Faculty', label: 'Subject Faculty', role: 'TEACHER', description: 'Assigned subject teachers for linked child' },
  { id: 'Principal / Management', label: 'Principal / Management', role: 'PRINCIPAL', description: 'Executive academic leadership desk' },
  { id: 'Admissions & Office Desk', label: 'Admissions & Office Desk', role: 'OFFICE', description: 'Certificates, fee receipts & official records' },
  { id: 'Transport Helpdesk', label: 'Transport Helpdesk', role: 'OFFICE', description: 'Route & boarding stop coordination' },
];

const AUTHORISED_STAFF_ROLES = new Set([
  'TEACHER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'OFFICE',
  'ADMIN',
  'SUPER_ADMIN',
  'SUB_ADMIN',
  'SUB_SUPER_ADMIN',
]);

const mapUserToVirtualChild = (u, parentUser) => {
  const sp = u.studentProfile || {};
  return {
    _id: u._id,
    user: u._id,
    admissionNo: sp.admissionNo || 'SV-STU-2027',
    fullName: u.fullName || 'Students (Student Portal)',
    photoUrl: u.photoUrl || sp.photoUrl || null,
    gender: u.gender || 'Student',
    class: sp.class || '10',
    section: sp.section || 'A',
    rollNo: sp.rollNumber || '1001',
    dob: '2011-08-14',
    bloodGroup: 'O+',
    academicYear: '2026-2027',
    status: 'ACTIVE',
    attendancePercentage: 94.8,
    gpa: 9.1,
    feeStatus: 'Paid',
    address: 'Near Sai Nagar, Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam',
    guardianDetails: {
      name: parentUser?.fullName || 'Parent / Guardian',
      relation: 'Parent / Guardian',
      phone: parentUser?.phone || '+91 93985 78584',
      isVerified: true,
    },
    emergencyContact: {
      name: parentUser?.fullName || 'Parent / Guardian',
      relation: 'Parent',
      phone: parentUser?.phone || '+91 93985 78584',
    },
    transportDetails: {
      isApplicable: true,
      assignedRoute: 'Route 4 (Pendurthi - Chinnamushidiwada - School)',
      busNumber: 'AP 31 TZ 4042',
      boardingPoint: 'Sai Nagar Main Gate',
      assignedStop: 'Chinnamushidiwada Junction',
      pickupTime: '07:45 AM',
      dropTime: '04:30 PM',
    },
    parentUser: parentUser?._id,
  };
};

class ParentService {
  async getChildrenDocs(currentUser) {
    const parentUserId = currentUser._id;
    const parentIdStr = parentUserId.toString();
    const registeredChildren = (currentUser.children || []).map((id) => id.toString());

    if (isDbReady()) {
      const students = await Student.find({
        $or: [
          { parentUser: parentUserId },
          { _id: { $in: registeredChildren } },
          { user: { $in: registeredChildren } },
        ],
      }).sort({ class: 1, rollNo: 1 });

      if (students.length > 0) return students;

      const linkedUsers = await User.find({
        role: 'STUDENT',
        $or: [
          { _id: { $in: registeredChildren } },
          { 'studentProfile.parentUser': parentUserId },
        ],
      });
      if (linkedUsers.length > 0) {
        return linkedUsers.map((u) => mapUserToVirtualChild(u, currentUser));
      }
    }

    // Offline / unseeded fallback linked children resolution
    const fallbackLinked = FALLBACK_USERS.filter((u) => {
      if (u.role !== 'STUDENT') return false;
      const uid = u._id.toString();
      const linkedParent = u.studentProfile?.parentUser?.toString();
      return registeredChildren.includes(uid) || linkedParent === parentIdStr;
    });
    return fallbackLinked.map((u) => mapUserToVirtualChild(u, currentUser));
  }

  async resolveAuthorizedChild(childId, currentUser) {
    const userRole = currentUser.role;
    const parentUserId = currentUser._id.toString();

    if (isDbReady()) {
      const student = await Student.findById(childId);
      if (student) {
        if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'].includes(userRole)) {
          return student;
        }
        const parentUserOnStudent = student.parentUser ? student.parentUser.toString() : null;
        const registeredChildren = (currentUser.children || []).map((id) => id.toString());
        const isLinkedParent =
          parentUserOnStudent === parentUserId ||
          registeredChildren.includes(student._id.toString()) ||
          (student.user && registeredChildren.includes(student.user.toString()));

        if (!isLinkedParent) {
          throw ApiError.forbidden(
            `Object-level authorization failed: A parent can access only records belonging to their own children. Access to child ID '${childId}' (${student.fullName}) is strictly denied.`
          );
        }
        return student;
      }

      if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'].includes(userRole)) {
        const userStudent = await User.findOne({ _id: childId, role: 'STUDENT' });
        if (userStudent) return mapUserToVirtualChild(userStudent, currentUser);
      }
    }

    // Resolve via linked children list (covers linked User students and fallback mode)
    if (['SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL'].includes(userRole)) {
      const fb = FALLBACK_USERS.find((u) => u.role === 'STUDENT' && u._id.toString() === childId.toString());
      return fb ? mapUserToVirtualChild(fb, currentUser) : null;
    }

    const ownChildren = await this.getChildrenDocs(currentUser);
    const matched = ownChildren.find(
      (c) => c._id.toString() === childId.toString() || (c.user && c.user.toString() === childId.toString())
    );
    if (matched) return matched;

    // Check if another student exists in DB or fallback to return explicit 403
    if (isDbReady()) {
      const otherUserStudent = await User.findOne({ _id: childId, role: 'STUDENT' });
      if (otherUserStudent) {
        throw ApiError.forbidden(
          `Object-level authorization failed: Access to child ID '${childId}' is strictly denied.`
        );
      }
    }
    const otherFallback = FALLBACK_USERS.find((u) => u.role === 'STUDENT' && u._id.toString() === childId.toString());
    if (otherFallback) {
      throw ApiError.forbidden(
        `Object-level authorization failed: Access to child ID '${childId}' is strictly denied.`
      );
    }

    return null;
  }

  async getProfile(currentUser) {
    const children = await this.getChildrenDocs(currentUser);
    const override = sessionParentState.profileUpdates.get(currentUser._id.toString()) || {};
    const relation = override.relation || 'Parent / Guardian';

    return {
      parent: {
        id: currentUser._id,
        fullName: currentUser.fullName,
        email: currentUser.email,
        phone: override.phone || currentUser.phone || '+91 93985 78584',
        address: override.address || currentUser.address || 'Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam',
        relation,
        photoUrl:
          override.photoUrl !== undefined
            ? override.photoUrl
            : currentUser.avatarUrl || currentUser.photoUrl || '',
        role: currentUser.role,
        childrenCount: children.length,
      },
      children: children.map((c) => ({
        id: c._id,
        fullName: c.fullName,
        admissionNo: c.admissionNo,
        class: c.class,
        section: c.section,
        rollNo: c.rollNo,
        academicYear: c.academicYear || '2026-2027',
        photoUrl: c.photoUrl || c.avatarUrl || '',
        relationship: relation,
        attendancePercentage: c.attendancePercentage,
        feeStatus: c.feeStatus,
      })),
    };
  }

  async updateProfile(currentUser, updateData = {}) {
    const RESTRICTED_PROFILE_FIELDS = [
      'role',
      'children',
      'email',
      'fullName',
      'admissionNo',
      'class',
      'section',
      'rollNo',
      'isActive',
    ];
    const attemptedRestricted = RESTRICTED_PROFILE_FIELDS.filter(
      (f) => updateData[f] !== undefined && String(updateData[f]) !== String(currentUser[f] ?? '')
    );
    if (attemptedRestricted.length > 0) {
      throw ApiError.forbidden(
        `Sensitive account or student identity details (${attemptedRestricted.join(', ')}) require school verification. Submit a Correction Request instead.`
      );
    }

    const key = currentUser._id.toString();
    const prev = sessionParentState.profileUpdates.get(key) || {};
    const safePhoto =
      updateData.photoUrl !== undefined && typeof updateData.photoUrl === 'string' && updateData.photoUrl.length <= 600000
        ? updateData.photoUrl
        : undefined;
    const merged = {
      ...prev,
      ...(updateData.phone ? { phone: updateData.phone.trim() } : {}),
      ...(updateData.address ? { address: updateData.address.trim() } : {}),
      ...(updateData.relation ? { relation: updateData.relation.trim() } : {}),
      ...(safePhoto !== undefined ? { photoUrl: safePhoto } : {}),
    };
    sessionParentState.profileUpdates.set(key, merged);

    if (isDbReady()) {
      const user = await User.findById(currentUser._id);
      if (user) {
        if (updateData.phone) user.phone = updateData.phone.trim();
        if (updateData.address) user.address = updateData.address.trim();
        if (safePhoto !== undefined) user.avatarUrl = safePhoto;
        await user.save();
        return {
          id: user._id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          address: merged.address || user.address || 'Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam',
          relation: merged.relation || 'Parent / Guardian',
          photoUrl: merged.photoUrl !== undefined ? merged.photoUrl : user.avatarUrl || '',
        };
      }
    }

    return {
      id: currentUser._id,
      fullName: currentUser.fullName,
      email: currentUser.email,
      phone: merged.phone || currentUser.phone || '+91 93985 78584',
      address: merged.address || currentUser.address || 'Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam',
      relation: merged.relation || 'Parent / Guardian',
      photoUrl: merged.photoUrl !== undefined ? merged.photoUrl : currentUser.avatarUrl || '',
    };
  }

  async getChildren(currentUser) {
    const children = await this.getChildrenDocs(currentUser);
    return children;
  }

  async getChildOverview(currentUser, childStudent) {
    const academicRecord = isDbReady()
      ? await StudentRecord.findOne({ student: { $in: [childStudent._id, childStudent.user].filter(Boolean) } }).catch(() => null)
      : null;

    const feeRecord = isDbReady()
      ? await Fee.findOne({ student: childStudent._id }).catch(() => null)
      : null;

    const assignmentsCount = isDbReady()
      ? await Assignment.countDocuments({
          class: childStudent.class,
          section: childStudent.section,
          status: 'ACTIVE',
        }).catch(() => 3)
      : 3;

    const classTeacher = isDbReady()
      ? await Teacher.findOne({
          assignedClasses: {
            $elemMatch: {
              class: childStudent.class,
              section: childStudent.section,
              isClassTeacher: true,
            },
          },
        })
          .select('fullName phone email specialization')
          .catch(() => null)
      : null;

    return {
      child: {
        id: childStudent._id,
        admissionNo: childStudent.admissionNo,
        fullName: childStudent.fullName,
        gender: childStudent.gender,
        class: childStudent.class,
        section: childStudent.section,
        rollNo: childStudent.rollNo,
        dob: childStudent.dob,
        bloodGroup: childStudent.bloodGroup,
        attendancePercentage: childStudent.attendancePercentage,
        gpa: childStudent.gpa,
        feeStatus: childStudent.feeStatus,
      },
      classTeacher: classTeacher || {
        fullName: 'Ms. Anjali',
        phone: '+91 98480 02001',
        specialization: 'Class In-charge & High School Faculty',
      },
      academics: {
        term: academicRecord ? academicRecord.term : 'Term-1 (2026-27)',
        subjects: academicRecord ? academicRecord.subjects : [],
        teacherRemarks: academicRecord
          ? academicRecord.teacherRemarks
          : 'Consistent analytical progress across core subjects and regular classroom participation.',
      },
      fees: {
        totalAmount: feeRecord ? feeRecord.totalAmount : 24000,
        paidAmount: feeRecord ? feeRecord.paidAmount : 24000,
        dueAmount: feeRecord ? feeRecord.dueAmount : 0,
        status: feeRecord ? feeRecord.status : childStudent.feeStatus || 'Paid',
      },
      activeAssignmentsCount: assignmentsCount,
    };
  }

  async getChildAttendance(currentUser, childStudent) {
    let records = [];
    if (isDbReady()) {
      const [rawRecords, draftRegisters] = await Promise.all([
        AttendanceRecord.find({ student: childStudent._id })
          .select('status date session remarks isPermitted')
          .sort({ date: -1 })
          .lean()
          .catch(() => []),
        AttendanceRegister.find({
          class: childStudent.class,
          section: childStudent.section,
          status: 'DRAFT',
        })
          .select('date session')
          .lean()
          .catch(() => []),
      ]);
      const draftKeys = new Set(
        draftRegisters.map(
          (dr) => `${dr.date ? new Date(dr.date).toISOString().slice(0, 10) : ''}_${dr.session || 'FULL_DAY'}`
        )
      );
      records = rawRecords.filter((rec) => {
        const recKey = `${rec.date ? new Date(rec.date).toISOString().slice(0, 10) : ''}_${rec.session || 'FULL_DAY'}`;
        return !draftKeys.has(recKey);
      });
    }

    if (records.length === 0) {
      const today = new Date();
      records = Array.from({ length: 14 }, (_, idx) => {
        const d = new Date(today);
        d.setDate(today.getDate() - idx);
        const day = d.getDay();
        if (day === 0) return null;
        return {
          _id: `att-${idx}`,
          date: d.toISOString(),
          session: idx % 2 === 0 ? 'MORNING' : 'AFTERNOON',
          status: idx === 5 ? 'EXCUSED' : idx === 11 ? 'ABSENT' : 'PRESENT',
          isPermitted: idx === 5,
          remarks: idx === 5 ? 'Medical Leave Approved' : idx === 11 ? 'Absent on record' : 'Present in class',
        };
      }).filter(Boolean);
    }

    const approvedLeaveCount = records.filter(
      (r) => r.status === 'EXCUSED' || r.isPermitted === true
    ).length;

    const monthlyAtt = buildMonthlyAttendanceBreakdown(records, {
      academicYear: childStudent.academicYear || '2026-2027',
      enrolmentDate: childStudent.createdAt,
    });

    const history = records.map((r, idx) => ({
      id: r._id || `att-row-${idx}`,
      date: r.date ? new Date(r.date).toISOString().slice(0, 10) : '',
      session: r.session || 'DAILY',
      status: r.status === 'EXCUSED' || r.isPermitted ? 'APPROVED_LEAVE' : r.status,
      rawStatus: r.status,
      isPermitted: Boolean(r.isPermitted || r.status === 'EXCUSED'),
      remarks: r.remarks || '',
      verifiedBy: r.verifiedBy || 'Class Teacher (Authorised Staff)',
    }));

    const todayIso = new Date().toISOString().slice(0, 10);
    const todayRecs = history.filter((h) => h.date === todayIso);
    const latestToday = todayRecs[0] || null;
    const isSundayToday = new Date().getDay() === 0;
    const todaySummary = {
      date: todayIso,
      status: latestToday ? latestToday.status : isSundayToday ? 'HOLIDAY' : 'NOT_MARKED',
      sessionsMarked: todayRecs.map((r) => ({ session: r.session, status: r.status, verifiedBy: r.verifiedBy })),
      remarks: latestToday
        ? latestToday.remarks
        : isSundayToday
        ? 'Sunday Campus Holiday'
        : 'Awaiting authorised school staff mark',
      verifiedBy: latestToday?.verifiedBy || 'Class Teacher',
    };

    const dbAttendanceNotis = isDbReady()
      ? await Notification.find({
          type: { $in: ['ATTENDANCE_ALERT', 'LEAVE_STATUS'] },
          $or: [
            { recipientUser: currentUser._id },
            { recipientRole: { $in: ['PARENT', 'ALL'] } },
          ],
        })
          .sort({ createdAt: -1 })
          .limit(6)
          .lean()
          .catch(() => [])
      : [];

    const attendanceNotifications =
      dbAttendanceNotis.length > 0
        ? dbAttendanceNotis.map((n) => ({
            id: n._id,
            title: n.title,
            message: n.message,
            type: n.type,
            date: n.createdAt ? new Date(n.createdAt).toISOString().slice(0, 10) : todayIso,
          }))
        : [
            ...(monthlyAtt.percentage !== null && monthlyAtt.percentage < 75
              ? [
                  {
                    id: 'att-warn-threshold',
                    title: 'Minimum 75% Attendance Advisory',
                    message: `${childStudent.fullName}'s current attendance (${monthlyAtt.percentage}%) is below the 75% board eligibility requirement.`,
                    type: 'ATTENDANCE_ALERT',
                    date: todayIso,
                  },
                ]
              : []),
            ...history
              .filter((h) => h.status === 'ABSENT' || h.status === 'APPROVED_LEAVE')
              .slice(0, 3)
              .map((h, i) => ({
                id: `att-noti-${i}`,
                title:
                  h.status === 'APPROVED_LEAVE'
                    ? `Approved Leave Verified (${h.date})`
                    : `Absence Recorded (${h.date})`,
                message: `${childStudent.fullName} marked ${h.status === 'APPROVED_LEAVE' ? 'Approved Leave' : 'Absent'} during ${h.session} session. Verified by ${h.verifiedBy}.`,
                type: h.status === 'APPROVED_LEAVE' ? 'LEAVE_STATUS' : 'ATTENDANCE_ALERT',
                date: h.date,
              })),
            {
              id: 'att-policy-info',
              title: 'Daily Attendance & Gate Timing Protocol',
              message: 'Morning and afternoon attendance is verified by authorised teachers. Leave applications should be submitted prior to 09:00 AM.',
              type: 'ATTENDANCE_ALERT',
              date: todayIso,
            },
          ];

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      classSection: `${childStudent.class}-${childStudent.section}`,
      academicYear: monthlyAtt.academicYear,
      todaySummary,
      attendanceNotifications,
      verifiedBy: 'Authorised School Staff',
      metrics: {
        attended: monthlyAtt.attended,
        total: monthlyAtt.total,
        percentage: monthlyAtt.percentage,
        attendancePercentage: monthlyAtt.percentage,
        totalWorkingDays: monthlyAtt.total,
        presentDays: monthlyAtt.attended,
        absentDays: monthlyAtt.absent,
        approvedLeaveDays: approvedLeaveCount,
        minimumRequiredPercentage: 75,
      },
      status: monthlyAtt.percentage === null ? 'NO_RECORDS' : monthlyAtt.percentage >= 75 ? 'GOOD' : 'WARNING',
      monthlySummary: monthlyAtt.monthlyBreakdown.map((m) => ({
        month: m.monthLabel,
        workingDays: m.workingDays,
        presentDays: m.presentDays,
        absentDays: m.absentDays,
        percentage: m.percentage,
      })),
      history,
      records: history,
    };
  }

  async getChildAssignments(currentUser, childStudent) {
    let assignments = isDbReady()
      ? await Assignment.find({
          class: childStudent.class,
          section: childStudent.section,
        })
          .populate('teacher', 'fullName specialization')
          .sort({ dueDate: 1 })
          .lean()
          .catch(() => [])
      : [];

    if (assignments.length === 0 && !isDbReady()) {
      assignments = [
        {
          _id: 'asg-parent-1',
          title: 'Quadratic Equations Practice Set (Exercise 4.2)',
          subject: 'Mathematics',
          teacherName: 'Sri K. Venkat Rao',
          description: 'Solve problems 1–12 showing discriminant checks and factorised roots cleanly in the homework notebook.',
          assignedDate: '2026-12-18',
          dueDate: '2026-12-28',
          totalMarks: 20,
          submissionStatus: 'Pending',
        },
        {
          _id: 'asg-parent-2',
          title: 'Refraction Through Glass Prism Lab Record',
          subject: 'Physical Sciences',
          teacherName: 'Dr. M. Sreenivasa Rao',
          description: 'Plot angle of incidence vs deviation graph and summarise Snell’s Law observations.',
          assignedDate: '2026-12-15',
          dueDate: '2026-12-23',
          totalMarks: 25,
          submissionStatus: 'Submitted',
          studentSubmission: {
            submittedAt: '2026-12-22T16:40:00Z',
            fileName: 'prism_lab_observations.pdf',
            fileSize: '1.2 MB',
            notes: 'Completed ray diagram and table measurements.',
          },
          teacherFeedback: 'Submitted on time; faculty evaluation in progress.',
        },
        {
          _id: 'asg-parent-3',
          title: 'Analytical Essay: Water Conservation in AP',
          subject: 'English First Language',
          teacherName: 'Ms. Anjali',
          description: 'Write a 350-word formal composition with structured headings and bibliography.',
          assignedDate: '2026-12-10',
          dueDate: '2026-12-20',
          totalMarks: 20,
          marksObtained: 19,
          submissionStatus: 'Reviewed',
          studentSubmission: {
            submittedAt: '2026-12-19T14:15:00Z',
            fileName: 'water_conservation_essay.pdf',
            fileSize: '640 KB',
            notes: 'Included Krishna-Godavari watershed data.',
            marksObtained: 19,
            reviewedAt: '2026-12-21T11:00:00Z',
          },
          teacherFeedback: 'Well-structured arguments and accurate vocabulary usage (19/20).',
        },
        {
          _id: 'asg-parent-4',
          title: 'Map Plotting: River Basins & Soil Zones',
          subject: 'Social Studies',
          teacherName: 'Sri B. Ramana',
          description: 'Mark major Peninsular rivers and alluvial soil belts on the outline map of India.',
          assignedDate: '2026-12-08',
          dueDate: '2026-12-19',
          totalMarks: 15,
          submissionStatus: 'Pending',
          teacherFeedback: 'Awaiting student submission — deadline elapsed.',
        },
      ];
    }

    const nowMs = Date.now();
    const enriched = assignments.map((a) => {
      const subEntry = Array.isArray(a.submissions)
        ? a.submissions.find(
            (s) =>
              String(s.student) === String(childStudent._id) ||
              (childStudent.admissionNo && s.admissionNo === childStudent.admissionNo)
          )
        : null;
      const status = subEntry?.status || a.submissionStatus || (a.status === 'COMPLETED' ? 'Submitted' : 'Pending');
      const dueMs = a.dueDate ? new Date(a.dueDate).getTime() : NaN;
      const normSt = String(status).toLowerCase();
      const isOverdue = !Number.isNaN(dueMs) && dueMs < nowMs && !['submitted', 'reviewed'].includes(normSt);
      const daysOverdue = isOverdue ? Math.max(1, Math.floor((nowMs - dueMs) / (1000 * 60 * 60 * 24))) : 0;

      const studentSubmission = subEntry
        ? {
            submittedAt: subEntry.submittedAt,
            fileName: subEntry.fileName || '',
            fileSize: subEntry.fileSize || '',
            notes: subEntry.content || '',
            marksObtained: subEntry.marksObtained ?? null,
            reviewedAt: subEntry.reviewedAt || null,
          }
        : a.studentSubmission || null;

      return {
        ...a,
        teacherName: a.teacherName || a.teacher?.fullName || 'Subject Faculty',
        submissionStatus: status,
        marksObtained: studentSubmission?.marksObtained ?? a.marksObtained ?? null,
        teacherFeedback: subEntry?.teacherFeedback || a.teacherFeedback || '',
        studentSubmission,
        isOverdue,
        daysOverdue,
      };
    });

    const overdueNotifications = enriched
      .filter((a) => a.isOverdue)
      .map((a) => ({
        id: `ov-${a._id}`,
        title: `Overdue Homework: ${a.title}`,
        subject: a.subject,
        dueDate: a.dueDate ? String(a.dueDate).slice(0, 10) : '',
        daysOverdue: a.daysOverdue,
        teacherName: a.teacherName,
        message: `${childStudent.fullName} has an unsubmitted task in ${a.subject} that was due on ${String(a.dueDate).slice(0, 10)} (${a.daysOverdue} day${a.daysOverdue > 1 ? 's' : ''} overdue).`,
      }));

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      classSection: `${childStudent.class}-${childStudent.section}`,
      count: enriched.length,
      overdueCount: overdueNotifications.length,
      overdueNotifications,
      assignments: enriched,
    };
  }

  async getChildTimetable(currentUser, childStudent) {
    const schedule = isDbReady()
      ? await Timetable.find({
          className: childStudent.class,
          section: childStudent.section,
        })
          .sort({ day: 1, periodNumber: 1 })
          .catch(() => [])
      : [];

    const defaultDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const periodsTemplate = [
      { period: 1, time: '08:50 AM - 09:35 AM', subject: 'Mathematics', teacher: 'Sri K. Venkat Rao', room: 'Room 204' },
      { period: 2, time: '09:35 AM - 10:20 AM', subject: 'Physical Sciences', teacher: 'Dr. M. Sreenivasa Rao', room: 'Science Lab 1' },
      { period: 3, time: '10:35 AM - 11:20 AM', subject: 'English First Language', teacher: 'Ms. Anjali', room: 'Room 204' },
      { period: 4, time: '11:20 AM - 12:05 PM', subject: 'Telugu Second Language', teacher: 'Sri Ch. Appa Rao', room: 'Room 204' },
      { period: 5, time: '12:45 PM - 01:30 PM', subject: 'Social Studies', teacher: 'Sri B. Ramana', room: 'Room 204' },
      { period: 6, time: '01:30 PM - 02:15 PM', subject: 'Natural Science / Biology', teacher: 'Smt. P. Sunitha', room: 'Bio & Comp Lab' },
      { period: 7, time: '02:25 PM - 03:10 PM', subject: 'Hindi Third Language', teacher: 'Smt. K. Lalitha', room: 'Room 204' },
      { period: 8, time: '03:10 PM - 03:55 PM', subject: 'Library & Physical Education', teacher: 'Coach R. Prasad', room: 'School Ground / Library' },
    ];

    let timetable = defaultDays.map((day) => ({ day, periods: periodsTemplate }));
    if (schedule.length > 0) {
      const grouped = new Map();
      for (const slot of schedule) {
        const dayKey = slot.day || 'Monday';
        if (!grouped.has(dayKey)) grouped.set(dayKey, []);
        grouped.get(dayKey).push({
          period: slot.periodNumber || slot.period || grouped.get(dayKey).length + 1,
          time: slot.timeSlot || slot.time || '',
          subject: slot.subjectName || slot.subject || 'Subject',
          teacher: slot.teacherName || slot.teacher || 'Assigned Faculty',
          room: slot.room || slot.classroom || `Room ${childStudent.class}${childStudent.section || ''}`,
        });
      }
      timetable = Array.from(grouped.entries()).map(([day, periods]) => ({ day, periods }));
    }

    return {
      childId: childStudent._id,
      class: childStudent.class,
      section: childStudent.section,
      academicYear: childStudent.academicYear || '2026-2027',
      timetable,
      announcements: [
        {
          id: 'pt-tt-1',
          title: 'Morning Assembly & Campus Reporting',
          message: 'Students must report by 08:30 AM. Morning assembly begins at 08:35 AM; Science Lab rotations run on Tue/Thu.',
          date: 'AY 2026-27',
        },
        {
          id: 'pt-tt-2',
          title: 'Saturday Co-Curricular & Library Hours',
          message: 'Last two periods on Saturday focus on library reading, Olympiad mentorship, and athletics.',
          date: 'Weekly',
        },
      ],
    };
  }

  async getChildStudyMaterials(currentUser, childStudent) {
    const materials = [
      {
        id: 'pmat-01',
        subject: 'Mathematics',
        chapter: 'Chapter 4: Quadratic Equations',
        title: 'Quadratic Equations & Arithmetic Progressions - Chapter Notes',
        resourceCategory: 'NOTES',
        fileType: 'PDF',
        fileSize: '4.2 MB',
        uploadedBy: 'Sri K. Venkat Rao',
        uploadedAt: '2026-10-15',
        summary: 'Subject-wise derivations, factorization methods, quadratic formula proofs, and solved AP board examples.',
      },
      {
        id: 'pmat-02',
        subject: 'Mathematics',
        chapter: 'Chapter 8: Trigonometry',
        title: 'Trigonometric Identities & Heights Practice Worksheet',
        resourceCategory: 'WORKSHEET',
        fileType: 'PDF',
        fileSize: '1.6 MB',
        uploadedBy: 'Sri K. Venkat Rao',
        uploadedAt: '2026-11-12',
        summary: 'Teacher-shared structured practice worksheet covering 20 board-pattern problems and answer hints.',
      },
      {
        id: 'pmat-03',
        subject: 'Physical Sciences',
        chapter: 'Chapter 9: Ray Optics',
        title: 'Reflection & Refraction of Light - Ray Diagrams Presentation',
        resourceCategory: 'PRESENTATION',
        fileType: 'PPTX',
        fileSize: '6.8 MB',
        uploadedBy: 'Dr. M. Sreenivasa Rao',
        uploadedAt: '2026-10-18',
        summary: 'Teacher classroom presentation explaining spherical mirrors, Snell’s law, and sign conventions.',
      },
      {
        id: 'pmat-04',
        subject: 'Natural Science / Biology',
        chapter: 'Chapter 1: Nutrition & Respiration',
        title: 'Life Processes & Plant Physiology Reference PDF',
        resourceCategory: 'PDF',
        fileType: 'PDF',
        fileSize: '3.1 MB',
        uploadedBy: 'Smt. P. Sunitha',
        uploadedAt: '2026-10-22',
        summary: 'Structured chapter-wise PDF covering photosynthesis and cellular respiration pathways.',
      },
      {
        id: 'pmat-05',
        subject: 'English First Language',
        chapter: 'Composition & Grammar',
        title: 'Formal Letters, Editorial Structure & Editing Worksheet',
        resourceCategory: 'WORKSHEET',
        fileType: 'PDF',
        fileSize: '1.9 MB',
        uploadedBy: 'Ms. Anjali',
        uploadedAt: '2026-11-04',
        summary: 'Practice passages, formal letter templates, and error-correction exercises for board preparation.',
      },
      {
        id: 'pmat-06',
        subject: 'Social Studies',
        chapter: 'Geography & Civics Maps',
        title: 'Indian River Systems & Constitutional Framework Subject Notes',
        resourceCategory: 'NOTES',
        fileType: 'PDF',
        fileSize: '2.4 MB',
        uploadedBy: 'Sri B. Ramana',
        uploadedAt: '2026-11-08',
        summary: 'Chapter-wise notes, labeled river basin map, and fundamental rights quick-reference sheet.',
      },
    ];

    return {
      childId: childStudent._id,
      classSection: `${childStudent.class}-${childStudent.section}`,
      materials,
    };
  }

  async getChildTransport(currentUser, childStudent) {
    const raw = childStudent.transportDetails || {};
    const isApplicable = raw.isApplicable !== undefined ? Boolean(raw.isApplicable) : true;
    const assignedRoute = isApplicable
      ? raw.assignedRoute || 'Route 4 (Pendurthi - Chinnamushidiwada - School)'
      : 'Not Availed (Self / Parent Commute)';
    const busNumber = isApplicable ? raw.busNumber || 'AP 31 TZ 4042' : 'N/A';
    const boardingPoint = isApplicable ? raw.boardingPoint || raw.pickupStop || 'Sai Nagar Main Gate' : 'N/A';
    const assignedStop = isApplicable ? raw.assignedStop || raw.pickupStop || 'Chinnamushidiwada Junction' : 'N/A';
    const pickupTime = isApplicable ? raw.pickupTime || '07:45 AM' : '—';
    const dropTime = isApplicable ? raw.dropTime || '04:30 PM' : '—';

    const transportContact = {
      officeName: 'Sri Vidya Campus Transport Desk',
      coordinator: 'Campus Transport Coordinator',
      helpline: '+91 93985 78584',
      emergencyHelpline: '+91 81066 36230',
      email: 'transport@srividyaschools.in',
      officeHours: '07:30 AM - 05:00 PM (Mon - Sat)',
    };

    const routeNumMatch = assignedRoute.match(/route\s*(\d+)/i);
    const childRouteToken = routeNumMatch ? `route ${routeNumMatch[1]}` : '';

    let dbTransportNotices = [];
    if (isDbReady()) {
      const candidates = await Notification.find({
        $or: [
          { recipientUser: currentUser._id },
          { recipientRole: 'PARENT' },
          { recipientRole: 'ALL' },
          ...(childStudent.user ? [{ recipientUser: childStudent.user }] : []),
        ],
      })
        .sort({ createdAt: -1 })
        .limit(40)
        .lean()
        .catch(() => []);

      dbTransportNotices = candidates
        .filter((n) => {
          const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
          if (!/(bus|transport|route|boarding|pickup|drop|shuttle)/i.test(text)) return false;
          // Exclude notices targeting a different route number when the notice specifies one
          const otherRoutes = text.match(/route\s*\d+/gi) || [];
          if (otherRoutes.length > 0 && childRouteToken) {
            return otherRoutes.some((rt) => rt.toLowerCase() === childRouteToken);
          }
          const metaStudentId = n.metadata && typeof n.metadata.get === 'function' ? n.metadata.get('studentId') : n.metadata?.studentId;
          if (metaStudentId && metaStudentId.toString() !== childStudent._id.toString()) {
            return false;
          }
          return true;
        })
        .map((n) => ({
          id: n._id,
          title: n.title,
          category: 'Route Advisory',
          publishedDate: n.createdAt ? new Date(n.createdAt).toISOString().slice(0, 10) : '',
          assignedRoute,
          busNumber,
          message: n.message,
        }));
    }

    const fallbackNotices = isApplicable
      ? [
          {
            id: `trn-not-1-${childStudent._id}`,
            title: `${assignedRoute} — Morning Boarding Punctuality`,
            category: 'Route Schedule',
            publishedDate: '2026-12-22',
            assignedRoute,
            busNumber,
            message: `Students boarding Bus ${busNumber} at ${boardingPoint} (${assignedStop}) are requested to arrive 5 minutes before the ${pickupTime} pickup schedule.`,
          },
          {
            id: `trn-not-2-${childStudent._id}`,
            title: 'Afternoon Dispersal & Rainy-Day Gate Protocol',
            category: 'Safety & Dispersal',
            publishedDate: '2026-12-20',
            assignedRoute,
            busNumber,
            message: `Bus ${busNumber} departs campus at ${dropTime}. During rain alerts, boarding for ${assignedRoute} shifts to Covered Assembly Bay B.`,
          },
          {
            id: `trn-not-3-${childStudent._id}`,
            title: 'Stop or Drop-Point Update Procedure',
            category: 'Transport Desk Policy',
            publishedDate: '2026-12-14',
            assignedRoute,
            busNumber,
            message: `Any temporary or permanent change to ${childStudent.fullName}'s assigned stop (${assignedStop}) must be requested in writing through the Campus Transport Desk (${transportContact.helpline}) at least 24 hours in advance.`,
          },
        ]
      : [
          {
            id: `trn-not-self-${childStudent._id}`,
            title: 'Private Pick-Up & Gate Dispersal Advisory',
            category: 'Campus Gate Advisory',
            publishedDate: '2026-12-20',
            assignedRoute: 'Self / Parent Commute',
            busNumber: 'N/A',
            message: `Your child (${childStudent.fullName}) is currently registered under parent/private commute. Parents using Gate 2 pick-up are requested to carry the authorised Parent Escort Card.`,
          },
        ];

    const notices = dbTransportNotices.length > 0 ? dbTransportNotices : fallbackNotices;

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      admissionNo: childStudent.admissionNo,
      classSection: `${childStudent.class}-${childStudent.section}`,
      transport: {
        isApplicable,
        assignedRoute,
        busNumber,
        boardingPoint,
        assignedStop,
        pickupTime,
        dropTime,
        transportContact,
      },
      notices,
      privacyNotice:
        'Only your linked child’s assigned bus route, stop, transport-related notices, and official campus transport desk contact details are displayed. Other students’ transport records and private driver details are restricted.',
    };
  }

  async fetchPublishedAcademicRecords(childStudent) {
    const studentIds = [childStudent._id];
    if (childStudent.user) studentIds.push(childStudent.user);

    if (isDbReady()) {
      const [publishedCards, publishedMarksRaw, publishedStudentRecords, unpublishedCards, unpublishedMarks, unpublishedRecords] =
        await Promise.all([
          ReportCard.find({
            student: { $in: studentIds },
            'publication.isPublished': true,
            workflowStage: 'PUBLISHED',
          })
            .sort({ 'publication.publishedAt': -1, createdAt: -1 })
            .lean()
            .catch(() => []),
          ExamMark.find({
            student: { $in: studentIds },
            isPublished: true,
          })
            .populate('exam', 'name examType academicYear startDate endDate isPublished publishedAt')
            .sort({ createdAt: -1 })
            .lean()
            .catch(() => []),
          StudentRecord.find({
            student: { $in: studentIds },
            isPublished: true,
          })
            .sort({ createdAt: -1 })
            .lean()
            .catch(() => []),
          ReportCard.countDocuments({ student: { $in: studentIds }, 'publication.isPublished': false }).catch(() => 0),
          ExamMark.countDocuments({ student: { $in: studentIds }, isPublished: false }).catch(() => 0),
          StudentRecord.countDocuments({ student: { $in: studentIds }, isPublished: false }).catch(() => 0),
        ]);

      const publishedMarks = publishedMarksRaw.filter((m) => m.exam && m.exam.isPublished === true);
      const normalized = [];
      const seenExamIds = new Set();

      for (const rc of publishedCards) {
        if (rc.exam) seenExamIds.add(String(rc.exam));
        normalized.push({
          _id: rc._id,
          id: rc._id,
          term: rc.examName || rc.term || 'Published Report Card',
          examName: rc.examName || rc.term || 'Published Report Card',
          academicYear: rc.academicYear || childStudent.academicYear || '2026-2027',
          isPublished: true,
          publishedDate: rc.publication?.publishedAt
            ? new Date(rc.publication.publishedAt).toISOString().slice(0, 10)
            : '',
          gpa: rc.scholasticSummary?.gpa ?? null,
          overallPercentage:
            rc.scholasticSummary?.overallPercentage !== undefined
              ? `${rc.scholasticSummary.overallPercentage}%`
              : '',
          grade: rc.scholasticSummary?.overallGrade || '',
          rankInClass: rc.scholasticSummary?.rankInClass ?? null,
          subjects: (rc.subjects || []).map((s) => ({
            subject: s.subjectName,
            score: s.totalMarks,
            maxScore: s.maxMarks || 100,
            grade: s.grade || 'A',
            remarks: s.teacherRemarks || '',
          })),
          teacherRemarks:
            rc.remarks?.classTeacherRemarks ||
            rc.remarks?.subjectTeacherRemarks ||
            'Evaluated and published by school academic board.',
          strengths: rc.remarks?.strengths || '',
          areasForImprovement: rc.remarks?.areasForImprovement || '',
        });
      }

      for (const em of publishedMarks) {
        const exId = em.exam?._id ? String(em.exam._id) : null;
        if (exId && seenExamIds.has(exId)) continue;
        if (exId) seenExamIds.add(exId);
        const pctNum = em.maxMarks ? Math.round((Number(em.marksObtained || 0) / Number(em.maxMarks)) * 1000) / 10 : null;
        normalized.push({
          _id: em._id,
          id: em._id,
          term: em.exam?.name || 'Published Examination',
          examName: em.exam?.name || 'Published Examination',
          academicYear: em.academicYear || em.exam?.academicYear || '2026-2027',
          isPublished: true,
          publishedDate: em.exam?.publishedAt
            ? new Date(em.exam.publishedAt).toISOString().slice(0, 10)
            : '',
          gpa: null,
          overallPercentage: pctNum !== null ? `${pctNum}%` : '',
          grade: em.grade || '',
          subjects: Array.isArray(em.subjects)
            ? em.subjects
            : em.subject
            ? [{ subject: em.subject, score: em.marksObtained, maxScore: em.maxMarks || 100, grade: em.grade || 'A', remarks: em.remarks || '' }]
            : [],
          teacherRemarks: em.remarks || 'Published examination marks verified by academic faculty.',
          strengths: '',
          areasForImprovement: '',
        });
      }

      for (const sr of publishedStudentRecords) {
        const totalObt = (sr.subjects || []).reduce((acc, s) => acc + Number(s.score || 0), 0);
        const totalMax = (sr.subjects || []).reduce((acc, s) => acc + Number(s.maxScore || 100), 0);
        const pctNum = totalMax > 0 ? Math.round((totalObt / totalMax) * 1000) / 10 : null;
        normalized.push({
          _id: sr._id,
          id: sr._id,
          term: sr.term || 'Published Term Record',
          examName: sr.term || 'Published Term Record',
          academicYear: sr.academicYear || '2026-2027',
          isPublished: true,
          publishedDate: sr.updatedAt ? new Date(sr.updatedAt).toISOString().slice(0, 10) : '',
          gpa: null,
          overallPercentage: pctNum !== null ? `${pctNum}%` : '',
          grade: sr.subjects?.[0]?.grade || '',
          subjects: sr.subjects || [],
          teacherRemarks: sr.teacherRemarks || 'Published by school administration.',
          strengths: '',
          areasForImprovement: '',
        });
      }

      return {
        publishedRecords: normalized,
        pendingPublicationCount: unpublishedCards + unpublishedMarks + unpublishedRecords,
      };
    }

    // Offline demo fallback (strictly pre-published academic assessments only)
    return {
      publishedRecords: [
        {
          _id: 'res-sa1-2026',
          id: 'res-sa1-2026',
          term: 'Quarterly Summative Assessment (SA-1)',
          examName: 'Quarterly Summative Assessment (SA-1)',
          academicYear: '2026-2027',
          isPublished: true,
          publishedDate: '2026-10-06',
          gpa: 9.2,
          overallPercentage: '91.5%',
          grade: 'A1',
          rankInClass: `Top 5% (Roll #${childStudent.rollNo || '1001'})`,
          teacherRemarks: 'Commendable conceptual clarity in Mathematics and Social Studies. Consistent class engagement.',
          strengths: 'Strong problem-solving accuracy in Algebra & analytical writing.',
          areasForImprovement: 'Focus on labelled diagrams in Biology and numerical step-marking in Ray Optics.',
          subjects: [
            { subject: 'Mathematics', score: 94, maxScore: 100, grade: 'A+', remarks: 'Excellent problem solving' },
            { subject: 'Physical Sciences', score: 88, maxScore: 100, grade: 'A', remarks: 'Good derivations; refine numerical steps' },
            { subject: 'Natural Science / Biology', score: 82, maxScore: 100, grade: 'A', remarks: 'Improve diagram labelling precision' },
            { subject: 'English First Language', score: 93, maxScore: 100, grade: 'A+', remarks: 'Articulate expression' },
            { subject: 'Telugu Second Language', score: 92, maxScore: 100, grade: 'A+', remarks: 'Neat presentation' },
            { subject: 'Social Studies', score: 95, maxScore: 100, grade: 'A+', remarks: 'Analytical depth' },
          ],
        },
        {
          _id: 'res-fa1-2026',
          id: 'res-fa1-2026',
          term: 'Formative Assessment 1 (FA-1)',
          examName: 'Formative Assessment 1 (FA-1)',
          academicYear: '2026-2027',
          isPublished: true,
          publishedDate: '2026-08-18',
          gpa: 8.9,
          overallPercentage: '88.3%',
          grade: 'A2',
          rankInClass: `Top 8% (Roll #${childStudent.rollNo || '1001'})`,
          teacherRemarks: 'Steady start to the academic year with regular homework completion.',
          strengths: 'Strong foundational arithmetic and reading comprehension.',
          areasForImprovement: 'Allocate extra weekly revision to Physical Sciences formulas and Biology terminology.',
          subjects: [
            { subject: 'Mathematics', score: 91, maxScore: 100, grade: 'A+', remarks: 'Consistent accuracy' },
            { subject: 'Physical Sciences', score: 84, maxScore: 100, grade: 'A', remarks: 'Review circuit laws' },
            { subject: 'Natural Science / Biology', score: 79, maxScore: 100, grade: 'B+', remarks: 'Revise terminology & diagrams' },
            { subject: 'English First Language', score: 90, maxScore: 100, grade: 'A+', remarks: 'Clear comprehension' },
            { subject: 'Telugu Second Language', score: 89, maxScore: 100, grade: 'A', remarks: 'Good grammar' },
            { subject: 'Social Studies', score: 91, maxScore: 100, grade: 'A+', remarks: 'Strong timeline recall' },
          ],
        },
      ],
      pendingPublicationCount: 1,
    };
  }

  async getChildExamsAndResults(currentUser, childStudent) {
    const { publishedRecords, pendingPublicationCount } = await this.fetchPublishedAcademicRecords(childStudent);

    const schedule = isDbReady()
      ? await ExamSchedule.find({ class: childStudent.class })
          .sort({ examDate: 1 })
          .lean()
          .catch(() => [])
      : [];

    const examSchedule = schedule.length > 0
      ? schedule
      : !isDbReady()
      ? [
          { id: 'ex-1', examName: 'Summative Assessment II (SA-2)', subject: 'Mathematics', examDate: '2027-01-18', session: '09:30 AM - 12:30 PM', room: 'Hall A' },
          { id: 'ex-2', examName: 'Summative Assessment II (SA-2)', subject: 'Physical Sciences', examDate: '2027-01-20', session: '09:30 AM - 12:30 PM', room: 'Hall A' },
          { id: 'ex-3', examName: 'Summative Assessment II (SA-2)', subject: 'English First Language', examDate: '2027-01-22', session: '09:30 AM - 12:30 PM', room: 'Hall A' },
          { id: 'ex-4', examName: 'Summative Assessment II (SA-2)', subject: 'Social Studies', examDate: '2027-01-25', session: '09:30 AM - 12:30 PM', room: 'Hall A' },
        ]
      : [];

    const dbUpcomingExams = isDbReady()
      ? await Exam.find({
          $or: [{ classes: childStudent.class }, { classes: { $size: 0 } }],
          status: { $in: ['UPCOMING', 'ONGOING', 'SCHEDULED'] },
        })
          .sort({ startDate: 1 })
          .lean()
          .catch(() => [])
      : [];

    const upcomingExams = dbUpcomingExams.length > 0
      ? dbUpcomingExams.map((ex) => ({
          id: ex._id,
          examName: ex.name,
          examType: ex.examType || 'Examination',
          academicYear: ex.academicYear || childStudent.academicYear || '2026-2027',
          startDate: ex.startDate ? new Date(ex.startDate).toISOString().slice(0, 10) : '',
          endDate: ex.endDate ? new Date(ex.endDate).toISOString().slice(0, 10) : '',
          status: ex.status || 'UPCOMING',
        }))
      : examSchedule.length > 0
      ? [
          {
            id: 'up-sa2-2027',
            examName: examSchedule[0].examName || 'Summative Assessment II (SA-2)',
            examType: 'Summative Assessment',
            academicYear: childStudent.academicYear || '2026-2027',
            startDate: examSchedule[0].examDate,
            endDate: examSchedule[examSchedule.length - 1].examDate,
            subjectsCount: examSchedule.length,
            status: 'UPCOMING',
          },
        ]
      : [];

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      admissionNo: childStudent.admissionNo,
      classSection: `${childStudent.class}-${childStudent.section}`,
      gpa: publishedRecords[0]?.gpa ?? childStudent.gpa ?? null,
      records: publishedRecords,
      results: publishedRecords,
      upcomingExams,
      pendingPublicationCount,
      schedule: examSchedule,
      statutoryNotice:
        'Only examination marks and report cards officially verified and published by school management are displayed here.',
    };
  }

  async getChildFees(currentUser, childStudent) {
    let fee = isDbReady()
      ? await Fee.findOne({ student: childStudent._id }).catch(() => null)
      : null;

    if (!fee && isDbReady()) {
      fee = await Fee.create({
        student: childStudent._id,
        academicYear: '2026-2027',
        term: 'Annual & Term Fees',
        totalAmount: 24000,
        paidAmount: childStudent.feeStatus === 'Paid' ? 24000 : 12000,
        dueAmount: childStudent.feeStatus === 'Paid' ? 0 : 12000,
        status: childStudent.feeStatus || 'Paid',
        dueDate: new Date('2026-11-15'),
        breakdown: [
          { item: 'Tuition Fee (Terms 1 & 2)', amount: 18000 },
          { item: 'Digital Classroom & STEM Lab Fee', amount: 3000 },
          { item: 'Sports & Co-curricular Activities', amount: 3000 },
        ],
        payments: [
          {
            transactionId: 'TXN-SV-202601',
            amount: childStudent.feeStatus === 'Paid' ? 24000 : 12000,
            date: new Date('2026-06-10'),
            method: 'UPI / NetBanking',
            receiptNumber: 'REC-2026-' + String(childStudent.rollNo || '01').padStart(3, '0'),
          },
        ],
      }).catch(() => null);
    }

    if (!fee) {
      fee = {
        _id: 'fee-demo-1',
        academicYear: '2026-2027',
        term: 'Annual & Term Fees',
        totalAmount: 24000,
        paidAmount: 18000,
        dueAmount: 6000,
        status: 'PARTIAL',
        dueDate: '2027-01-15',
        breakdown: [
          { item: 'Tuition Fee (Terms 1 & 2)', amount: 18000 },
          { item: 'Digital Classroom & STEM Lab Fee', amount: 3000 },
          { item: 'Sports & Co-curricular Activities', amount: 3000 },
        ],
        payments: [
          {
            transactionId: 'TXN-SV-202601',
            amount: 12000,
            date: '2026-06-10',
            method: 'UPI / NetBanking',
            receiptNumber: 'REC-2026-001',
            verifiedBy: 'Finance Desk',
          },
          {
            transactionId: 'TXN-SV-202602',
            amount: 6000,
            date: '2026-10-08',
            method: 'Bank Transfer / NEFT',
            receiptNumber: 'REC-2026-084',
            verifiedBy: 'Finance Desk',
          },
        ],
      };
    }

    const installments = Array.isArray(fee.installments) && fee.installments.length > 0
      ? fee.installments
      : [
          {
            id: 'inst-1',
            label: 'Term 1 Tuition & Lab Installment',
            dueDate: '2026-06-15',
            amount: 12000,
            status: (fee.paidAmount || 0) >= 12000 ? 'PAID' : 'PENDING',
          },
          {
            id: 'inst-2',
            label: 'Term 2 Tuition & Assessment Installment',
            dueDate: '2026-10-15',
            amount: 6000,
            status: (fee.paidAmount || 0) >= 18000 ? 'PAID' : 'PENDING',
          },
          {
            id: 'inst-3',
            label: 'Term 3 & Annual Co-Curricular Balance',
            dueDate: fee.dueDate ? new Date(fee.dueDate).toISOString().slice(0, 10) : '2027-01-15',
            amount: Number(fee.dueAmount || 0) > 0 ? Number(fee.dueAmount) : 6000,
            status: Number(fee.dueAmount || 0) === 0 ? 'PAID' : 'UPCOMING_DUE',
          },
        ];

    const paymentInstructions = {
      acceptedModes: ['UPI / QR at Accounts Desk', 'NEFT / Bank Transfer', 'School Office Counter (Cash / Cheque / POS)'],
      referenceNote: `Always quote Admission Number (${childStudent.admissionNo || 'SV-STU'}) and Student Full Name in payment remarks.`,
      officeHours: '09:00 AM – 04:00 PM (Monday – Saturday)',
      accountsContact: '+91 93985 78584 • accounts@srividyaschools.in',
      receiptPolicy: 'Official digital receipts are issued and downloadable under Payment History & Receipts within 1 working day of verification.',
    };

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      admissionNo: childStudent.admissionNo,
      fee,
      fees: [fee],
      upcomingDueDates: installments,
      paymentInstructions,
      summary: {
        totalAmount: fee.totalAmount || 0,
        paidAmount: fee.paidAmount || 0,
        pendingAmount: fee.dueAmount || 0,
        dueDate: fee.dueDate,
        status: fee.status,
      },
    };
  }

  async getChildReceipts(currentUser, childStudent) {
    const { fee } = await this.getChildFees(currentUser, childStudent);
    const completedReceipts = (fee && fee.payments ? fee.payments : []).map((p) => ({
      id: p.transactionId || p.receiptNumber,
      receiptNumber: p.receiptNumber || 'REC-2026-001',
      transactionId: p.transactionId,
      transactionReference: p.transactionId || 'TXN-VERIFIED',
      amount: p.amount,
      amountPaid: p.amount,
      date: p.date,
      paymentDate: p.date ? new Date(p.date).toISOString().slice(0, 10) : '',
      paymentMethod: p.method || 'UPI / NetBanking',
      status: 'SUCCESS',
      receiptAvailable: true,
      studentName: childStudent.fullName,
      admissionNo: childStudent.admissionNo,
      classSection: `${childStudent.class}-${childStudent.section}`,
      academicYear: fee.academicYear || '2026-2027',
      verifiedBy: p.verifiedBy || 'Finance Office',
      downloadReceiptUrl: `/api/v1/parents/children/${childStudent._id}/receipts/${p.transactionId}/download`,
    }));

    const dbGatewayPayments = isDbReady()
      ? await Payment.find({ student: childStudent._id })
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

    const seenRefs = new Set(completedReceipts.map((r) => r.transactionId).filter(Boolean));
    const gatewayTxns = dbGatewayPayments
      .filter((pm) => !(pm.status === 'SUCCESS' && pm.paymentId && seenRefs.has(pm.paymentId)))
      .map((pm) => {
        const normStatus = pm.status === 'CREATED' ? 'PENDING' : pm.status || 'PENDING';
        return {
          id: pm._id,
          receiptNumber: pm.receiptNumber || null,
          transactionId: pm.paymentId || pm.orderId,
          transactionReference: pm.paymentId || pm.orderId,
          orderId: pm.orderId,
          amount: pm.amount,
          amountPaid: normStatus === 'SUCCESS' ? pm.amount : 0,
          attemptedAmount: pm.amount,
          date: pm.verifiedAt || pm.createdAt,
          paymentDate: (pm.verifiedAt || pm.createdAt)
            ? new Date(pm.verifiedAt || pm.createdAt).toISOString().slice(0, 10)
            : '',
          paymentMethod: pm.paymentMethod || 'UPI',
          status: normStatus,
          failureReason:
            pm.failureReason ||
            (normStatus === 'PENDING'
              ? 'Awaiting server-side payment gateway confirmation'
              : normStatus === 'FAILED'
              ? 'Transaction declined by payment gateway; no receipt issued'
              : ''),
          receiptAvailable: normStatus === 'SUCCESS' && Boolean(pm.receiptNumber),
          studentName: childStudent.fullName,
          admissionNo: childStudent.admissionNo,
          classSection: `${childStudent.class}-${childStudent.section}`,
          academicYear: pm.academicYear || fee.academicYear || '2026-2027',
          verifiedBy: normStatus === 'SUCCESS' ? 'Server Gateway Confirmation' : 'Gateway Verification Pending',
        };
      });

    const fallbackPendingFailed = !isDbReady()
      ? [
          {
            id: 'txn-pending-demo',
            receiptNumber: null,
            transactionId: 'ORD_SV_20261222_8102',
            transactionReference: 'ORD_SV_20261222_8102',
            amount: 6000,
            amountPaid: 0,
            attemptedAmount: 6000,
            date: '2026-12-22',
            paymentDate: '2026-12-22',
            paymentMethod: 'UPI',
            status: 'PENDING',
            failureReason: 'Awaiting server-side gateway confirmation before receipt generation.',
            receiptAvailable: false,
            studentName: childStudent.fullName,
            admissionNo: childStudent.admissionNo,
            classSection: `${childStudent.class}-${childStudent.section}`,
            academicYear: fee.academicYear || '2026-2027',
            verifiedBy: 'Gateway Verification Pending',
          },
          {
            id: 'txn-failed-demo',
            receiptNumber: null,
            transactionId: 'ORD_SV_20261005_4419',
            transactionReference: 'ORD_SV_20261005_4419',
            amount: 6000,
            amountPaid: 0,
            attemptedAmount: 6000,
            date: '2026-10-05',
            paymentDate: '2026-10-05',
            paymentMethod: 'NETBANKING',
            status: 'FAILED',
            failureReason: 'Bank authorization timed out; no fee balance was settled.',
            receiptAvailable: false,
            studentName: childStudent.fullName,
            admissionNo: childStudent.admissionNo,
            classSection: `${childStudent.class}-${childStudent.section}`,
            academicYear: fee.academicYear || '2026-2027',
            verifiedBy: 'Rejected / Unverified',
          },
        ]
      : [];

    const transactions = [...gatewayTxns, ...completedReceipts, ...fallbackPendingFailed].sort(
      (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
    );

    const onlineGatewayConfigured = Boolean(
      process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && isDbReady()
    );

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      admissionNo: childStudent.admissionNo,
      totalReceipts: completedReceipts.length,
      receipts: completedReceipts,
      transactions,
      onlinePayment: {
        enabled: onlineGatewayConfigured,
        provider: 'Razorpay Enterprise Payment Gateway',
        verificationPolicy:
          'Payment status updates and official receipts are generated strictly after server-side confirmation via /api/v1/payments/verify.',
      },
    };
  }

  async getChildNotices(currentUser, childStudent) {
    let notices = isDbReady()
      ? await Notification.find({
          $or: [
            { recipientRole: 'PARENT' },
            { recipientRole: 'ALL' },
            { recipientUser: currentUser._id },
          ],
        })
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

    const inferNoticeCategory = (n) => {
      if (n.category) return n.category;
      const text = `${n.type || ''} ${n.title || ''} ${n.message || ''}`.toLowerCase();
      if (/emergency|urgent|weather|cyclone|evacuat|alert/i.test(text) || n.type === 'ALERT') return 'Emergency';
      if (/fee|tuition|installment|receipt|dues/i.test(text)) return 'Fees';
      if (/exam|datesheet|hall ticket|assessment|report card/i.test(text)) return 'Examinations';
      if (/holiday|vacation|pongal|sankranti|closed/i.test(text)) return 'Holidays';
      if (/ptm|parent-teacher|parent meeting/i.test(text)) return 'PTM';
      if (/academic|attendance|syllabus|homework|curriculum|lab|instruction/i.test(text)) return 'Academic Instructions';
      return 'General';
    };

    if (notices.length === 0 && !isDbReady()) {
      notices = [
        {
          _id: 'not-par-emergency',
          title: 'Campus Safety & Rainy-Day Gate Dispersal Protocol',
          category: 'Emergency',
          isRead: false,
          publishedDate: '2026-12-23',
          createdAt: '2026-12-23T08:00:00Z',
          message: 'Urgent advisory: During heavy rain alerts, afternoon bus boarding shifts to Covered Assembly Block B and parents using private pick-up should use Gate 2.',
        },
        {
          _id: 'not-par-ptm',
          title: 'Mid-Term Parent-Teacher Meeting (PTM) Announcement',
          category: 'PTM',
          isRead: false,
          publishedDate: '2026-12-20',
          createdAt: '2026-12-20T09:00:00Z',
          message: 'Parents are requested to meet respective Class Teachers between 09:30 AM and 01:00 PM on Saturday to review SA-1 progress cards.',
        },
        {
          _id: 'not-par-fees',
          title: 'Term 3 & Annual Co-Curricular Fee Due Reminder',
          category: 'Fees',
          isRead: false,
          publishedDate: '2026-12-19',
          createdAt: '2026-12-19T11:15:00Z',
          message: 'Term 3 fee installments are due by Jan 15, 2027. Kindly quote your child’s Admission Number for bank/accounts verification.',
        },
        {
          _id: 'not-par-exam',
          title: 'Summative Assessment II (SA-2) Examination Notice',
          category: 'Examinations',
          isRead: true,
          publishedDate: '2026-12-18',
          createdAt: '2026-12-18T10:30:00Z',
          message: 'Examination schedules are published under Examinations & Results. Students must arrive 20 minutes early in full uniform with ID cards.',
        },
        {
          _id: 'not-par-holiday',
          title: 'Winter / Pongal Vacation Holiday Announcement',
          category: 'Holidays',
          isRead: true,
          publishedDate: '2026-12-15',
          createdAt: '2026-12-15T14:00:00Z',
          message: 'School remains closed for Sankranti / Pongal holidays from Jan 12 to Jan 16. Regular classes resume on Jan 17.',
        },
        {
          _id: 'not-par-academic',
          title: 'Daily Attendance & Lab Notebook Academic Instructions',
          category: 'Academic Instructions',
          isRead: true,
          publishedDate: '2026-12-10',
          createdAt: '2026-12-10T08:45:00Z',
          message: 'Morning and afternoon attendance is recorded daily; practical Science lab records must be signed before weekly submission.',
        },
        {
          _id: 'not-par-general',
          title: 'Annual Sports & Literary House Registration Circular',
          category: 'General',
          isRead: true,
          publishedDate: '2026-12-06',
          createdAt: '2026-12-06T12:00:00Z',
          message: 'General circular inviting students across Classes 1–10 to register for inter-house athletics, quiz, and literary events.',
        },
      ];
    }

    const normalizedNotices = notices.map((n) => ({
      ...n,
      category: inferNoticeCategory(n),
      isRead: Boolean(n.isRead),
      publishedDate: n.publishedDate || (n.createdAt ? new Date(n.createdAt).toISOString().slice(0, 10) : ''),
    }));

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      unreadCount: normalizedNotices.filter((n) => !n.isRead).length,
      notices: normalizedNotices,
    };
  }

  async applyChildLeave(currentUser, childStudent, leaveData) {
    const start = new Date(leaveData.startDate);
    const end = new Date(leaveData.endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw ApiError.badRequest('Valid start and end dates are required');
    }
    if (end < start) {
      throw ApiError.badRequest('Leave end date cannot precede start date');
    }

    const diffDays = Math.ceil(Math.abs(end - start) / (1000 * 60 * 60 * 24)) + 1;
    let savedId = `lv-${Date.now()}`;

    if (isDbReady()) {
      const notice = await Notification.create({
        title: `Child Leave Request - ${childStudent.fullName} (${childStudent.class}-${childStudent.section})`,
        message: `Parent ${currentUser.fullName} requested ${diffDays} day(s) leave from ${start.toDateString()} to ${end.toDateString()}. Reason: ${leaveData.reason}`,
        type: 'LEAVE_STATUS',
        recipientRole: 'TEACHER',
        senderUser: currentUser._id,
        metadata: {
          studentId: childStudent._id.toString(),
          admissionNo: childStudent.admissionNo,
          class: childStudent.class,
          section: childStudent.section,
          daysCount: String(diffDays),
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          status: 'SUBMITTED',
        },
      }).catch(() => null);
      if (notice) savedId = notice._id;
    }

    const leaveRecord = {
      id: savedId,
      child: {
        id: childStudent._id,
        fullName: childStudent.fullName,
        classSection: `${childStudent.class}-${childStudent.section}`,
      },
      studentId: childStudent._id.toString(),
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      daysCount: String(diffDays),
      reason: leaveData.reason,
      status: 'SUBMITTED',
      requestedAt: new Date().toISOString(),
    };
    sessionParentState.leaves.unshift(leaveRecord);

    return { leaveApplication: leaveRecord };
  }

  async getChildLeaves(currentUser, childStudent) {
    const dbLeaves = isDbReady()
      ? await Notification.find({
          type: 'LEAVE_STATUS',
          senderUser: currentUser._id,
          'metadata.studentId': childStudent._id.toString(),
        })
          .sort({ createdAt: -1 })
          .catch(() => [])
      : [];

    const leaves =
      dbLeaves.length > 0
        ? dbLeaves.map((n) => ({
            id: n._id,
            title: n.title,
            reason: n.message,
            daysCount: n.metadata?.get('daysCount') || '1',
            startDate: n.metadata?.get('startDate'),
            endDate: n.metadata?.get('endDate'),
            status: n.metadata?.get('status') || 'SUBMITTED',
            requestedAt: n.createdAt,
          }))
        : sessionParentState.leaves.filter((l) => l.studentId === childStudent._id.toString());

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      count: leaves.length,
      leaves,
    };
  }

  async sendMessage(currentUser, childStudent, messageData) {
    const bodyText = messageData.body || messageData.message || '';
    if (!messageData.subject || !bodyText.trim()) {
      throw ApiError.badRequest('Message subject and content are required');
    }

    let resolvedChild = childStudent || null;
    if (!resolvedChild && messageData.studentId) {
      resolvedChild = await this.resolveAuthorizedChild(messageData.studentId, currentUser);
    }

    const rawRecipient = String(messageData.recipient || '').trim();
    const rawChannelName = String(messageData.recipientName || messageData.channel || rawRecipient || '').trim();
    const allowedChannelMap = new Map(
      [
        ...APPROVED_COMMUNICATION_CHANNELS.map((c) => [c.id.toLowerCase(), c]),
        ['class teacher & school office', APPROVED_COMMUNICATION_CHANNELS[0]],
        ['school office & fee desk', APPROVED_COMMUNICATION_CHANNELS[3]],
      ]
    );

    if (isDbReady() && mongoose.Types.ObjectId.isValid(rawRecipient)) {
      const targetUser = await User.findById(rawRecipient).select('fullName role isActive status').lean();
      if (!targetUser || targetUser.isActive === false || targetUser.status === 'INACTIVE' || !AUTHORISED_STAFF_ROLES.has(targetUser.role)) {
        throw ApiError.forbidden(
          'Messaging is restricted to approved school communication channels and authorised school personnel.'
        );
      }

      const message = await Message.create({
        sender: currentUser._id,
        recipient: targetUser._id,
        student: resolvedChild ? resolvedChild._id : null,
        subject: messageData.subject.trim(),
        body: bodyText.trim(),
        isRead: false,
      });

      await Notification.create({
        title: `Parent Enquiry from ${currentUser.fullName}`,
        message: `Re: ${resolvedChild ? resolvedChild.fullName : 'Academic'}: ${messageData.subject}`,
        type: 'PARENT_MESSAGE',
        recipientUser: targetUser._id,
        senderUser: currentUser._id,
      }).catch(() => {});

      return {
        ...message.toObject(),
        category: 'PARENT_ENQUIRY',
        channelLabel: targetUser.role === 'TEACHER' ? 'Class Teacher' : 'School Office',
        sender: { fullName: currentUser.fullName, role: 'PARENT' },
        recipient: { fullName: targetUser.fullName, role: targetUser.role },
        replies: [],
        status: 'SENT_TO_DESK',
        isRead: true,
      };
    }

    const matchedChannel =
      allowedChannelMap.get(rawRecipient.toLowerCase()) ||
      allowedChannelMap.get(rawChannelName.toLowerCase());

    if (!matchedChannel) {
      throw ApiError.forbidden(
        'Messaging is restricted to approved school communication channels and authorised recipients (Class Teacher, Subject Faculty, Principal / Management, Admissions & Office Desk, or Transport Helpdesk).'
      );
    }

    const created = {
      _id: `msg-${Date.now()}`,
      category: 'PARENT_ENQUIRY',
      channelLabel: matchedChannel.label,
      sender: { fullName: currentUser.fullName, role: 'PARENT' },
      recipient: { fullName: matchedChannel.label, role: matchedChannel.role },
      student: resolvedChild
        ? { _id: resolvedChild._id, fullName: resolvedChild.fullName, class: resolvedChild.class, section: resolvedChild.section }
        : null,
      subject: messageData.subject.trim(),
      body: bodyText.trim(),
      createdAt: new Date().toISOString(),
      isRead: true,
      replies: [],
      status: 'SENT_TO_DESK',
    };
    sessionParentState.messages.unshift(created);
    sessionParentState.messageReadOverrides.set(created._id, true);
    return created;
  }

  async getMessages(currentUser) {
    const dbMessages = isDbReady()
      ? await Message.find({
          $or: [{ sender: currentUser._id }, { recipient: currentUser._id }],
        })
          .populate('sender', 'fullName role')
          .populate('recipient', 'fullName role')
          .populate('student', 'fullName admissionNo class section')
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

    const dbAnnouncements = isDbReady()
      ? await Notification.find({
          type: { $in: ['ANNOUNCEMENT', 'CIRCULAR'] },
          recipientRole: { $in: ['PARENT', 'ALL'] },
        })
          .sort({ createdAt: -1 })
          .limit(10)
          .lean()
          .catch(() => [])
      : [];

    const overrideRead = (id, fallbackVal) => {
      const key = String(id);
      if (sessionParentState.messageReadOverrides.has(key)) {
        return sessionParentState.messageReadOverrides.get(key);
      }
      return Boolean(fallbackVal);
    };

    const mappedDbMessages = dbMessages.map((m) => {
      const isParentSender = m.sender?._id?.toString() === currentUser._id.toString() || m.sender?.role === 'PARENT';
      return {
        ...m,
        category: isParentSender ? 'PARENT_ENQUIRY' : 'TEACHER_MESSAGE',
        channelLabel: isParentSender
          ? m.recipient?.fullName || 'Authorised Staff'
          : m.sender?.fullName || 'Class Teacher',
        isRead: overrideRead(m._id, isParentSender ? true : m.isRead),
        replies: Array.isArray(m.replies) ? m.replies : [],
        status: isParentSender ? 'SENT_TO_DESK' : 'VERIFIED_FACULTY',
      };
    });

    const mappedAnnouncements = dbAnnouncements.map((a) => ({
      _id: `ann-${a._id}`,
      category: 'SCHOOL_ANNOUNCEMENT',
      channelLabel: 'School Announcement',
      sender: { fullName: 'Sri Vidya School Administration', role: 'PRINCIPAL' },
      recipient: { fullName: 'All Parents (Verified Circular)', role: 'PARENT' },
      subject: a.title,
      body: a.message,
      createdAt: a.createdAt || new Date().toISOString(),
      isRead: overrideRead(`ann-${a._id}`, a.isRead),
      replies: [],
      status: 'OFFICIAL_ANNOUNCEMENT',
    }));

    const seedCommunicationHistory = [
      {
        _id: 'msg-seed-teacher-1',
        category: 'TEACHER_MESSAGE',
        channelLabel: 'Class Teacher',
        sender: { fullName: 'Ms. Anjali (Class Teacher)', role: 'TEACHER' },
        recipient: { fullName: currentUser.fullName, role: 'PARENT' },
        subject: 'Unit Assessment Progress & Practical Notebook Update',
        body: 'Dear Parent, your ward has demonstrated consistent focus in English & Mathematics practicals this fortnight. Please review the signed SA-1 observation note before Friday.',
        createdAt: '2026-12-22T10:15:00Z',
        isRead: overrideRead('msg-seed-teacher-1', false),
        replies: [],
        status: 'VERIFIED_FACULTY',
      },
      {
        _id: 'msg-seed-announcement-1',
        category: 'SCHOOL_ANNOUNCEMENT',
        channelLabel: 'School Announcement',
        sender: { fullName: 'Principal & Management Office', role: 'PRINCIPAL' },
        recipient: { fullName: 'All Linked Parents', role: 'PARENT' },
        subject: 'Mid-Term Academic Review & Winter Dispersal Schedule',
        body: 'Official School Announcement: Parent-Teacher Meetings will operate in structured 20-minute slots from 09:00 AM to 01:00 PM on Saturday. Campus gates open at 08:45 AM.',
        createdAt: '2026-12-21T08:30:00Z',
        isRead: overrideRead('msg-seed-announcement-1', false),
        replies: [],
        status: 'OFFICIAL_ANNOUNCEMENT',
      },
      {
        _id: 'msg-seed-enquiry-1',
        category: 'PARENT_ENQUIRY',
        channelLabel: 'Subject Faculty',
        sender: { fullName: currentUser.fullName, role: 'PARENT' },
        recipient: { fullName: 'Dr. M. Sreenivasa Rao (Physical Sciences)', role: 'TEACHER' },
        subject: 'Clarification on Physics Practical Lab Record Submission',
        body: 'Kindly confirm whether hand-drawn circuit diagrams for Experiment 4 need to be submitted on Monday or Wednesday during the lab period.',
        createdAt: '2026-12-19T14:10:00Z',
        isRead: overrideRead('msg-seed-enquiry-1', false),
        replies: [
          {
            id: 'rep-seed-1',
            senderName: 'Dr. M. Sreenivasa Rao (Physical Sciences)',
            senderRole: 'Authorised Faculty',
            body: 'Confirmed — Experiment 4 circuit diagrams are due during Wednesday’s practical session along with the signed index sheet.',
            repliedAt: '2026-12-19T16:45:00Z',
          },
        ],
        status: 'REPLIED',
      },
      {
        _id: 'msg-seed-teacher-2',
        category: 'TEACHER_MESSAGE',
        channelLabel: 'Subject Faculty',
        sender: { fullName: 'Sri K. Venkat Rao (Mathematics Faculty)', role: 'TEACHER' },
        recipient: { fullName: currentUser.fullName, role: 'PARENT' },
        subject: 'Trigonometry & Coordinate Geometry Worksheet Practice',
        body: 'Students have been assigned 12 board-pattern revision problems under Study Materials for winter break practice.',
        createdAt: '2026-12-16T11:30:00Z',
        isRead: overrideRead('msg-seed-teacher-2', true),
        replies: [],
        status: 'VERIFIED_FACULTY',
      },
      {
        _id: 'msg-seed-announcement-2',
        category: 'SCHOOL_ANNOUNCEMENT',
        channelLabel: 'Admissions & Office Desk',
        sender: { fullName: 'Sri Vidya Admissions & Office Desk', role: 'OFFICE' },
        recipient: { fullName: currentUser.fullName, role: 'PARENT' },
        subject: 'Term Fee Receipt & Verified Document Download Enabled',
        body: 'Official fee receipts and quarterly report card PDFs are enabled under Payment History & Receipts and Certificates & Documents.',
        createdAt: '2026-12-12T11:10:00Z',
        isRead: overrideRead('msg-seed-announcement-2', true),
        replies: [
          {
            id: 'rep-seed-2',
            senderName: 'Accounts & Office Desk',
            senderRole: 'Authorised School Staff',
            body: 'All verified receipts carry the digital school verification stamp and transaction ID.',
            repliedAt: '2026-12-12T12:00:00Z',
          },
        ],
        status: 'OFFICIAL_ANNOUNCEMENT',
      },
    ];

    const combined = [
      ...sessionParentState.messages.map((m) => ({
        ...m,
        isRead: overrideRead(m._id, m.isRead),
      })),
      ...mappedDbMessages,
      ...mappedAnnouncements,
      ...(mappedDbMessages.length === 0 ? seedCommunicationHistory : []),
    ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    return combined;
  }

  async markMessageRead(currentUser, messageId, isRead = true) {
    const idStr = String(messageId || '').trim();
    if (!idStr) {
      throw ApiError.badRequest('Message ID is required');
    }

    if (isDbReady() && mongoose.Types.ObjectId.isValid(idStr)) {
      await Message.findOneAndUpdate(
        { _id: idStr, $or: [{ sender: currentUser._id }, { recipient: currentUser._id }] },
        { $set: { isRead: Boolean(isRead) } }
      ).catch(() => null);
    }

    sessionParentState.messageReadOverrides.set(idStr, Boolean(isRead));
    sessionParentState.messages.forEach((m) => {
      if (String(m._id) === idStr) m.isRead = Boolean(isRead);
    });

    return { messageId: idStr, isRead: Boolean(isRead) };
  }

  async markAllMessagesRead(currentUser) {
    const all = await this.getMessages(currentUser);
    for (const m of all) {
      sessionParentState.messageReadOverrides.set(String(m._id), true);
    }
    sessionParentState.messages.forEach((m) => {
      m.isRead = true;
    });
    if (isDbReady()) {
      await Message.updateMany(
        { recipient: currentUser._id, isRead: false },
        { $set: { isRead: true } }
      ).catch(() => null);
    }
    return { updatedCount: all.length };
  }

  async getNotifications(currentUser) {
    const notifications = isDbReady()
      ? await Notification.find({
          $or: [
            { recipientUser: currentUser._id },
            { recipientRole: 'PARENT' },
            { recipientRole: 'ALL' },
          ],
        })
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { notifications, unreadCount };
  }

  async getChildProfile(currentUser, childStudent) {
    const classTeacher = isDbReady()
      ? await Teacher.findOne({
          assignedClasses: {
            $elemMatch: {
              class: childStudent.class,
              section: childStudent.section,
              isClassTeacher: true,
            },
          },
        })
          .select('fullName email phone specialization')
          .catch(() => null)
      : null;

    return {
      child: {
        id: childStudent._id,
        admissionNo: childStudent.admissionNo,
        fullName: childStudent.fullName,
        photoUrl: childStudent.photoUrl || childStudent.avatar || null,
        gender: childStudent.gender || 'Student',
        class: childStudent.class,
        section: childStudent.section,
        rollNo: childStudent.rollNo,
        dob: childStudent.dob,
        bloodGroup: childStudent.bloodGroup || 'O+',
        academicYear: childStudent.academicYear || '2026-2027',
        status: childStudent.status || 'ACTIVE',
        address: childStudent.address || 'Chinnamushidiwada, Pendurthi – 531173, Visakhapatnam',
        attendancePercentage: childStudent.attendancePercentage,
        gpa: childStudent.gpa,
        feeStatus: childStudent.feeStatus,
        guardianDetails: childStudent.guardianDetails || {
          name: currentUser.fullName,
          relation: 'Parent / Guardian',
          phone: currentUser.phone || '+91 93985 78584',
          isVerified: true,
        },
        emergencyContact: childStudent.emergencyContact,
      },
      classTeacher: classTeacher || {
        fullName: 'Ms. Anjali',
        phone: '+91 98480 02001',
        specialization: 'Class In-charge & High School Faculty',
      },
    };
  }

  async getChildAcademicProgress(currentUser, childStudent) {
    const { publishedRecords, pendingPublicationCount } = await this.fetchPublishedAcademicRecords(childStudent);
    const latestPublished = publishedRecords[0] || null;
    const latestSubjects = Array.isArray(latestPublished?.subjects) ? latestPublished.subjects : [];

    const chronological = [...publishedRecords].reverse();
    const examComparison = chronological.map((r, idx) => {
      const pctVal = parseFloat(String(r.overallPercentage || '').replace('%', ''));
      const prevPctVal = idx > 0 ? parseFloat(String(chronological[idx - 1].overallPercentage || '').replace('%', '')) : NaN;
      const delta = !Number.isNaN(pctVal) && !Number.isNaN(prevPctVal) ? Math.round((pctVal - prevPctVal) * 10) / 10 : null;
      return {
        id: r.id || r._id,
        term: r.term || r.examName,
        academicYear: r.academicYear,
        publishedDate: r.publishedDate || '',
        percentage: Number.isNaN(pctVal) ? null : pctVal,
        overallPercentage: r.overallPercentage || '',
        grade: r.grade || '',
        gpa: r.gpa ?? null,
        deltaFromPrevious: delta,
      };
    });

    const lowestSubjectNames = [...latestSubjects]
      .sort((a, b) => ((Number(a.score) || 0) / (Number(a.maxScore) || 100)) - ((Number(b.score) || 0) / (Number(b.maxScore) || 100)))
      .filter((s) => ((Number(s.score) || 0) / (Number(s.maxScore) || 100)) * 100 < 85)
      .slice(0, 2)
      .map((s) => `${s.subject} (${s.score}/${s.maxScore || 100})`);

    const progressSummary = {
      hasPublishedRecords: publishedRecords.length > 0,
      overallGPA: latestPublished?.gpa ?? (publishedRecords.length > 0 ? childStudent.gpa : null),
      overallPercentage: latestPublished?.overallPercentage || '',
      rankInClass: latestPublished?.rankInClass || (publishedRecords.length > 0 ? `Roll #${childStudent.rollNo || '1001'}` : 'Awaiting Publication'),
      performanceTrend:
        examComparison.length >= 2 && examComparison[examComparison.length - 1].deltaFromPrevious !== null
          ? `${examComparison[examComparison.length - 1].deltaFromPrevious >= 0 ? 'Improved' : 'Shifted'} by ${examComparison[examComparison.length - 1].deltaFromPrevious >= 0 ? '+' : ''}${examComparison[examComparison.length - 1].deltaFromPrevious}% vs previous published assessment`
          : publishedRecords.length > 0
          ? 'Based on verified published examination record'
          : 'No examinations published yet',
      teacherRemarks: latestPublished?.teacherRemarks || '',
      strengths: latestPublished?.strengths || '',
      areasForImprovement:
        latestPublished?.areasForImprovement ||
        (lowestSubjectNames.length > 0 ? `Focused revision recommended in: ${lowestSubjectNames.join(', ')}` : ''),
      subjectBreakdown: latestSubjects,
      examComparison,
    };

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      classSection: `${childStudent.class}-${childStudent.section}`,
      publishedOnly: true,
      pendingPublicationCount,
      progressSummary,
      records: publishedRecords,
    };
  }

  async getAppointments(currentUser) {
    const dbEvents = isDbReady()
      ? await SchoolEvent.find({
          $or: [
            { title: /ptm|parent-teacher|parent teacher/i },
            { category: /ptm|parent/i },
          ],
          status: { $ne: 'COMPLETED' },
        })
          .sort({ startDate: 1 })
          .lean()
          .catch(() => [])
      : [];

    const upcomingPtms =
      dbEvents.length > 0
        ? dbEvents.map((ev) => ({
            id: `ptm-ev-${ev._id}`,
            title: ev.title,
            date: ev.startDate ? new Date(ev.startDate).toISOString().slice(0, 10) : '',
            timeWindow: [ev.startTime, ev.endTime].filter(Boolean).join(' - ') || '09:00 AM - 01:00 PM',
            venue: ev.venue || 'Respective Classrooms & Auditorium',
            classesCovered: ev.targetAudience || 'Nursery to Class 10',
            description: ev.description || 'Scheduled Parent-Teacher academic progress review.',
            status: 'SCHEDULED',
          }))
        : [
            {
              id: 'ptm-sched-1',
              title: 'Mid-Term Parent-Teacher Meeting (SA-1 Review)',
              date: '2026-12-28',
              timeWindow: '09:00 AM - 01:00 PM',
              venue: 'Respective Classrooms & Assembly Hall',
              classesCovered: 'Nursery to Class 10',
              description: 'Review Quarterly / SA-1 assessment performance, attendance progress, and term goals with the Class Teacher.',
              status: 'SCHEDULED',
            },
            {
              id: 'ptm-sched-2',
              title: 'Pre-Final Academic & Board Readiness PTM',
              date: '2027-01-23',
              timeWindow: '09:30 AM - 01:30 PM',
              venue: 'Campus Academic Block',
              classesCovered: 'Classes 1 to 10 (Special Focus: Classes 9–10)',
              description: 'Individual parent consultation on syllabus completion, revision mock papers, and practical notebooks.',
              status: 'UPCOMING',
            },
            {
              id: 'ptm-sched-3',
              title: 'Annual Progress & Promotion Readiness PTM',
              date: '2027-02-20',
              timeWindow: '09:30 AM - 12:30 PM',
              venue: 'Main Campus Classrooms',
              classesCovered: 'Nursery to Class 10',
              description: 'Pre-annual examination readiness review and parent guidance session.',
              status: 'UPCOMING',
            },
          ];

    const dbAppointments = isDbReady()
      ? await Appointment.find({
          $or: [{ createdBy: currentUser._id }, ...(currentUser.phone ? [{ parentPhone: currentUser.phone }] : [])],
        })
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

    const mappedDbAppointments = dbAppointments.map((ap) => ({
      id: ap.appointmentId || ap._id,
      parentName: ap.parentName,
      studentName: ap.studentName || '',
      admissionNo: ap.admissionNo || '',
      hostRole: ap.hostRole || (/vice principal/i.test(ap.facultyName) ? 'Vice Principal' : /principal/i.test(ap.facultyName) ? 'Principal' : 'Class Teacher'),
      facultyName: ap.facultyName,
      date: ap.date ? new Date(ap.date).toISOString().slice(0, 10) : '',
      time: ap.time,
      status: ap.status || 'PENDING_APPROVAL',
      agenda: ap.agenda,
      purpose: ap.agenda,
      decisionNote: ap.decisionNote || '',
      meetingMode: ap.hostRole === 'Principal' ? 'Principal Chamber' : ap.hostRole === 'Vice Principal' ? 'Vice Principal Office' : 'In-Person (Class Teacher Desk)',
      bookedAt: ap.createdAt,
    }));

    const baseAppointments = [
      {
        id: 'apt-01',
        parentName: currentUser.fullName,
        hostRole: 'Class Teacher',
        facultyName: 'Ms. Anjali (Class Teacher)',
        date: '2026-12-28',
        time: '10:00 AM',
        status: 'APPROVED',
        agenda: 'Half-Yearly Examination Preparation & Study Plan',
        purpose: 'Half-Yearly Examination Preparation & Study Plan',
        meetingMode: 'In-Person (Classroom Wing A)',
        decisionNote: 'Approved by Class Teacher. Please bring your ward’s signed Unit Assessment diary.',
        notifiedAt: '2026-12-23T10:15:00Z',
      },
      {
        id: 'apt-02',
        parentName: currentUser.fullName,
        hostRole: 'Principal',
        facultyName: 'Smt. Gorle Varalakshmi (Principal)',
        date: '2027-01-05',
        time: '11:30 AM',
        status: 'PENDING_APPROVAL',
        agenda: 'Academic Scholarship and Olympiad Mentorship Review',
        purpose: 'Academic Scholarship and Olympiad Mentorship Review',
        meetingMode: 'Principal Chamber',
        decisionNote: 'Under review by Principal’s Office. Slot confirmation will appear here once approved.',
        notifiedAt: '2026-12-23T14:20:00Z',
      },
      {
        id: 'apt-03',
        parentName: currentUser.fullName,
        hostRole: 'Vice Principal',
        facultyName: 'Sri Navva Anand (Vice Principal)',
        date: '2026-12-21',
        time: '03:30 PM',
        status: 'REJECTED',
        agenda: 'Mathematics Olympiad Extra Coaching Request',
        purpose: 'Mathematics Olympiad Extra Coaching Request',
        meetingMode: 'Vice Principal Office',
        decisionNote: 'Requested slot declined due to invigilation duty; please re-book for 11:30 AM on the next working day.',
        notifiedAt: '2026-12-20T16:00:00Z',
      },
    ];

    const appointments = [
      ...sessionParentState.appointments,
      ...mappedDbAppointments,
      ...(mappedDbAppointments.length === 0 ? baseAppointments : []),
    ];

    const dbDecisionNotis = isDbReady()
      ? await Notification.find({
          $or: [{ recipientUser: currentUser._id }, { recipientRole: 'PARENT' }],
          title: /appointment|ptm|meeting/i,
        })
          .sort({ createdAt: -1 })
          .limit(10)
          .lean()
          .catch(() => [])
      : [];

    const notificationsFromAppointments = appointments
      .filter((ap) => ['APPROVED', 'CONFIRMED', 'REJECTED', 'RESCHEDULED'].includes(String(ap.status || '').toUpperCase()))
      .map((ap) => {
        const st = String(ap.status || '').toUpperCase();
        const isRejected = st === 'REJECTED';
        return {
          id: `apt-not-${ap.id}`,
          appointmentId: ap.id,
          decision: isRejected ? 'REJECTED' : 'APPROVED',
          title: isRejected
            ? `Appointment Request Declined — ${ap.facultyName}`
            : `Appointment Approved — ${ap.facultyName}`,
          message:
            ap.decisionNote ||
            (isRejected
              ? `Your meeting request for ${ap.date} at ${ap.time} could not be accommodated. Please select another slot.`
              : `Confirmed for ${ap.date} at ${ap.time} (${ap.meetingMode || 'Campus Desk'}).`),
          date: ap.date,
          time: ap.time,
          hostRole: ap.hostRole || 'Class Teacher',
          notifiedAt: ap.notifiedAt || ap.bookedAt || new Date().toISOString(),
          isRead: isRejected ? false : true,
        };
      });

    const mappedDbNotis = dbDecisionNotis.map((n) => ({
      id: `db-apt-not-${n._id}`,
      decision: /reject|declin|cancel/i.test(`${n.title} ${n.message}`) ? 'REJECTED' : /approv|confirm/i.test(`${n.title} ${n.message}`) ? 'APPROVED' : 'UPDATE',
      title: n.title,
      message: n.message,
      notifiedAt: n.createdAt,
      isRead: Boolean(n.isRead),
    }));

    const notifications = [...mappedDbNotis, ...notificationsFromAppointments];

    return {
      count: appointments.length,
      appointments,
      upcomingPtms,
      notifications,
    };
  }

  async bookAppointment(currentUser, appointmentData) {
    const dateVal = appointmentData.date || appointmentData.preferredDate;
    const agendaVal = appointmentData.agenda || appointmentData.purpose;

    if (!dateVal || !agendaVal) {
      throw ApiError.badRequest('Appointment booking requires preferred date and meeting purpose');
    }

    let resolvedChild = null;
    if (appointmentData.studentId) {
      resolvedChild = await this.resolveAuthorizedChild(appointmentData.studentId, currentUser);
    }

    const rawHost = String(appointmentData.hostRole || appointmentData.facultyName || 'Class Teacher').trim();
    let hostRole = 'Class Teacher';
    let facultyName = appointmentData.facultyName || 'Class Teacher';
    let meetingMode = 'In-Person (Class Teacher Desk)';
    let recipientRole = 'TEACHER';

    if (/vice\s*principal|navva\s*anand/i.test(rawHost)) {
      hostRole = 'Vice Principal';
      facultyName = /navva/i.test(rawHost) ? 'Sri Navva Anand (Vice Principal)' : rawHost.includes('Vice Principal') ? rawHost : 'Sri Navva Anand (Vice Principal)';
      meetingMode = 'Vice Principal Office';
      recipientRole = 'VICE_PRINCIPAL';
    } else if (/principal|varalakshmi/i.test(rawHost)) {
      hostRole = 'Principal';
      facultyName = /varalakshmi/i.test(rawHost) ? 'Smt. Gorle Varalakshmi (Principal)' : rawHost.includes('Principal') ? rawHost : 'Smt. Gorle Varalakshmi (Principal)';
      meetingMode = 'Principal Chamber';
      recipientRole = 'PRINCIPAL';
    } else if (/admission|office/i.test(rawHost)) {
      hostRole = 'Admissions & Office';
      facultyName = 'Admissions & Office Desk';
      meetingMode = 'School Office Desk';
      recipientRole = 'OFFICE';
    } else {
      hostRole = 'Class Teacher';
      facultyName = appointmentData.facultyName && appointmentData.facultyName !== 'Class Teacher'
        ? appointmentData.facultyName
        : 'Class Teacher (Ms. Anjali)';
    }

    const preferredTime = appointmentData.time || appointmentData.preferredTime || '10:00 AM';

    let createdDb = null;
    if (isDbReady()) {
      createdDb = await Appointment.create({
        parentName: currentUser.fullName,
        parentPhone: currentUser.phone || '',
        studentName: resolvedChild?.fullName || '',
        admissionNo: resolvedChild?.admissionNo || '',
        facultyName,
        hostRole,
        date: new Date(dateVal),
        time: preferredTime,
        agenda: agendaVal.trim(),
        notes: (appointmentData.notes || '').trim(),
        status: 'PENDING_APPROVAL',
        createdBy: currentUser._id,
      }).catch(() => null);

      await Notification.create({
        title: `Parent Meeting Request (${hostRole}) from ${currentUser.fullName}`,
        message: `Preferred Date: ${dateVal} at ${preferredTime} | Host: ${facultyName} | Purpose: ${agendaVal.trim()}`,
        type: 'PARENT_MESSAGE',
        recipientRole,
        senderUser: currentUser._id,
      }).catch(() => {});
    }

    const appointment = {
      id: createdDb?.appointmentId || 'apt-' + Math.floor(1000 + Math.random() * 9000),
      parentName: currentUser.fullName,
      parentPhone: currentUser.phone || '',
      studentName: resolvedChild?.fullName || '',
      admissionNo: resolvedChild?.admissionNo || '',
      facultyId: appointmentData.facultyId || null,
      hostRole,
      facultyName,
      date: dateVal,
      time: preferredTime,
      agenda: agendaVal.trim(),
      purpose: agendaVal.trim(),
      notes: (appointmentData.notes || '').trim(),
      meetingMode,
      status: 'PENDING_APPROVAL',
      decisionNote: `Request submitted to ${hostRole} desk. You will receive an approval or rejection notification once reviewed.`,
      bookedAt: new Date().toISOString(),
    };
    if (!createdDb) {
      sessionParentState.appointments.unshift(appointment);
    }

    return {
      appointment,
      message: 'Parent-teacher meeting / campus appointment request submitted for approval.',
    };
  }

  async getEvents() {
    const dbEvents = isDbReady()
      ? await SchoolEvent.find({})
          .sort({ startDate: 1 })
          .lean()
          .catch(() => [])
      : [];

    const normalizeCategory = (rawCat, title = '', audience = '') => {
      const text = `${rawCat || ''} ${title} ${audience}`.toLowerCase();
      if (/parent|ptm|family|open house/i.test(text) && !/cultural|sport/i.test(String(rawCat || '').toLowerCase())) {
        return 'Parent Participation';
      }
      if (/cultural|festival|arts|music|dance|sankranti|children/i.test(text)) return 'Cultural Celebrations';
      if (/sport|athletic|track|games|tournament|kho/i.test(text)) return 'Sports Activities';
      if (/annual day|independence|function|republic|ceremony|exhibition|convocation/i.test(text)) return 'School Functions';
      return rawCat || 'School Functions';
    };

    if (dbEvents.length > 0) {
      const mapped = dbEvents.map((ev) => {
        const cat = normalizeCategory(ev.category, ev.title, ev.targetAudience);
        const isParentPart =
          /parent|family|ptm/i.test(`${ev.category || ''} ${ev.title || ''} ${ev.targetAudience || ''}`) ||
          cat === 'Parent Participation';
        return {
          id: ev._id,
          title: ev.title,
          date: ev.startDate ? new Date(ev.startDate).toISOString().slice(0, 10) : '',
          time: [ev.startTime, ev.endTime].filter(Boolean).join(' - ') || 'Campus Hours',
          venue: ev.venue || 'Main Campus Auditorium',
          category: cat,
          parentParticipation: isParentPart,
          status: ev.status || 'UPCOMING',
          description: ev.description || '',
          pastSummary:
            ev.status === 'COMPLETED'
              ? ev.description || 'Completed successfully with active student and parent participation.'
              : '',
        };
      });
      return { count: mapped.length, events: mapped };
    }

    const events = [
      {
        id: 'evt-ptm-01',
        title: 'Mid-Term Parent-Teacher Meeting & Curriculum Dialogue',
        date: '2026-12-28',
        time: '09:00 AM - 01:00 PM',
        venue: 'Main School Auditorium & Classrooms',
        category: 'Parent Participation',
        parentParticipation: true,
        status: 'UPCOMING',
        mandatory: true,
        description: 'Parents meet Class Teachers and subject faculty to review SA-1 progress cards and study goals.',
      },
      {
        id: 'evt-cul-02',
        title: 'Sankranti Folk Arts & Cultural Celebrations',
        date: '2027-01-10',
        time: '01:30 PM - 04:30 PM',
        venue: 'Open Air Assembly Stage',
        category: 'Cultural Celebrations',
        parentParticipation: true,
        status: 'UPCOMING',
        mandatory: false,
        description: 'Traditional music, classical dance performances, rangoli showcase, and festive student enactments. Parents warmly invited.',
      },
      {
        id: 'evt-func-03',
        title: 'Campus STEM Exhibition & Annual Science Function',
        date: '2027-01-24',
        time: '10:00 AM - 03:30 PM',
        venue: 'Science & STEM Lab Block',
        category: 'School Functions',
        parentParticipation: true,
        status: 'UPCOMING',
        mandatory: false,
        description: 'Parent participation showcase featuring working physics, robotics, and environmental science projects presented by students.',
      },
      {
        id: 'evt-sprt-04',
        title: 'Annual Athletic Meet & Inter-House Sports Day',
        date: '2027-02-06',
        time: '08:30 AM - 04:30 PM',
        venue: 'Sri Vidya Sports Arena',
        category: 'Sports Activities',
        parentParticipation: true,
        status: 'UPCOMING',
        mandatory: false,
        description: 'Track & field finals, relay races, march-past parade, and parent-teacher friendly relay with medal ceremony.',
      },
      {
        id: 'evt-past-05',
        title: 'Children’s Day Cultural & Literary Celebration',
        date: '2026-11-14',
        time: '02:00 PM - 05:00 PM',
        venue: 'Open Air Assembly Stage',
        category: 'Cultural Celebrations',
        parentParticipation: false,
        status: 'COMPLETED',
        description: 'Special Children’s Day programme celebrating creativity across Primary, Middle, and High School sections.',
        pastSummary: 'Over 420 students participated across elocution, drama skits, and folk dance ensembles. Merit certificates were awarded in Telugu, Hindi, and English oratory.',
      },
      {
        id: 'evt-past-06',
        title: 'Independence Day Flag Hoisting & Annual Felicitation Function',
        date: '2026-08-15',
        time: '08:00 AM - 10:30 AM',
        venue: 'Central Parade Ground',
        category: 'School Functions',
        parentParticipation: true,
        status: 'COMPLETED',
        description: 'Morning ceremonial parade, patriotic choir, and scholarship felicitation attended by parents and community guests.',
        pastSummary: 'Concluded with house parade salute, Principal address on "Vidyathe Vijayam", and felicitation of Class 10 academic toppers with families in attendance.',
      },
    ];

    return { count: events.length, events };
  }

  async getChildDocuments(currentUser, childStudent) {
    const dbDocs = isDbReady()
      ? await StudentDocument.find({ student: childStudent._id })
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

    const mappedDbDocs = dbDocs.map((d) => {
      const isApproved = d.status === 'Verified' || d.status === 'Issued' || d.status === 'APPROVED';
      return {
        id: d._id,
        name: d.title || d.docType,
        type: d.docType || 'DOCUMENT',
        category: d.category || 'School Document',
        certificateNumber: d.docNumber || `SV-DOC-${String(d._id).slice(-6).toUpperCase()}`,
        issuedDate: d.createdAt ? new Date(d.createdAt).toISOString().slice(0, 10) : '',
        issuedBy: 'Principal & Admissions Office, Sri Vidya EM High School',
        fileSize: d.fileSize || '640 KB',
        status: isApproved ? 'Approved' : d.status || 'Pending Verification',
        isApproved,
        canDownload: isApproved,
        downloadUrl: isApproved ? d.fileUrl || `/api/v1/parent/children/${childStudent._id}/documents/${d._id}` : '',
      };
    });

    const baseDocuments = [
      {
        id: 'doc-01',
        name: 'Official Quarterly Report Card (SA-1)',
        type: 'REPORT_CARD',
        category: 'Academic Document',
        certificateNumber: `SV-RC-${childStudent.admissionNo || 'STU'}`,
        issuedDate: '2026-10-06',
        issuedBy: 'Examination & Academic Office, Sri Vidya EM High School',
        fileSize: '1.4 MB',
        status: 'Approved',
        isApproved: true,
        canDownload: true,
        downloadUrl: `/api/v1/parent/children/${childStudent._id}/documents/report-card-sa1.pdf`,
      },
      {
        id: 'doc-02',
        name: 'Approved Study & Conduct Certificate',
        type: 'STUDY_CERTIFICATE',
        category: 'Approved Certificate',
        certificateNumber: `SV-SC-2026-${childStudent.rollNo || '1001'}`,
        issuedDate: '2026-06-15',
        issuedBy: 'Principal Smt. Gorle Varalakshmi, Sri Vidya EM High School',
        fileSize: '850 KB',
        status: 'Approved',
        isApproved: true,
        canDownload: true,
        downloadUrl: `/api/v1/parent/children/${childStudent._id}/documents/study-certificate.pdf`,
      },
      {
        id: 'doc-03',
        name: 'Student Identity Card Verification Docket',
        type: 'ID_CARD',
        category: 'School Document',
        certificateNumber: `SV-ID-${childStudent.admissionNo || 'STU'}`,
        issuedDate: '2026-06-10',
        issuedBy: 'School Administration Office',
        fileSize: '420 KB',
        status: 'Approved',
        isApproved: true,
        canDownload: true,
        downloadUrl: `/api/v1/parent/children/${childStudent._id}/documents/student-id-card.pdf`,
      },
    ];

    const documents = mappedDbDocs.length > 0 ? [...mappedDbDocs, ...baseDocuments] : baseDocuments;

    const [dbCertReqs, dbCertRecords] = isDbReady()
      ? await Promise.all([
          Notification.find({
            type: 'GENERAL',
            senderUser: currentUser._id,
            'metadata.kind': 'CERTIFICATE_REQUEST',
            'metadata.studentId': childStudent._id.toString(),
          })
            .sort({ createdAt: -1 })
            .lean()
            .catch(() => []),
          CertificateRecord.find({ student: childStudent._id })
            .sort({ createdAt: -1 })
            .lean()
            .catch(() => []),
        ])
      : [[], []];

    const certTypeLabel = (code) => {
      switch (String(code || '').toUpperCase()) {
        case 'BONAFIDE':
          return 'Bonafide Certificate';
        case 'STUDY':
          return 'Study Certificate';
        case 'TRANSFER':
          return 'Transfer Certificate';
        case 'MERIT':
          return 'Merit Certificate';
        case 'CONDUCT':
          return 'Conduct Certificate';
        default:
          return code || 'School Certificate';
      }
    };

    const mappedCertRecords = dbCertRecords.map((rec) => {
      const isIssuedOrApproved = rec.status === 'ISSUED' || rec.status === 'APPROVED';
      return {
        id: rec.requestId || String(rec._id),
        studentId: childStudent._id.toString(),
        certificateType: certTypeLabel(rec.certificateType),
        purpose: rec.purpose || rec.meritTitle || 'Official School Certificate',
        deliveryMode: 'Digital PDF & Signed Office Copy',
        requestedDate: rec.createdAt ? new Date(rec.createdAt).toISOString().slice(0, 10) : '',
        status: rec.status,
        isApproved: isIssuedOrApproved,
        canDownload: isIssuedOrApproved,
        approvalAuthority: rec.issuedByName || rec.approvedByName || 'Principal & School Administration Office',
        adminRemarks: rec.remarks || (rec.status === 'ISSUED' ? 'Officially issued and digitally verified.' : 'Pending authorised school administration review.'),
        certificateNumber: isIssuedOrApproved ? rec.certificateNumber || rec.requestId : '',
      };
    });

    const seenCertIds = new Set(mappedCertRecords.map((r) => String(r.id).toUpperCase()));

    const mappedCertDocs = mappedCertRecords
      .filter((r) => r.isApproved)
      .map((r) => ({
        id: r.id,
        name: r.certificateType,
        type: String(r.certificateType || 'CERTIFICATE').toUpperCase().replace(/\s+/g, '_'),
        category: 'Issued School Certificate',
        certificateNumber: r.certificateNumber,
        issuedDate: r.requestedDate,
        issuedBy: r.approvalAuthority,
        fileSize: 'Official Record',
        status: r.status,
        isApproved: true,
        canDownload: true,
        downloadUrl: '',
      }));

    const mappedDbReqs = [
      ...mappedCertRecords,
      ...dbCertReqs
        .filter((n) => {
          const meta = n.metadata || {};
          const rid = typeof meta.get === 'function' ? meta.get('requestId') : meta.requestId;
          return !rid || !seenCertIds.has(String(rid).toUpperCase());
        })
        .map((n) => {
          const meta = n.metadata || {};
          const getM = (k) => (typeof meta.get === 'function' ? meta.get(k) : meta[k]);
          const st = getM('status') || 'PENDING_ADMIN_APPROVAL';
          return {
            id: getM('requestId') || String(n._id),
            certificateType: getM('certificateType') || 'Bonafide Certificate',
            purpose: getM('purpose') || n.message,
            deliveryMode: getM('deliveryMode') || 'Signed Office & Digital Copy',
            requestedDate: n.createdAt ? new Date(n.createdAt).toISOString().slice(0, 10) : '',
            status: st,
            isApproved: st === 'APPROVED' || st === 'ISSUED',
            canDownload: st === 'APPROVED' || st === 'ISSUED',
            approvalAuthority: 'Principal & School Administration Office',
            adminRemarks: getM('adminRemarks') || 'Awaiting authorised school administration review & signature.',
            certificateNumber:
              st === 'APPROVED' || st === 'ISSUED'
                ? getM('certificateNumber') || `SV-CERT-${String(n._id).slice(-5).toUpperCase()}`
                : '',
          };
        }),
    ];

    const finalDocuments = [...mappedCertDocs, ...documents];

    const seedCertificateRequests = [
      {
        id: `CERT-REQ-2026-104`,
        studentId: childStudent._id.toString(),
        certificateType: 'Bonafide Certificate',
        purpose: 'Scholarship & Aadhaar Verification',
        deliveryMode: 'Digital PDF & Signed Copy',
        requestedDate: '2026-12-12',
        status: 'APPROVED',
        isApproved: true,
        canDownload: true,
        approvalAuthority: 'Principal Smt. Gorle Varalakshmi',
        adminRemarks: 'Verified enrollment and attendance records. Approved and digitally issued by School Office.',
        certificateNumber: `SV-BON-2026-${childStudent.rollNo || '1001'}`,
      },
      {
        id: `CERT-REQ-2026-118`,
        studentId: childStudent._id.toString(),
        certificateType: 'Study Certificate',
        purpose: 'Bank Education Account Verification',
        deliveryMode: 'Signed Hard Copy & Digital PDF',
        requestedDate: '2026-12-21',
        status: 'PENDING_ADMIN_APPROVAL',
        isApproved: false,
        canDownload: false,
        approvalAuthority: 'Principal & Admissions Office',
        adminRemarks: 'Submitted to School Administration Desk. Issuance remains subject to official verification.',
        certificateNumber: '',
      },
    ];

    const sessionReqs = sessionParentState.certificateRequests.filter(
      (r) => r.studentId === childStudent._id.toString()
    );

    const certificateRequests =
      mappedDbReqs.length > 0
        ? [...sessionReqs, ...mappedDbReqs]
        : [...sessionReqs, ...seedCertificateRequests];

    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      admissionNo: childStudent.admissionNo,
      documents: finalDocuments,
      certificateRequests,
      requestableCertificates: [
        'Bonafide Certificate',
        'Study Certificate',
        'Transfer Certificate',
      ],
      issuanceControlNotice:
        'Certificate issuance remains strictly under authorised school administration control (Principal & School Office). Unapproved requests cannot be downloaded until verified and signed by administration.',
    };
  }

  async requestChildCertificate(currentUser, childStudent, requestData) {
    const rawType = String(requestData.certificateType || requestData.type || '').trim();
    const purpose = String(requestData.purpose || requestData.reason || '').trim();
    const deliveryMode = String(requestData.deliveryMode || 'Digital PDF & Signed Office Copy').trim();

    const ALLOWED_CERT_TYPES = [
      { match: /bonafide/i, code: 'BONAFIDE', label: 'Bonafide Certificate' },
      { match: /study/i, code: 'STUDY', label: 'Study Certificate' },
      { match: /transfer|\btc\b/i, code: 'TRANSFER', label: 'Transfer Certificate' },
    ];
    const matched = ALLOWED_CERT_TYPES.find((c) => c.match.test(rawType));
    if (!matched) {
      throw ApiError.badRequest(
        'Certificate type must be Bonafide Certificate, Study Certificate, or Transfer Certificate.'
      );
    }
    if (!purpose || purpose.length < 3) {
      throw ApiError.badRequest('Please specify the purpose or reason for the certificate request.');
    }

    const requestId = `CERT-REQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    if (isDbReady()) {
      await Promise.all([
        CertificateRecord.create({
          requestId,
          certificateType: matched.code,
          student: childStudent._id,
          admissionNo: childStudent.admissionNo || '',
          studentName: childStudent.fullName || '',
          class: childStudent.class || '',
          section: childStudent.section || '',
          academicYear: childStudent.academicYear || '2026-2027',
          purpose,
          status: 'PENDING_APPROVAL',
          requestedBy: currentUser._id,
          requestedByName: currentUser.fullName || currentUser.username || 'Parent',
          requestedByRole: currentUser.role || 'PARENT',
          remarks: `Requested by Parent (${currentUser.fullName || 'Guardian'}) • Delivery: ${deliveryMode}`,
          approvalHistory: [
            {
              action: 'REQUESTED',
              actorName: currentUser.fullName || 'Parent',
              actorRole: currentUser.role || 'PARENT',
              remarks: purpose,
              statusAfter: 'PENDING_APPROVAL',
              timestamp: new Date(),
            },
          ],
        }).catch(() => null),
        Notification.create({
          title: `Certificate Request (${matched.label}) - ${childStudent.fullName}`,
          message: `Parent ${currentUser.fullName} requested ${matched.label} for ${childStudent.fullName} (${childStudent.admissionNo}). Purpose: ${purpose}`,
          type: 'GENERAL',
          recipientRole: 'PRINCIPAL',
          senderUser: currentUser._id,
          metadata: {
            kind: 'CERTIFICATE_REQUEST',
            requestId,
            studentId: childStudent._id.toString(),
            certificateType: matched.label,
            purpose,
            deliveryMode,
            status: 'PENDING_APPROVAL',
            adminRemarks: 'Submitted to Certificates & Documents queue for verification and approval.',
          },
        }).catch(() => null),
      ]);
    }

    const certificateRequest = {
      id: requestId,
      studentId: childStudent._id.toString(),
      childName: childStudent.fullName,
      admissionNo: childStudent.admissionNo,
      certificateType: matched.label,
      purpose,
      deliveryMode,
      requestedDate: new Date().toISOString().slice(0, 10),
      status: 'PENDING_ADMIN_APPROVAL',
      isApproved: false,
      canDownload: false,
      approvalAuthority: 'Principal & School Administration Office',
      adminRemarks:
        matched.label === 'Transfer Certificate'
          ? 'Transfer Certificate requires formal fee clearance, library clearance, and Principal approval before issuance.'
          : 'Pending authorised school administration verification before certificate issuance.',
      certificateNumber: '',
    };

    sessionParentState.certificateRequests.unshift(certificateRequest);

    return {
      certificateRequest,
      message: `${matched.label} request (${requestId}) submitted for authorised school administration approval.`,
    };
  }

  async getHelpSupport(currentUser) {
    const categories = [
      'Academic Issues',
      'Attendance Issues',
      'Fee Issues',
      'Transport Issues',
      'Login Issues',
      'General Enquiries',
    ];

    const lookupEmail = (currentUser?.email || 'parents@srividyaschools.in').toLowerCase();
    const dbTickets = isDbReady()
      ? await SupportTicket.find({ 'requester.email': lookupEmail })
          .select('ticketId subject category description supportingFiles status conversation resolutionSummary createdAt')
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

    const mappedDbTickets = dbTickets.map((t) => {
      const responses = (t.conversation || [])
        .filter((c) => c.senderType === 'Support Agent' || c.senderType === 'System')
        .map((c) => ({
          senderName: c.senderName,
          senderRole: c.senderRole || 'Authorised School Staff',
          message: c.message,
          sentAt: c.sentAt ? new Date(c.sentAt).toISOString().slice(0, 10) : '',
        }));
      return {
        ticketId: t.ticketId,
        subject: t.subject,
        category: t.category,
        description: t.description,
        attachments: t.supportingFiles || [],
        supportingFiles: t.supportingFiles || [],
        status: t.status || 'Open',
        submittedAt: t.createdAt ? new Date(t.createdAt).toISOString().slice(0, 10) : '',
        staffResponse:
          responses[0]?.message || t.resolutionSummary || 'Received by Parent Helpdesk. Assigned to school office staff.',
        staffResponses: responses,
      };
    });

    const seedTickets = [
      {
        ticketId: 'PAR-TCK-202641',
        parentName: currentUser?.fullName || 'Parent / Guardian',
        category: 'Fee Issues',
        subject: 'Term 2 Fee Receipt Verification Reference',
        description: 'Requested confirmation of transaction reference SV-2026-88412 for Term 2 tuition installment.',
        attachments: [{ filename: 'Payment_Reference_Slip.pdf', fileSize: '280 KB' }],
        supportingFiles: [{ filename: 'Payment_Reference_Slip.pdf', fileSize: '280 KB' }],
        status: 'Resolved',
        submittedAt: '2026-12-14',
        staffResponse: 'Accounts Office verified receipt #SV-REC-2026-02 and updated Payment History & Receipts.',
        staffResponses: [
          {
            senderName: 'Accounts & Office Desk',
            senderRole: 'Authorised School Staff',
            message: 'Verified and reconciled in the official fee ledger. Digital receipt PDF is active under Payment History & Receipts.',
            sentAt: '2026-12-15',
          },
        ],
      },
      {
        ticketId: 'PAR-TCK-202658',
        parentName: currentUser?.fullName || 'Parent / Guardian',
        category: 'Attendance Issues',
        subject: 'Afternoon Attendance Clarification (Medical Half-Day)',
        description: 'Submitted medical leave note for afternoon session absence on Dec 18; requesting approved status update.',
        attachments: [{ filename: 'Clinic_Leave_Note.jpg', fileSize: '410 KB' }],
        supportingFiles: [{ filename: 'Clinic_Leave_Note.jpg', fileSize: '410 KB' }],
        status: 'In Progress',
        submittedAt: '2026-12-19',
        staffResponse: 'Forwarded to Class Teacher and Attendance Desk for verification against half-day medical leave register.',
        staffResponses: [
          {
            senderName: 'Parent Helpdesk Coordinator',
            senderRole: 'School Administration',
            message: 'Ticket acknowledged and routed to the Class Teacher for verification against the Dec 18 leave slip.',
            sentAt: '2026-12-19',
          },
        ],
      },
    ];

    const seen = new Set(sessionParentState.tickets.map((t) => t.ticketId));
    const tickets = [
      ...sessionParentState.tickets,
      ...mappedDbTickets.filter((t) => !seen.has(t.ticketId)),
      ...(mappedDbTickets.length === 0 ? seedTickets.filter((t) => !seen.has(t.ticketId)) : []),
    ];

    const faqs = [
      {
        question: 'How do I view fee dues and download receipts?',
        answer: 'Open "Fee Overview" for your fee structure and balance, then visit "Payment History & Receipts" to download or print official receipts.',
      },
      {
        question: 'Can I modify my child’s attendance, marks, or admission records directly?',
        answer: 'No. Verified school records are read-only for parent accounts. Submit a formal Correction Request or Support Query for office verification.',
      },
      {
        question: 'How do I switch between multiple enrolled children?',
        answer: 'Use the "Select Enrolled Child" selector above or select any linked card in "My Children" to switch views across all tabs.',
      },
    ];

    return {
      categories,
      faqs,
      tickets,
      supportEmail: 'parents@srividyaschools.in',
      administrativeOffice: '+91 93985 78584',
    };
  }

  async getSettings(currentUser) {
    const key = currentUser._id.toString();
    const saved = sessionParentState.settingsUpdates.get(key) || {};
    const profilePayload = await this.getProfile(currentUser);

    return {
      accountSecurity: {
        email: currentUser.email,
        username: currentUser.username || currentUser.email,
        role: currentUser.role || 'PARENT',
        accessScope: 'Parent Portal Only (Linked Children)',
        lockoutProtection: true,
        rateLimitProtected: true,
        isActive: currentUser.isActive !== false,
      },
      activeSession: {
        status: 'Active Authenticated Session',
        portalRoute: '/parent',
        lastLogin: currentUser.lastLogin || null,
        sessionPolicy: 'Auto-expire on inactivity or explicit logout',
      },
      language: saved.language || 'en',
      notificationPreferences: {
        noticeAlerts: true,
        attendanceAlerts: true,
        feeDueReminders: true,
        ptmUpdates: true,
        transportAlerts: true,
        ...(saved.notificationPreferences || {}),
      },
      permittedContact: {
        phone: profilePayload.parent.phone,
        relation: profilePayload.parent.relation,
        address: profilePayload.parent.address,
      },
    };
  }

  async updateSettings(currentUser, settingsPatch = {}) {
    const key = currentUser._id.toString();
    const prev = sessionParentState.settingsUpdates.get(key) || {};
    const nextLanguage =
      ['en', 'te', 'hi'].includes(settingsPatch.language) ? settingsPatch.language : prev.language || 'en';
    const prevPrefs = {
      noticeAlerts: true,
      attendanceAlerts: true,
      feeDueReminders: true,
      ptmUpdates: true,
      transportAlerts: true,
      ...(prev.notificationPreferences || {}),
    };
    const nextPrefs = { ...prevPrefs };
    if (settingsPatch.notificationPreferences && typeof settingsPatch.notificationPreferences === 'object') {
      for (const k of ['noticeAlerts', 'attendanceAlerts', 'feeDueReminders', 'ptmUpdates', 'transportAlerts']) {
        if (settingsPatch.notificationPreferences[k] !== undefined) {
          nextPrefs[k] = Boolean(settingsPatch.notificationPreferences[k]);
        }
      }
    }

    const updated = {
      language: nextLanguage,
      notificationPreferences: nextPrefs,
    };
    sessionParentState.settingsUpdates.set(key, updated);
    return { settings: updated };
  }

  async submitHelpSupportTicket(currentUser, ticketData) {
    if (!ticketData.description || !String(ticketData.description).trim()) {
      throw ApiError.badRequest('Support request requires an issue description');
    }

    const ALLOWED_CATEGORIES = [
      'Academic Issues',
      'Attendance Issues',
      'Fee Issues',
      'Transport Issues',
      'Login Issues',
      'General Enquiries',
    ];
    const rawCat = String(ticketData.category || 'General Enquiries').trim();
    const matchedCat =
      ALLOWED_CATEGORIES.find((c) => c.toLowerCase() === rawCat.toLowerCase()) || rawCat || 'General Enquiries';
    const subjectText = String(ticketData.subject || `${matchedCat} Request`).trim();
    const descText = String(ticketData.description).trim();

    const rawAttachments = Array.isArray(ticketData.attachments)
      ? ticketData.attachments
      : Array.isArray(ticketData.supportingFiles)
      ? ticketData.supportingFiles
      : [];
    const attachments = rawAttachments.map((f) => ({
      filename: String(f.filename || f.name || 'attachment'),
      fileSize: String(f.fileSize || ''),
      fileUrl: String(f.fileUrl || ''),
      uploadedBy: currentUser.fullName,
    }));

    const ticketId = 'PAR-TCK-' + Math.floor(100000 + Math.random() * 900000);
    const requesterEmail = (currentUser.email || 'parents@srividyaschools.in').toLowerCase();

    if (isDbReady()) {
      await SupportTicket.create({
        ticketId,
        subject: subjectText,
        institution: 'SCH-SRIVIDYA-001',
        requester: {
          name: currentUser.fullName,
          email: requesterEmail,
          role: 'PARENT',
        },
        category: matchedCat,
        description: descText,
        supportingFiles: attachments,
        status: 'Open',
        slaDeadline: new Date(Date.now() + 24 * 60 * 60 * 1000),
      }).catch(() => null);

      await Notification.create({
        title: `Parent Support Ticket ${ticketId} (${matchedCat})`,
        message: `Parent ${currentUser.fullName}: ${subjectText} — ${descText}`,
        type: 'GENERAL',
        recipientRole: 'OFFICE',
        senderUser: currentUser._id,
      }).catch(() => null);
    }

    const ticket = {
      ticketId,
      parentName: currentUser.fullName,
      category: matchedCat,
      subject: subjectText,
      description: descText,
      attachments,
      supportingFiles: attachments,
      attachmentNote: ticketData.attachmentNote || '',
      status: 'Open',
      submittedAt: new Date().toISOString().slice(0, 10),
      staffResponse: 'Received by Parent Helpdesk. Assigned to authorised school staff for review.',
      staffResponses: [],
    };
    sessionParentState.tickets.unshift(ticket);

    return {
      ...ticket,
      message: `Parent helpdesk ticket ${ticketId} logged successfully. School staff will respond within 24 hours.`,
    };
  }

  async submitCorrectionRequest(currentUser, childStudent, requestData) {
    const { module, fieldToCorrect, currentValue, requestedValue, reason, evidenceUrl, recordReference } = requestData;

    if (!module || !fieldToCorrect || !requestedValue || !reason) {
      throw ApiError.badRequest(
        'Correction request requires module (ATTENDANCE, RESULTS, FEES, STUDENT_RECORD), fieldToCorrect, requestedValue, and reason.'
      );
    }

    const year = new Date().getFullYear();
    const requestId = `REQ-CORR-${year}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    let correction = {
      requestId,
      module: module.toUpperCase(),
      student: childStudent._id,
      requesterUser: currentUser._id,
      requesterRole: 'PARENT',
      requesterName: currentUser.fullName,
      recordReference: recordReference || '',
      fieldToCorrect,
      currentValue: currentValue || '',
      requestedValue,
      reason,
      evidenceUrl: evidenceUrl || '',
      status: 'SUBMITTED',
      currentApprovalStage: 'Office & Class Teacher Verification',
      createdAt: new Date().toISOString(),
    };

    if (isDbReady()) {
      const created = await CorrectionRequest.create(correction).catch(() => null);
      if (created) correction = created;

      await Notification.create({
        title: `Pending Correction Request: ${requestId} (${module})`,
        message: `Parent ${currentUser.fullName} requested correction for ${childStudent.fullName} (${childStudent.admissionNo}) on '${fieldToCorrect}'. Reason: ${reason}`,
        type: 'ALERT',
        recipientRole: 'TEACHER',
        senderUser: currentUser._id,
      }).catch(() => {});
    }

    sessionParentState.corrections.unshift(correction);

    return {
      correction,
      message: `Correction request ${correction.requestId} submitted successfully for school review.`,
    };
  }

  async getCorrectionRequests(currentUser, childStudent) {
    const dbReqs = isDbReady()
      ? await CorrectionRequest.find({
          student: childStudent._id,
          requesterUser: currentUser._id,
        })
          .sort({ createdAt: -1 })
          .lean()
          .catch(() => [])
      : [];

    const requests = dbReqs.length > 0 ? dbReqs : sessionParentState.corrections.filter((c) => String(c.student) === String(childStudent._id));
    return {
      childId: childStudent._id,
      childName: childStudent.fullName,
      count: requests.length,
      requests,
    };
  }
}

module.exports = new ParentService();
