const router = require('express').Router();
const {
  createTeam,
  getTeams,
  getTeamById,
  requestJoinTeam,
  handleJoinRequest,
  updateWorkspace,
} = require('../controllers/teamController');
const { protect } = require('../middleware/auth');

router.get('/', getTeams);
router.post('/', protect, createTeam);
router.get('/:id', protect, getTeamById);
router.post('/:id/join', protect, requestJoinTeam);
router.put('/:id/requests/:userId', protect, handleJoinRequest);
router.put('/:id/workspace', protect, updateWorkspace);

module.exports = router;
