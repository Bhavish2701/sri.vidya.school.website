const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const noticeService = require('../services/notice.service');

const getNotices = asyncHandler(async (req, res) => {
  const data = await noticeService.getNotices(req.query, req.user);
  return sendSuccess(res, data, 'Notices and circulars retrieved', 200);
});

const createNotice = asyncHandler(async (req, res) => {
  const data = await noticeService.createNotice(req.body, req.user);
  return sendSuccess(res, data, `Notice ${data.notice.referenceNo} created`, 201);
});

const updateNotice = asyncHandler(async (req, res) => {
  const data = await noticeService.updateNotice(req.params.id, req.body, req.user);
  return sendSuccess(res, data, 'Notice updated', 200);
});

const publishNow = asyncHandler(async (req, res) => {
  const data = await noticeService.publishNow(req.params.id, req.user);
  return sendSuccess(res, data, 'Notice published immediately', 200);
});

const markAsRead = asyncHandler(async (req, res) => {
  const data = await noticeService.markAsRead(req.params.id, req.user);
  return sendSuccess(res, data, 'Read receipt recorded', 200);
});

const deleteNotice = asyncHandler(async (req, res) => {
  const data = await noticeService.deleteNotice(req.params.id);
  return sendSuccess(res, data, 'Notice deleted', 200);
});

module.exports = {
  getNotices,
  createNotice,
  updateNotice,
  publishNow,
  markAsRead,
  deleteNotice,
};
