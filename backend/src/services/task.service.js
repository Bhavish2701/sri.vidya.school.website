const mongoose = require('mongoose');
const { StaffTask, TASK_PRIORITIES, TASK_STATUSES } = require('../models/staffTask.model');
const { TaskPolicy, SENIOR_TASK_AUTHORITY_ROLES } = require('../models/taskPolicy.model');
const { User } = require('../models/user.model');
const { Notification } = require('../models/notification.model');
const ApiError = require('../utils/apiError');

const SENIOR_SET = new Set(SENIOR_TASK_AUTHORITY_ROLES);

const ensureDefaultTaskPolicy = async () => {
  let pol = await TaskPolicy.findOne({ policyKey: 'DEFAULT_TASK_POLICY' })
    .populate('authorizedCreatorUsers', 'fullName username role email')
    .lean();
  if (!pol) {
    await TaskPolicy.create({
      policyKey: 'DEFAULT_TASK_POLICY',
      allowAllSubAdminsCreate: false,
      authorizedCreatorUsers: [],
      allowSubAdminAssignToTeachers: false,
    });
    pol = await TaskPolicy.findOne({ policyKey: 'DEFAULT_TASK_POLICY' })
      .populate('authorizedCreatorUsers', 'fullName username role email')
      .lean();
  }
  return pol;
};

const checkTaskCreationPermission = async (user) => {
  if (!user) return { allowed: false, reason: 'Authentication required' };
  if (SENIOR_SET.has(user.role)) return { allowed: true, reason: 'Senior Authority' };

  const pol = await ensureDefaultTaskPolicy();
  const isUserGranted = (pol.authorizedCreatorUsers || []).some(
    (u) => String(u?._id || u) === String(user._id)
  );
  if (pol.allowAllSubAdminsCreate || isUserGranted) {
    return { allowed: true, policy: pol };
  }
  return {
    allowed: false,
    policy: pol,
    reason:
      'Task creation and responsibility assignment require authorization from Principal, Vice Principal, or Super Admin.',
  };
};

const getPolicy = async () => {
  const [policy, assignableUsers] = await Promise.all([
    ensureDefaultTaskPolicy(),
    User.find({
      role: { $in: ['SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'OFFICE', 'SUB_ADMIN', 'ADMIN', 'TEACHER'] },
      status: { $ne: 'INACTIVE' },
    })
      .select('fullName username role email')
      .sort({ role: 1, fullName: 1 })
      .lean(),
  ]);
  return { policy, assignableUsers, seniorRoles: SENIOR_TASK_AUTHORITY_ROLES };
};

const updatePolicy = async (payload = {}, user) => {
  if (!SENIOR_SET.has(user?.role)) {
    throw ApiError.forbidden(
      'Only Principal, Vice Principal, Super Admin, or Platform Admin can alter task creation permissions.',
      'TASK_POLICY_CONTROL_DENIED'
    );
  }
  await ensureDefaultTaskPolicy();
  const doc = await TaskPolicy.findOne({ policyKey: 'DEFAULT_TASK_POLICY' });

  if (payload.allowAllSubAdminsCreate !== undefined) {
    doc.allowAllSubAdminsCreate = Boolean(payload.allowAllSubAdminsCreate);
  }
  if (Array.isArray(payload.authorizedCreatorUsers)) {
    doc.authorizedCreatorUsers = payload.authorizedCreatorUsers.filter((id) => mongoose.Types.ObjectId.isValid(id));
  }
  if (payload.allowSubAdminAssignToTeachers !== undefined) {
    doc.allowSubAdminAssignToTeachers = Boolean(payload.allowSubAdminAssignToTeachers);
  }
  if (payload.notes !== undefined) doc.notes = String(payload.notes).trim();
  doc.updatedBy = user._id;
  doc.updatedByName = user.fullName || user.username || 'Principal';
  await doc.save();

  return TaskPolicy.findById(doc._id)
    .populate('authorizedCreatorUsers', 'fullName username role email')
    .lean();
};

const getTasks = async (query = {}, user) => {
  await ensureDefaultTaskPolicy();
  const filter = {};

  if (query.status && query.status !== 'ALL') {
    if (query.status === 'PENDING_ACTIVE') {
      filter.status = { $in: ['PENDING', 'IN_PROGRESS'] };
    } else {
      filter.status = String(query.status).trim().toUpperCase();
    }
  }
  if (query.priority && query.priority !== 'ALL') {
    filter.priority = String(query.priority).trim().toUpperCase();
  }
  if (query.scope === 'ASSIGNED_TO_ME' && user) {
    filter.assignedToUser = user._id;
  } else if (query.scope === 'CREATED_BY_ME' && user) {
    filter.createdByUser = user._id;
  } else if (user?.role === 'TEACHER') {
    filter.assignedToUser = user._id;
  }

  let tasks = await StaffTask.find(filter)
    .populate('assignedToUser createdByUser', 'fullName username role email')
    .sort({ deadline: 1, createdAt: -1 })
    .lean();

  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim().toLowerCase();
    tasks = tasks.filter((t) =>
      `${t.taskCode} ${t.title} ${t.description} ${t.assignedToName} ${t.department} ${t.category}`
        .toLowerCase()
        .includes(q)
    );
  }

  const now = Date.now();
  const enriched = tasks.map((t) => ({
    ...t,
    isOverdue: !['COMPLETED', 'CANCELLED'].includes(t.status) && new Date(t.deadline).getTime() < now,
  }));

  const finalTasks =
    query.tab === 'overdue'
      ? enriched.filter((t) => t.isOverdue)
      : query.tab === 'forwarded'
      ? enriched.filter((t) => t.forwardedToPrincipal || t.status === 'FORWARDED_TO_PRINCIPAL')
      : enriched;

  const summary = {
    total: enriched.length,
    pending: enriched.filter((t) => t.status === 'PENDING').length,
    inProgress: enriched.filter((t) => t.status === 'IN_PROGRESS').length,
    forwarded: enriched.filter((t) => t.forwardedToPrincipal || t.status === 'FORWARDED_TO_PRINCIPAL').length,
    completed: enriched.filter((t) => t.status === 'COMPLETED').length,
    overdue: enriched.filter((t) => t.isOverdue).length,
    assignedToMe: user ? enriched.filter((t) => String(t.assignedToUser?._id || t.assignedToUser) === String(user._id)).length : 0,
  };

  const creationPerm = await checkTaskCreationPermission(user);

  return {
    tasks: finalTasks,
    summary,
    canCreateTask: creationPerm.allowed,
    creationGateReason: creationPerm.allowed ? '' : creationPerm.reason,
  };
};

const createTask = async (payload = {}, user) => {
  const permCheck = await checkTaskCreationPermission(user);
  if (!permCheck.allowed) {
    throw ApiError.forbidden(permCheck.reason, 'TASK_CREATION_NOT_AUTHORIZED');
  }

  const { title, deadline, priority = 'MEDIUM', assignedToUser, responsibilities = [] } = payload;
  if (!title || !deadline) {
    throw ApiError.badRequest('Task title and deadline are required');
  }

  let assigneeDoc = null;
  if (assignedToUser && mongoose.Types.ObjectId.isValid(assignedToUser)) {
    assigneeDoc = await User.findById(assignedToUser).select('fullName username role').lean();
    if (!assigneeDoc) throw ApiError.notFound('Assigned user not found');
    if (
      !SENIOR_SET.has(user.role) &&
      assigneeDoc.role === 'TEACHER' &&
      !permCheck.policy?.allowSubAdminAssignToTeachers
    ) {
      throw ApiError.forbidden(
        'Sub Admin is not authorized to assign tasks to teaching faculty.',
        'TASK_ASSIGNMENT_NOT_AUTHORIZED'
      );
    }
  }

  const taskCode = `TSK-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const actorName = user.fullName || user.username || 'Authority';

  const normalizedResp = Array.isArray(responsibilities)
    ? responsibilities
        .filter((r) => r && (typeof r === 'string' ? r.trim() : r.title?.trim()))
        .map((r) =>
          typeof r === 'string'
            ? { title: r.trim(), ownerName: assigneeDoc?.fullName || payload.assignedToName || '' }
            : {
                title: String(r.title).trim(),
                ownerName: String(r.ownerName || assigneeDoc?.fullName || '').trim(),
              }
        )
    : [];

  const doc = await StaffTask.create({
    taskCode,
    title: String(title).trim(),
    description: String(payload.description || '').trim(),
    category: String(payload.category || 'Administration').trim(),
    priority: TASK_PRIORITIES.includes(String(priority).toUpperCase()) ? String(priority).toUpperCase() : 'MEDIUM',
    status: 'PENDING',
    progressPercent: 0,
    deadline: new Date(deadline),
    department: String(payload.department || 'General Administration').trim(),
    assignedToUser: assigneeDoc?._id || null,
    assignedToName: assigneeDoc?.fullName || assigneeDoc?.username || String(payload.assignedToName || 'Unassigned').trim(),
    assignedToRole: assigneeDoc?.role || String(payload.assignedToRole || '').trim(),
    createdByUser: user._id,
    createdByName: actorName,
    createdByRole: user.role,
    responsibilities: normalizedResp,
    historyLogs: [
      {
        action: 'TASK_CREATED',
        actorName,
        actorRole: user.role,
        actorUser: user._id,
        note: `Task created with priority ${priority} assigned to ${assigneeDoc?.fullName || payload.assignedToName || 'Unassigned'}`,
        previousStatus: 'NONE',
        newStatus: 'PENDING',
        progressPercent: 0,
      },
    ],
  });

  if (assigneeDoc?._id) {
    await Notification.create({
      title: `New Task Assigned: ${doc.title}`,
      message: `${actorName} assigned task ${doc.taskCode} (${doc.priority} priority) due ${new Date(doc.deadline).toDateString()}.`,
      type: 'CLASS_UPDATE',
      scope: 'PRIVATE',
      recipientUser: assigneeDoc._id,
      recipientRole: assigneeDoc.role,
      senderUser: user._id,
    }).catch(() => {});
  }

  return { task: doc };
};

const assignResponsibility = async (taskId, payload = {}, user) => {
  const permCheck = await checkTaskCreationPermission(user);
  if (!permCheck.allowed) {
    throw ApiError.forbidden(permCheck.reason, 'TASK_ASSIGNMENT_NOT_AUTHORIZED');
  }
  if (!mongoose.Types.ObjectId.isValid(taskId)) throw ApiError.badRequest('Invalid Task ID');
  const task = await StaffTask.findById(taskId);
  if (!task) throw ApiError.notFound('Task not found');

  const actorName = user.fullName || user.username || 'Authority';

  if (payload.assignedToUser && mongoose.Types.ObjectId.isValid(payload.assignedToUser)) {
    const assignee = await User.findById(payload.assignedToUser).select('fullName username role').lean();
    if (!assignee) throw ApiError.notFound('Assignee user not found');
    task.assignedToUser = assignee._id;
    task.assignedToName = assignee.fullName || assignee.username;
    task.assignedToRole = assignee.role;
  } else if (payload.assignedToName) {
    task.assignedToName = String(payload.assignedToName).trim();
  }

  if (payload.responsibilityTitle && String(payload.responsibilityTitle).trim()) {
    task.responsibilities.push({
      title: String(payload.responsibilityTitle).trim(),
      ownerName: payload.ownerName || task.assignedToName,
      isDone: false,
    });
  }

  task.historyLogs.unshift({
    action: 'RESPONSIBILITY_ASSIGNED',
    actorName,
    actorRole: user.role,
    actorUser: user._id,
    note: payload.responsibilityTitle
      ? `Added responsibility "${payload.responsibilityTitle}" -> ${payload.ownerName || task.assignedToName}`
      : `Reassigned task to ${task.assignedToName}`,
    previousStatus: task.status,
    newStatus: task.status,
    progressPercent: task.progressPercent,
  });

  await task.save();
  return { task };
};

const updateProgress = async (taskId, payload = {}, user) => {
  if (!mongoose.Types.ObjectId.isValid(taskId)) throw ApiError.badRequest('Invalid Task ID');
  const task = await StaffTask.findById(taskId);
  if (!task) throw ApiError.notFound('Task not found');

  const isAssignee = task.assignedToUser && String(task.assignedToUser) === String(user._id);
  if (!SENIOR_SET.has(user.role) && !isAssignee) {
    const permCheck = await checkTaskCreationPermission(user);
    if (!permCheck.allowed) {
      throw ApiError.forbidden('Only the assigned owner or an authorized manager can update this task progress.');
    }
  }

  const prevStatus = task.status;
  const actorName = user.fullName || user.username || 'Staff';

  if (payload.toggleResponsibilityId) {
    const item = task.responsibilities.id(payload.toggleResponsibilityId);
    if (!item) throw ApiError.notFound('Responsibility item not found');
    item.isDone = !item.isDone;
    item.completedAt = item.isDone ? new Date() : null;

    if (task.responsibilities.length > 0 && payload.progressPercent === undefined) {
      const doneCount = task.responsibilities.filter((r) => r.isDone).length;
      task.progressPercent = Math.round((doneCount / task.responsibilities.length) * 100);
    }
  }

  if (payload.progressPercent !== undefined) {
    task.progressPercent = Math.max(0, Math.min(100, Number(payload.progressPercent) || 0));
  }

  if (payload.status && TASK_STATUSES.includes(String(payload.status).toUpperCase())) {
    task.status = String(payload.status).toUpperCase();
  } else if (task.progressPercent === 100) {
    task.status = 'COMPLETED';
  } else if (task.progressPercent > 0 && task.status === 'PENDING') {
    task.status = 'IN_PROGRESS';
  }

  if (task.status === 'COMPLETED' && !task.completedAt) {
    task.completedAt = new Date();
    task.progressPercent = 100;
  } else if (task.status !== 'COMPLETED') {
    task.completedAt = null;
  }

  task.historyLogs.unshift({
    action: task.status === 'COMPLETED' && prevStatus !== 'COMPLETED' ? 'TASK_COMPLETED' : 'PROGRESS_UPDATED',
    actorName,
    actorRole: user.role,
    actorUser: user._id,
    note: String(payload.note || `Progress updated to ${task.progressPercent}%`).trim(),
    previousStatus: prevStatus,
    newStatus: task.status,
    progressPercent: task.progressPercent,
  });

  await task.save();
  return { task };
};

const managementTaskAction = async (taskId, { action, remark = '', priority } = {}, user) => {
  if (!user || !SENIOR_SET.has(String(user.role || '').toUpperCase())) {
    throw ApiError.forbidden('Management remarks and Principal forwarding are restricted to Executive Authority.');
  }
  const task = await StaffTask.findById(taskId);
  if (!task) throw ApiError.notFound('Task not found');

  const act = String(action || '').toUpperCase();
  if (!['ADD_REMARK', 'SET_PRIORITY', 'FORWARD_TO_PRINCIPAL'].includes(act)) {
    throw ApiError.badRequest('Action must be ADD_REMARK, SET_PRIORITY, or FORWARD_TO_PRINCIPAL');
  }

  const prevStatus = task.status;
  const actorName = user.fullName || user.username || 'Vice Principal';

  if (act === 'SET_PRIORITY') {
    const p = String(priority || '').toUpperCase();
    if (!TASK_PRIORITIES.includes(p)) {
      throw ApiError.badRequest('Invalid task priority level');
    }
    task.priority = p;
    task.managementRemarks.push({
      remark: remark || `Priority adjusted to ${p}`,
      authorName: actorName,
      authorRole: user.role,
      actionType: 'PRIORITY_UPDATED',
    });
  } else if (act === 'FORWARD_TO_PRINCIPAL') {
    task.status = 'FORWARDED_TO_PRINCIPAL';
    task.forwardedToPrincipal = true;
    task.forwardedByName = actorName;
    task.forwardedAt = new Date();
    task.managementRemarks.push({
      remark: remark || 'Forwarded to Principal for executive direction',
      authorName: actorName,
      authorRole: user.role,
      actionType: 'FORWARDED_TO_PRINCIPAL',
    });
  } else {
    if (!String(remark || '').trim()) {
      throw ApiError.badRequest('Management remark text is required');
    }
    task.managementRemarks.push({
      remark: String(remark).trim(),
      authorName: actorName,
      authorRole: user.role,
      actionType: 'REMARK',
    });
  }

  task.historyLogs.push({
    action: act,
    actorName,
    actorRole: user.role,
    actorUser: user._id,
    note: remark || act,
    previousStatus: prevStatus,
    newStatus: task.status,
    progressPercent: task.progressPercent,
  });

  await task.save();
  return { task };
};

module.exports = {
  ensureDefaultTaskPolicy,
  checkTaskCreationPermission,
  getPolicy,
  updatePolicy,
  getTasks,
  createTask,
  assignResponsibility,
  updateProgress,
  managementTaskAction,
};
