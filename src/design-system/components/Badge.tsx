import type { ReactNode } from 'react';

export type BadgeVariant = 'primary' | 'secondary' | 'positive' | 'negative' | 'dark-surface';

interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  primary: 'bg-primary text-primary-foreground',
  secondary: 'bg-secondary text-ink-muted',
  positive: 'bg-positive-soft text-positive-ink',
  negative: 'bg-negative-soft text-negative-ink',
  'dark-surface': 'bg-white/10 text-white border border-white/15',
};

export function Badge({ variant = 'secondary', icon, children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md shrink-0 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {icon}
      {children}
    </span>
  );
}
