const router = require('express').Router();
const { createTask, getTasks, updateTask, deleteTask, addComment } = require('../controllers/taskController');
const { protect } = require('../middleware/auth');

router.get('/', protect, getTasks);
router.post('/', protect, createTask);
router.put('/:id', protect, updateTask);
router.post('/:id/comments', protect, addComment);
router.delete('/:id', protect, deleteTask);

module.exports = router;
