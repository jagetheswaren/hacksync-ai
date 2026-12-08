const router = require('express').Router();
const {
  createMeeting,
  getMeetingsByTeam,
  getMeeting,
  updateMeetingNotes,
  createLiveKitToken,
  endMeeting,
} = require('../controllers/meetingController');
const { protect } = require('../middleware/auth');

router.post('/', protect, createMeeting);
router.get('/team/:teamId', protect, getMeetingsByTeam);
router.post('/:id/token', protect, createLiveKitToken);
router.put('/:id/end', protect, endMeeting);
router.get('/:id', protect, getMeeting);
router.put('/:id', protect, updateMeetingNotes);

module.exports = router;
