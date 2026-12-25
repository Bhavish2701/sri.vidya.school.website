const express = require('express');
const router = express.Router();
const certificateController = require('../controllers/certificate.controller');
const { authenticateUser, authorizeRoles } = require('../middleware/rbac.middleware');

const OPS_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN', 'OFFICE', 'SUB_ADMIN', 'ADMIN'];
const SIGNATORY_ROLES = ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'SUB_SUPER_ADMIN'];

router.use(authenticateUser);

router.get('/permissions', authorizeRoles(...OPS_ROLES, 'TEACHER'), certificateController.getPermissions);
router.put(
  '/permissions/:certificateType',
  authorizeRoles(...SIGNATORY_ROLES),
  certificateController.updatePermission
);

router.get('/', authorizeRoles(...OPS_ROLES, 'TEACHER'), certificateController.getCertificates);
router.post('/', authorizeRoles(...OPS_ROLES, 'TEACHER'), certificateController.createCertificateRequest);

router.patch('/:id/review', authorizeRoles(...SIGNATORY_ROLES), certificateController.reviewCertificateRequest);
router.post('/:id/issue', authorizeRoles(...OPS_ROLES, 'TEACHER'), certificateController.issueCertificate);
router.patch('/:id/revoke', authorizeRoles(...SIGNATORY_ROLES), certificateController.revokeCertificate);

module.exports = router;
