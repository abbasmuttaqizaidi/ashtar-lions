import type { ReactNode } from 'react';

export type AlertVariant = 'error' | 'neutral' | 'info' | 'positive';

interface AlertProps {
  variant?: AlertVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<AlertVariant, string> = {
  error: 'bg-negative-soft border-negative-border text-negative-ink',
  neutral: 'bg-secondary border-border text-ink-muted',
  info: 'bg-canvas border-border text-ink-muted',
  positive: 'bg-positive-soft border-positive-border text-positive-ink',
};

export function Alert({ variant = 'neutral', icon, children, className = '' }: AlertProps) {
  return (
    <div
      className={`rounded-2xl border px-3.5 py-3 text-xs font-medium leading-relaxed flex items-start gap-2.5 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {icon && <span className="shrink-0 mt-0.5">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
