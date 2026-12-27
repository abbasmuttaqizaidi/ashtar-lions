import type { ReactNode } from 'react';

export interface BottomNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  active: boolean;
  onClick: () => void;
}

export function BottomNav({ items }: { items: BottomNavItem[] }) {
  const gridCols =
    items.length === 2 ? 'grid-cols-2' : items.length === 4 ? 'grid-cols-4' : 'grid-cols-3';
  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-surface/95 backdrop-blur-md border-t border-border px-2 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
    >
      <div className={`grid ${gridCols} gap-1`}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`min-h-[42px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${
              item.active
                ? 'bg-primary text-primary-foreground font-bold'
                : 'text-ink-muted hover:text-ink hover:bg-secondary font-semibold'
            }`}
          >
            {item.icon}
            <span className="text-[10px] leading-none">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
