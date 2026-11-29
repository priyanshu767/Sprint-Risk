'use client';

import { useState } from 'react';
import { X, Trash2, AlertCircle } from 'lucide-react';
import RiskBadge from './RiskBadge';

export default function StoryDetailModal({ story, onClose, onSave, onDelete }) {
  const [storyPoints, setStoryPoints] = useState(story.storyPoints);
  const [blockerFlag, setBlockerFlag] = useState(Boolean(story.blockerFlag));
  const [historicalVariance, setHistoricalVariance] = useState(
    story.historicalVariance ?? 0.2
  );
  const [depText, setDepText] = useState((story.dependencies || []).join(', '));
  const [saving, setSaving] = useState(false);

  const breakdown = story.riskBreakdown || {};
  const contrib = breakdown.weightedContributions || {};

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    const dependencies = depText
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);

    await onSave(story._id, {
      version: story.version,
      storyPoints: Number(storyPoints),
      blockerFlag: blockerFlag ? 1 : 0,
      historicalVariance: Number(historicalVariance),
      dependencies,
    });
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-white p-6 text-slate-900 shadow-2xl">
        <div>
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-700">
                {story.epic || 'Story'} · v{story.version}
              </span>
              <h3 className="mt-1 text-lg font-bold text-slate-900">{story.title}</h3>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close detail panel"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {story.description && (
            <p className="mt-3 text-sm text-slate-600">{story.description}</p>
          )}

          {/* Explainable Risk Breakdown */}
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Explainable Risk Breakdown
              </span>
              <RiskBadge level={story.riskLevel} score={story.riskScore} />
            </div>

            {story.flags && story.flags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {story.flags.map((flag) => (
                  <span
                    key={flag}
                    className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-800"
                  >
                    <AlertCircle className="h-3 w-3" />
                    {flag}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 space-y-2.5 text-xs">
              {[
                { label: 'Story Points (40%)', value: contrib.points ?? 0, max: 0.4 },
                {
                  label: 'Dependencies (25%)',
                  value: contrib.dependencies ?? 0,
                  max: 0.25,
                },
                {
                  label: 'Historical Variance (25%)',
                  value: contrib.variance ?? 0,
                  max: 0.25,
                },
                { label: 'Blocker Flag (10%)', value: contrib.blocker ?? 0, max: 0.1 },
              ].map((row) => {
                const pct = Math.min(100, Math.round((row.value / row.max) * 100));
                return (
                  <div key={row.label}>
                    <div className="flex justify-between font-medium text-slate-700">
                      <span>{row.label}</span>
                      <span className="font-mono">+{Number(row.value).toFixed(3)}</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-cyan-600 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Edit Attributes */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Story Points (1–13+)
              </label>
              <select
                value={storyPoints}
                onChange={(e) => setStoryPoints(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none"
              >
                {[1, 2, 3, 5, 8, 13, 21].map((pt) => (
                  <option key={pt} value={pt}>
                    {pt} points
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Historical Completion Variance ({Number(historicalVariance).toFixed(2)})
              </label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={historicalVariance}
                onChange={(e) => setHistoricalVariance(Number(e.target.value))}
                className="mt-1 w-full accent-cyan-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Linked Dependencies (comma-separated IDs)
              </label>
              <input
                type="text"
                value={depText}
                onChange={(e) => setDepText(e.target.value)}
                placeholder="e.g. dep-auth-1, dep-api-2"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3">
              <input
                type="checkbox"
                checked={blockerFlag}
                onChange={(e) => setBlockerFlag(e.target.checked)}
                className="h-4 w-4 rounded accent-rose-600"
              />
              <span className="text-sm font-medium text-slate-800">
                Active Blocker Flag
              </span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:opacity-50"
            >
              {saving ? 'Recalculating Risk...' : 'Save & Recalculate Risk'}
            </button>
          </form>
        </div>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => onDelete(story._id)}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" />
            Delete Story
          </button>
        </div>
      </div>
    </div>
  );
}
