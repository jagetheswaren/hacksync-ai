const mongoose = require('mongoose');

const emailLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    to: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    eventType: { type: String, default: 'transactional', trim: true },
    status: {
      type: String,
      enum: ['sent', 'failed', 'skipped'],
      required: true,
    },
    providerId: { type: String, default: '' },
    error: { type: String, default: '' },
    attempts: { type: Number, default: 1 },
  },
  { timestamps: true }
);

emailLogSchema.index({ user: 1, createdAt: -1 });
emailLogSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('EmailLog', emailLogSchema);
