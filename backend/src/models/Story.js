const mongoose = require('mongoose');

const StorySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    epic: { type: String, default: 'Core Platform' },
    lane: {
      type: String,
      enum: ['backlog', 'active_sprint', 'done'],
      default: 'backlog',
    },
    position: { type: Number, default: 0 },
    storyPoints: { type: Number, required: true, min: 1, max: 21, default: 3 },
    dependencies: [{ type: String }],
    blockerFlag: { type: Number, enum: [0, 1], default: 0 },
    estimatedEffortHours: { type: Number, default: 12 },
    historicalVariance: { type: Number, min: 0, max: 1, default: 0.2 },
    version: { type: Number, default: 1 },
    riskScore: { type: Number, default: 0 },
    riskLevel: {
      type: String,
      enum: ['Low', 'Medium', 'High'],
      default: 'Low',
    },
    flags: [{ type: String }],
    riskBreakdown: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Story', StorySchema);
