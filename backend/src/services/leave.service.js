const mongoose = require('mongoose');
const { Leave, LEAVE_TYPES } = require('../models/leave.model');
const { LeaveCategory } = require('../models/leaveCategory.model');
const {
  LeaveApprovalPolicy,
  SENIOR_LEAVE_AUTHORITY_ROLES,
} = require('../models/leaveApprovalPolicy.model');
const { Teacher } = require('../models/teacher.model');
const { User } = require('../models/user.model');
const { Notification } = require('../models/notification.model');
const { AuditLog } = require('../models/auditLog.model');
const ApiError = require('../utils/apiError');

const SENIOR_SET = new Set(SENIOR_LEAVE_AUTHORITY_ROLES);

const ensureDefaultCategories = async () => {
  const count = await LeaveCategory.countDocuments();
  if (count > 0) return LeaveCategory.find().sort({ name: 1 }).lean();

  const defaults = [
    {
      code: 'CASUAL',
      name: 'Casual Leave (CL)',
      maxDaysPerYear: 12,
      isPaid: true,
      carryForwardAllowed: false,
      requiresDocument: false,
      description: 'Short-notice personal or domestic leave.',
    },
    {
      code: 'SICK',
      name: 'Sick / Medical Leave (SL)',
      maxDaysPerYear: 10,
      isPaid: true,
      carryForwardAllowed: true,
      requiresDocument: true,
      description: 'Medical recovery leave; certificate advised beyond 2 days.',
    },
    {
      code: 'EARNED',
      name: 'Earned / Privilege Leave (EL)',
      maxDaysPerYear: 15,
      isPaid: true,
      carryForwardAllowed: true,
      requiresDocument: false,
      description: 'Accrued annual leave for extended planned absence.',
    },
    {
      code: 'MATERNITY',
      name: 'Maternity / Paternity Leave',
      maxDaysPerYear: 180,
      isPaid: true,
      carryForwardAllowed: false,
      requiresDocument: true,
      description: 'Statutory maternity or childcare leave.',
    },
    {
      code: 'UNPAID',
      name: 'Loss of Pay / Unpaid Leave (LOP)',
      maxDaysPerYear: 30,
      isPaid: false,
      carryForwardAllowed: false,
      requiresDocument: false,
      description: 'Leave without pay once paid leave balances are exhausted.',
    },
  ];
  await LeaveCategory.insertMany(defaults);
  return LeaveCategory.find().sort({ name: 1 }).lean();
};

const ensureDefaultPolicy = async () => {
  let policy = await LeaveApprovalPolicy.findOne({ policyKey: 'DEFAULT_STAFF_LEAVE_POLICY' })
    .populate('authorizedSubAdminUsers', 'fullName username role email')
    .lean();
  if (!policy) {
    await LeaveApprovalPolicy.create({
      policyKey: 'DEFAULT_STAFF_LEAVE_POLICY',
      subAdminCanApproveAll: false,
      authorizedSubAdminUsers: [],
      allowedDepartments: [],
      allowedCategories: [],
      maxDaysSubAdminCanApprove: 2,
      allowTeachingStaffApproval: false,
      allowNonTeachingStaffApproval: true,
    });
    policy = await LeaveApprovalPolicy.findOne({ policyKey: 'DEFAULT_STAFF_LEAVE_POLICY' })
      .populate('authorizedSubAdminUsers', 'fullName username role email')
      .lean();
  }
  return policy;
};

const checkLeaveApprovalPermission = async (user, leaveDoc) => {
  if (!user) return { allowed: false, reason: 'Authentication required' };
  const role = String(user.role || '').toUpperCase();
  if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(role)) {
    return { allowed: true, reason: 'Principal / Super Admin Authority' };
  }

  // Sub Admins cannot self-approve their own leave request
  if (leaveDoc?.user && String(leaveDoc.user) === String(user._id)) {
    return {
      allowed: false,
      reason: 'Self-approval of your own leave request is prohibited.',
    };
  }

  if (['VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'].includes(role)) {
    if (user._id) {
      const { SubAdminPermission } = require('../models/subAdminPermission.model');
      const pbac = await SubAdminPermission.findOne({ user: user._id }).select('modulePermissions').lean();
      if (pbac?.modulePermissions?.leaves?.approve === false) {
        return {
          allowed: false,
          reason: 'Direct staff leave approval is not enabled for this Sub Super Admin profile. Forward to Principal.',
        };
      }
    }
    return { allowed: true, reason: 'Policy-Based Senior Approval Authority' };
  }

  const policy = await ensureDefaultPolicy();
  const isUserGranted = (policy.authorizedSubAdminUsers || []).some(
    (u) => String(u?._id || u) === String(user._id)
  );

  if (!policy.subAdminCanApproveAll && !isUserGranted) {
    return {
      allowed: false,
      reason:
        'Leave approval permission denied: Sub Admin does not hold blanket approval rights. Principal or Super Admin must authorize this user or approve directly.',
    };
  }

  // Even when a Sub Admin is granted scoped approval authority, evaluate scoped constraints
  if (!policy.subAdminCanApproveAll) {
    const teacherObj = leaveDoc.teacher || {};
    const dept = leaveDoc.department || teacherObj.department || '';
    const staffCat = leaveDoc.staffCategory || teacherObj.category || 'Teaching';
    const leaveCat = String(leaveDoc.leaveType || 'CASUAL').toUpperCase();

    if (
      policy.maxDaysSubAdminCanApprove > 0 &&
      Number(leaveDoc.daysCount || 1) > Number(policy.maxDaysSubAdminCanApprove)
    ) {
      return {
        allowed: false,
        reason: `Leave duration (${leaveDoc.daysCount} days) exceeds Sub Admin approval limit (${policy.maxDaysSubAdminCanApprove} days). Requires Principal approval.`,
      };
    }

    const isNonTeaching = /non[- ]?teaching|support|transport|admin/i.test(staffCat);
    if (!isNonTeaching && !policy.allowTeachingStaffApproval) {
      return {
        allowed: false,
        reason: 'Teaching staff leave approvals are reserved for Principal / Vice Principal.',
      };
    }
    if (isNonTeaching && !policy.allowNonTeachingStaffApproval) {
      return {
        allowed: false,
        reason: 'Non-teaching staff leave approval is disabled for Sub Admin.',
      };
    }

    if (
      Array.isArray(policy.allowedDepartments) &&
      policy.allowedDepartments.length > 0 &&
      dept &&
      !policy.allowedDepartments.some((d) => d.toLowerCase() === dept.toLowerCase())
    ) {
      return {
        allowed: false,
        reason: `Sub Admin is not permitted to approve leaves for department '${dept}'.`,
      };
    }

    if (
      Array.isArray(policy.allowedCategories) &&
      policy.allowedCategories.length > 0 &&
      !policy.allowedCategories.includes(leaveCat)
    ) {
      return {
        allowed: false,
        reason: `Leave category '${leaveCat}' requires Principal approval.`,
      };
    }
  }

  return { allowed: true, reason: 'Scoped Sub Admin Approval Permission Granted' };
};

const getApprovalPolicy = async () => {
  const [policy, subAdminUsers] = await Promise.all([
    ensureDefaultPolicy(),
    User.find({
      role: { $in: ['OFFICE', 'SUB_ADMIN', 'ADMIN'] },
      status: { $ne: 'INACTIVE' },
    })
      .select('fullName username role email')
      .lean(),
  ]);
  return {
    policy,
    subAdminUsers,
    seniorRoles: SENIOR_LEAVE_AUTHORITY_ROLES,
  };
};

const updateApprovalPolicy = async (payload = {}, user) => {
  if (!SENIOR_SET.has(user?.role)) {
    throw ApiError.forbidden(
      'Only Principal, Vice Principal, Super Admin, or Platform Admin can configure Sub Admin leave approval permissions.',
      'LEAVE_POLICY_CONTROL_DENIED'
    );
  }
  await ensureDefaultPolicy();
  const doc = await LeaveApprovalPolicy.findOne({ policyKey: 'DEFAULT_STAFF_LEAVE_POLICY' });

  if (payload.subAdminCanApproveAll !== undefined) doc.subAdminCanApproveAll = Boolean(payload.subAdminCanApproveAll);
  if (Array.isArray(payload.authorizedSubAdminUsers)) {
    doc.authorizedSubAdminUsers = payload.authorizedSubAdminUsers.filter((id) => mongoose.Types.ObjectId.isValid(id));
  }
  if (Array.isArray(payload.allowedDepartments)) {
    doc.allowedDepartments = payload.allowedDepartments.map((d) => String(d).trim()).filter(Boolean);
  }
  if (Array.isArray(payload.allowedCategories)) {
    doc.allowedCategories = payload.allowedCategories.map((c) => String(c).trim().toUpperCase()).filter(Boolean);
  }
  if (payload.maxDaysSubAdminCanApprove !== undefined) {
    doc.maxDaysSubAdminCanApprove = Math.max(0, Number(payload.maxDaysSubAdminCanApprove) || 0);
  }
  if (payload.allowTeachingStaffApproval !== undefined) {
    doc.allowTeachingStaffApproval = Boolean(payload.allowTeachingStaffApproval);
  }
  if (payload.allowNonTeachingStaffApproval !== undefined) {
    doc.allowNonTeachingStaffApproval = Boolean(payload.allowNonTeachingStaffApproval);
  }
  if (payload.notes !== undefined) doc.notes = String(payload.notes).trim();

  doc.updatedBy = user._id;
  doc.updatedByName = user.fullName || user.username || 'Principal';
  await doc.save();

  AuditLog.create({
    user: user._id,
    userId: user._id,
    role: user.role,
    action: 'LEAVE_APPROVAL_POLICY_UPDATED',
    module: 'PERMISSIONS',
    recordReference: doc.policyKey,
    reason: `Updated Sub Admin leave approval permissions by ${doc.updatedByName}`,
  }).catch(() => {});

  return LeaveApprovalPolicy.findById(doc._id)
    .populate('authorizedSubAdminUsers', 'fullName username role email')
    .lean();
};

const getCategories = async (query = {}) => {
  await ensureDefaultCategories();
  const filter = {};
  if (query.status && query.status !== 'ALL') filter.status = query.status;
  const categories = await LeaveCategory.find(filter).sort({ code: 1 }).lean();
  return { categories };
};

const createCategory = async (payload = {}) => {
  const code = String(payload.code || '').trim().toUpperCase();
  if (!code || !payload.name) throw ApiError.badRequest('Category code and name are required');
  const dup = await LeaveCategory.findOne({ code }).lean();
  if (dup) throw ApiError.conflict(`Leave category '${code}' already exists`);

  const category = await LeaveCategory.create({
    code,
    name: String(payload.name).trim(),
    maxDaysPerYear: Math.max(0, Number(payload.maxDaysPerYear) || 12),
    isPaid: payload.isPaid !== undefined ? Boolean(payload.isPaid) : true,
    carryForwardAllowed: Boolean(payload.carryForwardAllowed),
    requiresDocument: Boolean(payload.requiresDocument),
    description: String(payload.description || '').trim(),
    status: payload.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
  });
  return { category };
};

const updateCategory = async (id, payload = {}) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid LeaveCategory ID');
  const cat = await LeaveCategory.findById(id);
  if (!cat) throw ApiError.notFound('Leave category not found');

  ['name', 'maxDaysPerYear', 'isPaid', 'carryForwardAllowed', 'requiresDocument', 'description', 'status'].forEach((f) => {
    if (payload[f] !== undefined) cat[f] = payload[f];
  });
  await cat.save();
  return { category: cat };
};

const deleteCategory = async (id, user) => {
  if (!SENIOR_SET.has(user?.role)) {
    throw ApiError.forbidden('Only Principal / Vice Principal / Super Admin can delete leave categories');
  }
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid LeaveCategory ID');
  const deleted = await LeaveCategory.findByIdAndDelete(id);
  if (!deleted) throw ApiError.notFound('Leave category not found');
  return { deleted: true, id };
};

const getLeaveRequests = async (user, query = {}) => {
  await ensureDefaultCategories();
  const filter = {};
  if (user?.role === 'TEACHER') {
    const tDoc = await Teacher.findOne({ user: user._id }).select('_id').lean();
    filter.$or = tDoc ? [{ teacher: tDoc._id }, { user: user._id }] : [{ user: user._id }];
  }
  if (query.status && query.status !== 'ALL') filter.status = String(query.status).toUpperCase();
  if (query.leaveType && query.leaveType !== 'ALL') filter.leaveType = String(query.leaveType).toUpperCase();
  if (query.department && query.department !== 'ALL') filter.department = query.department;
  if (query.teacherId && mongoose.Types.ObjectId.isValid(query.teacherId)) filter.teacher = query.teacherId;

  if (query.fromDate || query.toDate) {
    filter.startDate = {};
    if (query.fromDate) filter.startDate.$gte = new Date(query.fromDate);
    if (query.toDate) {
      const end = new Date(query.toDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.startDate.$lte = end;
    }
  }

  let leaves = await Leave.find(filter)
    .populate('teacher', 'fullName employeeId specialization department category designation status leaveBalance')
    .populate('reviewedBy recommendedBy', 'fullName role')
    .populate('user', 'fullName email role')
    .sort({ createdAt: -1 })
    .lean();

  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim().toLowerCase();
    leaves = leaves.filter((lv) => {
      const t = lv.teacher || {};
      const hay = `${lv.employeeName || t.fullName || ''} ${lv.employeeId || t.employeeId || ''} ${lv.department || t.department || ''} ${lv.reason || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }

  // Annotate whether the current user is permitted to approve/reject each request
  const enriched = await Promise.all(
    leaves.map(async (lv) => {
      const perm = await checkLeaveApprovalPermission(user, lv);
      return {
        ...lv,
        canApprove: perm.allowed,
        approvalGateReason: perm.allowed ? '' : perm.reason,
      };
    })
  );

  return {
    leaves: enriched,
    total: enriched.length,
    pendingCount: enriched.filter((l) => ['PENDING', 'UNDER_REVIEW'].includes(l.status)).length,
  };
};

const createLeaveRequest = async (payload = {}, user) => {
  const { teacherId, leaveType = 'CASUAL', startDate, endDate, reason, isHalfDay = false, categoryCode = '' } = payload;

  if (!startDate || !endDate || !reason) {
    throw ApiError.badRequest('startDate, endDate, and reason are required');
  }

  let teacher = null;
  if (teacherId && mongoose.Types.ObjectId.isValid(teacherId)) {
    teacher = await Teacher.findById(teacherId);
  } else if (teacherId) {
    teacher = await Teacher.findOne({ employeeId: String(teacherId).trim().toUpperCase() });
  } else {
    teacher = await Teacher.findOne({ user: user._id });
  }
  if (!teacher) {
    throw ApiError.notFound('Employee profile not found');
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (end < start) throw ApiError.badRequest('End date cannot precede start date');

  const diffDays = Math.ceil(Math.abs(end - start) / 86400000) + 1;
  const daysCount = isHalfDay && diffDays === 1 ? 0.5 : diffDays;

  const normType = LEAVE_TYPES.includes(String(leaveType).toUpperCase())
    ? String(leaveType).toUpperCase()
    : 'CASUAL';

  const leave = await Leave.create({
    teacher: teacher._id,
    user: teacher.user || user._id,
    employeeId: teacher.employeeId || '',
    employeeName: teacher.fullName,
    department: teacher.department || teacher.specialization || 'Academics',
    staffCategory: teacher.category || 'Teaching',
    leaveType: normType,
    categoryCode: String(categoryCode || normType).toUpperCase(),
    startDate: start,
    endDate: end,
    daysCount,
    isHalfDay: Boolean(isHalfDay),
    reason: String(reason).trim(),
    status: 'PENDING',
  });

  await Notification.create({
    title: `New Leave Application - ${teacher.fullName}`,
    message: `${teacher.fullName} (${teacher.employeeId}) requested ${daysCount} day(s) ${normType} leave (${start.toDateString()} – ${end.toDateString()}).`,
    type: 'LEAVE_STATUS',
    recipientRole: 'MANAGEMENT',
    senderUser: user._id,
  }).catch(() => {});

  const populated = await Leave.findById(leave._id)
    .populate('teacher', 'fullName employeeId specialization department category designation status leaveBalance')
    .lean();

  return { leave: populated };
};

const recommendLeave = async (leaveId, { recommendation = '' } = {}, user) => {
  if (!mongoose.Types.ObjectId.isValid(leaveId)) throw ApiError.badRequest('Invalid leave ID');
  const leave = await Leave.findById(leaveId);
  if (!leave) throw ApiError.notFound('Leave request not found');
  if (!['PENDING', 'UNDER_REVIEW'].includes(leave.status)) {
    throw ApiError.badRequest(`Leave is already ${leave.status}`);
  }
  if (!String(recommendation || '').trim()) {
    throw ApiError.badRequest('Review recommendation note is required');
  }

  leave.reviewRecommendation = String(recommendation).trim();
  leave.recommendedBy = user._id;
  leave.recommendedByName = user.fullName || user.username || 'Sub Admin';
  leave.recommendedAt = new Date();
  leave.status = 'UNDER_REVIEW';
  await leave.save();

  const populated = await Leave.findById(leave._id)
    .populate('teacher', 'fullName employeeId specialization department category designation status leaveBalance')
    .populate('reviewedBy recommendedBy', 'fullName role')
    .lean();

  return { leave: populated, message: 'Initial review recommendation recorded.' };
};

const reviewLeave = async (leaveId, user, { status, reviewRemarks = '' } = {}) => {
  if (!mongoose.Types.ObjectId.isValid(leaveId)) {
    throw ApiError.badRequest(`Invalid leave ID: '${leaveId}'`);
  }

  const leave = await Leave.findById(leaveId).populate('teacher');
  if (!leave) throw ApiError.notFound(`Leave request '${leaveId}' not found`);

  if (!['PENDING', 'UNDER_REVIEW'].includes(leave.status)) {
    throw ApiError.badRequest(`This leave request has already been ${leave.status.toLowerCase()}`);
  }

  const permCheck = await checkLeaveApprovalPermission(user, leave);
  if (!permCheck.allowed) {
    throw ApiError.forbidden(permCheck.reason, 'LEAVE_APPROVAL_NOT_PERMITTED');
  }

  const normStatus = String(status || '').trim().toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(normStatus)) {
    throw ApiError.badRequest('Status must be APPROVED or REJECTED');
  }

  const reviewerName = user?.fullName || user?.username || 'Authorized Reviewer';
  leave.status = normStatus;
  leave.reviewedBy = user._id;
  leave.reviewedByName = reviewerName;
  leave.reviewedAt = new Date();
  leave.reviewRemarks = String(reviewRemarks || '').trim();
  await leave.save();

  if (leave.teacher) {
    const teacher = await Teacher.findById(leave.teacher._id);
    if (teacher) {
      if (normStatus === 'APPROVED') {
        const now = new Date();
        if (new Date(leave.startDate) <= now && new Date(leave.endDate) >= now) {
          teacher.status = 'ON_LEAVE';
        }
        if (teacher.leaveBalance) {
          const typeKey = String(leave.leaveType || 'casual').toLowerCase();
          if (teacher.leaveBalance[typeKey] !== undefined) {
            teacher.leaveBalance[typeKey] = Math.max(0, teacher.leaveBalance[typeKey] - leave.daysCount);
          }
        }
      } else if (normStatus === 'REJECTED') {
        const otherActive = await Leave.countDocuments({
          _id: { $ne: leave._id },
          teacher: teacher._id,
          status: 'APPROVED',
          startDate: { $lte: new Date() },
          endDate: { $gte: new Date() },
        });
        if (otherActive === 0 && teacher.status === 'ON_LEAVE') {
          teacher.status = 'ACTIVE';
        }
      }
      await teacher.save();
    }
  }

  if (leave.user) {
    await Notification.create({
      title: `Leave Application ${normStatus}`,
      message: `Your leave request for ${leave.daysCount} day(s) has been ${normStatus.toLowerCase()} by ${reviewerName}. Remarks: ${reviewRemarks || 'None'}`,
      type: 'LEAVE_STATUS',
      recipientUser: leave.user,
      recipientRole: 'TEACHER',
      senderUser: user._id,
    }).catch(() => {});
  }

  AuditLog.create({
    user: user._id,
    userId: user._id,
    role: user.role,
    action: `LEAVE_${normStatus}`,
    module: 'STAFF',
    recordReference: leave.employeeId || String(leave._id),
    reason: `Leave (${leave.leaveType}, ${leave.daysCount}d) ${normStatus} by ${reviewerName}`,
  }).catch(() => {});

  return Leave.findById(leave._id)
    .populate('teacher', 'fullName employeeId specialization department category designation status leaveBalance')
    .populate('reviewedBy recommendedBy', 'fullName role')
    .lean();
};

const getLeaveBalances = async (query = {}) => {
  await ensureDefaultCategories();
  const filter = { status: { $ne: 'INACTIVE' } };
  if (query.department && query.department !== 'ALL') filter.department = query.department;

  const [teachers, approvedLeaves] = await Promise.all([
    Teacher.find(filter)
      .select('employeeId fullName designation department category status leaveBalance')
      .sort({ fullName: 1 })
      .lean(),
    Leave.find({ status: 'APPROVED' }).select('teacher leaveType daysCount').lean(),
  ]);

  const usedMap = new Map();
  for (const lv of approvedLeaves) {
    const tid = String(lv.teacher);
    if (!usedMap.has(tid)) usedMap.set(tid, { casual: 0, sick: 0, earned: 0, totalUsed: 0 });
    const entry = usedMap.get(tid);
    const k = String(lv.leaveType || '').toLowerCase();
    if (entry[k] !== undefined) entry[k] += Number(lv.daysCount || 0);
    entry.totalUsed += Number(lv.daysCount || 0);
  }

  const balances = teachers.map((t) => {
    const used = usedMap.get(String(t._id)) || { casual: 0, sick: 0, earned: 0, totalUsed: 0 };
    const lb = t.leaveBalance || { casual: 12, sick: 10, earned: 15 };
    return {
      teacherId: t._id,
      employeeId: t.employeeId,
      fullName: t.fullName,
      designation: t.designation || 'Faculty',
      department: t.department || 'Academics',
      category: t.category || 'Teaching',
      status: t.status,
      remaining: {
        casual: lb.casual ?? 12,
        sick: lb.sick ?? 10,
        earned: lb.earned ?? 15,
        totalRemaining: (lb.casual ?? 12) + (lb.sick ?? 10) + (lb.earned ?? 15),
      },
      used,
    };
  });

  return { balances };
};

const adjustLeaveBalance = async (teacherId, payload = {}, user) => {
  if (!SENIOR_SET.has(user?.role)) {
    throw ApiError.forbidden('Only Principal / Vice Principal / Super Admin can manually adjust staff leave balances');
  }
  if (!mongoose.Types.ObjectId.isValid(teacherId)) throw ApiError.badRequest('Invalid Teacher ID');
  const t = await Teacher.findById(teacherId);
  if (!t) throw ApiError.notFound('Employee not found');

  if (!t.leaveBalance) t.leaveBalance = { casual: 12, sick: 10, earned: 15 };
  ['casual', 'sick', 'earned'].forEach((k) => {
    if (payload[k] !== undefined) t.leaveBalance[k] = Math.max(0, Number(payload[k]) || 0);
  });
  await t.save();

  return { teacherId: t._id, leaveBalance: t.leaveBalance };
};

const getLeaveReports = async (query = {}) => {
  const filter = {};
  if (query.fromDate || query.toDate) {
    filter.startDate = {};
    if (query.fromDate) filter.startDate.$gte = new Date(query.fromDate);
    if (query.toDate) {
      const end = new Date(query.toDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.startDate.$lte = end;
    }
  }

  const [leaves, { balances }] = await Promise.all([
    Leave.find(filter)
      .populate('teacher', 'fullName employeeId department category')
      .lean(),
    getLeaveBalances(query),
  ]);

  const byCategoryMap = new Map();
  const byDeptMap = new Map();

  for (const lv of leaves) {
    const cat = lv.leaveType || 'CASUAL';
    if (!byCategoryMap.has(cat)) {
      byCategoryMap.set(cat, { category: cat, totalRequests: 0, approvedCount: 0, pendingCount: 0, rejectedCount: 0, approvedDays: 0 });
    }
    const c = byCategoryMap.get(cat);
    c.totalRequests += 1;
    if (lv.status === 'APPROVED') {
      c.approvedCount += 1;
      c.approvedDays += Number(lv.daysCount || 0);
    } else if (lv.status === 'REJECTED') {
      c.rejectedCount += 1;
    } else if (['PENDING', 'UNDER_REVIEW'].includes(lv.status)) {
      c.pendingCount += 1;
    }

    const dept = lv.department || lv.teacher?.department || 'General';
    if (!byDeptMap.has(dept)) {
      byDeptMap.set(dept, { department: dept, requests: 0, approved: 0, approvedDays: 0 });
    }
    const d = byDeptMap.get(dept);
    d.requests += 1;
    if (lv.status === 'APPROVED') {
      d.approved += 1;
      d.approvedDays += Number(lv.daysCount || 0);
    }
  }

  const summary = {
    totalRequests: leaves.length,
    pendingRequests: leaves.filter((l) => ['PENDING', 'UNDER_REVIEW'].includes(l.status)).length,
    approvedRequests: leaves.filter((l) => l.status === 'APPROVED').length,
    rejectedRequests: leaves.filter((l) => l.status === 'REJECTED').length,
    totalApprovedDays: leaves.filter((l) => l.status === 'APPROVED').reduce((s, l) => s + Number(l.daysCount || 0), 0),
    staffCount: balances.length,
  };

  return {
    summary,
    byCategory: Array.from(byCategoryMap.values()),
    byDepartment: Array.from(byDeptMap.values()),
    staffBalances: balances,
  };
};

module.exports = {
  ensureDefaultCategories,
  ensureDefaultPolicy,
  checkLeaveApprovalPermission,
  getApprovalPolicy,
  updateApprovalPolicy,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getLeaveRequests,
  createLeaveRequest,
  recommendLeave,
  reviewLeave,
  getLeaveBalances,
  adjustLeaveBalance,
  getLeaveReports,
};
