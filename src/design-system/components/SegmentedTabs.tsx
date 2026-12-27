import type { ReactNode } from 'react';

export interface SegmentedTabOption<T extends string> {
  value: T;
  label: string;
  badgeCount?: number;
  icon?: ReactNode;
  activeTone?: 'default' | 'positive' | 'negative';
}

interface SegmentedTabsProps<T extends string> {
  value: T;
  onChange: (next: T) => void;
  options: SegmentedTabOption<T>[];
  className?: string;
}

const ACTIVE_TONE_CLASSES = {
  default: 'bg-surface text-ink shadow-sm',
  positive: 'bg-surface text-positive-ink shadow-sm',
  negative: 'bg-surface text-negative-ink shadow-sm',
};

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  className = '',
}: SegmentedTabsProps<T>) {
  const colsClass = options.length === 2 ? 'grid-cols-2' : 'grid-cols-3';
  return (
    <div className={`grid ${colsClass} bg-secondary p-1 rounded-xl ${className}`}>
      {options.map((opt) => {
        const isActive = opt.value === value;
        const activeClass = ACTIVE_TONE_CLASSES[opt.activeTone ?? 'default'];
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`min-h-[34px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              isActive ? activeClass : 'text-ink-muted hover:text-ink'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.badgeCount !== undefined && opt.badgeCount > 0 && (
              <span
                className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md text-[10px] font-extrabold font-mono-num leading-none ${
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface text-ink border border-border-strong'
                }`}
              >
                {opt.badgeCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
