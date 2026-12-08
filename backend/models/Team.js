const mongoose = require('mongoose');

const joinRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, default: '', maxlength: 300 },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', maxlength: 1000 },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
    leader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    lookingForSkills: [{ type: String, trim: true }],
    joinRequests: [joinRequestSchema],
    githubRepo: { type: String, default: '' },
    demoScript: { type: String, default: '' },
    designFolder: { type: String, default: '' },
    docsContent: { type: String, default: '' },
    roadmap: [{ title: String, status: { type: String, default: 'planned' }, targetDate: String }],
    whiteboardStrokes: [
      {
        _id: false,
        x: { type: Number, required: true },
        y: { type: Number, required: true },
      },
    ],
  },
  { timestamps: true }
);

teamSchema.index({ event: 1, createdAt: -1 });
teamSchema.index({ members: 1 });
teamSchema.index({ lookingForSkills: 1 });

module.exports = mongoose.model('Team', teamSchema);
