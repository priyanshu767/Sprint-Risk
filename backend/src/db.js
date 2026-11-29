const mongoose = require('mongoose');
const crypto = require('crypto');
const Story = require('./models/Story');
const SprintConfig = require('./models/SprintConfig');
const { evaluateStoryRisk } = require('./services/riskHeuristic');

const INITIAL_STORIES = [
  {
    title: 'Implement OAuth2 Token Refresh Flow',
    description: 'Add silent refresh token rotation and session expiry handling.',
    epic: 'Authentication',
    lane: 'active_sprint',
    position: 0,
    storyPoints: 5,
    dependencies: ['dep-auth-1'],
    blockerFlag: 0,
    estimatedEffortHours: 20,
    historicalVariance: 0.25,
  },
  {
    title: 'Migrate Legacy Checkout Webhook Handler',
    description: 'Refactor payment webhook retries and idempotency keys.',
    epic: 'Payments',
    lane: 'active_sprint',
    position: 1,
    storyPoints: 8,
    dependencies: ['dep-pay-1', 'dep-pay-2', 'dep-pay-3'],
    blockerFlag: 1,
    estimatedEffortHours: 36,
    historicalVariance: 0.65,
  },
  {
    title: 'Build Sprint Capacity Gauge Widget',
    description: 'Visual gauge comparing committed points vs simulated velocity.',
    epic: 'Planning UI',
    lane: 'active_sprint',
    position: 2,
    storyPoints: 3,
    dependencies: [],
    blockerFlag: 0,
    estimatedEffortHours: 10,
    historicalVariance: 0.15,
  },
  {
    title: 'Optimize PostgreSQL Story Query Indexes',
    description: 'Add composite indexes for lane and position sorting.',
    epic: 'Backend',
    lane: 'active_sprint',
    position: 3,
    storyPoints: 5,
    dependencies: ['dep-db-1'],
    blockerFlag: 0,
    estimatedEffortHours: 16,
    historicalVariance: 0.3,
  },
  {
    title: 'Real-Time Dependency Graph Modal',
    description: 'Interactive view of upstream and downstream story blockers.',
    epic: 'Planning UI',
    lane: 'backlog',
    position: 0,
    storyPoints: 13,
    dependencies: ['dep-ui-1', 'dep-ui-2'],
    blockerFlag: 0,
    estimatedEffortHours: 48,
    historicalVariance: 0.55,
  },
  {
    title: 'CSV/JSON Backlog Export Endpoint',
    description: 'Allow exporting sprint state and velocity history.',
    epic: 'Reporting',
    lane: 'backlog',
    position: 1,
    storyPoints: 2,
    dependencies: [],
    blockerFlag: 0,
    estimatedEffortHours: 6,
    historicalVariance: 0.1,
  },
  {
    title: 'Accessibility Keyboard Drag-and-Drop',
    description: 'ARIA live announcements and keyboard lane reordering.',
    epic: 'Accessibility',
    lane: 'backlog',
    position: 2,
    storyPoints: 5,
    dependencies: ['dep-a11y-1'],
    blockerFlag: 0,
    estimatedEffortHours: 18,
    historicalVariance: 0.35,
  },
  {
    title: 'Third-Party Jira Sync Adapter',
    description: 'Import backlog issues from external issue tracker.',
    epic: 'Integrations',
    lane: 'backlog',
    position: 3,
    storyPoints: 8,
    dependencies: ['dep-jira-1', 'dep-jira-2'],
    blockerFlag: 1,
    estimatedEffortHours: 32,
    historicalVariance: 0.7,
  },
];

// In-memory fallback store when MongoDB is unavailable (e.g. offline/sandbox)
const memoryStore = {
  mode: 'memory',
  config: {
    key: 'default',
    sprintName: 'Sprint 14 — Planning Studio',
    scenario: 'steady',
    teamSize: 5,
  },
  stories: [],
};

function enrichWithRisk(rawStory) {
  const risk = evaluateStoryRisk(rawStory);
  return {
    ...rawStory,
    riskScore: risk.riskScore,
    riskLevel: risk.riskLevel,
    flags: risk.flags,
    riskBreakdown: risk.riskBreakdown,
  };
}

function seedMemoryStore() {
  if (memoryStore.stories.length === 0) {
    memoryStore.stories = INITIAL_STORIES.map((s) =>
      enrichWithRisk({
        _id: crypto.randomUUID(),
        ...s,
        version: 1,
      })
    );
  }
}

async function initDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    seedMemoryStore();
    return { mode: 'memory', reason: 'MONGODB_URI not set' };
  }

  try {
    await mongoose.connect(uri, {
      dbName: 'sprint_risk_studio',
      serverSelectionTimeoutMS: 5000,
    });
    memoryStore.mode = 'mongodb';

    const existingConfig = await SprintConfig.findOne({ key: 'default' });
    if (!existingConfig) {
      await SprintConfig.create({
        key: 'default',
        sprintName: 'Sprint 14 — Planning Studio',
        scenario: 'steady',
        teamSize: 5,
      });
    }

    const storyCount = await Story.countDocuments();
    if (storyCount === 0) {
      const enriched = INITIAL_STORIES.map((s) => enrichWithRisk({ ...s, version: 1 }));
      await Story.insertMany(enriched);
    }

    return { mode: 'mongodb' };
  } catch (err) {
    console.warn('[DB] MongoDB connection failed, falling back to in-memory store:', err.message);
    memoryStore.mode = 'memory';
    seedMemoryStore();
    return { mode: 'memory', reason: err.message };
  }
}

function getDbMode() {
  return memoryStore.mode;
}

async function getConfig() {
  if (memoryStore.mode === 'mongodb') {
    const doc = await SprintConfig.findOne({ key: 'default' }).lean();
    return doc || memoryStore.config;
  }
  return memoryStore.config;
}

async function updateConfig(updates) {
  if (memoryStore.mode === 'mongodb') {
    return SprintConfig.findOneAndUpdate(
      { key: 'default' },
      { $set: updates },
      { new: true, upsert: true }
    ).lean();
  }
  memoryStore.config = { ...memoryStore.config, ...updates };
  return memoryStore.config;
}

async function listStories() {
  if (memoryStore.mode === 'mongodb') {
    return Story.find().sort({ lane: 1, position: 1, createdAt: 1 }).lean();
  }
  return [...memoryStore.stories].sort((a, b) => a.position - b.position);
}

async function getStoryById(id) {
  if (memoryStore.mode === 'mongodb') {
    return Story.findById(id).lean();
  }
  return memoryStore.stories.find((s) => s._id === id) || null;
}

async function createStory(payload) {
  const base = {
    title: payload.title,
    description: payload.description || '',
    epic: payload.epic || 'Core Platform',
    lane: payload.lane || 'backlog',
    position: Number(payload.position) || 0,
    storyPoints: Number(payload.storyPoints) || 3,
    dependencies: Array.isArray(payload.dependencies) ? payload.dependencies : [],
    blockerFlag: payload.blockerFlag ? 1 : 0,
    estimatedEffortHours:
      Number(payload.estimatedEffortHours) || (Number(payload.storyPoints) || 3) * 4,
    historicalVariance:
      payload.historicalVariance !== undefined ? Number(payload.historicalVariance) : 0.2,
    version: 1,
  };
  const enriched = enrichWithRisk(base);

  if (memoryStore.mode === 'mongodb') {
    const created = await Story.create(enriched);
    return created.toObject();
  }
  const memDoc = { _id: crypto.randomUUID(), ...enriched };
  memoryStore.stories.push(memDoc);
  return memDoc;
}

async function updateStoryWithVersion(id, expectedVersion, updates) {
  const current = await getStoryById(id);
  if (!current) return { error: 'NOT_FOUND' };

  if (expectedVersion !== undefined && Number(expectedVersion) !== Number(current.version)) {
    return { error: 'CONFLICT', canonical: current };
  }

  const merged = {
    ...current,
    ...updates,
    version: Number(current.version) + 1,
  };
  const enriched = enrichWithRisk(merged);

  if (memoryStore.mode === 'mongodb') {
    const updated = await Story.findByIdAndUpdate(
      id,
      { $set: enriched },
      { new: true }
    ).lean();
    return { story: updated };
  }

  const idx = memoryStore.stories.findIndex((s) => s._id === id);
  memoryStore.stories[idx] = enriched;
  return { story: enriched };
}

async function deleteStory(id) {
  if (memoryStore.mode === 'mongodb') {
    const res = await Story.findByIdAndDelete(id).lean();
    return Boolean(res);
  }
  const idx = memoryStore.stories.findIndex((s) => s._id === id);
  if (idx === -1) return false;
  memoryStore.stories.splice(idx, 1);
  return true;
}

module.exports = {
  initDatabase,
  getDbMode,
  getConfig,
  updateConfig,
  listStories,
  getStoryById,
  createStory,
  updateStoryWithVersion,
  deleteStory,
};
