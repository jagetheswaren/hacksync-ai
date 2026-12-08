const router = require('express').Router();
const {
  createTeam,
  getTeams,
  getTeamById,
  updateTeam,
  deleteTeam,
  leaveTeam,
  removeMember,
  transferLeadership,
  requestJoinTeam,
  handleJoinRequest,
  updateWorkspace,
} = require('../controllers/teamController');
const { protect } = require('../middleware/auth');

function requireAuthForMine(req, res, next) {
  if (req.query.mine === 'true') {
    return protect(req, res, next);
  }
  return next();
}

router.get('/', requireAuthForMine, getTeams);
router.post('/', protect, createTeam);
router.get('/:id', protect, getTeamById);
router.put('/:id', protect, updateTeam);
router.delete('/:id', protect, deleteTeam);
router.post('/:id/leave', protect, leaveTeam);
router.delete('/:id/members/:userId', protect, removeMember);
router.post('/:id/transfer', protect, transferLeadership);
router.post('/:id/join', protect, requestJoinTeam);
router.put('/:id/requests/:userId', protect, handleJoinRequest);
router.put('/:id/workspace', protect, updateWorkspace);

module.exports = router;
