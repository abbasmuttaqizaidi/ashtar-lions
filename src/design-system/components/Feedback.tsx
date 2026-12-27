import type { ReactNode } from 'react';
import { Button } from './Button';

export function ProgressBar({
  percent,
  over = false,
  trackTone = 'dark',
  className = '',
}: {
  percent: number;
  over?: boolean;
  trackTone?: 'dark' | 'light';
  className?: string;
}) {
  const clamped = over ? 100 : Math.min(Math.max(percent, 0), 100);
  const trackClass = trackTone === 'dark' ? 'bg-slate-800 h-2' : 'bg-secondary h-1.5';
  const fillClass = over
    ? 'bg-negative'
    : trackTone === 'dark'
    ? 'bg-white'
    : 'bg-primary';

  return (
    <div className={`rounded-md overflow-hidden ${trackClass} ${className}`}>
      <div
        className={`h-full rounded-md transition-all duration-300 ${fillClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function StatBox({
  label,
  value,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  icon?: ReactNode;
  tone?: 'neutral' | 'positive' | 'negative';
}) {
  const labelColor =
    tone === 'positive'
      ? 'text-emerald-300'
      : tone === 'negative'
      ? 'text-rose-300'
      : 'text-slate-300';

  return (
    <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2">
      <div className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide ${labelColor}`}>
        {icon}
        {label}
      </div>
      <p className="text-sm font-extrabold font-mono-num text-white mt-0.5 truncate">{value}</p>
    </div>
  );
}

export function ConfirmInline({
  prompt,
  confirmLabel = 'Delete',
  busy = false,
  onCancel,
  onConfirm,
}: {
  prompt: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-negative-ink">{prompt}</span>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="danger" size="sm" disabled={busy} onClick={onConfirm}>
          {busy ? 'Working...' : confirmLabel}
        </Button>
      </div>
    </div>
  );
}
