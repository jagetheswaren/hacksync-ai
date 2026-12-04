const router = require('express').Router();
const { getStats } = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');

router.get('/stats', protect, authorize('organizer'), getStats);

module.exports = router;
