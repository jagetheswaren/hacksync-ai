const router = require('express').Router();
const {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
  registerForEvent,
  triggerDeadlineReminders,
  assignJudges,
  publishResults,
} = require('../controllers/eventController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');

router.get('/', getEvents);
router.post('/remind', protect, authorize('organizer'), triggerDeadlineReminders);
router.get('/:id', getEventById);
router.post('/', protect, authorize('organizer'), createEvent);
router.put('/:id', protect, authorize('organizer'), updateEvent);
router.put('/:id/judges', protect, authorize('organizer'), assignJudges);
router.put('/:id/publish-results', protect, authorize('organizer'), publishResults);
router.delete('/:id', protect, authorize('organizer'), deleteEvent);
router.post('/:id/register', protect, registerForEvent);

module.exports = router;
