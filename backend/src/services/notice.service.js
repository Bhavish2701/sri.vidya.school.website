const mongoose = require('mongoose');
const {
  SchoolNotice,
  NOTICE_CATEGORIES,
  PUBLICATION_STATUSES,
  TARGET_AUDIENCES,
} = require('../models/schoolNotice.model');
const { Notification } = require('../models/notification.model');
const { Student } = require('../models/student.model');
const { Teacher } = require('../models/teacher.model');
const ApiError = require('../utils/apiError');

const estimateTargetedRecipients = async (targetAudiences = ['ALL'], targetClasses = [], targetAllClasses = true) => {
  const audSet = new Set((targetAudiences || ['ALL']).map((a) => String(a).toUpperCase()));
  const includeAll = audSet.has('ALL');

  const stuQuery = { status: 'ACTIVE' };
  if (!targetAllClasses && Array.isArray(targetClasses) && targetClasses.length > 0) {
    stuQuery.class = { $in: targetClasses };
  }

  let total = 0;
  if (includeAll || audSet.has('PARENTS') || audSet.has('STUDENTS')) {
    const stuCount = await Student.countDocuments(stuQuery);
    if (includeAll || audSet.has('PARENTS')) total += stuCount;
    if (includeAll || audSet.has('STUDENTS')) total += stuCount;
  }
  if (includeAll || audSet.has('TEACHERS') || audSet.has('STAFF')) {
    const teaCount = await Teacher.countDocuments({ status: { $ne: 'INACTIVE' } });
    total += teaCount;
  }
  return total;
};

const mirrorPublishedNoticeToPortalNotifications = async (noticeDoc, actorUser) => {
  const auds = noticeDoc.targetAudiences || ['ALL'];
  const roleMap = {
    ALL: 'ALL',
    PARENTS: 'PARENT',
    TEACHERS: 'TEACHER',
    STUDENTS: 'STUDENT',
    STAFF: 'MANAGEMENT',
  };

  const roles = auds.includes('ALL')
    ? ['ALL']
    : Array.from(new Set(auds.map((a) => roleMap[a] || 'ALL')));

  const classLabel =
    !noticeDoc.targetAllClasses && noticeDoc.targetClasses?.length > 0
      ? ` [${noticeDoc.targetClasses.map((c) => `Class ${c}`).join(', ')}]`
      : '';

  await Promise.all(
    roles.map((r) =>
      Notification.create({
        title: `[${noticeDoc.referenceNo}]${classLabel} ${noticeDoc.title}`,
        message: noticeDoc.message,
        type: noticeDoc.category === 'CIRCULAR' ? 'CIRCULAR' : noticeDoc.priority === 'URGENT' ? 'ALERT' : 'NOTICE',
        scope: 'INSTITUTIONAL',
        recipientRole: r,
        senderUser: actorUser?._id || noticeDoc.createdByUser || undefined,
        metadata: {
          kind: 'SCHOOL_NOTICE',
          noticeId: String(noticeDoc._id),
          referenceNo: noticeDoc.referenceNo,
          targetClasses: (noticeDoc.targetClasses || []).join(','),
        },
      }).catch(() => null)
    )
  );
};

// Automatically publish due scheduled notices cleanly when queried
const promoteDueScheduledNotices = async () => {
  const now = new Date();
  const dueNotices = await SchoolNotice.find({
    publicationStatus: 'SCHEDULED',
    scheduledAt: { $lte: now },
  });
  for (const n of dueNotices) {
    n.publicationStatus = 'PUBLISHED';
    n.publishedAt = n.scheduledAt || now;
    n.publishedByName = n.publishedByName || n.createdByName || 'Scheduled Dispatcher';
    await n.save();
    await mirrorPublishedNoticeToPortalNotifications(n, null);
  }
};

const getNotices = async (query = {}, user) => {
  await promoteDueScheduledNotices();

  const filter = {};
  if (query.category && query.category !== 'ALL') {
    filter.category = String(query.category).trim().toUpperCase();
  }
  if (query.publicationStatus && query.publicationStatus !== 'ALL') {
    filter.publicationStatus = String(query.publicationStatus).trim().toUpperCase();
  }
  if (query.audience && query.audience !== 'ALL') {
    filter.targetAudiences = String(query.audience).trim().toUpperCase();
  }
  if (query.className && query.className !== 'ALL') {
    const normCls = String(query.className).replace(/^Class\s+/i, '').trim();
    filter.$or = [{ targetAllClasses: true }, { targetClasses: normCls }];
  }

  // Non-management roles only view PUBLISHED notices targeting them
  const isMgmt = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN', 'OFFICE', 'SUB_ADMIN', 'ADMIN'].includes(
    user?.role
  );
  if (!isMgmt) {
    filter.publicationStatus = 'PUBLISHED';
  }

  let notices = await SchoolNotice.find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim().toLowerCase();
    notices = notices.filter((n) =>
      `${n.referenceNo} ${n.title} ${n.message} ${(n.targetClasses || []).join(' ')}`.toLowerCase().includes(q)
    );
  }

  const enriched = notices.map((n) => {
    const readCount = (n.readBy || []).length;
    const denominator = Math.max(readCount, Number(n.totalTargetedRecipients) || 0);
    const readPercentage = denominator > 0 ? Math.round((readCount / denominator) * 100) : 0;
    const hasReadByMe = user ? (n.readBy || []).some((r) => String(r.user) === String(user._id)) : false;
    return {
      ...n,
      readCount,
      readPercentage,
      hasReadByMe,
    };
  });

  const summary = {
    total: enriched.length,
    published: enriched.filter((n) => n.publicationStatus === 'PUBLISHED').length,
    scheduled: enriched.filter((n) => n.publicationStatus === 'SCHEDULED').length,
    drafts: enriched.filter((n) => n.publicationStatus === 'DRAFT').length,
    circularsCount: enriched.filter((n) => n.category === 'CIRCULAR').length,
    totalReadReceipts: enriched.reduce((s, n) => s + n.readCount, 0),
  };

  return { notices: enriched, summary };
};

const createNotice = async (payload = {}, user) => {
  const {
    category = 'NOTICE',
    title,
    message,
    priority = 'NORMAL',
    targetAudiences = ['ALL'],
    targetClasses = [],
    targetAllClasses = true,
    publicationStatus = 'PUBLISHED',
    scheduledAt = null,
    expiresAt = null,
    attachments = [],
  } = payload;

  if (!title || !String(title).trim() || !message || !String(message).trim()) {
    throw ApiError.badRequest('Notice title and message are required');
  }

  const normCat = NOTICE_CATEGORIES.includes(String(category).toUpperCase())
    ? String(category).toUpperCase()
    : 'NOTICE';

  let normStatus = PUBLICATION_STATUSES.includes(String(publicationStatus).toUpperCase())
    ? String(publicationStatus).toUpperCase()
    : 'PUBLISHED';

  let parsedSchedule = scheduledAt ? new Date(scheduledAt) : null;
  if (normStatus === 'SCHEDULED') {
    if (!parsedSchedule || Number.isNaN(parsedSchedule.getTime())) {
      throw ApiError.badRequest('Valid scheduledAt date/time is required for scheduled publication');
    }
    if (parsedSchedule.getTime() <= Date.now()) {
      normStatus = 'PUBLISHED';
    }
  }

  const cleanedAuds = (Array.isArray(targetAudiences) && targetAudiences.length > 0 ? targetAudiences : ['ALL'])
    .map((a) => String(a).trim().toUpperCase())
    .filter((a) => TARGET_AUDIENCES.includes(a));

  const cleanedClasses = Array.isArray(targetClasses)
    ? targetClasses.map((c) => String(c).replace(/^Class\s+/i, '').trim()).filter(Boolean)
    : [];

  const prefix = normCat === 'CIRCULAR' ? 'CIR' : 'NTC';
  const referenceNo = `${prefix}-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const actorName = user?.fullName || user?.username || 'Office Desk';
  const estimatedCount = await estimateTargetedRecipients(cleanedAuds, cleanedClasses, Boolean(targetAllClasses));

  const doc = await SchoolNotice.create({
    referenceNo,
    category: normCat,
    title: String(title).trim(),
    message: String(message).trim(),
    priority: ['NORMAL', 'IMPORTANT', 'URGENT'].includes(String(priority).toUpperCase())
      ? String(priority).toUpperCase()
      : 'NORMAL',
    targetAudiences: cleanedAuds.length > 0 ? cleanedAuds : ['ALL'],
    targetClasses: cleanedClasses,
    targetAllClasses: cleanedClasses.length === 0 ? true : Boolean(targetAllClasses),
    publicationStatus: normStatus,
    scheduledAt: parsedSchedule,
    publishedAt: normStatus === 'PUBLISHED' ? new Date() : null,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    attachments: Array.isArray(attachments)
      ? attachments
          .filter((a) => a && (a.title || a.fileName))
          .map((a) => ({
            title: String(a.title || a.fileName).trim(),
            fileName: String(a.fileName || a.title || 'circular.pdf').trim(),
            fileUrl: String(a.fileUrl || '').trim(),
            fileSize: String(a.fileSize || '').trim(),
            mimeType: String(a.mimeType || 'application/pdf').trim(),
          }))
      : [],
    totalTargetedRecipients: estimatedCount,
    readBy: [],
    createdByUser: user?._id,
    createdByName: actorName,
    createdByRole: user?.role || 'OFFICE',
    publishedByName: normStatus === 'PUBLISHED' ? actorName : '',
  });

  if (normStatus === 'PUBLISHED') {
    await mirrorPublishedNoticeToPortalNotifications(doc, user);
  }

  return { notice: doc };
};

const updateNotice = async (id, payload = {}, user) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Notice ID');
  const doc = await SchoolNotice.findById(id);
  if (!doc) throw ApiError.notFound('Notice not found');

  const prevStatus = doc.publicationStatus;
  ['title', 'message', 'category', 'priority', 'targetAllClasses', 'scheduledAt', 'expiresAt', 'publicationStatus'].forEach(
    (f) => {
      if (payload[f] !== undefined) doc[f] = payload[f];
    }
  );
  if (Array.isArray(payload.targetAudiences)) doc.targetAudiences = payload.targetAudiences;
  if (Array.isArray(payload.targetClasses)) doc.targetClasses = payload.targetClasses;
  if (Array.isArray(payload.attachments)) doc.attachments = payload.attachments;

  doc.totalTargetedRecipients = await estimateTargetedRecipients(
    doc.targetAudiences,
    doc.targetClasses,
    doc.targetAllClasses
  );

  if (doc.publicationStatus === 'PUBLISHED' && prevStatus !== 'PUBLISHED') {
    doc.publishedAt = new Date();
    doc.publishedByName = user?.fullName || user?.username || 'Office Desk';
    await mirrorPublishedNoticeToPortalNotifications(doc, user);
  }

  await doc.save();
  return { notice: doc };
};

const publishNow = async (id, user) => {
  return updateNotice(id, { publicationStatus: 'PUBLISHED' }, user);
};

const markAsRead = async (id, user) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Notice ID');
  const doc = await SchoolNotice.findById(id);
  if (!doc) throw ApiError.notFound('Notice not found');

  const already = doc.readBy.some((r) => String(r.user) === String(user._id));
  if (!already) {
    doc.readBy.push({
      user: user._id,
      fullName: user.fullName || user.username || 'User',
      role: user.role,
      readAt: new Date(),
    });
    await doc.save();
  }

  return {
    noticeId: doc._id,
    readCount: doc.readBy.length,
    totalTargetedRecipients: doc.totalTargetedRecipients,
    readBy: doc.readBy,
  };
};

const deleteNotice = async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) throw ApiError.badRequest('Invalid Notice ID');
  const deleted = await SchoolNotice.findByIdAndDelete(id);
  if (!deleted) throw ApiError.notFound('Notice not found');
  return { deleted: true, id };
};

module.exports = {
  promoteDueScheduledNotices,
  getNotices,
  createNotice,
  updateNotice,
  publishNow,
  markAsRead,
  deleteNotice,
};
