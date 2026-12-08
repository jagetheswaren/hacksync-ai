const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: {
      type: String,
      enum: [
        'join_request',
        'join_accepted',
        'join_rejected',
        'member_removed',
        'leadership_transferred',
        'task_assigned',
        'event_registered',
        'submission_created',
        'submission_scored',
        'meeting_started',
        'info',
      ],
      default: 'info',
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    link: { type: String, default: '', maxlength: 300 },
    resourceType: {
      type: String,
      enum: ['team', 'task', 'event', 'submission', 'meeting', 'system'],
      default: 'system',
    },
    resourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    dedupeKey: { type: String, default: null },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
notificationSchema.index({ user: 1, dedupeKey: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
