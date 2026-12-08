const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updatePreferencesSchema,
  firstZodMessage,
} = require('../utils/validation');

function signToken(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function cookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function generateRawAndHashedToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashToken(raw) };
}

function buildClientLink(pathWithToken) {
  const base = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  return `${base}${pathWithToken}`;
}

exports.register = async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Name, email, and password are required.') });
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

    const token = signToken(user._id);
    res.cookie('token', token, cookieOptions());

    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.emailVerificationTokenHash;
    delete safeUser.emailVerificationExpires;
    delete safeUser.passwordResetTokenHash;
    delete safeUser.passwordResetExpires;
    delete safeUser.githubAccessToken;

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

    const { email, password } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (user.suspended) {
      return res.status(403).json({ message: 'Account suspended. Contact an organizer.' });
    }

    const token = signToken(user._id);
    res.cookie('token', token, cookieOptions());

    const safeUser = user.toObject();
    delete safeUser.password;
    res.json({ user: safeUser });
  } catch (err) {
    next(err);
  }
};

exports.logout = (req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie('token', {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
  });
  res.json({ message: 'Logged out successfully.' });
};

exports.getMe = async (req, res) => {
  res.json({ user: req.user });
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
    await user.save();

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
