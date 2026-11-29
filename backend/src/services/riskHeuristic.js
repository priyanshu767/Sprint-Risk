/**
 * 5-Stage Transparent Risk-Scoring Heuristic
 *
 * Stage 1: Inputs (storyPoints, dependencyCount, blockerFlag, estimatedEffortHours, historicalVariance)
 * Stage 2: Normalization (0-1 range)
 * Stage 3: Weighted Scoring (40% points, 25% dependencies, 25% variance, 10% blocker)
 * Stage 4: Thresholding (<0.33 Low, 0.33-0.66 Medium, >0.66 High)
 * Stage 5: Sprint Aggregation (weighted average of active sprint stories, adjusted by velocity shortfall factor)
 */

const WEIGHTS = {
  points: 0.4,
  dependencies: 0.25,
  variance: 0.25,
  blocker: 0.1,
};

const MAX_STORY_POINTS = 13;
const MAX_DEPENDENCIES = 4;

function clamp01(val) {
  return Math.max(0, Math.min(1, Number(val) || 0));
}

function round4(val) {
  return Math.round(val * 10000) / 10000;
}

function getRiskLevel(score) {
  if (score < 0.33) return 'Low';
  if (score <= 0.66) return 'Medium';
  return 'High';
}

/**
 * Compute per-story risk score and explainable breakdown.
 * @param {Object} story
 * @returns {Object} { riskScore, riskLevel, riskBreakdown, flags }
 */
function evaluateStoryRisk(story) {
  const storyPoints = Number(story.storyPoints) || 0;
  const dependencyCount = Array.isArray(story.dependencies)
    ? story.dependencies.length
    : Number(story.dependencyCount) || 0;
  const blockerFlag = story.blockerFlag ? 1 : 0;
  const historicalVariance = clamp01(story.historicalVariance ?? 0.2);

  // Stage 2: Normalization to [0, 1]
  const normPoints = clamp01(storyPoints / MAX_STORY_POINTS);
  const normDependencies = clamp01(dependencyCount / MAX_DEPENDENCIES);
  const normVariance = historicalVariance;
  const normBlocker = blockerFlag;

  // Stage 3: Weighted Scoring
  const contribPoints = round4(normPoints * WEIGHTS.points);
  const contribDependencies = round4(normDependencies * WEIGHTS.dependencies);
  const contribVariance = round4(normVariance * WEIGHTS.variance);
  const contribBlocker = round4(normBlocker * WEIGHTS.blocker);

  const riskScore = round4(
    clamp01(contribPoints + contribDependencies + contribVariance + contribBlocker)
  );

  // Stage 4: Thresholding
  const riskLevel = getRiskLevel(riskScore);

  const flags = [];
  if (storyPoints >= 8) flags.push('Oversized Story');
  if (dependencyCount >= 2) flags.push('Over-Dependent');
  if (blockerFlag === 1) flags.push('Active Blocker');
  if (historicalVariance >= 0.5) flags.push('High Historical Variance');

  return {
    riskScore,
    riskLevel,
    flags,
    riskBreakdown: {
      weights: WEIGHTS,
      inputs: {
        storyPoints,
        dependencyCount,
        blockerFlag,
        estimatedEffortHours: Number(story.estimatedEffortHours) || storyPoints * 4,
        historicalVariance: round4(historicalVariance),
      },
      normalized: {
        points: round4(normPoints),
        dependencies: round4(normDependencies),
        variance: round4(normVariance),
        blocker: round4(normBlocker),
      },
      weightedContributions: {
        points: contribPoints,
        dependencies: contribDependencies,
        variance: contribVariance,
        blocker: contribBlocker,
      },
    },
  };
}

/**
 * Stage 5: Aggregate Sprint Risk across active sprint stories,
 * adjusted by simulated velocity shortfall factor.
 */
function evaluateSprintRisk(stories, velocitySummary) {
  const activeStories = stories.filter((s) => s.lane === 'active_sprint');
  const committedPoints = activeStories.reduce(
    (sum, s) => sum + (Number(s.storyPoints) || 0),
    0
  );

  const meanVelocity = Number(velocitySummary?.meanVelocity) || 22;
  const shortfallP95 = Math.abs(Number(velocitySummary?.shortfallP95) || 6);
  const safeCapacity = Math.max(1, meanVelocity - shortfallP95);

  if (activeStories.length === 0) {
    return {
      committedPoints: 0,
      meanVelocity,
      shortfallP95: -shortfallP95,
      safeCapacity,
      overCommitted: false,
      overCommitPoints: 0,
      shortfallFactor: 0,
      sprintRiskScore: 0,
      sprintRiskLevel: 'Low',
      highRiskCount: 0,
      mediumRiskCount: 0,
      lowRiskCount: 0,
    };
  }

  // Weighted average of story scores (weighted by story points)
  let totalWeightedScore = 0;
  let totalWeight = 0;
  let highRiskCount = 0;
  let mediumRiskCount = 0;
  let lowRiskCount = 0;

  for (const story of activeStories) {
    const pts = Math.max(1, Number(story.storyPoints) || 1);
    const score = Number(story.riskScore) || 0;
    totalWeightedScore += score * pts;
    totalWeight += pts;

    if (story.riskLevel === 'High') highRiskCount++;
    else if (story.riskLevel === 'Medium') mediumRiskCount++;
    else lowRiskCount++;
  }

  const baseSprintScore = totalWeight > 0 ? totalWeightedScore / totalWeight : 0;

  // Simulated velocity shortfall adjustment factor:
  // Increases sprint risk proportionally when committed points exceed safeCapacity or meanVelocity
  const overCommitRatio =
    committedPoints > safeCapacity
      ? (committedPoints - safeCapacity) / meanVelocity
      : 0;
  const shortfallFactor = round4(clamp01(overCommitRatio * 0.35));

  const sprintRiskScore = round4(clamp01(baseSprintScore + shortfallFactor));
  const sprintRiskLevel = getRiskLevel(sprintRiskScore);
  const overCommitted = committedPoints > meanVelocity;
  const overCommitPoints = Math.max(0, committedPoints - meanVelocity);

  return {
    committedPoints,
    meanVelocity,
    shortfallP95: -shortfallP95,
    safeCapacity,
    overCommitted,
    overCommitPoints,
    shortfallFactor,
    baseSprintScore: round4(baseSprintScore),
    sprintRiskScore,
    sprintRiskLevel,
    highRiskCount,
    mediumRiskCount,
    lowRiskCount,
  };
}

module.exports = {
  WEIGHTS,
  evaluateStoryRisk,
  evaluateSprintRisk,
  getRiskLevel,
};
