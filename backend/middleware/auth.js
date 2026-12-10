const jwt = require('jsonwebtoken');
const User = require('../models/User');

function isTokenVersionValid(decoded, user) {
  const userVer = Number(user.tokenVersion || 0);
  if (userVer === 0 && decoded.v === undefined) return true;
  return Number(decoded.v) === userVer;
}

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
    if (!isTokenVersionValid(decoded, user)) {
      return res.status(401).json({ message: 'Session has been revoked. Please log in again.' });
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
    if (user && !user.suspended && isTokenVersionValid(decoded, user)) {
      req.user = user;
    }
  } catch {
    // Invalid public-session cookies must not make public content unavailable.
  }
  return next();
}

/**
 * Require verified email before costly actions (AI, file uploads) when email verification is enforced.
 */
function requireVerifiedEmail(req, res, next) {
  const enforced =
    process.env.REQUIRE_EMAIL_VERIFICATION === 'true' ||
    (process.env.NODE_ENV === 'production' && Boolean((process.env.RESEND_API_KEY || '').trim()));

  if (enforced && !req.user?.emailVerified) {
    return res.status(403).json({
      message: 'Please verify your email address before using this feature.',
      code: 'EMAIL_NOT_VERIFIED',
    });
  }
  return next();
}

module.exports = { protect, optionalAuth, requireVerifiedEmail, isTokenVersionValid };
