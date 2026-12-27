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
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-surface/95 backdrop-blur-md border-t border-border shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)] px-2 pb-[env(safe-area-inset-bottom)]"
    >
      <div className={`grid ${gridCols} gap-1`}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={item.active ? 'page' : undefined}
            onClick={item.onClick}
            className={`relative h-[54px] flex flex-col items-center justify-center gap-1 px-2 transition-colors active:opacity-75 ${
              item.active
                ? 'text-ink font-bold'
                : 'text-ink-subtle hover:text-ink font-medium'
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-0 left-1/2 -translate-x-1/2 h-[2.5px] rounded-b-sm transition-all duration-150 ${
                item.active ? 'w-9 bg-primary opacity-100' : 'w-0 bg-transparent opacity-0'
              }`}
            />
            <span
              className={`flex items-center justify-center [&>svg]:w-[18px] [&>svg]:h-[18px] transition-transform duration-150 ${
                item.active ? '[&>svg]:stroke-[2.25]' : '[&>svg]:stroke-[1.75]'
              }`}
            >
              {item.icon}
            </span>
            <span className="text-[11px] leading-none tracking-tight">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
