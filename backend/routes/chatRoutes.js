const router = require('express').Router();
const { getMessages, sendMessage } = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

router.get('/:teamId', protect, getMessages);
router.post('/:teamId', protect, sendMessage);

module.exports = router;
