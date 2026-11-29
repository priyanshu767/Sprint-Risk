/**
 * Optional Gemini-powered Sprint Risk Coach
 * Uses Gemini_API_KEY from backend/.env when available, with deterministic fallback.
 */

function buildFallbackAnalysis(stories, sprintSummary, velocitySummary) {
  const active = stories.filter((s) => s.lane === 'active_sprint');
  const highRisk = active.filter((s) => s.riskLevel === 'High');
  const blocked = active.filter((s) => s.blockerFlag === 1);

  const recommendations = [];
  if (sprintSummary.overCommitted) {
    recommendations.push(
      `Sprint is over-committed by ${sprintSummary.overCommitPoints} pts against simulated mean velocity (${sprintSummary.meanVelocity} pts). Consider moving ${sprintSummary.overCommitPoints}+ pts back to Backlog.`
    );
  }
  if (blocked.length > 0) {
    recommendations.push(
      `${blocked.length} active story(ies) have an active blocker flag (${blocked.map((b) => b.title).join(', ')}). Resolve blockers or defer to Backlog.`
    );
  }
  if (highRisk.length > 0) {
    recommendations.push(
      `Split or de-risk ${highRisk.length} High-Risk story(ies): ${highRisk.map((h) => `${h.title} (${h.storyPoints} pts)`).join(', ')}.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      `Sprint commitment (${sprintSummary.committedPoints} pts) is within simulated capacity (${sprintSummary.meanVelocity} pts, P95 shortfall ${sprintSummary.shortfallP95} pts). Risk profile looks healthy.`
    );
  }

  return {
    source: 'heuristic-fallback',
    summary: `Active Sprint has ${active.length} stories (${sprintSummary.committedPoints} pts) with an overall ${sprintSummary.sprintRiskLevel} risk score (${sprintSummary.sprintRiskScore}). Scenario: ${velocitySummary.scenarioLabel}.`,
    recommendations,
  };
}

async function analyzeSprintWithGemini(stories, sprintSummary, velocitySummary) {
  const apiKey = process.env.Gemini_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return buildFallbackAnalysis(stories, sprintSummary, velocitySummary);
  }

  const active = stories.filter((s) => s.lane === 'active_sprint');
  const prompt = [
    'You are an Agile Sprint Risk Coach. Analyze this sprint plan concisely in 3 bullet points and a 1-sentence summary.',
    `Scenario: ${velocitySummary.scenarioLabel}, Team Size: ${velocitySummary.teamSize}, Mean Velocity: ${velocitySummary.meanVelocity} pts, P95 Shortfall: ${velocitySummary.shortfallP95} pts.`,
    `Committed Points: ${sprintSummary.committedPoints} pts, Sprint Risk Score: ${sprintSummary.sprintRiskScore} (${sprintSummary.sprintRiskLevel}).`,
    `Active Stories: ${JSON.stringify(
      active.map((s) => ({
        title: s.title,
        points: s.storyPoints,
        deps: s.dependencies?.length || 0,
        blocker: s.blockerFlag,
        variance: s.historicalVariance,
        risk: s.riskLevel,
      }))
    )}`,
  ].join('\n');

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return buildFallbackAnalysis(stories, sprintSummary, velocitySummary);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return buildFallbackAnalysis(stories, sprintSummary, velocitySummary);
    }

    const lines = text
      .split('\n')
      .map((l) => l.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean);

    return {
      source: 'gemini-api',
      summary: lines[0] || 'AI Sprint Risk Analysis',
      recommendations: lines.slice(1, 5),
    };
  } catch {
    return buildFallbackAnalysis(stories, sprintSummary, velocitySummary);
  }
}

module.exports = {
  analyzeSprintWithGemini,
  buildFallbackAnalysis,
};
