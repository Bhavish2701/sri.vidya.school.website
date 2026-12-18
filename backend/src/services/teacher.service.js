const mongoose = require('mongoose');
const { Teacher } = require('../models/teacher.model');
const { Student } = require('../models/student.model');
const { Leave } = require('../models/leave.model');
const { Notification } = require('../models/notification.model');
const QueryFeatures = require('../utils/queryFeatures');
const ApiError = require('../utils/apiError');

class TeacherService {
  async getTeacherDocByUser(userId) {
    return await Teacher.findOne({ user: userId });
  }

  async getTeachers(queryString = {}, currentUser = null) {
    const baseFilter = {};

    if (currentUser && currentUser.role === 'TEACHER') {
      baseFilter.status = 'ACTIVE';
    }

    const mongooseQuery = Teacher.find(baseFilter).select(
      'employeeId fullName gender qualification specialization email phone status assignedClasses joiningDate'
    );

    const queryFeatures = new QueryFeatures(mongooseQuery, queryString)
      .search(['fullName', 'employeeId', 'specialization', 'qualification', 'email', 'phone'])
      .filter()
      .sort('fullName:asc')
      .paginate(50, 500);

    const result = await queryFeatures.execute();

    if (currentUser && currentUser.role !== 'TEACHER' && Number(queryString.page || 1) === 1) {
      const { User } = require('../models/user.model');
      const execFilter = { role: { $in: ['PRINCIPAL', 'VICE_PRINCIPAL'] }, isActive: { $ne: false } };
      if (queryString.search) {
        const sRe = new RegExp(String(queryString.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        execFilter.$or = [{ fullName: sRe }, { email: sRe }, { phone: sRe }, { role: sRe }];
      }
      const execUsers = await User.find(execFilter).select('username email fullName role phone createdAt').lean();
      const existingEmails = new Set((result.records || []).map(r => String(r.email || '').toLowerCase()).filter(Boolean));
      const execRecords = execUsers
        .filter(u => !existingEmails.has(String(u.email || '').toLowerCase()))
        .sort((a, b) => (a.role === 'PRINCIPAL' ? -1 : 1))
        .map(u => ({
          _id: u._id,
          employeeId: u.role === 'PRINCIPAL' ? 'SV-EXEC-001' : 'SV-EXEC-002',
          fullName: u.fullName,
          designation: u.role === 'PRINCIPAL' ? 'Principal' : 'Vice Principal',
          department: 'Administration',
          qualification: u.role === 'PRINCIPAL' ? 'Executive Principal' : 'Vice Principal',
          specialization: u.role === 'PRINCIPAL' ? 'Non-Teaching (Administration)' : 'Academic Administration',
          email: u.email,
          phone: u.phone || '',
          status: 'ACTIVE',
          assignedClasses: [],
          joiningDate: u.createdAt,
          isExecutiveLeadership: true,
        }));
      result.records = [...execRecords, ...(result.records || [])];
    }

    return result;
  }

  async getNonTeachingStaff() {
    const { User } = require('../models/user.model');
    const users = await User.find({
      role: { $in: ['OFFICE', 'VICE_PRINCIPAL', 'PRINCIPAL', 'SUPER_ADMIN'] },
      isActive: true,
    })
      .select('username email fullName role phone createdAt')
      .sort({ createdAt: 1 })
      .lean();

    const roleLabelMap = {
      OFFICE: 'Office Administrator & Clerk',
      VICE_PRINCIPAL: 'Vice Principal',
      PRINCIPAL: 'Principal',
      SUPER_ADMIN: 'System Administrator',
    };
    const deptMap = {
      OFFICE: 'Administrative Office',
      VICE_PRINCIPAL: 'School Leadership',
      PRINCIPAL: 'Administration',
      SUPER_ADMIN: 'IT & Governance',
    };

    return users.map((u, idx) => {
      const empId = 'SV-STF-' + String(idx + 1).padStart(4, '0');
      return {
        _id: u._id,
        id: empId,
        employeeId: empId,
        name: u.fullName || u.username,
        fullName: u.fullName || u.username,
        role: roleLabelMap[u.role] || u.role,
        designation: roleLabelMap[u.role] || u.role,
        dept: deptMap[u.role] || 'Administrative Office',
        department: deptMap[u.role] || 'Administrative Office',
        phone: u.phone || '',
        email: u.email || '',
        reportingManager: 'Principal Smt. Gorle Varalakshmi',
        employmentType: 'Permanent (Full Time)',
        shift: '08:00 AM - 04:30 PM (Main Office)',
        joiningDate: u.createdAt ? new Date(u.createdAt).toISOString().split('T')[0] : '',
        status: 'Active',
        accountStatus: 'Active',
        assignedResponsibilities: u.role === 'OFFICE'
          ? ['Admissions & Fee Desk', 'Student Records & TC Verification']
          : ['Institutional Governance & Approvals'],
      };
    });
  }

  async getTeacherById(id, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid teacher ID format: '${id}'`);
    }

    const teacher = await Teacher.findById(id).populate('user', 'username email isActive lastLogin');
    if (!teacher) {
      throw ApiError.notFound(`Teacher with ID '${id}' not found`);
    }

    return teacher;
  }

  async getMyProfile(currentUser) {
    let teacher = await this.getTeacherDocByUser(currentUser._id);
    if (!teacher) {
      teacher = await Teacher.findOne({ email: currentUser.email });
    }
    if (!teacher && currentUser.username) {
      teacher = await Teacher.findOne({ employeeId: String(currentUser.username).trim().toUpperCase() });
    }
    if (!teacher) {
      throw ApiError.notFound('Teacher profile not found for the authenticated user');
    }
    return teacher;
  }

  async getRetiredEmployeeIdsCollection() {
    return mongoose.connection.db.collection('retired_employee_ids');
  }

  async getEmployeeSequenceCollection() {
    return mongoose.connection.db.collection('employee_sequences');
  }

  async isEmployeeIdRetired(employeeId) {
    if (!employeeId || !mongoose.connection.db) return false;
    const col = await this.getRetiredEmployeeIdsCollection();
    const found = await col.findOne({ employeeId: employeeId.trim().toUpperCase() });
    return Boolean(found);
  }

  async retireEmployeeId(employeeId) {
    if (!employeeId || !mongoose.connection.db) return;
    const normalized = employeeId.trim().toUpperCase();
    const col = await this.getRetiredEmployeeIdsCollection();
    await col.updateOne(
      { employeeId: normalized },
      { $setOnInsert: { employeeId: normalized, retiredAt: new Date() } },
      { upsert: true }
    );
    const match = normalized.match(/^SV-TEA-(\d+)$/);
    if (match) {
      const seqNum = parseInt(match[1], 10);
      const seqCol = await this.getEmployeeSequenceCollection();
      await seqCol.updateOne(
        { _id: 'TEACHER_EMP_ID' },
        { $max: { seq: seqNum } },
        { upsert: true }
      );
    }
  }

  async generateNextTeacherEmployeeId() {
    const existing = await Teacher.find({}, 'employeeId').lean();
    let maxSeq = 0;
    existing.forEach((t) => {
      const m = (t.employeeId || '').match(/^SV-TEA-(\d+)$/i);
      if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
    });
    if (mongoose.connection.db) {
      const retiredCol = await this.getRetiredEmployeeIdsCollection();
      const retiredDocs = await retiredCol.find({}).toArray();
      retiredDocs.forEach((r) => {
        const m = (r.employeeId || '').match(/^SV-TEA-(\d+)$/i);
        if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
      });
      const seqCol = await this.getEmployeeSequenceCollection();
      const seqDoc = await seqCol.findOne({ _id: 'TEACHER_EMP_ID' });
      if (seqDoc && typeof seqDoc.seq === 'number') {
        maxSeq = Math.max(maxSeq, seqDoc.seq);
      }
      const nextSeq = maxSeq + 1;
      await seqCol.updateOne(
        { _id: 'TEACHER_EMP_ID' },
        { $set: { seq: nextSeq } },
        { upsert: true }
      );
      return `SV-TEA-${String(nextSeq).padStart(3, '0')}`;
    }
    return `SV-TEA-${String(maxSeq + 1).padStart(3, '0')}`;
  }

  async createTeacher(teacherData, currentUser = null) {
    let employeeId = (teacherData.employeeId || '').trim().toUpperCase();
    if (!employeeId) {
      employeeId = await this.generateNextTeacherEmployeeId();
    }

    if (await this.isEmployeeIdRetired(employeeId)) {
      throw ApiError.conflict(
        `Employee ID '${employeeId}' was permanently retired and cannot be reused`,
        'RETIRED_EMPLOYEE_ID'
      );
    }

    const existingEmp = await Teacher.findOne({ employeeId });
    if (existingEmp) {
      throw ApiError.conflict(`Teacher with employee ID '${employeeId}' already exists`, 'DUPLICATE_EMPLOYEE_ID');
    }

    const existingEmail = await Teacher.findOne({ email: teacherData.email.trim().toLowerCase() });
    if (existingEmail) {
      throw ApiError.conflict(`Teacher with email '${teacherData.email}' already exists`, 'DUPLICATE_EMAIL');
    }

    const cleanEmail = teacherData.email.trim().toLowerCase();
    const { User } = require('../models/user.model');
    let linkedUser = await User.findOne({
      $or: [{ username: employeeId.toLowerCase() }, { email: cleanEmail }],
    });
    if (!linkedUser) {
      linkedUser = await User.create({
        username: employeeId.toLowerCase(),
        email: cleanEmail,
        password: teacherData.defaultPassword || 'Srividya@2026',
        fullName: teacherData.fullName,
        phone: teacherData.phone || '',
        role: 'TEACHER',
        isActive: (teacherData.status || 'ACTIVE') !== 'INACTIVE',
      });
    }

    const newTeacher = await Teacher.create({
      ...teacherData,
      gender: (teacherData.gender || 'other').toLowerCase(),
      employeeId,
      email: cleanEmail,
      user: linkedUser._id,
    });

    const match = employeeId.match(/^SV-TEA-(\d+)$/);
    if (match && mongoose.connection.db) {
      const seqCol = await this.getEmployeeSequenceCollection();
      await seqCol.updateOne(
        { _id: 'TEACHER_EMP_ID' },
        { $max: { seq: parseInt(match[1], 10) } },
        { upsert: true }
      );
    }

    return newTeacher;
  }

  async updateTeacher(id, updateData, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid teacher ID format: '${id}'`);
    }

    const teacher = await Teacher.findById(id);
    if (!teacher) {
      throw ApiError.notFound(`Teacher with ID '${id}' not found`);
    }

    if (currentUser && currentUser.role === 'TEACHER') {
      const isOwnProfile =
        teacher.user && teacher.user.toString() === currentUser._id.toString();
      if (!isOwnProfile && teacher.email !== currentUser.email) {
        throw ApiError.forbidden('Teachers are authorized to edit only their own profile');
      }

      const allowedSelfUpdates = ['phone', 'address', 'bloodGroup'];
      Object.keys(updateData).forEach((key) => {
        if (!allowedSelfUpdates.includes(key)) {
          delete updateData[key];
        }
      });
    }

    if (updateData.employeeId) {
      const normalizedEmp = updateData.employeeId.trim().toUpperCase();
      if (normalizedEmp !== teacher.employeeId) {
        const dup = await Teacher.findOne({ employeeId: normalizedEmp });
        if (dup) {
          throw ApiError.conflict(`Employee ID '${normalizedEmp}' is already registered`, 'DUPLICATE_EMPLOYEE_ID');
        }
        updateData.employeeId = normalizedEmp;
      }
    }

    Object.assign(teacher, updateData);
    await teacher.save();

    return teacher;
  }

  async deleteTeacher(id, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid teacher ID format: '${id}'`);
    }

    const teacher = await Teacher.findById(id);
    if (!teacher) {
      throw ApiError.notFound(`Teacher with ID '${id}' not found`);
    }

    await this.retireEmployeeId(teacher.employeeId);
    await Teacher.findByIdAndDelete(id);

    return {
      id: teacher._id,
      employeeId: teacher.employeeId,
      fullName: teacher.fullName,
      deleted: true,
      employeeIdRetired: true,
    };
  }

  async getTimetable(teacherId, currentUser = null) {
    let teacher;
    if (teacherId === 'me' || !teacherId) {
      teacher = await this.getMyProfile(currentUser);
    } else {
      teacher = await this.getTeacherById(teacherId, currentUser);
    }

    return {
      teacherId: teacher._id,
      employeeId: teacher.employeeId,
      fullName: teacher.fullName,
      timetable: teacher.timetable || [],
    };
  }

  async updateTimetable(teacherId, timetableData, currentUser = null) {
    const teacher = await this.getTeacherById(teacherId, currentUser);
    teacher.timetable = timetableData;
    await teacher.save();

    return {
      teacherId: teacher._id,
      employeeId: teacher.employeeId,
      timetable: teacher.timetable,
    };
  }

  async getTeacherDashboard(currentUser) {
    let teacher = await this.getTeacherDocByUser(currentUser._id);
    if (!teacher) {
      teacher = await Teacher.findOne({ email: currentUser.email });
    }

    if (!teacher) {
      teacher = await Teacher.findOne({ status: 'ACTIVE' });
    }

    if (!teacher) {
      return {
        assignedClassesCount: 0,
        totalStudentsCount: 0,
        todayPeriodsCount: 0,
        pendingLeavesCount: 0,
        unreadNotificationsCount: 0,
        leaveBalance: { casual: 12, sick: 10, earned: 15 },
      };
    }

    const assigned = teacher.assignedClasses || [];
    const assignedClassesCount = assigned.length;

    let totalStudentsCount = 0;
    if (assigned.length > 0) {
      const classFilters = assigned.map((a) => ({
        class: a.class,
        ...(a.section ? { section: a.section } : {}),
      }));
      totalStudentsCount = await Student.countDocuments({
        status: 'ACTIVE',
        $or: classFilters,
      });
    }

    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayName = days[new Date().getDay()];
    const todaySchedule = (teacher.timetable || []).find((s) => s.day === todayName);
    const todayPeriods = todaySchedule ? todaySchedule.periods : [];

    const pendingLeavesCount = await Leave.countDocuments({
      teacher: teacher._id,
      status: 'PENDING',
    });

    const unreadNotificationsCount = await Notification.countDocuments({
      $or: [
        { recipientUser: currentUser._id, isRead: false },
        { recipientRole: 'TEACHER', isRead: false },
      ],
    });

    return {
      teacher: {
        id: teacher._id,
        employeeId: teacher.employeeId,
        fullName: teacher.fullName,
        qualification: teacher.qualification,
        specialization: teacher.specialization,
      },
      metrics: {
        assignedClassesCount,
        totalStudentsCount,
        todayPeriodsCount: todayPeriods.length,
        pendingLeavesCount,
        unreadNotificationsCount,
      },
      assignedClasses: assigned,
      todaySchedule: {
        day: todayName,
        periods: todayPeriods,
      },
      leaveBalance: teacher.leaveBalance,
    };
  }

  async applyLeave(currentUser, leaveData) {
    const teacher = await this.getMyProfile(currentUser);

    const start = new Date(leaveData.startDate);
    const end = new Date(leaveData.endDate);

    if (end < start) {
      throw ApiError.badRequest('End date cannot precede start date');
    }

    const diffTime = Math.abs(end - start);
    const daysCount = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    const leave = await Leave.create({
      teacher: teacher._id,
      user: currentUser._id,
      leaveType: leaveData.leaveType || 'CASUAL',
      startDate: start,
      endDate: end,
      daysCount,
      reason: leaveData.reason,
      status: 'PENDING',
    });

    await Notification.create({
      title: `New Leave Application - ${teacher.fullName}`,
      message: `${teacher.fullName} (${teacher.employeeId}) has requested ${daysCount} day(s) ${leave.leaveType} leave from ${start.toDateString()} to ${end.toDateString()}.`,
      type: 'LEAVE_STATUS',
      recipientRole: 'MANAGEMENT',
      senderUser: currentUser._id,
    });

    return leave;
  }

  async getLeaves(currentUser, queryString = {}) {
    const filter = {};

    if (currentUser && currentUser.role === 'TEACHER') {
      const teacher = await this.getTeacherDocByUser(currentUser._id);
      if (teacher) {
        filter.teacher = teacher._id;
      } else {
        filter.user = currentUser._id;
      }
    }

    if (queryString.status) {
      const upperStatus = queryString.status.toUpperCase();
      filter.status = upperStatus;
      if (upperStatus === 'PENDING' || upperStatus === 'APPLIED') {
        const istDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
        filter.endDate = { $gte: new Date(`${istDateStr}T00:00:00.000+05:30`) };
      }
    }

    const leaves = await Leave.find(filter)
      .populate('teacher', 'fullName employeeId specialization department status phone')
      .populate('reviewedBy', 'fullName role')
      .populate('user', 'fullName email')
      .sort({ createdAt: -1 });

    return leaves;
  }

  async reviewLeave(leaveId, currentUser, { status, reviewRemarks = '' }) {
    if (!mongoose.Types.ObjectId.isValid(leaveId)) {
      throw ApiError.badRequest(`Invalid leave ID: '${leaveId}'`);
    }

    const leave = await Leave.findById(leaveId).populate('teacher');
    if (!leave) {
      throw ApiError.notFound(`Leave request '${leaveId}' not found`);
    }

    if (leave.status !== 'PENDING' && leave.status !== 'APPLIED') {
      throw ApiError.badRequest(`This leave request has already been ${leave.status.toLowerCase()}`);
    }

    const { User } = require('../models/user.model');
    const reviewer = currentUser || (await User.findOne({ role: 'PRINCIPAL' })) || { _id: null, fullName: 'Principal Smt. Gorle Varalakshmi' };

    leave.status = status;
    leave.reviewedBy = reviewer._id;
    leave.reviewRemarks = reviewRemarks;
    await leave.save();

    if (leave.teacher) {
      const teacher = await Teacher.findById(leave.teacher._id);
      if (teacher) {
        if (status === 'APPROVED') {
          teacher.status = 'ON_LEAVE';
          if (teacher.leaveBalance) {
            const typeKey = leave.leaveType.toLowerCase();
            if (teacher.leaveBalance[typeKey] !== undefined) {
              teacher.leaveBalance[typeKey] = Math.max(0, teacher.leaveBalance[typeKey] - leave.daysCount);
            }
          }
        } else if (status === 'REJECTED') {
          const otherActiveLeaves = await Leave.countDocuments({
            _id: { $ne: leave._id },
            teacher: teacher._id,
            status: 'APPROVED',
            startDate: { $lte: new Date() },
            endDate: { $gte: new Date() }
          });
          if (otherActiveLeaves === 0) {
            teacher.status = 'ACTIVE';
          }
        }
        await teacher.save();
      }
    }

    if (leave.user) {
      await Notification.create({
        title: `Leave Application ${status}`,
        message: `Your leave request for ${leave.daysCount} day(s) has been ${status.toLowerCase()} by ${reviewer.fullName || 'Principal Smt. Gorle Varalakshmi'}. Remarks: ${reviewRemarks || 'None'}`,
        type: 'LEAVE_STATUS',
        recipientUser: leave.user,
        recipientRole: 'TEACHER',
        senderUser: reviewer._id || leave.user,
      });
    }

    return leave;
  }

  async getNotifications(currentUser) {
    const roleFilter = ['PRINCIPAL', 'VICE_PRINCIPAL'].includes(currentUser.role)
      ? { recipientRole: { $in: [currentUser.role, 'MANAGEMENT'] } }
      : { recipientRole: currentUser.role };

    const notifications = await Notification.find({
      $or: [
        { recipientUser: currentUser._id },
        roleFilter,
        { recipientRole: 'ALL' },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return {
      notifications,
      unreadCount,
    };
  }

  async markNotificationRead(notificationId, currentUser) {
    if (!mongoose.Types.ObjectId.isValid(notificationId)) {
      throw ApiError.badRequest(`Invalid notification ID: '${notificationId}'`);
    }

    const notification = await Notification.findByIdAndUpdate(
      notificationId,
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      throw ApiError.notFound('Notification not found');
    }

    return notification;
  }

  async createNotification(currentUser, notificationData) {
    const notification = await Notification.create({
      title: notificationData.title,
      message: notificationData.message,
      type: notificationData.type || 'ANNOUNCEMENT',
      recipientRole: notificationData.recipientRole || 'TEACHER',
      recipientUser: notificationData.recipientUser || null,
      senderUser: currentUser._id,
    });

    return notification;
  }
}

module.exports = new TeacherService();
