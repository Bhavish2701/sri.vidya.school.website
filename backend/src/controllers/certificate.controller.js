const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const certificateService = require('../services/certificate.service');

const getPermissions = asyncHandler(async (req, res) => {
  const data = await certificateService.getPermissions();
  return sendSuccess(res, data, 'Certificate issuance permissions retrieved', 200);
});

const updatePermission = asyncHandler(async (req, res) => {
  const policy = await certificateService.updatePermission(req.params.certificateType, req.body, req.user);
  return sendSuccess(res, { policy }, 'Certificate issuance permission updated', 200);
});

const getCertificates = asyncHandler(async (req, res) => {
  const data = await certificateService.getCertificates(req.query);
  return sendSuccess(res, data, 'Certificates and issuance history retrieved', 200);
});

const createCertificateRequest = asyncHandler(async (req, res) => {
  const data = await certificateService.createCertificateRequest(req.body, req.user);
  return sendSuccess(res, data, data.message, 201);
});

const reviewCertificateRequest = asyncHandler(async (req, res) => {
  const data = await certificateService.reviewCertificateRequest(req.params.id, req.body, req.user);
  return sendSuccess(res, data, data.message, 200);
});

const issueCertificate = asyncHandler(async (req, res) => {
  const data = await certificateService.issueCertificate(req.params.id, req.body, req.user);
  return sendSuccess(res, data, data.message, 200);
});

const revokeCertificate = asyncHandler(async (req, res) => {
  const data = await certificateService.revokeCertificate(req.params.id, req.body, req.user);
  return sendSuccess(res, data, data.message, 200);
});

module.exports = {
  getPermissions,
  updatePermission,
  getCertificates,
  createCertificateRequest,
  reviewCertificateRequest,
  issueCertificate,
  revokeCertificate,
};
