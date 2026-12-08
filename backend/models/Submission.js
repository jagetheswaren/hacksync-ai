const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, maxlength: 4000 },
    techStack: [{ type: String, trim: true }],
    githubUrl: { type: String, required: true, trim: true },
    demoUrl: { type: String, default: '', trim: true },
    images: [{ type: String }],
    score: { type: Number, min: 0, max: 100, default: null },
    criteriaScores: {
      innovation: { type: Number, min: 0, max: 25, default: 0 },
      technical: { type: Number, min: 0, max: 25, default: 0 },
      design: { type: Number, min: 0, max: 25, default: 0 },
      impact: { type: Number, min: 0, max: 25, default: 0 },
    },
    judgeScores: [
      {
        _id: false,
        judge: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        criteriaScores: {
          innovation: { type: Number, min: 0, max: 25, required: true },
          technical: { type: Number, min: 0, max: 25, required: true },
          design: { type: Number, min: 0, max: 25, required: true },
          impact: { type: Number, min: 0, max: 25, required: true },
        },
        total: { type: Number, min: 0, max: 100, required: true },
        feedback: { type: String, default: '', maxlength: 2000 },
        scoredAt: { type: Date, default: Date.now },
      },
    ],
    feedback: { type: String, default: '', maxlength: 2000 },
    scoredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    version: { type: Number, default: 1 },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

submissionSchema.index({ event: 1, score: -1 });
submissionSchema.index({ team: 1, event: 1 });

module.exports = mongoose.model('Submission', submissionSchema);
