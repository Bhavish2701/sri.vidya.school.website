const mongoose = require('mongoose');
const { Teacher, TEACHER_STATUS } = require('../models/teacher.model');
const { Student } = require('../models/student.model');
const ClassSection = require('../models/classSection.model');
const { Leave } = require('../models/leave.model');
const { Notification } = require('../models/notification.model');
const QueryFeatures = require('../utils/queryFeatures');
const ApiError = require('../utils/apiError');

const ACCOUNT_PROVISIONING_ROLES = new Set(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL']);

class TeacherService {
  async getTeacherDocByUser(userId) {
    return await Teacher.findOne({ user: userId });
  }

  async getTeachers(queryString = {}, currentUser = null) {
    const baseFilter = {};

    if (currentUser && currentUser.role === 'TEACHER') {
      baseFilter.status = 'ACTIVE';
    }

    const mongooseQuery = Teacher.find(baseFilter)
      .select(
        'employeeId fullName gender staffCategory designation department employmentType qualification experienceYears specialization email phone address emergencyContact bloodGroup status accountStatus assignedClasses assignedSubjects permissions joiningDate academicYear user'
      )
      .populate('user', 'username email isActive accountStatus role lastLogin');

    const queryFeatures = new QueryFeatures(mongooseQuery, queryString)
      .search(['fullName', 'employeeId', 'designation', 'department', 'specialization', 'qualification', 'email', 'phone'])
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
    const canProvisionAccount = Boolean(
      currentUser && ACCOUNT_PROVISIONING_ROLES.has(String(currentUser.role || '').toUpperCase())
    );

    if (
      !canProvisionAccount &&
      (teacherData.createAccount === true ||
        teacherData.provisionAccount === true ||
        teacherData.defaultPassword ||
        teacherData.permissions !== undefined)
    ) {
      throw ApiError.forbidden(
        'Account creation and permission assignment are restricted to the Super Admin.'
      );
    }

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

    const cleanEmail = teacherData.email.trim().toLowerCase();
    const existingEmail = await Teacher.findOne({ email: cleanEmail });
    if (existingEmail) {
      throw ApiError.conflict(`Teacher with email '${teacherData.email}' already exists`, 'DUPLICATE_EMAIL');
    }

    const { User } = require('../models/user.model');
    let linkedUser = null;
    if (canProvisionAccount && teacherData.createAccount !== false) {
      linkedUser = await User.findOne({
        $or: [{ username: employeeId.toLowerCase() }, { email: cleanEmail }],
      });
      if (!linkedUser) {
        const crypto = require('crypto');
        linkedUser = await User.create({
          username: employeeId.toLowerCase(),
          email: cleanEmail,
          password: teacherData.defaultPassword || crypto.randomBytes(12).toString('base64url'),
          fullName: teacherData.fullName,
          phone: teacherData.phone || '',
          role: 'TEACHER',
          isActive: (teacherData.status || 'ACTIVE') !== 'INACTIVE',
          assignedClasses: Array.isArray(teacherData.assignedClasses) ? teacherData.assignedClasses : [],
        });
      }
    }

    const cleanPayload = { ...teacherData };
    delete cleanPayload.createAccount;
    delete cleanPayload.provisionAccount;
    delete cleanPayload.defaultPassword;
    if (!cleanPayload.bloodGroup) delete cleanPayload.bloodGroup;
    if (!canProvisionAccount) {
      delete cleanPayload.permissions;
      delete cleanPayload.accountStatus;
      delete cleanPayload.user;
    }

    const newTeacher = await Teacher.create({
      ...cleanPayload,
      gender: (teacherData.gender || 'other').toLowerCase(),
      employeeId,
      email: cleanEmail,
      user: linkedUser ? linkedUser._id : undefined,
      accountStatus: linkedUser ? (linkedUser.isActive === false ? 'DISABLED' : 'ACTIVE') : 'PENDING_PROVISIONING',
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

    const canProvisionAccount = Boolean(
      currentUser && ACCOUNT_PROVISIONING_ROLES.has(String(currentUser.role || '').toUpperCase())
    );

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

    if (!canProvisionAccount && (updateData.permissions !== undefined || updateData.accountStatus !== undefined || updateData.user !== undefined)) {
      throw ApiError.forbidden(
        'Account creation and permission assignment are restricted to the Super Admin.'
      );
    }

    const cleanUpdate = { ...updateData };
    if (cleanUpdate.bloodGroup === '') delete cleanUpdate.bloodGroup;
    const auditReason = cleanUpdate.auditReason || cleanUpdate.reason || '';
    delete cleanUpdate.auditReason;
    delete cleanUpdate.reason;

    if (cleanUpdate.employeeId) {
      const normalizedEmp = cleanUpdate.employeeId.trim().toUpperCase();
      if (normalizedEmp !== teacher.employeeId) {
        if (await this.isEmployeeIdRetired(normalizedEmp)) {
          throw ApiError.conflict(
            `Employee ID '${normalizedEmp}' was permanently retired and cannot be reused`,
            'RETIRED_EMPLOYEE_ID'
          );
        }
        const dup = await Teacher.findOne({ employeeId: normalizedEmp, _id: { $ne: teacher._id } });
        if (dup) {
          throw ApiError.conflict(`Employee ID '${normalizedEmp}' is already registered`, 'DUPLICATE_EMPLOYEE_ID');
        }
        cleanUpdate.employeeId = normalizedEmp;
      }
    }

    Object.assign(teacher, cleanUpdate);
    await teacher.save();

    if (teacher.user && Array.isArray(cleanUpdate.assignedClasses)) {
      const { User } = require('../models/user.model');
      await User.findByIdAndUpdate(teacher.user, {
        $set: { assignedClasses: teacher.assignedClasses },
      });
    }

    if (auditReason && currentUser) {
      try {
        const auditLogService = require('./auditLog.service');
        await auditLogService.logSensitiveChange({
          user: currentUser.fullName || currentUser.username || 'Staff',
          userId: currentUser._id,
          role: currentUser.role || 'OFFICE',
          action: 'TEACHER_PROFILE_UPDATED',
          module: 'TEACHERS',
          recordReference: `${teacher.employeeId} (${teacher.fullName})`,
          reason: auditReason,
          changedFields: Object.keys(cleanUpdate).map((k) => ({ field: k, oldValue: 'Previous', newValue: String(cleanUpdate[k] ?? '') })),
          result: 'SUCCESS',
        });
      } catch (_) {}
    }

    return await Teacher.findById(teacher._id).populate('user', 'username email isActive accountStatus role lastLogin');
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
    const leaveService = require('./leave.service');
    return leaveService.reviewLeave(leaveId, currentUser, { status, reviewRemarks });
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

  async previewNextTeacherEmployeeId(category = 'Teaching') {
    const prefix = String(category).toLowerCase().includes('non') ? 'SV-STF-' : 'SV-TEA-';
    const existing = await Teacher.find({}, 'employeeId').lean();
    let maxSeq = 0;
    const escaped = prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const rx = new RegExp(`^${escaped}(\\d+)$`, 'i');
    existing.forEach((t) => {
      const m = rx.exec(t.employeeId || '');
      if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
    });
    if (mongoose.connection.db && prefix === 'SV-TEA-') {
      const retiredCol = await this.getRetiredEmployeeIdsCollection();
      const retiredDocs = await retiredCol.find({}).toArray();
      retiredDocs.forEach((r) => {
        const m = rx.exec(r.employeeId || '');
        if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
      });
      const seqCol = await this.getEmployeeSequenceCollection();
      const seqDoc = await seqCol.findOne({ _id: 'TEACHER_EMP_ID' });
      if (seqDoc && typeof seqDoc.seq === 'number') {
        maxSeq = Math.max(maxSeq, seqDoc.seq);
      }
    }
    return {
      nextEmployeeId: `${prefix}${String(maxSeq + 1).padStart(prefix === 'SV-STF-' ? 4 : 3, '0')}`,
      prefix,
      highestSequence: maxSeq,
      totalFaculty: existing.length,
    };
  }

  async checkEmployeeIdAvailability(employeeId, excludeTeacherId = null) {
    const cleaned = String(employeeId || '').trim().toUpperCase();
    if (!cleaned || cleaned.length < 3) {
      throw ApiError.badRequest('Employee ID must be at least 3 characters.');
    }
    if (await this.isEmployeeIdRetired(cleaned)) {
      return { employeeId: cleaned, available: false, retired: true, conflict: null };
    }
    const query = { employeeId: cleaned };
    if (excludeTeacherId && mongoose.Types.ObjectId.isValid(excludeTeacherId)) {
      query._id = { $ne: excludeTeacherId };
    }
    const conflict = await Teacher.findOne(query)
      .select('_id employeeId fullName designation department status')
      .lean();
    return {
      employeeId: cleaned,
      available: !conflict,
      retired: false,
      conflict: conflict || null,
    };
  }

  async updateEmployeeId(id, { employeeId, reason = '' } = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid teacher ID format: '${id}'`);
    }
    const nextEmpId = String(employeeId || '').trim().toUpperCase();
    if (!nextEmpId || nextEmpId.length < 3) {
      throw ApiError.badRequest('New Employee ID must be at least 3 characters.');
    }
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      throw ApiError.notFound(`Teacher with ID '${id}' not found`);
    }
    const oldEmpId = teacher.employeeId;
    if (oldEmpId === nextEmpId) return teacher;

    if (await this.isEmployeeIdRetired(nextEmpId)) {
      throw ApiError.conflict(`Employee ID '${nextEmpId}' was permanently retired and cannot be reused.`, 'RETIRED_EMPLOYEE_ID');
    }
    const dup = await Teacher.findOne({ employeeId: nextEmpId, _id: { $ne: teacher._id } }).lean();
    if (dup) {
      throw ApiError.conflict(`Employee ID '${nextEmpId}' is already assigned to ${dup.fullName}.`, 'DUPLICATE_EMPLOYEE_ID');
    }

    teacher.employeeId = nextEmpId;
    await teacher.save();

    try {
      const auditLogService = require('./auditLog.service');
      await auditLogService.logSensitiveChange({
        user: currentUser?.fullName || currentUser?.username || 'Sub Admin',
        userId: currentUser?._id,
        role: currentUser?.role || 'OFFICE',
        action: 'TEACHER_EMPLOYEE_ID_UPDATED',
        module: 'TEACHERS',
        recordReference: `${nextEmpId} (${teacher.fullName})`,
        reason: reason || `Employee ID updated from ${oldEmpId} to ${nextEmpId}`,
        changedFields: [{ field: 'employeeId', oldValue: oldEmpId, newValue: nextEmpId }],
        result: 'SUCCESS',
      });
    } catch (_) {}

    return await Teacher.findById(teacher._id).populate('user', 'username email isActive accountStatus role lastLogin');
  }

  async updateTeacherAllocations(id, { assignedSubjects, assignedClasses, reason = '' } = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid teacher ID format: '${id}'`);
    }
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      throw ApiError.notFound(`Teacher with ID '${id}' not found`);
    }

    if (Array.isArray(assignedSubjects)) {
      teacher.assignedSubjects = assignedSubjects
        .map((s) => String(s || '').trim())
        .filter(Boolean);
      if (teacher.assignedSubjects.length > 0 && !teacher.specialization) {
        teacher.specialization = teacher.assignedSubjects[0];
      }
    }

    if (Array.isArray(assignedClasses)) {
      const normalizedClasses = assignedClasses
        .filter((c) => c && c.class)
        .map((c) => ({
          class: String(c.class).trim(),
          section: String(c.section || 'A').trim().toUpperCase(),
          subject: String(c.subject || teacher.specialization || 'General').trim(),
          isClassTeacher: Boolean(c.isClassTeacher),
        }));

      teacher.assignedClasses = normalizedClasses;

      // Sync matching ClassSection classTeacher references
      for (const alloc of normalizedClasses) {
        if (alloc.isClassTeacher) {
          await ClassSection.updateMany(
            { className: alloc.class, section: alloc.section },
            { $set: { classTeacher: teacher._id } }
          );
        }
      }
    }

    await teacher.save();

    if (teacher.user) {
      const { User } = require('../models/user.model');
      await User.findByIdAndUpdate(teacher.user, {
        $set: { assignedClasses: teacher.assignedClasses },
      });
    }

    try {
      const auditLogService = require('./auditLog.service');
      await auditLogService.logSensitiveChange({
        user: currentUser?.fullName || currentUser?.username || 'Sub Admin',
        userId: currentUser?._id,
        role: currentUser?.role || 'OFFICE',
        action: 'TEACHER_ALLOCATIONS_UPDATED',
        module: 'TEACHERS',
        recordReference: `${teacher.employeeId} (${teacher.fullName})`,
        reason: reason || 'Updated subject and class teacher allocations',
        changedFields: [
          { field: 'assignedSubjects', oldValue: 'Previous', newValue: (teacher.assignedSubjects || []).join(', ') },
          {
            field: 'assignedClasses',
            oldValue: 'Previous',
            newValue: (teacher.assignedClasses || []).map((c) => `${c.class}-${c.section}:${c.subject}${c.isClassTeacher ? '(CT)' : ''}`).join('; '),
          },
        ],
        result: 'SUCCESS',
      });
    } catch (_) {}

    return await Teacher.findById(teacher._id).populate('user', 'username email isActive accountStatus role lastLogin');
  }

  async updateTeacherStatus(id, { status, reason = '' } = {}, currentUser = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid teacher ID format: '${id}'`);
    }
    const nextStatus = String(status || '').trim().toUpperCase();
    if (!TEACHER_STATUS.includes(nextStatus)) {
      throw ApiError.badRequest(`Invalid status '${status}'. Allowed: ${TEACHER_STATUS.join(', ')}`);
    }
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      throw ApiError.notFound(`Teacher with ID '${id}' not found`);
    }
    const prevStatus = teacher.status;
    teacher.status = nextStatus;
    await teacher.save();

    try {
      const auditLogService = require('./auditLog.service');
      await auditLogService.logSensitiveChange({
        user: currentUser?.fullName || currentUser?.username || 'Sub Admin',
        userId: currentUser?._id,
        role: currentUser?.role || 'OFFICE',
        action: 'TEACHER_STATUS_CHANGED',
        module: 'TEACHERS',
        recordReference: `${teacher.employeeId} (${teacher.fullName})`,
        reason: reason || `Employment status updated from ${prevStatus} to ${nextStatus}`,
        changedFields: [{ field: 'status', oldValue: prevStatus, newValue: nextStatus }],
        result: 'SUCCESS',
      });
    } catch (_) {}

    return await Teacher.findById(teacher._id).populate('user', 'username email isActive accountStatus role lastLogin');
  }

  async provisionTeacherAccount(id, { username, password, isActive = true, role } = {}, currentUser = null) {
    if (!currentUser || !ACCOUNT_PROVISIONING_ROLES.has(String(currentUser.role || '').toUpperCase())) {
      throw ApiError.forbidden(
        'Account creation is restricted to the Super Admin.'
      );
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid teacher ID format: '${id}'`);
    }
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      throw ApiError.notFound(`Teacher with ID '${id}' not found`);
    }

    const ALLOWED_EMPLOYEE_ROLES = new Set([
      'TEACHER',
      'SUB_ADMIN',
      'OFFICE',
      'ADMIN',
      'FINANCE',
      'TRANSPORT',
      'VICE_PRINCIPAL',
      'SUB_SUPER_ADMIN',
    ]);
    const normalizedRequestedRole = role ? String(role).trim().toUpperCase() : null;
    if (normalizedRequestedRole && !ALLOWED_EMPLOYEE_ROLES.has(normalizedRequestedRole)) {
      throw ApiError.badRequest(`Invalid employee role assignment: '${normalizedRequestedRole}'`);
    }
    const callerRole = String(currentUser.role || '').toUpperCase();
    const isPrincipalLevel = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(callerRole);
    const resolvedRole =
      normalizedRequestedRole && (isPrincipalLevel || !['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(normalizedRequestedRole))
        ? normalizedRequestedRole
        : null;

    const { User } = require('../models/user.model');
    let linkedUser = teacher.user ? await User.findById(teacher.user) : null;
    const prevRole = linkedUser?.role || 'NONE';
    const prevStatus = teacher.accountStatus || 'PENDING_PROVISIONING';

    if (!linkedUser) {
      const targetUsername = (username || teacher.employeeId).trim().toLowerCase();
      linkedUser = await User.findOne({ $or: [{ username: targetUsername }, { email: teacher.email }] });
      if (!linkedUser) {
        const crypto = require('crypto');
        linkedUser = await User.create({
          username: targetUsername,
          email: teacher.email,
          password: password || crypto.randomBytes(12).toString('base64url'),
          fullName: teacher.fullName,
          phone: teacher.phone || '',
          role: resolvedRole || 'TEACHER',
          employeeId: teacher.employeeId,
          designation: teacher.designation || '',
          department: teacher.department || '',
          isActive: Boolean(isActive),
          assignedClasses: teacher.assignedClasses || [],
        });
      } else {
        linkedUser.isActive = Boolean(isActive);
        if (resolvedRole) linkedUser.role = resolvedRole;
        if (password && String(password).length >= 6) {
          linkedUser.password = password;
        }
        await linkedUser.save();
      }
    } else {
      linkedUser.isActive = Boolean(isActive);
      if (resolvedRole) linkedUser.role = resolvedRole;
      if (password && String(password).length >= 6) {
        linkedUser.password = password;
      }
      await linkedUser.save();
    }

    teacher.user = linkedUser._id;
    teacher.accountStatus = linkedUser.isActive ? 'ACTIVE' : 'DISABLED';
    await teacher.save();

    try {
      const auditLogService = require('./auditLog.service');
      const changedFields = [
        { field: 'accountStatus', oldValue: prevStatus, newValue: teacher.accountStatus },
      ];
      if (resolvedRole && prevRole !== linkedUser.role) {
        changedFields.push({ field: 'role', oldValue: prevRole, newValue: linkedUser.role });
      }
      await auditLogService.logSensitiveChange({
        user: currentUser.fullName || currentUser.username || 'Executive Admin',
        userId: currentUser._id,
        role: currentUser.role,
        action: resolvedRole && prevRole !== linkedUser.role ? 'TEACHER_ACCOUNT_ROLE_ASSIGNED' : 'TEACHER_ACCOUNT_PROVISIONED',
        module: 'TEACHERS',
        recordReference: `${teacher.employeeId} (${teacher.fullName})`,
        reason: `Login account ${linkedUser.username} (Role: ${linkedUser.role}) set to ${teacher.accountStatus}`,
        changedFields,
        result: 'SUCCESS',
      });
    } catch (_) {}

    return await Teacher.findById(teacher._id).populate('user', 'username email isActive accountStatus role lastLogin');
  }

  async updateTeacherPermissions(id, { permissions = {}, reason = '' } = {}, currentUser = null) {
    if (!currentUser || !ACCOUNT_PROVISIONING_ROLES.has(String(currentUser.role || '').toUpperCase())) {
      throw ApiError.forbidden(
        'Privileged account permission assignment is restricted to the Super Admin.'
      );
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest(`Invalid teacher ID format: '${id}'`);
    }
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      throw ApiError.notFound(`Teacher with ID '${id}' not found`);
    }

    const allowedKeys = [
      'canMarkAttendance',
      'canEnterMarks',
      'canCreateExams',
      'canViewAllStudents',
      'canManageMaterials',
      'canSendAnnouncements',
      'canViewReports',
    ];
    const nextPerms = { ...(teacher.permissions ? teacher.permissions.toObject ? teacher.permissions.toObject() : teacher.permissions : {}) };
    allowedKeys.forEach((k) => {
      if (permissions[k] !== undefined) nextPerms[k] = Boolean(permissions[k]);
    });
    teacher.permissions = nextPerms;
    await teacher.save();

    try {
      const auditLogService = require('./auditLog.service');
      await auditLogService.logSensitiveChange({
        user: currentUser.fullName || currentUser.username || 'Executive Admin',
        userId: currentUser._id,
        role: currentUser.role,
        action: 'TEACHER_PERMISSIONS_UPDATED',
        module: 'TEACHERS',
        recordReference: `${teacher.employeeId} (${teacher.fullName})`,
        reason: reason || 'Faculty workspace permissions updated by authorized leadership',
        changedFields: [{ field: 'permissions', oldValue: 'Previous', newValue: JSON.stringify(nextPerms) }],
        result: 'SUCCESS',
      });
    } catch (_) {}

    return await Teacher.findById(teacher._id).populate('user', 'username email isActive accountStatus role lastLogin');
  }
}

module.exports = new TeacherService();
