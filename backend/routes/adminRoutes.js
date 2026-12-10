const router = require('express').Router();
const {
  getStats,
  getAdminTeams,
  updateUserRole,
  suspendUser,
  getAuditLogs,
  getReports,
  updateReport,
} = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');

router.use(protect, authorize('organizer'));
router.get('/stats', getStats);
router.get('/teams', getAdminTeams);
router.get('/audit-logs', getAuditLogs);
router.put('/users/:id/role', updateUserRole);
router.put('/users/:id/suspend', suspendUser);
router.get('/reports', getReports);
router.put('/reports/:id', updateReport);

module.exports = router;
