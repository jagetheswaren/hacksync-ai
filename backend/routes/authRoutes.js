const router = require('express').Router();
const {
  register,
  login,
  logout,
  getMe,
  getSession,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  changePassword,
  updatePreferences,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/logout', logout);
router.get('/session', getSession);
router.get('/me', protect, getMe);
router.post('/verify-email/:token', authLimiter, verifyEmail);
router.post('/resend-verification', protect, authLimiter, resendVerification);
router.post('/forgot', authLimiter, forgotPassword);
router.post('/reset/:token', authLimiter, resetPassword);
router.put('/password', protect, authLimiter, changePassword);
router.put('/preferences', protect, updatePreferences);

module.exports = router;
