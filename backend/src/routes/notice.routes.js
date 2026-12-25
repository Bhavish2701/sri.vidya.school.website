const express = require('express');
const router = express.Router();
const noticeController = require('../controllers/notice.controller');
const { authenticateUser, authorizeRoles, authorizeModulePermission } = require('../middleware/rbac.middleware');

const OPS_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'SUB_SUPER_ADMIN',
  'OFFICE',
  'SUB_ADMIN',
  'ADMIN',
];

router.use(authenticateUser);

router.get('/', authorizeRoles(...OPS_ROLES, 'TEACHER', 'STUDENT', 'PARENT'), authorizeModulePermission('notices', 'view'), noticeController.getNotices);
router.post(
  '/',
  authorizeRoles(...OPS_ROLES),
  authorizeModulePermission('notices', (req) => (req.body?.publicationStatus === 'PUBLISHED' ? 'publish' : 'create')),
  noticeController.createNotice
);
router.patch('/:id', authorizeRoles(...OPS_ROLES), authorizeModulePermission('notices', 'edit'), noticeController.updateNotice);
router.post('/:id/publish', authorizeRoles(...OPS_ROLES), authorizeModulePermission('notices', 'publish'), noticeController.publishNow);
router.post('/:id/read', authorizeRoles(...OPS_ROLES, 'TEACHER', 'STUDENT', 'PARENT'), noticeController.markAsRead);
router.delete('/:id', authorizeRoles(...OPS_ROLES), authorizeModulePermission('notices', 'delete'), noticeController.deleteNotice);

module.exports = router;
