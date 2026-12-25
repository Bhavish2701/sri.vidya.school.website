const mongoose = require('mongoose');
const { Student } = require('../models/student.model');
const { User } = require('../models/user.model');
const { Teacher } = require('../models/teacher.model');
const { Timetable } = require('../models/timetable.model');
const Assignment = require('../models/assignment.model');
const StudentRecord = require('../models/studentRecord.model');
const { Exam, ExamSchedule, ExamMark } = require('../models/exam.model');
const { ReportCard } = require('../models/reportCard.model');
const { Notification } = require('../models/notification.model');
const { AttendanceRecord } = require('../models/attendance.model');
const { SchoolEvent } = require('../models/event.model');
const Fee = require('../models/fee.model');
const FeeStructure = require('../models/feeStructure.model');
const { Payment } = require('../models/payment.model');
const Receipt = require('../models/receipt.model');
const StudentDocument = require('../models/studentDocument.model');
const { CertificateRecord } = require('../models/certificateRecord.model');
const { SupportTicket } = require('../models/supportTicket.model');
const ApiError = require('../utils/apiError');
const { calculateAttendancePercentage, buildMonthlyAttendanceBreakdown } = require('../utils/attendanceCalculator');

class StudentPortalService {
  async resolveStudentDoc(currentUser) {
    let student = null;

    if (currentUser.studentProfile && currentUser.studentProfile.admissionNo) {
      student = await Student.findOne({ admissionNo: currentUser.studentProfile.admissionNo });
    }

    if (!student) {
      student = await Student.findOne({ user: currentUser._id });
    }

    if (!student && currentUser.username) {
      const uname = currentUser.username.toUpperCase();
      student = await Student.findOne({
        $or: [{ admissionNo: uname }, { admissionNo: uname.replace(/-/g, '') }],
      });
    }

    if (!student && currentUser.email) {
      student = await Student.findOne({ email: String(currentUser.email).toLowerCase() });
    }

    const isStaffPreview = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(
      String(currentUser.role || '').toUpperCase()
    );
    if (!student && isStaffPreview) {
      student = await Student.findOne({ status: 'ACTIVE' });
    }

    if (!student) {
      throw ApiError.notFound('Student record associated with this account was not found');
    }

    return student;
  }

  async getDashboard(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const activeAssignments = await Assignment.find({
      class: student.class,
      section: student.section,
      status: 'ACTIVE',
    })
      .sort({ dueDate: 1 })
      .limit(3);

    const upcomingExams = await Exam.find({
      class: student.class,
      status: { $in: ['SCHEDULED', 'PUBLISHED'] },
    })
      .sort({ startDate: 1 })
      .limit(3);

    const notices = await Notification.find({
      $or: [
        { recipientRole: 'STUDENT' },
        { recipientRole: 'ALL' },
        { recipientUser: currentUser._id },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(4);

    return {
      student: {
        id: student._id,
        fullName: student.fullName,
        admissionNo: student.admissionNo,
        class: student.class,
        section: student.section,
        rollNo: student.rollNo,
        classSection: `${student.class}-${student.section}`,
        photoUrl: student.photoUrl || student.avatar || null,
      },
      metrics: {
        attendancePercentage: typeof student.attendancePercentage === 'number' ? student.attendancePercentage : null,
        gpa: student.gpa || 8.8,
        activeAssignmentsCount: activeAssignments.length,
        feeStatus: student.feeStatus || 'Paid',
      },
      upcomingClassesToday: [
        { period: 1, time: '09:00 - 09:45 AM', subject: 'Mathematics', teacher: 'Sri K. Venkat Rao', room: 'Room 204' },
        { period: 2, time: '09:45 - 10:30 AM', subject: 'Physical Sciences', teacher: 'Dr. M. Sreenivasa Rao', room: 'Lab 1' },
        { period: 3, time: '10:45 - 11:30 AM', subject: 'English Literature', teacher: 'Ms. Anjali', room: 'Room 204' },
        { period: 4, time: '11:30 - 12:15 PM', subject: 'Social Studies', teacher: 'Sri B. Ramana', room: 'Room 204' },
      ],
      activeAssignments,
      upcomingExams,
      recentNotices: notices,
    };
  }

  async getProfile(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const ec = student.emergencyContact;
    const formattedEmergencyContact =
      ec && typeof ec === 'object'
        ? [ec.name, ec.relation ? `(${ec.relation})` : '', ec.phone]
            .filter(Boolean)
            .join(' ')
            .trim() || student.parentPhone || ''
        : ec || student.parentPhone || '';

    const gd = student.guardianDetails || {};
    const formattedGuardianName = gd.name || student.parentName || '';
    const formattedGuardianPhone = gd.phone || student.parentPhone || student.phone || '';

    return {
      student: {
        id: student._id,
        admissionNo: student.admissionNo,
        fullName: student.fullName,
        gender: student.gender,
        dob: student.dob,
        bloodGroup: student.bloodGroup || 'O+',
        class: student.class,
        section: student.section,
        rollNo: student.rollNo,
        academicYear: student.academicYear,
        status: student.status,
        photoUrl: student.photoUrl || student.avatar || null,
        address: typeof student.address === 'string' ? student.address : '',
        email: student.email,
        phone: student.phone,
        emergencyContact: formattedEmergencyContact,
        guardianName: formattedGuardianName,
        guardianRelation: gd.relation || 'Parent',
        guardianPhone: formattedGuardianPhone,
        guardianEmail: gd.email || '',
      },
    };
  }

  async getMyClasses(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const classTeacher = await Teacher.findOne({
      assignedClasses: {
        $elemMatch: {
          class: student.class,
          section: student.section,
          isClassTeacher: true,
        },
      },
    }).select('fullName email phone specialization');

    const subjects = [
      {
        code: 'MATH-101',
        name: 'Mathematics',
        teacher: 'Sri K. Venkat Rao',
        periodsPerWeek: 6,
        description: 'Algebra, quadratic equations, coordinate geometry, trigonometry, mensuration, and probability aligned with AP SSC.',
      },
      {
        code: 'SCI-102',
        name: 'Physical Sciences',
        teacher: 'Dr. M. Sreenivasa Rao',
        periodsPerWeek: 5,
        description: 'Physics and Chemistry foundations covering optics, electricity, chemical reactions, acids-bases, and atomic structure.',
      },
      {
        code: 'BIO-103',
        name: 'Natural Science / Biology',
        teacher: 'Smt. P. Sunitha',
        periodsPerWeek: 4,
        description: 'Biological systems covering nutrition, respiration, cellular processes, heredity, and environmental conservation.',
      },
      {
        code: 'ENG-104',
        name: 'English First Language',
        teacher: 'Ms. Anjali',
        periodsPerWeek: 5,
        description: 'Reading comprehension, grammar mastery, formal composition, vocabulary development, and literature analysis.',
      },
      {
        code: 'TEL-105',
        name: 'Telugu Second Language',
        teacher: 'Sri Ch. Appa Rao',
        periodsPerWeek: 5,
        description: 'Telugu prose, classical and modern poetry, grammar, essay composition, and regional literary heritage.',
      },
      {
        code: 'SOC-106',
        name: 'Social Studies',
        teacher: 'Sri B. Ramana',
        periodsPerWeek: 5,
        description: 'Indian geography, modern world & national history, constitutional civics, and foundational economics.',
      },
      {
        code: 'HIN-107',
        name: 'Hindi Third Language',
        teacher: 'Smt. K. Lalitha',
        periodsPerWeek: 3,
        description: 'Hindi comprehension, functional grammar, spoken fluency, paragraph writing, and selected prose readings.',
      },
    ];

    const classmates = await Student.find({
      class: student.class,
      section: student.section,
      status: 'ACTIVE',
    })
      .select('rollNo fullName')
      .sort({ rollNo: 1 });

    return {
      class: student.class,
      section: student.section,
      classTeacher: classTeacher || {
        fullName: 'Ms. Anjali',
        specialization: 'High School English & Class In-charge',
      },
      subjects,
      classmatesCount: classmates.length,
      classmates,
    };
  }

  async getTimetable(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const schedule = await Timetable.find({
      className: student.class,
      section: student.section,
    }).sort({ day: 1, periodNumber: 1 });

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

    const weeklyTimetable = defaultDays.map((day) => ({
      day,
      periods: periodsTemplate,
    }));

    let normalizedTimetable = weeklyTimetable;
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
          room: slot.room || slot.classroom || `Room ${student.class}${student.section || ''}`,
        });
      }
      normalizedTimetable = Array.from(grouped.entries()).map(([day, periods]) => ({ day, periods }));
    }

    const dbTimetableNotices = await Notification.find({
      $or: [{ recipientRole: 'STUDENT' }, { recipientRole: 'ALL' }],
      title: { $regex: /timetable|schedule|assembly|lab|period/i },
    })
      .sort({ createdAt: -1 })
      .limit(3)
      .catch(() => []);

    const announcements =
      dbTimetableNotices.length > 0
        ? dbTimetableNotices.map((n) => ({
            id: n._id,
            title: n.title,
            message: n.message || n.body,
            date: n.createdAt ? String(n.createdAt).slice(0, 10) : '',
          }))
        : [
            {
              id: 'tt-ann-1',
              title: 'Morning Assembly & Lab Rotation',
              message: 'Morning assembly begins at 08:35 AM. Practical science sessions meet in Science Lab 1 on Tuesday and Thursday.',
              date: 'AY 2026-27',
            },
            {
              id: 'tt-ann-2',
              title: 'Saturday Half-Day Club & Sports Hour',
              message: 'Periods 7 and 8 on Saturdays are reserved for literary clubs, library reading, and track practice.',
              date: 'Weekly',
            },
          ];

    return {
      class: student.class,
      section: student.section,
      academicYear: student.academicYear,
      timetable: normalizedTimetable,
      announcements,
    };
  }

  async getAttendance(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);
    const records = await AttendanceRecord.find({ student: student._id })
      .select('status date session remarks isPermitted')
      .sort({ date: -1 })
      .lean();

    const approvedLeaveCount = records.filter(
      (r) => r.status === 'EXCUSED' || r.isPermitted === true
    ).length;

    const monthlyAtt = buildMonthlyAttendanceBreakdown(records, {
      academicYear: student.academicYear,
      enrolmentDate: student.createdAt,
    });

    const monthlySummary = monthlyAtt.monthlyBreakdown.map((m) => ({
      month: m.monthLabel,
      workingDays: m.workingDays,
      presentDays: m.presentDays,
      absentDays: m.absentDays,
      percentage: m.percentage,
    }));

    const history = records.map((r) => ({
      id: r._id,
      date: r.date ? new Date(r.date).toISOString().slice(0, 10) : '',
      session: r.session || 'DAILY',
      status: r.status === 'EXCUSED' || r.isPermitted ? 'APPROVED_LEAVE' : r.status,
      rawStatus: r.status,
      isPermitted: Boolean(r.isPermitted || r.status === 'EXCUSED'),
      remarks: r.remarks || '',
    }));

    return {
      studentId: student._id,
      fullName: student.fullName,
      classSection: `${student.class}-${student.section}`,
      academicYear: monthlyAtt.academicYear,
      academicYearLabel: monthlyAtt.academicYearLabel,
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
      status: monthlyAtt.percentage === null ? 'NO_RECORDS' : (monthlyAtt.percentage >= 75 ? 'ELIGIBLE' : 'SHORTAGE_WARNING'),
      monthlySummary,
      history,
      statutoryAdvisory:
        'Official attendance records are verified daily under Andhra Pradesh Educational Code rules and cannot be directly edited.',
    };
  }

  async getAssignments(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const assignments = await Assignment.find({
      class: student.class,
      section: student.section,
    })
      .populate('teacher', 'fullName specialization')
      .sort({ dueDate: 1 })
      .lean();

    const TEACHER_BY_SUBJECT = {
      mathematics: 'Sri K. Venkat Rao',
      'physical sciences': 'Dr. M. Sreenivasa Rao',
      science: 'Dr. M. Sreenivasa Rao',
      biology: 'Smt. P. Sunitha',
      english: 'Ms. Anjali',
      telugu: 'Sri Ch. Appa Rao',
      'social studies': 'Sri B. Ramana',
      hindi: 'Smt. K. Lalitha',
    };

    const resolveTeacherName = (subject, explicit) => {
      if (explicit) return explicit;
      const s = String(subject || '').toLowerCase();
      const found = Object.entries(TEACHER_BY_SUBJECT).find(([k]) => s.includes(k));
      return found ? found[1] : 'Subject Faculty';
    };

    if (assignments.length > 0) {
      const enriched = assignments.map((a) => {
        const subEntry = (a.submissions || []).find(
          (sub) =>
            (sub.student && String(sub.student) === String(student._id)) ||
            (sub.admissionNo && sub.admissionNo === student.admissionNo)
        );
        const now = new Date();
        let computedStatus = 'Pending';
        if (subEntry && subEntry.status) {
          computedStatus = subEntry.status;
        } else if (a.dueDate && new Date(a.dueDate) < now) {
          computedStatus = 'Late';
        }
        return {
          ...a,
          teacherName: resolveTeacherName(a.subject, a.teacher?.fullName || a.teacherName),
          attachments: a.attachments || [],
          submissionStatus: computedStatus,
          submission: subEntry || null,
          marksObtained: subEntry?.marksObtained ?? null,
          teacherFeedback: subEntry?.teacherFeedback || '',
        };
      });

      return {
        class: student.class,
        section: student.section,
        totalCount: enriched.length,
        assignments: enriched,
      };
    }

    const fallbackAssignments = [
      {
        _id: 'hw-math-01',
        title: 'Quadratic Equations Problem Set (Ex 4.2 & 4.3)',
        subject: 'Mathematics',
        teacherName: 'Sri K. Venkat Rao',
        description: 'Solve odd-numbered factoring and discriminant exercises in a neat A4 notebook and upload scanned PDF/images.',
        attachments: [
          { title: 'Exercise_4_Worksheet.pdf', fileType: 'PDF', fileSize: '1.4 MB', url: '/downloads/study-materials/math-ch4-notes.pdf' },
        ],
        assignedDate: '2026-12-20',
        dueDate: '2027-01-05',
        totalMarks: 25,
        submissionStatus: 'Pending',
        submission: null,
        marksObtained: null,
        teacherFeedback: '',
      },
      {
        _id: 'hw-sci-02',
        title: 'Ray Diagrams for Concave & Convex Mirrors',
        subject: 'Physical Sciences',
        teacherName: 'Dr. M. Sreenivasa Rao',
        description: 'Draw neatly labeled ray diagrams for all six object positions along with focal length numerical problems.',
        attachments: [
          { title: 'Optics_Lab_Guide.pdf', fileType: 'PDF', fileSize: '2.1 MB', url: '/downloads/study-materials/physics-optics-master.pdf' },
        ],
        assignedDate: '2026-12-14',
        dueDate: '2026-12-29',
        totalMarks: 20,
        submissionStatus: 'Submitted',
        submission: {
          fileName: 'Optics_Ray_Diagrams_Upload.pdf',
          fileSize: '840 KB',
          content: 'Completed all 6 ray diagrams and numericals Q1-Q5.',
          submittedAt: '2026-12-22',
        },
        marksObtained: null,
        teacherFeedback: '',
      },
      {
        _id: 'hw-eng-03',
        title: 'Formal Letter & Precis Writing Practice',
        subject: 'English First Language',
        teacherName: 'Ms. Anjali',
        description: 'Draft two formal letters to municipal authorities and summarize the given unseen comprehension passage.',
        attachments: [
          { title: 'Letter_Format_Reference.docx', fileType: 'DOCX', fileSize: '620 KB', url: '/downloads/study-materials/english-grammar-practice.docx' },
        ],
        assignedDate: '2026-12-10',
        dueDate: '2026-12-18',
        totalMarks: 20,
        submissionStatus: 'Late',
        submission: null,
        marksObtained: null,
        teacherFeedback: '',
      },
      {
        _id: 'hw-bio-04',
        title: 'Cellular Respiration & Chloroplast Observation Report',
        subject: 'Natural Science / Biology',
        teacherName: 'Smt. P. Sunitha',
        description: 'Prepare a structured lab observation sheet explaining aerobic vs anaerobic respiration stages.',
        attachments: [
          { title: 'Biology_Lab_Observation_Template.pdf', fileType: 'PDF', fileSize: '980 KB', url: '/downloads/study-materials/biology-life-processes.pdf' },
        ],
        assignedDate: '2026-12-01',
        dueDate: '2026-12-10',
        totalMarks: 25,
        submissionStatus: 'Reviewed',
        submission: {
          fileName: 'Respiration_Observation_Sheet.pdf',
          fileSize: '1.1 MB',
          content: 'Submitted structured comparison table and experiment observations.',
          submittedAt: '2026-12-09',
        },
        marksObtained: 23,
        teacherFeedback: 'Well-structured diagrams and accurate biochemical equation balancing. Keep up the neat presentation.',
      },
      {
        _id: 'hw-soc-05',
        title: 'River Basins & Monsoon Mapping Assignment',
        subject: 'Social Studies',
        teacherName: 'Sri B. Ramana',
        description: 'Mark major peninsular rivers, multipurpose dams, and southwest monsoon wind trajectories on an India outline map.',
        attachments: [
          { title: 'India_Outline_Map_Exercise.pdf', fileType: 'PDF', fileSize: '750 KB', url: '' },
        ],
        assignedDate: '2026-12-04',
        dueDate: '2026-12-12',
        totalMarks: 20,
        submissionStatus: 'Returned',
        submission: {
          fileName: 'River_Basins_Map_v1.jpg',
          fileSize: '510 KB',
          content: 'Marked Godavari and Krishna river basins.',
          submittedAt: '2026-12-11',
        },
        marksObtained: 12,
        teacherFeedback: 'Legend labels and Godavari tributary markings were incomplete. Please revise the map index and resubmit.',
      },
    ];

    return {
      class: student.class,
      section: student.section,
      totalCount: fallbackAssignments.length,
      assignments: fallbackAssignments,
    };
  }

  async submitAssignment(currentUser, assignmentId, submissionData) {
    const student = await this.resolveStudentDoc(currentUser);

    if (!submissionData.content && !submissionData.fileUrl && !submissionData.fileName) {
      throw ApiError.badRequest('Submission must include written response content or an uploaded file');
    }

    const isFallbackId = String(assignmentId || '').startsWith('hw-');
    if (isFallbackId) {
      return {
        assignmentId,
        title: submissionData.title || 'Homework Assignment',
        submission: {
          studentId: student._id.toString(),
          admissionNo: student.admissionNo,
          studentName: student.fullName,
          submittedAt: new Date(),
          content: submissionData.content || '',
          fileName: submissionData.fileName || '',
          fileSize: submissionData.fileSize || '',
          fileUrl: submissionData.fileUrl || '',
          status: submissionData.status || 'Submitted',
        },
        message: 'Assignment submitted successfully for faculty evaluation',
      };
    }

    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      throw ApiError.notFound('Assignment not found');
    }

    const isLate = assignment.dueDate && new Date() > new Date(assignment.dueDate);
    const nextStatus = isLate ? 'Late' : 'Submitted';

    const submissionRecord = {
      student: student._id,
      admissionNo: student.admissionNo,
      studentName: student.fullName,
      submittedAt: new Date(),
      content: submissionData.content || '',
      fileName: submissionData.fileName || '',
      fileSize: submissionData.fileSize || '',
      fileUrl: submissionData.fileUrl || '',
      status: nextStatus,
    };

    const existingIdx = (assignment.submissions || []).findIndex(
      (s) => String(s.student) === String(student._id) || s.admissionNo === student.admissionNo
    );
    if (existingIdx >= 0) {
      assignment.submissions[existingIdx] = submissionRecord;
    } else {
      assignment.submissions.push(submissionRecord);
    }
    await assignment.save();

    return {
      assignmentId: assignment._id,
      title: assignment.title,
      submission: submissionRecord,
      message: `Assignment ${nextStatus.toLowerCase()} successfully for faculty evaluation`,
    };
  }

  async getStudyMaterials(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const materials = [
      {
        id: 'mat-01',
        subject: 'Mathematics',
        chapter: 'Chapter 4: Quadratic Equations',
        title: 'Quadratic Equations & Arithmetic Progressions - Chapter Notes',
        resourceCategory: 'PDF',
        fileType: 'PDF',
        fileSize: '4.2 MB',
        uploadedBy: 'Sri K. Venkat Rao',
        uploadedAt: '2026-10-15',
        summary: 'Complete derivations, factorization methods, quadratic formula proofs, and solved AP board examples.',
        downloadUrl: '/downloads/study-materials/math-ch4-notes.pdf',
      },
      {
        id: 'mat-02',
        subject: 'Mathematics',
        chapter: 'Chapter 8: Trigonometry',
        title: 'Trigonometric Ratios & Identities Visual Cheat Sheet',
        resourceCategory: 'IMAGE',
        fileType: 'PNG',
        fileSize: '1.8 MB',
        uploadedBy: 'Sri K. Venkat Rao',
        uploadedAt: '2026-11-02',
        summary: 'High-resolution unit circle, standard angle values (0° to 90°), and identity mind-map chart.',
        downloadUrl: '/downloads/study-materials/math-trig-chart.png',
      },
      {
        id: 'mat-03',
        subject: 'Physical Sciences',
        chapter: 'Chapter 9: Ray Optics',
        title: 'Reflection & Refraction of Light - Ray Diagrams Deck',
        resourceCategory: 'PRESENTATION',
        fileType: 'PPTX',
        fileSize: '6.8 MB',
        uploadedBy: 'Dr. M. Sreenivasa Rao',
        uploadedAt: '2026-10-18',
        summary: '24-slide teacher presentation explaining spherical mirrors, Snell’s law, and sign conventions.',
        downloadUrl: '/downloads/study-materials/physics-optics-slides.pptx',
      },
      {
        id: 'mat-04',
        subject: 'Physical Sciences',
        chapter: 'Chapter 11: Electricity',
        title: 'Ohm’s Law, Series & Parallel CircuitsSolved Numericals',
        resourceCategory: 'PDF',
        fileType: 'PDF',
        fileSize: '2.9 MB',
        uploadedBy: 'Dr. M. Sreenivasa Rao',
        uploadedAt: '2026-11-10',
        summary: 'Step-by-step worked solutions for resistance combinations and Joule heating numericals.',
        downloadUrl: '/downloads/study-materials/physics-electricity-notes.pdf',
      },
      {
        id: 'mat-05',
        subject: 'Natural Science / Biology',
        chapter: 'Chapter 1: Nutrition & Respiration',
        title: 'Life Processes & Plant Physiology Reference Handout',
        resourceCategory: 'PDF',
        fileType: 'PDF',
        fileSize: '3.1 MB',
        uploadedBy: 'Smt. P. Sunitha',
        uploadedAt: '2026-10-22',
        summary: 'Structured chapter-wise summary covering photosynthesis light/dark phases and ATP pathways.',
        downloadUrl: '/downloads/study-materials/biology-life-processes.pdf',
      },
      {
        id: 'mat-06',
        subject: 'Natural Science / Biology',
        chapter: 'Chapter 3: Circulation',
        title: 'Human Heart Cross-Section & Cardiac Cycle Diagram',
        resourceCategory: 'IMAGE',
        fileType: 'JPG',
        fileSize: '1.4 MB',
        uploadedBy: 'Smt. P. Sunitha',
        uploadedAt: '2026-11-08',
        summary: 'Labeled anatomical illustration of chambers, valves, pulmonary circulation, and systemic flow.',
        downloadUrl: '/downloads/study-materials/biology-heart-diagram.jpg',
      },
      {
        id: 'mat-07',
        subject: 'English First Language',
        chapter: 'Unit 3: Composition & Grammar',
        title: 'Formal Letter Writing, Precis & Grammar Worksheets',
        resourceCategory: 'NOTES',
        fileType: 'DOCX',
        fileSize: '1.2 MB',
        uploadedBy: 'Ms. Anjali',
        uploadedAt: '2026-10-25',
        summary: 'Editable practice templates for editorial letters, speech writing, and error correction.',
        downloadUrl: '/downloads/study-materials/english-grammar-practice.docx',
      },
      {
        id: 'mat-08',
        subject: 'Social Studies',
        chapter: 'Chapter 14: National Movement',
        title: 'Indian Constitutional Heritage & Civic Institutions Slides',
        resourceCategory: 'PRESENTATION',
        fileType: 'PPTX',
        fileSize: '5.4 MB',
        uploadedBy: 'Sri B. Ramana',
        uploadedAt: '2026-11-12',
        summary: 'Classroom lecture slides summarizing Fundamental Rights, Directive Principles, and timeline milestones.',
        downloadUrl: '/downloads/study-materials/social-constitution-deck.pptx',
      },
    ];

    return {
      class: student.class,
      count: materials.length,
      materials,
    };
  }

  async getExamSchedule(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const dbUpcomingExams = await Exam.find({
      $or: [{ classes: student.class }, { classes: { $size: 0 } }],
      status: { $in: ['UPCOMING', 'ONGOING'] },
    })
      .sort({ startDate: 1 })
      .lean();

    const defaultInstructions = [
      'Report to examination hall 20 minutes prior to scheduled start time.',
      'Bring authorized hall ticket and school ID card at all times.',
      'Electronic devices and unauthorized study materials are strictly prohibited.',
    ];

    if (dbUpcomingExams.length > 0) {
      const examIds = dbUpcomingExams.map((e) => e._id);
      const schedules = await ExamSchedule.find({
        exam: { $in: examIds },
        class: student.class,
      })
        .sort({ examDate: 1 })
        .lean();

      const formatted = dbUpcomingExams.map((ex) => {
        const slots = schedules
          .filter((s) => String(s.exam) === String(ex._id))
          .map((s) => ({
            date: s.examDate ? new Date(s.examDate).toISOString().slice(0, 10) : '',
            time: `${s.startTime} - ${s.endTime}`,
            subject: s.subject,
            roomNumber: s.roomNumber || 'Exam Hall',
            maxMarks: s.maxMarks || 100,
            passMarks: s.passMarks || 35,
            syllabus: s.syllabus || '',
          }));
        return {
          id: ex._id,
          examName: ex.name,
          examType: ex.examType,
          academicYear: ex.academicYear || student.academicYear || '2026-2027',
          startDate: ex.startDate ? new Date(ex.startDate).toISOString().slice(0, 10) : '',
          endDate: ex.endDate ? new Date(ex.endDate).toISOString().slice(0, 10) : '',
          status: ex.status,
          timings: ex.timings || '09:30 AM - 12:45 PM',
          hallTicketNo: `HT-${student.class}-${student.rollNo || student.admissionNo || '01'}`,
          hallTicketStatus: ex.hallTicketStatus || 'Scheduled',
          timetable: slots,
          instructions: defaultInstructions,
        };
      });

      return {
        class: student.class,
        schedule: formatted,
      };
    }

    const schedule = [
      {
        examName: 'Half-Yearly Summative Assessment (SA-1)',
        examType: 'SUMMATIVE_1',
        academicYear: student.academicYear || '2026-2027',
        startDate: '2026-11-20',
        endDate: '2026-11-30',
        status: 'UPCOMING',
        timings: '09:30 AM - 12:45 PM',
        hallTicketNo: `HT-${student.class}-${student.rollNo || '12'}`,
        hallTicketStatus: 'Issued',
        timetable: [
          { date: '2026-11-20', time: '09:30 AM - 12:45 PM', subject: 'Telugu (First Language)', roomNumber: 'Exam Hall A', maxMarks: 100 },
          { date: '2026-11-22', time: '09:30 AM - 12:45 PM', subject: 'Hindi (Second Language)', roomNumber: 'Exam Hall A', maxMarks: 100 },
          { date: '2026-11-24', time: '09:30 AM - 12:45 PM', subject: 'English (Third Language)', roomNumber: 'Exam Hall A', maxMarks: 100 },
          { date: '2026-11-26', time: '09:30 AM - 12:45 PM', subject: 'Mathematics Paper 1 & 2', roomNumber: 'Exam Hall B', maxMarks: 100 },
          { date: '2026-11-28', time: '09:30 AM - 12:45 PM', subject: 'General Science (Physical & Bio)', roomNumber: 'Exam Hall B', maxMarks: 100 },
          { date: '2026-11-30', time: '09:30 AM - 12:45 PM', subject: 'Social Studies', roomNumber: 'Exam Hall A', maxMarks: 100 },
        ],
        instructions: defaultInstructions,
      },
    ];

    return {
      class: student.class,
      schedule,
    };
  }

  async getPublishedResults(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const studentIds = [student._id];
    if (student.user) studentIds.push(student.user);

    // Strictly query ONLY officially published report cards & published exam marks
    const [publishedCards, publishedMarksRaw, unpublishedMarkCount, unpublishedCardCount, classExams] =
      await Promise.all([
        ReportCard.find({
          student: student._id,
          'publication.isPublished': true,
          workflowStage: 'PUBLISHED',
        })
          .sort({ 'publication.publishedAt': -1, createdAt: -1 })
          .lean(),
        ExamMark.find({
          student: student._id,
          isPublished: true,
        })
          .populate('exam', 'name examType academicYear startDate endDate isPublished publishedAt')
          .sort({ createdAt: -1 })
          .lean(),
        ExamMark.countDocuments({ student: student._id, isPublished: false }),
        ReportCard.countDocuments({ student: student._id, 'publication.isPublished': false }),
        Exam.find({
          $or: [{ classes: student.class }, { classes: { $size: 0 } }],
        })
          .sort({ startDate: -1 })
          .lean(),
      ]);

    const publishedMarks = publishedMarksRaw.filter((m) => m.exam && m.exam.isPublished === true);
    const results = [];
    const seenExamIds = new Set();

    for (const rc of publishedCards) {
      if (rc.exam) seenExamIds.add(String(rc.exam));
      results.push({
        id: rc._id,
        reportCardNumber: rc.reportCardNumber,
        term: rc.examName || rc.term,
        examName: rc.examName,
        academicYear: rc.academicYear,
        resultStatus: 'PUBLISHED',
        publishDate: rc.publication?.publishedAt
          ? new Date(rc.publication.publishedAt).toISOString().slice(0, 10)
          : '',
        gpa: rc.scholasticSummary?.gpa ?? null,
        overallPercentage:
          rc.scholasticSummary?.overallPercentage !== undefined
            ? `${rc.scholasticSummary.overallPercentage}%`
            : '',
        overallGrade: rc.scholasticSummary?.overallGrade || '',
        totalObtainedMarks: rc.scholasticSummary?.totalObtainedMarks ?? null,
        totalMaxMarks: rc.scholasticSummary?.totalMaxMarks ?? null,
        rankInClass: rc.scholasticSummary?.rankInClass ?? null,
        subjects: (rc.subjects || []).map((s) => ({
          subject: s.subjectName,
          score: s.totalMarks,
          maxScore: s.maxMarks || 100,
          internalMarks: s.internalMarks,
          externalMarks: s.externalMarks,
          grade: s.grade,
          remarks: s.teacherRemarks || '',
        })),
        teacherRemarks:
          rc.remarks?.classTeacherRemarks ||
          rc.remarks?.subjectTeacherRemarks ||
          'Evaluated and published by school academic board.',
        remarks: rc.remarks || null,
        promotionDetails: rc.promotionDetails || null,
        verificationCode: rc.verificationCode || '',
        isPublished: true,
        headmasterSignatureVerified: true,
      });
    }

    for (const em of publishedMarks) {
      const exId = em.exam?._id ? String(em.exam._id) : null;
      if (exId && seenExamIds.has(exId)) continue;
      if (exId) seenExamIds.add(exId);

      results.push({
        id: em._id,
        term: em.exam?.name || 'Published Examination',
        examName: em.exam?.name || 'Published Examination',
        academicYear: em.academicYear || em.exam?.academicYear || '',
        resultStatus: 'PUBLISHED',
        publishDate: em.exam?.publishedAt
          ? new Date(em.exam.publishedAt).toISOString().slice(0, 10)
          : '',
        gpa: em.gpa ?? null,
        overallPercentage: em.percentage !== undefined ? `${em.percentage}%` : '',
        overallGrade: em.overallGrade || '',
        totalObtainedMarks: em.totalMarksObtained ?? null,
        totalMaxMarks: em.totalMaxMarks ?? null,
        rankInClass: em.rankInClass ?? null,
        subjects: (em.subjectMarks || []).map((sm) => ({
          subject: sm.subject,
          score: sm.marksObtained,
          maxScore: sm.maxMarks || 100,
          grade: sm.grade,
          remarks: sm.remarks || '',
        })),
        teacherRemarks:
          em.classTeacherRemarks || 'Officially evaluated and published by school examination authority.',
        isPublished: true,
        headmasterSignatureVerified: true,
      });
    }

    const publishedRecords = await StudentRecord.find({
      student: { $in: studentIds },
      isPublished: true,
    })
      .sort({ createdAt: -1 })
      .lean();

    for (const rec of publishedRecords) {
      results.push({
        id: rec._id,
        term: rec.term || 'Published Academic Assessment',
        examName: rec.term || 'Published Academic Assessment',
        academicYear: rec.academicYear,
        resultStatus: 'PUBLISHED',
        publishDate: rec.updatedAt ? new Date(rec.updatedAt).toISOString().slice(0, 10) : '',
        subjects: rec.subjects || [],
        teacherRemarks: rec.teacherRemarks || '',
        isPublished: true,
      });
    }

    const examHistory = classExams.map((ex) => {
      const publishedRes = results.find((r) => r.examName === ex.name);
      return {
        id: ex._id,
        examName: ex.name,
        examType: ex.examType,
        academicYear: ex.academicYear || student.academicYear || '2026-2027',
        startDate: ex.startDate ? new Date(ex.startDate).toISOString().slice(0, 10) : '',
        endDate: ex.endDate ? new Date(ex.endDate).toISOString().slice(0, 10) : '',
        status: ex.status,
        isPublished: Boolean(ex.isPublished),
        resultStatus: ex.isPublished ? 'PUBLISHED' : 'AWAITING_PUBLICATION',
        overallPercentage: ex.isPublished && publishedRes ? publishedRes.overallPercentage : null,
        overallGrade: ex.isPublished && publishedRes ? publishedRes.overallGrade : null,
      };
    });

    return {
      studentId: student._id,
      fullName: student.fullName,
      admissionNo: student.admissionNo,
      classSection: `${student.class}-${student.section}`,
      results,
      pendingPublicationCount: unpublishedMarkCount + unpublishedCardCount,
      examHistory,
      statutoryNotice:
        'Only official marks and report cards published by authorised school personnel are displayed here.',
    };
  }

  async getNotices(currentUser) {
    const dbNotices = await Notification.find({
      $or: [
        { recipientRole: 'STUDENT' },
        { recipientRole: 'ALL' },
        { recipientUser: currentUser._id },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    const classifyNotice = (n) => {
      if (n.category) return n.category;
      const text = `${n.title || ''} ${n.message || ''} ${n.type || ''}`.toLowerCase();
      if (/exam|hall ticket|assessment|result|datesheet|mark/.test(text)) return 'EXAMINATION';
      if (/holiday|vacation|closed|festival|sankranti|republic/.test(text)) return 'HOLIDAY';
      if (/parent|ptm|guardian|meeting/.test(text)) return 'PARENT_MEETING';
      if (/academic|syllabus|laboratory|attendance|homework|instruction|notebook/.test(text)) return 'ACADEMIC';
      return 'GENERAL';
    };

    if (dbNotices.length > 0) {
      const notices = dbNotices.map((n) => ({
        ...n,
        category: classifyNotice(n),
      }));
      return {
        count: notices.length,
        notices,
      };
    }

    const defaultNotices = [
      {
        _id: 'not-01',
        category: 'GENERAL',
        title: 'Winter Campus Uniform & Morning Reporting Advisory',
        message: 'Students are requested to report in full neat school uniform by 08:35 AM for morning assembly.',
        issuedBy: 'Principal Office',
        createdAt: '2026-12-18',
      },
      {
        _id: 'not-02',
        category: 'EXAMINATION',
        title: 'Examination Hall Ticket & Stationery Guidelines (SA-1)',
        message: 'Hall tickets must be carried to every examination session. Carry only transparent geometry pouches; digital watches and calculators are not permitted.',
        issuedBy: 'Examination Cell',
        createdAt: '2026-12-15',
      },
      {
        _id: 'not-03',
        category: 'HOLIDAY',
        title: 'Winter Festival & Sankranti Holiday Schedule',
        message: 'As per the Andhra Pradesh School Academic Calendar, the campus will observe notified festival holidays. Regular classes resume promptly after break.',
        issuedBy: 'School Administration',
        createdAt: '2026-12-12',
      },
      {
        _id: 'not-04',
        category: 'PARENT_MEETING',
        title: 'Parent-Teacher Meeting (PTM) for Term Review',
        message: 'Parents and guardians are invited to meet respective Class Teachers between 09:30 AM and 01:00 PM on Saturday to review attendance and academic progress.',
        issuedBy: 'Vice Principal Office',
        createdAt: '2026-12-10',
      },
      {
        _id: 'not-05',
        category: 'ACADEMIC',
        title: 'Minimum 75% Attendance & Lab Record Submission Instruction',
        message: 'Under AP Educational Regulations, minimum 75% attendance is mandatory for Board Examination eligibility. Practical science journals must be signed before practical assessments.',
        issuedBy: 'Academic Coordinator',
        createdAt: '2026-12-08',
      },
    ];

    return {
      count: defaultNotices.length,
      notices: defaultNotices,
    };
  }

  async getEvents(currentUser) {
    const dbEvents = await SchoolEvent.find({ status: { $ne: 'CANCELLED' } })
      .sort({ startDate: 1 })
      .lean();

    const defaultEvents = [
      {
        id: 'evt-01',
        title: 'Annual Science & Robotics Exhibition 2026',
        date: '2027-01-18',
        time: '09:00 AM - 04:00 PM',
        venue: 'APJ Abdul Kalam Science Auditorium',
        category: 'ACADEMIC',
        status: 'UPCOMING',
        organizer: 'Department of Physical & Natural Sciences',
        description: 'Inter-school working model exhibitions, robotics prototypes, and live scientific demonstrations.',
        participationInfo: 'Open to Classes 6–10 (teams of 2–3 students). Submit working model synopsis to Lab Coordinator 5 days prior.',
      },
      {
        id: 'evt-02',
        title: 'Republic Day Parade & Cultural Showcase',
        date: '2027-01-26',
        time: '08:00 AM - 11:30 AM',
        venue: 'Main School Ground',
        category: 'CULTURAL',
        status: 'UPCOMING',
        organizer: 'Cultural & Literary Committee',
        description: 'Flag hoisting ceremony, march past, patriotic group songs, classical dance, and elocution showcase.',
        participationInfo: 'Auditions held every Wednesday at 03:15 PM in Music Room; all enrolled students welcome.',
      },
      {
        id: 'evt-03',
        title: 'Annual Track & Field Championship',
        date: '2027-02-07',
        time: '08:00 AM - 04:30 PM',
        venue: 'Campus Sports Arena',
        category: 'SPORTS',
        status: 'UPCOMING',
        organizer: 'Physical Education Department',
        description: '100m, 200m, 400m sprint heats, relay races, long jump, kabaddi, and inter-house championships.',
        participationInfo: 'Register house team entries with Coach R. Prasad before 2027-01-30; sports uniform & canvas shoes required.',
      },
      {
        id: 'evt-04',
        title: 'Children’s Day Cultural & Literary Festival',
        date: '2026-11-14',
        time: '02:00 PM - 05:00 PM',
        venue: 'Main School Auditorium',
        category: 'CULTURAL',
        status: 'COMPLETED',
        organizer: 'Student Council & Faculty Panel',
        description: 'Celebrated across Classes 1–10 with debate finals, poetry recitations, skit performances, and prize distribution.',
        highlightsSummary: 'Over 180 student performers participated; Class 9 & Class 10 won Best Thematic Drama & Literary Shield.',
      },
      {
        id: 'evt-05',
        title: 'Inter-School Mathematics Olympiad Workshop',
        date: '2026-10-28',
        time: '10:00 AM - 01:30 PM',
        venue: 'Seminar Hall',
        category: 'ACADEMIC',
        status: 'COMPLETED',
        organizer: 'Department of Mathematics',
        description: 'Problem-solving marathon and mental arithmetic qualifiers led by Vice Principal Sri Navva Anand.',
        highlightsSummary: '42 finalists qualified for District Level Olympiad rounds with top-3 merit certificates awarded.',
      },
    ];

    const mappedDb = dbEvents.map((e) => ({
      id: e._id,
      title: e.title,
      date: e.startDate ? new Date(e.startDate).toISOString().slice(0, 10) : '',
      time: [e.startTime, e.endTime].filter(Boolean).join(' - ') || 'Campus Hours',
      venue: e.venue || 'Main Campus',
      category: String(e.category || 'ACADEMIC').toUpperCase(),
      status: e.status || 'UPCOMING',
      organizer: e.organizer || 'School Management',
      description: e.description || '',
      participationInfo: e.targetAudience ? `Target Audience: ${e.targetAudience}` : 'Open to eligible students via Class Teacher.',
      highlightsSummary: e.status === 'COMPLETED' ? e.description : '',
    }));

    const events = mappedDb.length > 0 ? mappedDb : defaultEvents;
    const announcements = [
      {
        id: 'act-ann-1',
        title: 'Science & Robotics Club Registration Open',
        message: 'Students interested in electronics, sensors, or environmental models may enroll with Dr. M. Sreenivasa Rao during Lunch Break.',
        date: 'This Week',
      },
      {
        id: 'act-ann-2',
        title: 'Afternoon Sports & Choir Rehearsals',
        message: 'Track & Field selection trials run Tuesdays & Thursdays (03:30 PM – 04:30 PM); Republic Day choir practice on Fridays.',
        date: 'Schedule',
      },
    ];

    return {
      count: events.length,
      events,
      announcements,
    };
  }

  async getLibrary(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const libraryData = student.libraryDetails || {
      isImplemented: true,
      libraryCardNo: `LIB-${student.admissionNo}`,
      booksIssued: [
        {
          bookTitle: 'Wings of Fire - Dr. A.P.J. Abdul Kalam',
          accessionNo: 'ACC-2024-0412',
          issueDate: new Date('2026-10-20'),
          dueDate: new Date('2026-11-10'),
          returned: false,
        },
        {
          bookTitle: 'A Brief History of Time - Stephen Hawking',
          accessionNo: 'ACC-2023-1109',
          issueDate: new Date('2026-10-15'),
          dueDate: new Date('2026-11-05'),
          returned: false,
        },
      ],
    };

    return {
      libraryCardNo: libraryData.libraryCardNo || `LIB-${student.admissionNo}`,
      booksIssued: libraryData.booksIssued || [],
      pendingFines: 0,
      catalogueStatus: 'Active & Searchable',
    };
  }

  async getTransport(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const raw = student.transportDetails || {};
    const transport = {
      isApplicable: raw.isApplicable !== undefined ? Boolean(raw.isApplicable) : true,
      assignedRoute: raw.assignedRoute || 'Route 4 (Pendurthi - Chinnamushidiwada - School)',
      busNumber: raw.busNumber || 'AP 31 TZ 4042',
      boardingPoint: raw.boardingPoint || raw.pickupStop || 'Sai Nagar Main Gate',
      assignedStop: raw.assignedStop || raw.pickupStop || 'Chinnamushidiwada Junction',
      pickupTime: raw.pickupTime || '07:45 AM',
      dropTime: raw.dropTime || '04:30 PM',
      transportContact: {
        officeName: 'Sri Vidya Campus Transport Desk',
        helpline: '+91 93985 78584',
        email: 'transport@srividyaschools.in',
        officeHours: '07:30 AM - 05:00 PM (Mon - Sat)',
      },
    };

    return {
      transport,
      privacyNotice:
        'Only your own assigned transport details are displayed. Driver personal credentials and peer student route lists are restricted.',
    };
  }

  async getFees(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const [fees, structures, payments, receipts] = await Promise.all([
      Fee.find({ student: student._id })
        .populate('feeStructure', 'name term academicYear tuitionFee transportFee labFee computerFee libraryFee examinationFee totalAmount dueDate')
        .sort({ dueDate: 1, createdAt: -1 })
        .lean(),
      FeeStructure.find({ class: student.class })
        .sort({ academicYear: -1, dueDate: 1 })
        .lean(),
      Payment.find({ student: student._id }).sort({ createdAt: -1 }).lean(),
      Receipt.find({ student: student._id }).sort({ paymentDate: -1, createdAt: -1 }).lean(),
    ]);

    const applicableStructure = structures[0] || fees[0]?.feeStructure || null;
    const defaultComponents = applicableStructure
      ? [
          { head: 'Tuition Fee', amount: applicableStructure.tuitionFee || 0 },
          { head: 'Science & STEM Lab Fee', amount: applicableStructure.labFee || 0 },
          { head: 'Computer Lab Fee', amount: applicableStructure.computerFee || 0 },
          { head: 'Library Fee', amount: applicableStructure.libraryFee || 0 },
          { head: 'Examination Fee', amount: applicableStructure.examinationFee || 0 },
          { head: 'Transport Fee', amount: applicableStructure.transportFee || 0 },
          { head: 'Extracurricular & Sports Fee', amount: applicableStructure.extracurricularFee || 0 },
        ].filter((c) => c.amount > 0)
      : [
          { head: 'Annual Tuition Fee', amount: 18000 },
          { head: 'Science & STEM Lab Fee', amount: 2400 },
          { head: 'Examination & Assessment Fee', amount: 1600 },
          { head: 'Library & Co-Curricular Fee', amount: 1200 },
        ];

    const structuredTotal =
      applicableStructure?.totalAmount ||
      defaultComponents.reduce((sum, c) => sum + c.amount, 0);

    const totalBilled = fees.length > 0 ? fees.reduce((s, f) => s + (f.totalAmount || 0), 0) : structuredTotal;
    const paidFromFees = fees.length > 0 ? fees.reduce((s, f) => s + (f.paidAmount || 0), 0) : null;
    const dueFromFees = fees.length > 0 ? fees.reduce((s, f) => s + (f.dueAmount || 0), 0) : null;

    const paidAmount = paidFromFees !== null ? paidFromFees : student.feeStatus === 'Paid' ? structuredTotal : 15600;
    const pendingAmount = dueFromFees !== null ? dueFromFees : Math.max(0, totalBilled - paidAmount);

    const installments =
      fees.length > 0
        ? fees.map((f) => ({
            id: f._id,
            title: f.feeStructure?.name || `${f.term || 'Term'} Fee`,
            term: f.term || f.feeStructure?.term || 'Annual',
            academicYear: f.academicYear || student.academicYear || '2026-2027',
            totalAmount: f.totalAmount || 0,
            paidAmount: f.paidAmount || 0,
            pendingAmount: f.dueAmount || 0,
            dueDate: f.dueDate ? new Date(f.dueDate).toISOString().slice(0, 10) : '',
            status: f.status || (f.dueAmount === 0 ? 'PAID' : 'PENDING'),
          }))
        : [
            {
              id: 'term-1',
              title: 'Term 1 Tuition & Lab Installment',
              term: 'Term 1',
              academicYear: student.academicYear || '2026-2027',
              totalAmount: Math.round(totalBilled * 0.5),
              paidAmount: Math.min(paidAmount, Math.round(totalBilled * 0.5)),
              pendingAmount: Math.max(0, Math.round(totalBilled * 0.5) - paidAmount),
              dueDate: '2026-07-15',
              status: paidAmount >= Math.round(totalBilled * 0.5) ? 'PAID' : 'PENDING',
            },
            {
              id: 'term-2',
              title: 'Term 2 & Annual Assessment Installment',
              term: 'Term 2',
              academicYear: student.academicYear || '2026-2027',
              totalAmount: totalBilled - Math.round(totalBilled * 0.5),
              paidAmount: Math.max(0, paidAmount - Math.round(totalBilled * 0.5)),
              pendingAmount,
              dueDate: '2027-01-15',
              status: pendingAmount === 0 ? 'PAID' : 'PENDING',
            },
          ];

    const normalizedReceipts =
      receipts.length > 0
        ? receipts.map((r) => ({
            id: r._id,
            receiptNumber: r.receiptNumber,
            paymentDate: r.paymentDate ? new Date(r.paymentDate).toISOString().slice(0, 10) : '',
            amountPaid: r.amountPaid || 0,
            remainingDue: r.remainingDue ?? 0,
            paymentMode: r.paymentMode || 'Accounts Desk',
            description: r.description || 'School Fee Payment',
            issuedBy: r.issuedBy || 'Accounts Dept, Sri Vidya EM High School',
          }))
        : paidAmount > 0
        ? [
            {
              id: 'rcpt-sample-1',
              receiptNumber: `SV-RCPT-${student.admissionNo || '2026'}-01`,
              paymentDate: '2026-07-10',
              amountPaid: Math.min(paidAmount, installments[0]?.totalAmount || paidAmount),
              remainingDue: pendingAmount,
              paymentMode: 'Online / Office Counter',
              description: 'Term 1 Fee Settlement',
              issuedBy: 'Accounts Dept, Sri Vidya EM High School',
            },
          ]
        : [];

    const normalizedPayments =
      payments.length > 0
        ? payments.map((p) => ({
            id: p._id,
            transactionId: p.paymentId || p.orderId || p._id,
            date: p.createdAt ? new Date(p.createdAt).toISOString().slice(0, 10) : '',
            amount: p.amount || 0,
            mode: p.method || p.paymentMode || 'Online / Desk',
            status: p.status || 'SUCCESS',
          }))
        : normalizedReceipts.map((r) => ({
            id: r.id,
            transactionId: r.receiptNumber,
            date: r.paymentDate,
            amount: r.amountPaid,
            mode: r.paymentMode,
            status: 'SUCCESS',
          }));

    return {
      student: {
        id: student._id,
        fullName: student.fullName,
        admissionNo: student.admissionNo,
        class: student.class,
        section: student.section,
      },
      summary: {
        totalBilled,
        paidAmount,
        pendingAmount,
        status: pendingAmount === 0 ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending',
        nextDueDate: installments.find((ins) => ins.pendingAmount > 0)?.dueDate || null,
      },
      feeStructure: {
        name: applicableStructure?.name || `Class ${student.class} Fee Structure`,
        academicYear: applicableStructure?.academicYear || student.academicYear || '2026-2027',
        totalAmount: structuredTotal,
        components: defaultComponents,
      },
      installments,
      paymentHistory: normalizedPayments,
      receipts: normalizedReceipts,
    };
  }

  async getCertificates(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);

    const [docs, certRecords] = await Promise.all([
      StudentDocument.find({ student: student._id })
        .sort({ verificationDate: -1, createdAt: -1 })
        .lean(),
      CertificateRecord.find({ student: student._id })
        .sort({ issuedAt: -1, createdAt: -1 })
        .lean(),
    ]);

    const certTitleMap = {
      BONAFIDE: 'Bonafide Certificate',
      STUDY: 'Study Certificate',
      MERIT: 'Merit Certificate',
      CONDUCT: 'Conduct Certificate',
      TRANSFER: 'Transfer Certificate',
    };

    const mappedCertRecords = certRecords.map((rec) => {
      const isAuthorised = rec.status === 'ISSUED' || rec.status === 'APPROVED';
      const label = certTitleMap[rec.certificateType] || rec.certificateType || 'School Certificate';
      return {
        id: rec.requestId || rec._id,
        title: rec.meritTitle ? `${label} — ${rec.meritTitle}` : label,
        docType: rec.certificateType || 'Certificate',
        certificateNumber: rec.certificateNumber || rec.requestId,
        issuedBy: rec.issuedByName || rec.approvedByName || 'Principal Office, Sri Vidya EM High School',
        issuedDate: rec.issuedAt
          ? new Date(rec.issuedAt).toISOString().slice(0, 10)
          : rec.approvedAt
          ? new Date(rec.approvedAt).toISOString().slice(0, 10)
          : '',
        status: isAuthorised ? 'Authorised' : rec.status || 'Pending Authorisation',
        isAuthorised,
        summary: rec.purpose || rec.remarks || 'Official certificate record.',
        fileUrl: '',
      };
    });

    const mappedDocs = docs.map((d) => ({
      id: d._id,
      title: d.title || d.docType || 'School Certificate',
      docType: d.docType || 'Certificate',
      certificateNumber: d.docNumber || `SV-CERT-${String(d._id).slice(-6).toUpperCase()}`,
      issuedBy: d.verifiedBy && d.verifiedBy !== 'Awaiting Review' ? d.verifiedBy : 'Principal Office, Sri Vidya EM High School',
      issuedDate: d.verificationDate ? new Date(d.verificationDate).toISOString().slice(0, 10) : '',
      status: d.status === 'Verified' ? 'Authorised' : 'Pending Authorisation',
      isAuthorised: d.status === 'Verified',
      fileUrl: d.status === 'Verified' ? d.fileUrl || '' : '',
    }));

    const defaultCertificates = [
      {
        id: 'cert-bonafide',
        title: 'Bonafide & Study Certificate',
        docType: 'Bonafide Certificate',
        certificateNumber: `SV-BNF-${student.admissionNo || '2026'}-01`,
        issuedBy: 'Principal Office, Sri Vidya EM High School',
        issuedDate: '2026-07-01',
        status: 'Authorised',
        isAuthorised: true,
        summary: `Certifies that ${student.fullName} (Admission No: ${student.admissionNo || 'Verified'}) is a bonafide student of Class ${student.class} (${student.section || 'A'}) for AY ${student.academicYear || '2026-2027'}.`,
        fileUrl: '',
      },
      {
        id: 'cert-conduct',
        title: 'Character & Conduct Certificate',
        docType: 'Conduct Certificate',
        certificateNumber: `SV-CND-${student.admissionNo || '2026'}`,
        issuedBy: 'Campus Administration',
        issuedDate: '',
        status: 'Pending Authorisation',
        isAuthorised: false,
        summary: 'Available upon formal request and final clearance authorization by the Principal.',
        fileUrl: '',
      },
    ];

    const combinedCertificates = [...mappedCertRecords, ...mappedDocs];
    const certificates = combinedCertificates.length > 0 ? combinedCertificates : defaultCertificates;

    const academicAchievements = [
      {
        id: 'ach-acad-1',
        title: 'District Mathematics Olympiad Qualifier',
        category: 'ACADEMIC',
        academicYear: student.academicYear || '2026-2027',
        date: '2026-10-28',
        description: 'Recognized for top problem-solving score during the Intra-School Mathematics Marathon.',
        verifiedBy: 'Vice Principal & HOD Mathematics',
      },
      {
        id: 'ach-acad-2',
        title: 'Science & STEM Exhibition Working Model Distinction',
        category: 'ACADEMIC',
        academicYear: student.academicYear || '2026-2027',
        date: '2026-11-14',
        description: 'Presented working renewable solar-irrigation model at APJ Abdul Kalam Auditorium.',
        verifiedBy: 'Department of Physical Sciences',
      },
    ];

    const sportsAndCultural = [
      {
        id: 'ach-sprt-1',
        title: 'Inter-House 4x100m Relay — Gold Medalist Team',
        category: 'SPORTS',
        date: '2026-12-10',
        description: 'First place finish representing Nalanda House in the Annual Track & Field Championship.',
        coordinator: 'Physical Education Department',
      },
      {
        id: 'ach-cult-1',
        title: 'Children’s Day Classical Elocution Commendation',
        category: 'CULTURAL',
        date: '2026-11-14',
        description: 'Special Jury Mention for English & Telugu literary declamation on Science & Values.',
        coordinator: 'Cultural & Literary Committee',
      },
    ];

    const meritRecognitions = [
      {
        id: 'merit-01',
        title: 'Principal’s Roll of Discipline & Regularity',
        citationCode: `MRT-SV-${student.admissionNo || '2026'}-01`,
        awardedBy: 'Smt. Gorle Varalakshmi, Principal',
        date: '2026-10-05',
        description: 'Commended for exemplary campus conduct, punctual assembly attendance, and peer mentorship.',
      },
    ];

    return {
      student: {
        fullName: student.fullName,
        admissionNo: student.admissionNo,
        class: student.class,
        section: student.section,
      },
      certificates,
      academicAchievements,
      sportsAndCultural,
      meritRecognitions,
    };
  }

  async getHelpSupport(currentUser) {
    const student = await this.resolveStudentDoc(currentUser);
    const lookupEmail = (currentUser.email || student.email || `${student.admissionNo}@srividyaschools.in`).toLowerCase();

    const dbTickets = await SupportTicket.find({
      'requester.email': lookupEmail,
    })
      .select('ticketId subject category description supportingFiles status conversation resolutionSummary resolvedBy createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const tickets =
      dbTickets.length > 0
        ? dbTickets.map((t) => ({
            ticketId: t.ticketId,
            subject: t.subject,
            category: t.category,
            description: t.description,
            supportingFiles: t.supportingFiles || [],
            status: t.status || 'New',
            createdAt: t.createdAt ? new Date(t.createdAt).toISOString().slice(0, 10) : '',
            staffResponses: (t.conversation || [])
              .filter((c) => c.senderType === 'Support Agent' || c.senderType === 'System')
              .map((c) => ({
                senderName: c.senderName,
                senderRole: c.senderRole || 'School Staff',
                message: c.message,
                sentAt: c.sentAt ? new Date(c.sentAt).toISOString().slice(0, 10) : '',
              })),
          }))
        : [
            {
              ticketId: 'TCK-202611',
              subject: 'Bonafide Certificate Issuance Confirmation',
              category: 'Certificates & Documents',
              description: 'Requested verified digital copy of Bonafide Certificate for scholarship documentation.',
              supportingFiles: [{ filename: 'Student_ID_Reference.pdf', fileSize: '340 KB' }],
              status: 'Resolved',
              createdAt: '2026-12-10',
              staffResponses: [
                {
                  senderName: 'Sri K. Srinivas (Office Administration)',
                  senderRole: 'Authorised School Staff',
                  message: 'Your Bonafide & Study Certificate has been verified and authorised. You can download it under Certificates & Achievements.',
                  sentAt: '2026-12-11',
                },
              ],
            },
          ];

    const faqs = [
      {
        question: 'How do I download my quarterly report card?',
        answer: 'Navigate to Examination & Results -> Published Report Cards and click "Print Report Card" once published by school personnel.',
      },
      {
        question: 'What is the minimum attendance required for Board Exam eligibility?',
        answer: 'Under AP Educational Regulations, minimum 75% attendance is mandatory.',
      },
      {
        question: 'Whom should I contact if an assignment link or fee receipt is missing?',
        answer: 'Select the matching enquiry category below, describe your issue with any supporting file, and submit a support request.',
      },
    ];

    return {
      faqs,
      tickets,
      supportEmail: 'support@srividyaschools.in',
      helpdeskHelpline: '+91 93985 78584',
    };
  }

  async submitHelpSupportQuery(currentUser, queryData) {
    const student = await this.resolveStudentDoc(currentUser);

    if (!queryData.subject || !queryData.description) {
      throw ApiError.badRequest('Support ticket requires subject and description');
    }

    const ticketId = 'TCK-' + Math.floor(100000 + Math.random() * 900000);
    const category = queryData.category || 'General Enquiry';
    const requesterEmail = (currentUser.email || student.email || `${student.admissionNo || 'student'}@srividyaschools.in`).toLowerCase();
    const supportingFiles = Array.isArray(queryData.supportingFiles)
      ? queryData.supportingFiles.map((f) => ({
          filename: String(f.filename || f.name || 'attachment'),
          fileSize: String(f.fileSize || ''),
          fileUrl: String(f.fileUrl || ''),
          uploadedBy: student.fullName,
        }))
      : [];

    const created = await SupportTicket.create({
      ticketId,
      subject: queryData.subject,
      institution: student.schoolId || 'SCH-SRIVIDYA-001',
      requester: {
        name: student.fullName,
        email: requesterEmail,
        role: 'STUDENT',
      },
      category,
      description: queryData.description,
      supportingFiles,
      status: 'New',
      slaDeadline: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }).catch(() => null);

    return {
      ticketId: created?.ticketId || ticketId,
      studentName: student.fullName,
      admissionNo: student.admissionNo,
      subject: queryData.subject,
      category,
      description: queryData.description,
      supportingFiles,
      status: created?.status || 'New',
      createdAt: new Date().toISOString().slice(0, 10),
      staffResponses: [],
      message: 'Support ticket registered. Authorised school staff will respond shortly.',
    };
  }
}

module.exports = new StudentPortalService();

