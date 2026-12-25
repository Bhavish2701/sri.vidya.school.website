
const BackupService = require('../services/backup.service');

const getBackupOverview = async (req, res) => {
  try {
    const result = await BackupService.getBackupOverview();
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const listBackups = async (req, res) => {
  try {
    const result = await BackupService.listBackups(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const getBackup = async (req, res) => {
  try {
    const result = await BackupService.getBackupById(req.params.backupId);
    if (!result.success || !result.data) {
      return res.status(404).json({ success: false, message: 'Backup record not found' });
    }
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const startBackup = async (req, res) => {
  try {
    const operator = req.body.operator || req.user?.username || 'Platform Operator';
    const result = await BackupService.startAuthorizedBackup(req.body, operator);
    return res.status(201).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const verifyBackup = async (req, res) => {
  try {
    const operator = req.body.operator || req.user?.username || 'Platform Operator';
    const result = await BackupService.verifyBackup(req.params.backupId, operator);
    if (!result.success) {
      return res.status(404).json(result);
    }
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const downloadBackup = async (req, res) => {
  try {
    const operator = req.body.operator || req.user?.username || 'Platform Operator';
    const result = await BackupService.downloadBackup(req.params.backupId, operator);
    if (!result.success) {
      return res.status(403).json(result);
    }
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const listRecoveryRequests = async (req, res) => {
  try {
    const result = await BackupService.listRecoveryRequests(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const getRecoveryRequest = async (req, res) => {
  try {
    const result = await BackupService.getRecoveryRequestById(req.params.recoveryId);
    if (!result.success || !result.data) {
      return res.status(404).json({ success: false, message: 'Recovery request record not found' });
    }
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const createRecoveryRequest = async (req, res) => {
  try {
    const phrase = String(req.body.confirmationPhrase || '').trim().toUpperCase();
    if (phrase !== 'CONFIRM RESTORE') {
      return res.status(400).json({
        success: false,
        message: 'Security verification failed: confirmationPhrase "CONFIRM RESTORE" is required to initiate data restoration.',
      });
    }
    const operator = req.body.operator || req.user?.username || 'Platform Administrator';
    const result = await BackupService.createRecoveryRequest(req.body, operator);
    if (!result.success) {
      return res.status(400).json(result);
    }
    return res.status(201).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const approveRecoveryRequest = async (req, res) => {
  try {
    const action = String(req.body.action || 'APPROVE').toUpperCase();
    if (action !== 'REJECT') {
      const phrase = String(req.body.confirmationPhrase || '').trim().toUpperCase();
      if (phrase !== 'CONFIRM APPROVAL') {
        return res.status(400).json({
          success: false,
          message: 'Security verification failed: confirmationPhrase "CONFIRM APPROVAL" is required to authorize recovery execution.',
        });
      }
    }
    const approver = req.body.approver || {
      userId: String(req.user?._id || req.user?.userId || 'USR-PLAT-OWNER'),
      name: req.user?.fullName || req.user?.username || 'Principal',
      role: req.user?.role || 'PRINCIPAL'
    };
    const result = await BackupService.approveAndExecuteRecovery(req.params.recoveryId, req.body, approver);
    if (!result.success) {
      return res.status(403).json(result);
    }
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getBackupOverview,
  listBackups,
  getBackup,
  startBackup,
  verifyBackup,
  downloadBackup,
  listRecoveryRequests,
  getRecoveryRequest,
  createRecoveryRequest,
  approveRecoveryRequest
};

