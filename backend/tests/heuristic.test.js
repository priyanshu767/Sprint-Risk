const test = require('node:test');
const assert = require('node:assert/strict');

const { evaluateStoryRisk, evaluateSprintRisk, getRiskLevel } = require('../src/services/riskHeuristic');
const { simulateVelocity, SCENARIOS } = require('../src/services/velocitySimulator');
const db = require('../src/db');
const { createApp } = require('../src/app');

test('getRiskLevel maps thresholds accurately (<0.33 Low, 0.33-0.66 Medium, >0.66 High)', () => {
  assert.equal(getRiskLevel(0.1), 'Low');
  assert.equal(getRiskLevel(0.329), 'Low');
  assert.equal(getRiskLevel(0.33), 'Medium');
  assert.equal(getRiskLevel(0.66), 'Medium');
  assert.equal(getRiskLevel(0.661), 'High');
});

test('evaluateStoryRisk computes weighted score (40% pts, 25% deps, 25% var, 10% blocker)', () => {
  const lowStory = evaluateStoryRisk({
    storyPoints: 2,
    dependencies: [],
    blockerFlag: 0,
    historicalVariance: 0.1,
  });
  assert.equal(lowStory.riskLevel, 'Low');
  assert.ok(lowStory.riskScore < 0.33);

  const highStory = evaluateStoryRisk({
    storyPoints: 13,
    dependencies: ['a', 'b', 'c', 'd'],
    blockerFlag: 1,
    historicalVariance: 0.9,
  });
  assert.equal(highStory.riskLevel, 'High');
  assert.ok(highStory.riskScore > 0.66);
  assert.ok(highStory.flags.includes('Oversized Story'));
  assert.ok(highStory.flags.includes('Active Blocker'));
});

test('evaluateSprintRisk detects over-commitment and applies shortfall adjustment', () => {
  const stories = [
    { lane: 'active_sprint', storyPoints: 13, riskScore: 0.7, riskLevel: 'High' },
    { lane: 'active_sprint', storyPoints: 13, riskScore: 0.5, riskLevel: 'Medium' },
    { lane: 'backlog', storyPoints: 8, riskScore: 0.2, riskLevel: 'Low' },
  ];
  const summary = evaluateSprintRisk(stories, { meanVelocity: 22, shortfallP95: -6 });
  assert.equal(summary.committedPoints, 26);
  assert.equal(summary.overCommitted, true);
  assert.equal(summary.overCommitPoints, 4);
  assert.ok(summary.shortfallFactor > 0);
  assert.ok(summary.sprintRiskScore >= summary.baseSprintScore);
});

test('simulateVelocity supports all 6 scenarios and baseline ~22 pts/week', () => {
  const steady = simulateVelocity('steady', 5);
  assert.equal(steady.scenario, 'steady');
  assert.equal(steady.history.length, 8);
  assert.ok(steady.meanVelocity >= 20 && steady.meanVelocity <= 24);
  assert.ok(steady.shortfallP95 <= -6);

  for (const key of Object.keys(SCENARIOS)) {
    const sim = simulateVelocity(key, 5);
    assert.equal(sim.scenario, key);
    assert.equal(sim.history.length, 8);
  }
});

test('Express API integration: board load, move with version conflict, and simulate', async () => {
  delete process.env.MONGODB_URI; // force deterministic in-memory mode for unit/integration test
  await db.initDatabase();
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    const boardRes = await fetch(`${baseUrl}/board`);
    assert.equal(boardRes.status, 200);
    const board = await boardRes.json();
    assert.ok(board.stories.length > 0);

    const target = board.stories.find((s) => s.lane === 'backlog');
    assert.ok(target);

    // Move story optimistically with valid version
    const moveRes = await fetch(`${baseUrl}/stories/${target._id}/move`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lane: 'active_sprint', position: 0, version: target.version }),
    });
    assert.equal(moveRes.status, 200);
    const moved = await moveRes.json();
    assert.equal(moved.story.lane, 'active_sprint');
    assert.equal(moved.story.version, target.version + 1);

    // Stale version should return 409 Conflict
    const conflictRes = await fetch(`${baseUrl}/stories/${target._id}/move`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lane: 'backlog', position: 0, version: target.version }),
    });
    assert.equal(conflictRes.status, 409);

    // Simulate velocity scenario
    const simRes = await fetch(`${baseUrl}/velocity/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario: 'churn', teamSize: 6 }),
    });
    assert.equal(simRes.status, 200);
    const simData = await simRes.json();
    assert.equal(simData.velocity.scenario, 'churn');
    assert.equal(simData.velocity.teamSize, 6);
  } finally {
    server.close();
  }
});
