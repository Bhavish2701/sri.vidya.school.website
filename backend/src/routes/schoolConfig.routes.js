const express = require('express');
const router = express.Router();
const schoolConfigController = require('../controllers/schoolConfig.controller');
const { authorizeRoles } = require('../middleware/rbac.middleware');

const requireConfigAuthority = authorizeRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL');

router.get('/', (req, res) => schoolConfigController.getConfig(req, res));
router.get('/:institutionId', (req, res) => schoolConfigController.getConfig(req, res));

router.post('/profile', requireConfigAuthority, (req, res) => schoolConfigController.updateProfile(req, res));

router.post('/academic', requireConfigAuthority, (req, res) => schoolConfigController.updateAcademic(req, res));

router.post('/operational', requireConfigAuthority, (req, res) => schoolConfigController.updateOperational(req, res));

router.get('/templates/list', (req, res) => schoolConfigController.listTemplates(req, res));
router.post('/templates/:templateId', requireConfigAuthority, (req, res) => schoolConfigController.updateTemplate(req, res));

module.exports = router;

