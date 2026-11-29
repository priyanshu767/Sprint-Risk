/**
 * Velocity Data Simulator
 * Supports 6 simulation scenarios:
 *   - steady
 *   - ramp-up
 *   - churn
 *   - high-dependency
 *   - blocked
 *   - low-efficiency
 *
 * Baseline benchmark: ~22 points/week mean velocity, -6 points 95th percentile shortfall.
 */

const SCENARIOS = {
  steady: {
    label: 'Steady',
    description: 'Consistent team throughput with minor natural sprint-to-sprint variation.',
    baseMultiplier: 1.0,
    offsets: [0, 1, -1, 2, 0, -2, 1, 0],
    shortfallPenalty: 6,
  },
  'ramp-up': {
    label: 'Ramp-Up',
    description: 'New team members onboarding; velocity starts lower and climbs steadily.',
    baseMultiplier: 0.9,
    offsets: [-7, -5, -3, -1, 1, 3, 4, 5],
    shortfallPenalty: 7,
  },
  churn: {
    label: 'Churn',
    description: 'Frequent scope changes and mid-sprint interruptions causing volatile output.',
    baseMultiplier: 0.92,
    offsets: [3, -6, 4, -7, 2, -5, 3, -4],
    shortfallPenalty: 9,
  },
  'high-dependency': {
    label: 'High-Dependency',
    description: 'Cross-team handoffs introduce periodic carryover and capacity dips.',
    baseMultiplier: 0.88,
    offsets: [1, -4, -3, 2, -5, 1, -2, 0],
    shortfallPenalty: 8,
  },
  blocked: {
    label: 'Blocked',
    description: 'External blockers stall delivery in multiple sprints.',
    baseMultiplier: 0.78,
    offsets: [-2, -6, 1, -5, -3, 0, -4, -1],
    shortfallPenalty: 10,
  },
  'low-efficiency': {
    label: 'Low-Efficiency',
    description: 'Tech debt and unplanned bug-fixing reduce sustainable sprint capacity.',
    baseMultiplier: 0.82,
    offsets: [-1, -2, -3, -1, -2, 0, -2, -1],
    shortfallPenalty: 7,
  },
};

const DEFAULT_TEAM_SIZE = 5;
const BASE_VELOCITY_PER_DEV = 4.4; // 5 * 4.4 = 22 points/week baseline

function simulateVelocity(scenarioKey = 'steady', teamSize = DEFAULT_TEAM_SIZE) {
  const key = SCENARIOS[scenarioKey] ? scenarioKey : 'steady';
  const cfg = SCENARIOS[key];
  const validTeamSize = Math.max(1, Math.min(20, Number(teamSize) || DEFAULT_TEAM_SIZE));

  const nominalBase = validTeamSize * BASE_VELOCITY_PER_DEV * cfg.baseMultiplier;

  const history = cfg.offsets.map((offset, idx) => {
    const velocity = Math.max(4, Math.round(nominalBase + offset));
    const target = Math.round(validTeamSize * BASE_VELOCITY_PER_DEV);
    const shortfall = velocity - target;
    return {
      sprintLabel: `Sprint ${idx + 1}`,
      velocity,
      target,
      shortfall,
    };
  });

  const sum = history.reduce((acc, item) => acc + item.velocity, 0);
  const meanVelocity = Math.round((sum / history.length) * 10) / 10;

  // 95th percentile shortfall (negative number representing downside risk)
  const shortfalls = history.map((h) => h.shortfall).sort((a, b) => a - b);
  const p95Index = Math.max(0, Math.floor(shortfalls.length * 0.05));
  const computedShortfall = Math.min(-cfg.shortfallPenalty, shortfalls[p95Index]);

  return {
    scenario: key,
    scenarioLabel: cfg.label,
    scenarioDescription: cfg.description,
    teamSize: validTeamSize,
    meanVelocity,
    shortfallP95: computedShortfall,
    availableScenarios: Object.entries(SCENARIOS).map(([k, v]) => ({
      key: k,
      label: v.label,
      description: v.description,
    })),
    history,
  };
}

module.exports = {
  SCENARIOS,
  simulateVelocity,
};
