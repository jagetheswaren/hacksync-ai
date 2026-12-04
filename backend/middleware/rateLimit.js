const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  keyGenerator: (req) => (req.user ? String(req.user._id) : req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'AI rate limit reached (25 requests / 15 min). Please wait a moment.' },
});

module.exports = { authLimiter, aiLimiter };
