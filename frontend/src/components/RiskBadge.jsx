'use client';

export default function RiskBadge({ level, score, showScore = true }) {
  const styles = {
    Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Medium: 'bg-amber-50 text-amber-700 border-amber-300',
    High: 'bg-rose-50 text-rose-700 border-rose-300 animate-risk-high',
  };

  const dotStyles = {
    Low: 'bg-emerald-500',
    Medium: 'bg-amber-500',
    High: 'bg-rose-600',
  };

  const safeLevel = styles[level] ? level : 'Low';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-all duration-300 ${styles[safeLevel]}`}
      title={`Risk Level: ${safeLevel} (${Number(score || 0).toFixed(2)})`}
    >
      <span className={`h-2 w-2 rounded-full ${dotStyles[safeLevel]}`} />
      <span>{safeLevel}</span>
      {showScore && score !== undefined && (
        <span className="font-mono text-[11px] opacity-80">
          {Number(score).toFixed(2)}
        </span>
      )}
    </span>
  );
}
