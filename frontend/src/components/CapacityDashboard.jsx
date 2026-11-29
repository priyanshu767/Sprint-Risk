'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { AlertTriangle, CheckCircle2, Gauge, ShieldAlert } from 'lucide-react';
import RiskBadge from './RiskBadge';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend
);

export default function CapacityDashboard({ velocity, sprintSummary }) {
  if (!velocity || !sprintSummary) return null;

  const history = velocity.history || [];
  const committed = sprintSummary.committedPoints || 0;

  const chartData = {
    labels: [...history.map((h) => h.sprintLabel), 'Active Sprint'],
    datasets: [
      {
        label: 'Simulated Velocity (pts)',
        data: [...history.map((h) => h.velocity), null],
        backgroundColor: 'rgba(6, 182, 212, 0.75)',
        borderColor: '#06b6d4',
        borderWidth: 1,
        borderRadius: 6,
      },
      {
        label: 'Committed Points',
        data: [...history.map(() => null), committed],
        backgroundColor: sprintSummary.overCommitted
          ? 'rgba(244, 63, 94, 0.85)'
          : 'rgba(16, 185, 129, 0.85)',
        borderColor: sprintSummary.overCommitted ? '#e11d48' : '#059669',
        borderWidth: 1,
        borderRadius: 6,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#334155', font: { size: 11 } },
      },
    },
    scales: {
      x: {
        ticks: { color: '#475569', font: { size: 11 } },
        grid: { display: false },
      },
      y: {
        beginAtZero: true,
        ticks: { color: '#475569', font: { size: 11 } },
        grid: { color: '#e2e8f0' },
      },
    },
  };

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Capacity Metrics + Over-Commit Warning + Risk Legend */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        {sprintSummary.overCommitted ? (
          <div className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-rose-900 shadow-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="text-sm">
              <p className="font-semibold">
                Sprint Over-Committed by {sprintSummary.overCommitPoints} pts
              </p>
              <p className="text-xs text-rose-700">
                Committed ({committed} pts) exceeds simulated mean velocity (
                {sprintSummary.meanVelocity} pts). Shortfall adjustment factor:{' '}
                +{sprintSummary.shortfallFactor}.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900 shadow-sm">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="text-sm">
              <p className="font-semibold">Sprint Capacity Within Safe Baseline</p>
              <p className="text-xs text-emerald-700">
                Committed {committed} pts vs. {sprintSummary.meanVelocity} pts mean
                velocity (Safe buffer: {sprintSummary.safeCapacity} pts).
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-white p-3.5 text-slate-900 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Committed</span>
              <Gauge className="h-4 w-4 text-cyan-600" />
            </div>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {committed}{' '}
              <span className="text-xs font-normal text-slate-500">pts</span>
            </p>
          </div>

          <div className="rounded-xl bg-white p-3.5 text-slate-900 shadow-sm">
            <div className="text-xs font-medium text-slate-500">Mean Velocity</div>
            <p className="mt-1 text-2xl font-bold text-cyan-700">
              {sprintSummary.meanVelocity}{' '}
              <span className="text-xs font-normal text-slate-500">pts</span>
            </p>
            <p className="text-[11px] text-slate-500">
              P95 Shortfall: {sprintSummary.shortfallP95} pts
            </p>
          </div>

          <div className="rounded-xl bg-white p-3.5 text-slate-900 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Sprint Risk</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2">
              <RiskBadge
                level={sprintSummary.sprintRiskLevel}
                score={sprintSummary.sprintRiskScore}
              />
            </div>
          </div>
        </div>

        {/* Risk Legend */}
        <div className="rounded-xl bg-white p-3.5 text-slate-800 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900">
              Transparent Heuristic Weights:
            </span>
            <span className="text-slate-600">
              40% Points · 25% Dependencies · 25% Variance · 10% Blocker
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Low (&lt; 0.33)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Medium (0.33 – 0.66)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
              High (&gt; 0.66)
            </span>
          </div>
        </div>
      </div>

      {/* Right: Chart.js Velocity History */}
      <div className="rounded-xl bg-white p-4 text-slate-900 shadow-sm lg:col-span-7">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Simulated Velocity History ({velocity.scenarioLabel})
            </h2>
            <p className="text-xs text-slate-500">{velocity.scenarioDescription}</p>
          </div>
          <span className="rounded-md bg-cyan-50 px-2 py-1 text-xs font-medium text-cyan-800">
            Team: {velocity.teamSize} devs
          </span>
        </div>
        <div className="h-48 w-full">
          <Bar data={chartData} options={chartOptions} />
        </div>
      </div>
    </section>
  );
}
