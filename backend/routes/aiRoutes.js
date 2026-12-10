const router = require('express').Router();
const {
  getUsage,
  chat,
  ideas,
  planTasks,
  match,
  review,
  analyzeIdea,
  generateDocument,
  codeReview,
} = require('../controllers/aiController');
const { protect, requireVerifiedEmail } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');

router.use(protect);
router.use(requireVerifiedEmail);
router.get('/usage', getUsage);
router.use(aiLimiter);
router.post('/chat', chat);
router.post('/ideas', ideas);
router.post('/plan-tasks', planTasks);
router.post('/match', match);
router.post('/review', review);
router.post('/analyzer', analyzeIdea);
router.post('/document', generateDocument);
router.post('/code-review', codeReview);

module.exports = router;
