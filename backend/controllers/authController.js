const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isTokenVersionValid } = require('../middleware/auth');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updatePreferencesSchema,
  firstZodMessage,
  getPrimaryClientUrl,
} = require('../utils/validation');

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function signToken(id, tokenVersion = 0) {
  return jwt.sign({ id, v: tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function cookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieDomain = (process.env.COOKIE_DOMAIN || '').trim();
  if (isProd && cookieDomain) {
    return {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      domain: cookieDomain,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function clearCookieOptions() {
  const opts = cookieOptions();
  delete opts.maxAge;
  return opts;
}

async function verifyTurnstile(req) {
  const secret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret) return { ok: true };

  const token = String(req.body?.cfTurnstileToken || '').trim();
  if (!token) {
    return { ok: false, message: 'Please complete the human verification challenge.' };
  }

  try {
    const form = new URLSearchParams();
    form.append('secret', secret);
    form.append('response', token);
    if (req.ip) form.append('remoteip', req.ip);

    const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    });
    const data = await resp.json();
    if (!data?.success) {
      return { ok: false, message: 'Human verification failed. Please retry.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'Verification service unavailable. Please try again.' };
  }
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function generateRawAndHashedToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashToken(raw) };
}

function buildClientLink(pathWithToken) {
  const base = getPrimaryClientUrl();
  return `${base}${pathWithToken}`;
}

exports.register = async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Name, email, and password are required.') });
    }

    const turnstile = await verifyTurnstile(req);
    if (!turnstile.ok) {
      return res.status(400).json({ message: turnstile.message });
    }

    const { name, email, password, skills } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const { raw, hash } = generateRawAndHashedToken();

    // Security: role is NEVER accepted from req.body
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'participant',
      emailVerified: false,
      emailVerificationTokenHash: hash,
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      skills: Array.isArray(skills)
        ? skills.map((s) => String(s).trim()).filter(Boolean)
        : typeof skills === 'string'
        ? skills.split(',').map((s) => s.trim()).filter(Boolean)
        : [],
    });

    const emailResult = await sendVerificationEmail({
      user,
      verifyUrl: buildClientLink(`/verify-email/${raw}`),
    });

    const token = signToken(user._id, user.tokenVersion || 0);
    res.cookie('token', token, cookieOptions());

    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.emailVerificationTokenHash;
    delete safeUser.emailVerificationExpires;
    delete safeUser.passwordResetTokenHash;
    delete safeUser.passwordResetExpires;
    delete safeUser.githubAccessToken;
    delete safeUser.failedLoginAttempts;
    delete safeUser.lockUntil;

    res.status(201).json({
      user: safeUser,
      emailVerification: {
        sent: Boolean(emailResult?.sent),
        ...(emailResult?.reason ? { reason: emailResult.reason } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Email and password are required.') });
    }

    const turnstile = await verifyTurnstile(req);
    if (!turnstile.ok) {
      return res.status(400).json({ message: turnstile.message });
    }

    const { email, password } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      '+password +failedLoginAttempts +lockUntil'
    );

    if (user?.lockUntil && new Date(user.lockUntil) > new Date()) {
      const waitMins = Math.max(1, Math.ceil((new Date(user.lockUntil) - Date.now()) / 60000));
      return res.status(429).json({
        message: `Account temporarily locked due to repeated failed attempts. Try again in ${waitMins} minute(s).`,
      });
    }

    if (!user || !(await user.comparePassword(password))) {
      if (user) {
        const nextAttempts = (user.failedLoginAttempts || 0) + 1;
        const lockUpdates = { failedLoginAttempts: nextAttempts };
        if (nextAttempts >= MAX_FAILED_LOGINS) {
          lockUpdates.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
          lockUpdates.failedLoginAttempts = 0;
        }
        await User.updateOne({ _id: user._id }, { $set: lockUpdates });
      }
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.suspended) {
      return res.status(403).json({ message: 'Account suspended. Contact an organizer.' });
    }

    if (user.failedLoginAttempts || user.lockUntil) {
      await User.updateOne({ _id: user._id }, { $set: { failedLoginAttempts: 0, lockUntil: null } });
    }

    const token = signToken(user._id, user.tokenVersion || 0);
    res.cookie('token', token, cookieOptions());

    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.failedLoginAttempts;
    delete safeUser.lockUntil;
    res.json({ user: safeUser });
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res) => {
  try {
    const rawToken = req.cookies?.token;
    if (rawToken) {
      const decoded = jwt.verify(rawToken, process.env.JWT_SECRET);
      if (decoded?.id) {
        await User.updateOne({ _id: decoded.id }, { $inc: { tokenVersion: 1 } });
      }
    }
  } catch {
    // Clearing cookie must succeed even if token is expired or invalid
  }
  res.clearCookie('token', clearCookieOptions());
  res.json({ message: 'Logged out successfully.' });
};

exports.getMe = async (req, res) => {
  res.json({ user: req.user });
};

exports.getSession = async (req, res) => {
  try {
    const token = req.cookies?.token;
    if (!token) {
      return res.json({ authenticated: false, user: null });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user || user.suspended || !isTokenVersionValid(decoded, user)) {
      return res.json({ authenticated: false, user: null });
    }
    return res.json({ authenticated: true, user });
  } catch {
    return res.json({ authenticated: false, user: null });
  }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    const rawToken = String(req.params.token || '').trim();
    if (!rawToken || rawToken.length < 16) {
      return res.status(400).json({ message: 'Invalid verification token.' });
    }

    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    }).select('+emailVerificationTokenHash +emailVerificationExpires');

    if (!user) {
      return res.status(400).json({ message: 'Verification link is invalid or has expired.' });
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    await user.save();

    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.emailVerificationTokenHash;
    delete safeUser.emailVerificationExpires;

    res.json({ message: 'Email verified successfully.', user: safeUser });
  } catch (err) {
    next(err);
  }
};

exports.resendVerification = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    if (user.emailVerified) {
      return res.status(400).json({ message: 'Email address is already verified.' });
    }

    const { raw, hash } = generateRawAndHashedToken();
    user.emailVerificationTokenHash = hash;
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const result = await sendVerificationEmail({
      user,
      verifyUrl: buildClientLink(`/verify-email/${raw}`),
    });

    if (!result.sent) {
      return res.status(503).json({
        message: result.reason || 'Email delivery service is not configured.',
        sent: false,
      });
    }

    res.json({ message: 'Verification email sent.', sent: true });
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Valid email is required.') });
    }

    const turnstile = await verifyTurnstile(req);
    if (!turnstile.ok) {
      return res.status(400).json({ message: turnstile.message });
    }

    const normalizedEmail = parsed.data.email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    // Always return identical response to prevent account enumeration
    const genericMessage = 'If an account exists for that email, password reset instructions have been sent.';

    if (user && !user.suspended) {
      const { raw, hash } = generateRawAndHashedToken();
      user.passwordResetTokenHash = hash;
      user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
      await user.save();

      await sendPasswordResetEmail({
        user,
        resetUrl: buildClientLink(`/reset-password/${raw}`),
      });
    }

    res.json({ message: genericMessage });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const rawToken = String(req.params.token || '').trim();
    if (!rawToken || rawToken.length < 16) {
      return res.status(400).json({ message: 'Invalid password reset token.' });
    }

    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Valid new password is required.') });
    }

    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    }).select('+password +passwordResetTokenHash +passwordResetExpires');

    if (!user) {
      return res.status(400).json({ message: 'Password reset link is invalid or has expired.' });
    }

    user.password = parsed.data.password;
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }

    const { currentPassword, newPassword } = parsed.data;
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const matches = await user.comparePassword(currentPassword);
    if (!matches) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    const freshToken = signToken(user._id, user.tokenVersion);
    res.cookie('token', freshToken, cookieOptions());

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.updatePreferences = async (req, res, next) => {
  try {
    const parsed = updatePreferencesSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }

    const updates = {};
    if (parsed.data.emailEnabled !== undefined) {
      updates['notificationPreferences.emailEnabled'] = parsed.data.emailEnabled;
    }
    if (parsed.data.deadlineReminders !== undefined) {
      updates['notificationPreferences.deadlineReminders'] = parsed.data.deadlineReminders;
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true }
    ).select('-password');

    res.json({ user });
  } catch (err) {
    next(err);
  }
};
