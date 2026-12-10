const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Verify JWT stored in HttpOnly cookie (or Bearer token header) and attach req.user.
 */
async function protect(req, res, next) {
  try {
    let token = req.cookies?.token;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, please log in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }
    if (user.suspended) {
      return res.status(403).json({ message: 'Account suspended. Contact an organizer.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired session token.' });
  }
}

/**
 * Attach an active user when a valid session is present without making the
 * endpoint private. Used to redact private fields from public responses.
 */
async function optionalAuth(req, res, next) {
  try {
    let token = req.cookies?.token;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token) return next();

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (user && !user.suspended) req.user = user;
  } catch {
    // Invalid public-session cookies must not make public content unavailable.
  }
  return next();
}

module.exports = { protect, optionalAuth };
