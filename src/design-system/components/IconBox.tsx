import type { ReactNode } from 'react';

export type IconBoxVariant = 'primary' | 'secondary' | 'positive' | 'negative' | 'surface';
export type IconBoxSize = 'sm' | 'md' | 'lg';

interface IconBoxProps {
  variant?: IconBoxVariant;
  size?: IconBoxSize;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<IconBoxVariant, string> = {
  primary: 'bg-primary text-primary-foreground',
  secondary: 'bg-secondary text-ink',
  positive: 'bg-positive-soft text-positive-ink',
  negative: 'bg-negative-soft text-negative-ink',
  surface: 'bg-surface text-primary',
};

const SIZE_CLASSES: Record<IconBoxSize, string> = {
  sm: 'w-8 h-8 rounded-xl',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-2xl',
};

export function IconBox({
  variant = 'secondary',
  size = 'md',
  children,
  className = '',
}: IconBoxProps) {
  return (
    <div
      className={`flex items-center justify-center shrink-0 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    >
      {children}
    </div>
  );
}
