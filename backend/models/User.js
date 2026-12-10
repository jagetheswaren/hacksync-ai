const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 8, select: false },
    role: {
      type: String,
      enum: ['participant', 'leader', 'organizer', 'judge'],
      default: 'participant',
    },
    skills: [{ type: String, trim: true }],
    bio: { type: String, default: '', maxlength: 500 },
    location: { type: String, default: '', maxlength: 100 },
    availability: { type: String, default: 'Available' },
    photo: { type: String, default: '' },
    emailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: { type: String, default: null, select: false },
    emailVerificationExpires: { type: Date, default: null, select: false },
    passwordResetTokenHash: { type: String, default: null, select: false },
    passwordResetExpires: { type: Date, default: null, select: false },
    tokenVersion: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    suspended: { type: Boolean, default: false },
    suspendedReason: { type: String, default: '', maxlength: 300 },
    githubUsername: { type: String, default: '', trim: true },
    githubAccessToken: { type: String, default: '', select: false },
    notificationPreferences: {
      emailEnabled: { type: Boolean, default: true },
      deadlineReminders: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, suspended: 1 });
userSchema.index({ name: 'text', email: 'text' });

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(11);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
