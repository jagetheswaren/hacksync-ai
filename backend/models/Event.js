const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, maxlength: 3000 },
    theme: { type: String, default: 'Open Innovation', trim: true },
    rules: [{ type: String, trim: true }],
    startDate: { type: Date, required: true },
    submissionDeadline: { type: Date, required: true },
    maxTeamSize: { type: Number, default: 4, min: 1, max: 10 },
    prizePool: { type: String, default: 'Certificates & Swag' },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    judges: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    resultsPublished: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'judging', 'completed'],
      default: 'active',
    },
    deadlineReminderSent: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

eventSchema.index({ startDate: 1 });
eventSchema.index({ submissionDeadline: 1, deadlineReminderSent: 1 });
eventSchema.index({ judges: 1 });

module.exports = mongoose.model('Event', eventSchema);
