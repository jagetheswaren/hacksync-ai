const router = require('express').Router();
const { getUsers, getUserById, updateUser, uploadAvatar, deleteUser } = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const upload = require('../middleware/upload');

router.get('/', protect, authorize('organizer'), getUsers);
router.post('/avatar', protect, upload.single('photo'), uploadAvatar);
router.get('/:id', protect, getUserById);
router.put('/:id', protect, updateUser);
router.delete('/:id', protect, deleteUser);

module.exports = router;
