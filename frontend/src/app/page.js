'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import {
  Plus,
  Sparkles,
  Undo2,
  GripVertical,
  ArrowRight,
  ArrowLeft,
  Users,
  Layers,
  AlertOctagon,
} from 'lucide-react';
import RiskBadge from '../components/RiskBadge';
import CapacityDashboard from '../components/CapacityDashboard';
import StoryDetailModal from '../components/StoryDetailModal';
import AddStoryModal from '../components/AddStoryModal';

const LANES = [
  {
    id: 'backlog',
    title: 'Product Backlog',
    subtitle: 'Uncommitted stories awaiting sprint capacity',
  },
  {
    id: 'active_sprint',
    title: 'Active Sprint',
    subtitle: 'Committed scope evaluated against simulated velocity',
  },
  {
    id: 'done',
    title: 'Completed',
    subtitle: 'Finished stories in current cycle',
  },
];

export default function SprintRiskStudioPage() {
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedStory, setSelectedStory] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [draggedStoryId, setDraggedStoryId] = useState(null);
  const [dragOverLane, setDragOverLane] = useState(null);

  // 5-second undo window state
  const [undoAction, setUndoAction] = useState(null);
  const undoTimerRef = useRef(null);

  // AI Risk Coach state
  const [aiReport, setAiReport] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const fetchBoard = useCallback(async () => {
    try {
      const res = await fetch('/api/board', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load sprint board');
      const data = await res.json();
      setBoard(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  function registerUndo(storyId, previousLane, previousPosition, title) {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoAction({ storyId, previousLane, previousPosition, title });
    undoTimerRef.current = setTimeout(() => {
      setUndoAction(null);
    }, 5000);
  }

  async function moveStory(story, targetLane, skipUndo = false) {
    if (!story || story.lane === targetLane) return;

    const previousLane = story.lane;
    const previousPosition = story.position;

    // Optimistic UI update
    setBoard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        stories: prev.stories.map((s) =>
          s._id === story._id ? { ...s, lane: targetLane } : s
        ),
      };
    });

    if (!skipUndo) {
      registerUndo(story._id, previousLane, previousPosition, story.title);
    }

    try {
      const res = await fetch(`/api/stories/${story._id}/move`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lane: targetLane,
          position: 0,
          version: story.version,
        }),
      });

      if (res.status === 409) {
        const conflict = await res.json();
        setError(conflict.error || 'Version conflict — synced canonical state.');
        await fetchBoard();
        return;
      }

      if (!res.ok) throw new Error('Failed to sync move');
      const data = await res.json();

      // Reconcile canonical story & sprint summary from server
      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          stories: prev.stories.map((s) =>
            s._id === data.story._id ? data.story : s
          ),
          sprintSummary: data.sprintSummary,
        };
      });
    } catch (err) {
      setError(err.message);
      await fetchBoard();
    }
  }

  async function handleUndo() {
    if (!undoAction || !board) return;
    const current = board.stories.find((s) => s._id === undoAction.storyId);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    const targetLane = undoAction.previousLane;
    setUndoAction(null);
    if (current) {
      await moveStory(current, targetLane, true);
    }
  }

  async function handleScenarioChange(scenario) {
    try {
      const res = await fetch('/api/velocity/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario }),
      });
      if (!res.ok) throw new Error('Failed to simulate velocity');
      const data = await res.json();
      setBoard((prev) => ({
        ...prev,
        config: data.config,
        velocity: data.velocity,
        sprintSummary: data.sprintSummary,
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleTeamSizeChange(teamSize) {
    try {
      const res = await fetch('/api/velocity/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamSize: Number(teamSize) }),
      });
      if (!res.ok) throw new Error('Failed to update team size');
      const data = await res.json();
      setBoard((prev) => ({
        ...prev,
        config: data.config,
        velocity: data.velocity,
        sprintSummary: data.sprintSummary,
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateStory(payload) {
    try {
      const res = await fetch('/api/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to create story');
      await fetchBoard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveStory(id, payload) {
    try {
      const res = await fetch(`/api/stories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 409) {
        await fetchBoard();
        setSelectedStory(null);
        return;
      }
      if (!res.ok) throw new Error('Failed to update story');
      const data = await res.json();
      setBoard((prev) => ({
        ...prev,
        stories: prev.stories.map((s) => (s._id === data.story._id ? data.story : s)),
        sprintSummary: data.sprintSummary,
      }));
      setSelectedStory(data.story);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteStory(id) {
    try {
      const res = await fetch(`/api/stories/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete story');
      setSelectedStory(null);
      await fetchBoard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAiAnalyze() {
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/analyze', { method: 'POST' });
      if (!res.ok) throw new Error('AI analysis failed');
      const data = await res.json();
      setAiReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAiLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b132b] text-cyan-300">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-cyan-400 border-t-transparent" />
          <p className="mt-3 text-sm font-medium">Loading Sprint Risk Studio...</p>
        </div>
      </div>
    );
  }

  const stories = board?.stories || [];
  const velocity = board?.velocity;
  const sprintSummary = board?.sprintSummary;

  return (
    <div className="min-h-screen bg-[#0b132b] pb-16 text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-[#0f172a]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400 ring-1 ring-cyan-400/30">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                Sprint Risk &amp; Capacity Planning Studio
              </h1>
              <p className="text-xs text-slate-400">
                {board?.config?.sprintName || 'Sprint Planning'} · DB:{' '}
                <span className="font-mono text-cyan-400">{board?.dbMode}</span>
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs">
              <span className="text-slate-400">Scenario:</span>
              <select
                value={velocity?.scenario || 'steady'}
                onChange={(e) => handleScenarioChange(e.target.value)}
                className="bg-transparent font-semibold text-cyan-300 focus:outline-none"
                aria-label="Velocity simulation scenario"
              >
                {(velocity?.availableScenarios || []).map((sc) => (
                  <option key={sc.key} value={sc.key} className="bg-slate-900 text-white">
                    {sc.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs">
              <Users className="h-3.5 w-3.5 text-cyan-400" />
              <span className="text-slate-400">Team:</span>
              <input
                type="number"
                min={1}
                max={20}
                value={velocity?.teamSize || 5}
                onChange={(e) => handleTeamSizeChange(e.target.value)}
                className="w-10 bg-transparent text-center font-semibold text-white focus:outline-none"
                aria-label="Team size"
              />
            </div>

            <button
              onClick={handleAiAnalyze}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiLoading ? 'Analyzing...' : 'AI Risk Coach'}
            </button>

            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" />
              Add Story
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-7xl space-y-6 px-4 sm:px-6">
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm text-rose-200">
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              className="text-xs font-semibold underline hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {aiReport && (
          <div className="rounded-xl border border-cyan-500/30 bg-slate-900/90 p-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
                <Sparkles className="h-4 w-4" />
                <span>Sprint Risk Coach ({aiReport.source})</span>
              </div>
              <button
                onClick={() => setAiReport(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-200">{aiReport.summary}</p>
            {aiReport.recommendations?.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-300">
                {aiReport.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Capacity Summary & Chart.js Velocity Dashboard */}
        <CapacityDashboard velocity={velocity} sprintSummary={sprintSummary} />

        {/* Drag-and-Drop Sprint Planning Board */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {LANES.map((lane) => {
            const laneStories = stories.filter((s) => s.lane === lane.id);
            const lanePoints = laneStories.reduce(
              (sum, s) => sum + (Number(s.storyPoints) || 0),
              0
            );
            const isDropTarget = dragOverLane === lane.id;

            return (
              <div
                key={lane.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverLane(lane.id);
                }}
                onDragLeave={() => setDragOverLane(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverLane(null);
                  const story = stories.find((s) => s._id === draggedStoryId);
                  if (story) moveStory(story, lane.id);
                  setDraggedStoryId(null);
                }}
                className={`flex min-h-[420px] flex-col rounded-2xl border p-4 transition-colors ${
                  isDropTarget
                    ? 'border-cyan-400 bg-slate-800/80'
                    : 'border-slate-800 bg-[#1c2541]/70'
                }`}
              >
                <div className="mb-4 flex items-center justify-between border-b border-slate-700/70 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">{lane.title}</h3>
                    <p className="text-[11px] text-slate-400">{lane.subtitle}</p>
                  </div>
                  <span className="rounded-full bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-cyan-300">
                    {laneStories.length} · {lanePoints} pts
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-3">
                  {laneStories.length === 0 && (
                    <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
                      Drag stories here
                    </div>
                  )}

                  {laneStories.map((story) => (
                    <article
                      key={story._id}
                      draggable
                      onDragStart={() => setDraggedStoryId(story._id)}
                      onDragEnd={() => {
                        setDraggedStoryId(null);
                        setDragOverLane(null);
                      }}
                      onClick={() => setSelectedStory(story)}
                      className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-400 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-cyan-700">
                          <GripVertical className="h-3.5 w-3.5 cursor-grab text-slate-400" />
                          <span>{story.epic}</span>
                        </div>
                        <RiskBadge level={story.riskLevel} score={story.riskScore} />
                      </div>

                      <h4 className="mt-2 text-sm font-bold text-slate-900 group-hover:text-cyan-800">
                        {story.title}
                      </h4>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-800">
                            {story.storyPoints} pts
                          </span>
                          <span>Deps: {story.dependencies?.length || 0}</span>
                          {story.blockerFlag === 1 && (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              <AlertOctagon className="h-3 w-3" />
                              Blocked
                            </span>
                          )}
                        </div>

                        {/* Keyboard / click accessibility move controls */}
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {lane.id !== 'backlog' && (
                            <button
                              type="button"
                              onClick={() =>
                                moveStory(
                                  story,
                                  lane.id === 'done' ? 'active_sprint' : 'backlog'
                                )
                              }
                              className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              title="Move left"
                              aria-label={`Move ${story.title} left`}
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {lane.id !== 'done' && (
                            <button
                              type="button"
                              onClick={() =>
                                moveStory(
                                  story,
                                  lane.id === 'backlog' ? 'active_sprint' : 'done'
                                )
                              }
                              className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              title="Move right"
                              aria-label={`Move ${story.title} right`}
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      {/* 5-Second Undo Window Toast */}
      {undoAction && (
        <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-4 rounded-xl border border-cyan-400/40 bg-slate-900 px-4 py-3 text-sm text-white shadow-2xl">
          <span>
            Moved <strong>{undoAction.title}</strong>
          </span>
          <button
            onClick={handleUndo}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-cyan-400"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo (5s)
          </button>
        </div>
      )}

      {selectedStory && (
        <StoryDetailModal
          story={selectedStory}
          onClose={() => setSelectedStory(null)}
          onSave={handleSaveStory}
          onDelete={handleDeleteStory}
        />
      )}

      {showAddModal && (
        <AddStoryModal
          onClose={() => setShowAddModal(false)}
          onCreate={handleCreateStory}
        />
      )}
    </div>
  );
}
