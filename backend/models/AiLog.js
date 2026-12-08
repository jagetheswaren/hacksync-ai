const mongoose = require('mongoose');

const aiLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    feature: {
      type: String,
      enum: ['chat', 'ideas', 'plan-tasks', 'match', 'review', 'analyzer', 'document', 'code-review'],
      required: true,
    },
    promptLength: { type: Number, default: 0 },
    tokensEstimate: { type: Number, default: 0 },
    latencyMs: { type: Number, default: 0 },
    live: { type: Boolean, default: false },
    success: { type: Boolean, default: true },
    model: { type: String, default: 'gemini-2.5-flash' },
  },
  { timestamps: true }
);

aiLogSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('AiLog', aiLogSchema);
