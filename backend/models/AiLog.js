const mongoose = require('mongoose');

const aiLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    feature: {
      type: String,
      enum: ['chat', 'ideas', 'plan-tasks', 'match', 'review', 'analyzer', 'document'],
      required: true,
    },
    promptLength: { type: Number, default: 0 },
    success: { type: Boolean, default: true },
    model: { type: String, default: 'gemini-2.5-flash' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AiLog', aiLogSchema);
