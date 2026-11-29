const express = require('express');
const db = require('../db');
const { evaluateSprintRisk, WEIGHTS } = require('../services/riskHeuristic');
const { simulateVelocity } = require('../services/velocitySimulator');
const { analyzeSprintWithGemini } = require('../services/geminiService');

const router = express.Router();

async function buildBoardPayload() {
  const [config, stories] = await Promise.all([db.getConfig(), db.listStories()]);
  const velocity = simulateVelocity(config.scenario, config.teamSize);
  const sprintSummary = evaluateSprintRisk(stories, velocity);

  return {
    config,
    stories,
    velocity,
    sprintSummary,
    heuristicWeights: WEIGHTS,
    dbMode: db.getDbMode(),
  };
}

router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    dbMode: db.getDbMode(),
    geminiConfigured: Boolean(process.env.Gemini_API_KEY || process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

router.get('/board', async (_req, res, next) => {
  try {
    const payload = await buildBoardPayload();
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

router.post('/stories', async (req, res, next) => {
  try {
    const { title } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Story title is required' });
    }
    const story = await db.createStory(req.body);
    const board = await buildBoardPayload();
    return res.status(201).json({ story, sprintSummary: board.sprintSummary });
  } catch (err) {
    next(err);
  }
});

router.patch('/stories/:id/move', async (req, res, next) => {
  try {
    const { lane, position, version } = req.body;
    const validLanes = ['backlog', 'active_sprint', 'done'];
    if (!validLanes.includes(lane)) {
      return res.status(400).json({ error: 'Invalid lane specified' });
    }

    const result = await db.updateStoryWithVersion(req.params.id, version, {
      lane,
      position: Number(position) || 0,
    });

    if (result.error === 'NOT_FOUND') {
      return res.status(404).json({ error: 'Story not found' });
    }
    if (result.error === 'CONFLICT') {
      return res.status(409).json({
        error: 'Version conflict detected. Reconciling with canonical server state.',
        canonical: result.canonical,
      });
    }

    const board = await buildBoardPayload();
    return res.json({
      story: result.story,
      sprintSummary: board.sprintSummary,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/stories/:id', async (req, res, next) => {
  try {
    const { version, ...updates } = req.body;
    const allowed = {};
    if (updates.title !== undefined) allowed.title = String(updates.title).trim();
    if (updates.description !== undefined) allowed.description = String(updates.description);
    if (updates.epic !== undefined) allowed.epic = String(updates.epic);
    if (updates.storyPoints !== undefined) allowed.storyPoints = Number(updates.storyPoints);
    if (updates.dependencies !== undefined && Array.isArray(updates.dependencies)) {
      allowed.dependencies = updates.dependencies;
    }
    if (updates.blockerFlag !== undefined) allowed.blockerFlag = updates.blockerFlag ? 1 : 0;
    if (updates.estimatedEffortHours !== undefined) {
      allowed.estimatedEffortHours = Number(updates.estimatedEffortHours);
    }
    if (updates.historicalVariance !== undefined) {
      allowed.historicalVariance = Number(updates.historicalVariance);
    }
    if (updates.lane !== undefined) allowed.lane = updates.lane;

    const result = await db.updateStoryWithVersion(req.params.id, version, allowed);
    if (result.error === 'NOT_FOUND') {
      return res.status(404).json({ error: 'Story not found' });
    }
    if (result.error === 'CONFLICT') {
      return res.status(409).json({
        error: 'Version conflict detected.',
        canonical: result.canonical,
      });
    }

    const board = await buildBoardPayload();
    return res.json({
      story: result.story,
      sprintSummary: board.sprintSummary,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/stories/:id', async (req, res, next) => {
  try {
    const deleted = await db.deleteStory(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Story not found' });
    }
    const board = await buildBoardPayload();
    return res.json({ deleted: true, sprintSummary: board.sprintSummary });
  } catch (err) {
    next(err);
  }
});

router.post('/velocity/simulate', async (req, res, next) => {
  try {
    const { scenario, teamSize } = req.body;
    const updates = {};
    if (scenario) updates.scenario = scenario;
    if (teamSize !== undefined) updates.teamSize = Number(teamSize);

    await db.updateConfig(updates);
    const board = await buildBoardPayload();
    return res.json({
      config: board.config,
      velocity: board.velocity,
      sprintSummary: board.sprintSummary,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/ai/analyze', async (_req, res, next) => {
  try {
    const board = await buildBoardPayload();
    const analysis = await analyzeSprintWithGemini(
      board.stories,
      board.sprintSummary,
      board.velocity
    );
    return res.json(analysis);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
