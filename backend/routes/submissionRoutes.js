const router = require('express').Router();
const {
  createSubmission,
  getSubmissions,
  getSubmissionById,
  updateSubmission,
  scoreSubmission,
} = require('../controllers/submissionController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const upload = require('../middleware/upload');

router.get('/', getSubmissions);
router.get('/:id', getSubmissionById);
router.post('/', protect, upload.array('images', 5), createSubmission);
router.put('/:id', protect, upload.array('images', 5), updateSubmission);
router.put('/:id/score', protect, authorize('organizer', 'judge'), scoreSubmission);

module.exports = router;
