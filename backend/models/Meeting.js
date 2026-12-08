const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    meetingCode: { type: String, required: true, unique: true },
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    scheduledFor: { type: Date, default: Date.now },
    status: { type: String, enum: ['scheduled', 'live', 'ended'], default: 'live' },
    endedAt: { type: Date, default: null },
    notes: { type: String, default: '', maxlength: 5000 },
    slidesUrl: { type: String, default: '' },
    actionItems: [{ type: String }],
    activeParticipants: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        name: { type: String, default: '' },
        joinedAt: { type: Date, default: Date.now },
      },
    ],
    activePresentation: {
      fileId: { type: String, default: '' },
      fileName: { type: String, default: '' },
      fileCategory: { type: String, default: '' },
      slide: { type: Number, default: 1 },
      presenterId: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

meetingSchema.index({ team: 1, createdAt: -1 });

module.exports = mongoose.model('Meeting', meetingSchema);
