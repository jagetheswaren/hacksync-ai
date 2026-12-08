const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    channel: { type: String, default: 'general', trim: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    taskRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
  },
  { timestamps: true }
);

messageSchema.index({ team: 1, channel: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
