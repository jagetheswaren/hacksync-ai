const router = require('express').Router();
const {
  createSubmission,
  getSubmissions,
  getSubmissionById,
  updateSubmission,
  scoreSubmission,
} = require('../controllers/submissionController');
const { protect, optionalAuth } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const upload = require('../middleware/upload');

router.get('/', optionalAuth, getSubmissions);
router.get('/:id', optionalAuth, getSubmissionById);
router.post('/', protect, upload.array('images', 5), createSubmission);
router.put('/:id', protect, upload.array('images', 5), updateSubmission);
router.put('/:id/score', protect, authorize('organizer', 'judge'), scoreSubmission);

module.exports = router;
