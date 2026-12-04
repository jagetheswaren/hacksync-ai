const router = require('express').Router();
const {
  chat,
  ideas,
  planTasks,
  match,
  review,
  analyzeIdea,
  generateDocument,
} = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');

router.use(protect, aiLimiter);
router.post('/chat', chat);
router.post('/ideas', ideas);
router.post('/plan-tasks', planTasks);
router.post('/match', match);
router.post('/review', review);
router.post('/analyzer', analyzeIdea);
router.post('/document', generateDocument);

module.exports = router;
