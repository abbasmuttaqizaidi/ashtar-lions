import type { ReactNode } from 'react';
import { Card } from './Card';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <Card variant="dashed" padding="lg" className={`text-center ${className}`}>
      <div className="w-12 h-12 rounded-2xl bg-secondary text-ink flex items-center justify-center mx-auto mb-3">
        {icon}
      </div>
      <p className="text-sm font-bold text-ink">{title}</p>
      <p className="text-xs text-ink-muted mt-1 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}
