const mongoose = require('mongoose');

const SprintConfigSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'default' },
    sprintName: { type: String, default: 'Sprint 14 — Planning Studio' },
    scenario: {
      type: String,
      enum: [
        'steady',
        'ramp-up',
        'churn',
        'high-dependency',
        'blocked',
        'low-efficiency',
      ],
      default: 'steady',
    },
    teamSize: { type: Number, default: 5, min: 1, max: 20 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SprintConfig', SprintConfigSchema);
