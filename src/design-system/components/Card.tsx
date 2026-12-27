import type { HTMLAttributes, ReactNode } from 'react';

export type CardVariant = 'default' | 'primary' | 'dashed' | 'subtle';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  active?: boolean;
  interactive?: boolean;
  onPress?: () => void;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: 'bg-surface border border-border rounded-2xl shadow-2xs',
  primary: 'bg-hero text-hero-foreground border border-white/10 rounded-3xl shadow-lg shadow-slate-950/20',
  dashed: 'bg-surface border border-dashed border-border-strong rounded-2xl',
  subtle: 'bg-canvas border border-border rounded-2xl',
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3.5',
  md: 'p-4',
  lg: 'p-5',
};

export function Card({
  variant = 'default',
  padding = 'md',
  active = false,
  interactive = false,
  onPress,
  children,
  className = '',
  ...props
}: CardProps) {
  const activeRing = active ? 'border-primary ring-2 ring-primary/15' : '';
  const baseClass = `${VARIANT_CLASSES[variant]} ${PADDING_CLASSES[padding]} ${activeRing} ${className}`;

  if (onPress || interactive) {
    return (
      <button
        type="button"
        onClick={onPress}
        className={`w-full text-left block hover:border-primary active:scale-[0.99] transition ${baseClass}`}
      >
        {children}
      </button>
    );
  }

  return (
    <div className={baseClass} {...props}>
      {children}
    </div>
  );
}
