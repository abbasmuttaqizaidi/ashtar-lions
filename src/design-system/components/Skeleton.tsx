import { Card } from './Card';

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-secondary ${className}`} />;
}

function HeroCardSkeleton({ statCols = 2 }: { statCols?: 2 | 3 }) {
  return (
    <Card variant="primary" padding="sm" className="rounded-2xl space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-1.5 flex-1">
          <div className="h-3 w-28 rounded bg-white/15 animate-pulse" />
          <div className="h-2.5 w-40 rounded bg-white/10 animate-pulse" />
        </div>
        <div className="h-5 w-14 rounded-md bg-white/10 animate-pulse" />
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="h-3 w-20 rounded bg-white/10 animate-pulse" />
        <div className="h-6 w-24 rounded bg-white/15 animate-pulse" />
      </div>
      <div className={`grid ${statCols === 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5`}>
        {Array.from({ length: statCols }).map((_, idx) => (
          <div key={idx} className="rounded-lg bg-white/5 border border-white/10 px-2 py-2 space-y-1.5">
            <div className="h-2.5 w-14 rounded bg-white/10 animate-pulse" />
            <div className="h-4 w-16 rounded bg-white/15 animate-pulse" />
          </div>
        ))}
      </div>
    </Card>
  );
}

function RowCardSkeleton() {
  return (
    <Card padding="sm">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <SkeletonBlock className="w-7 h-7 rounded-lg shrink-0" />
          <div className="space-y-1.5 flex-1 min-w-0">
            <SkeletonBlock className="h-3.5 w-36 max-w-full" />
            <SkeletonBlock className="h-2.5 w-24" />
          </div>
        </div>
        <SkeletonBlock className="h-4 w-14 shrink-0" />
      </div>
    </Card>
  );
}

export function PageLedgerSkeleton({ showSubTabs = false }: { showSubTabs?: boolean }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading entries">
      <HeroCardSkeleton statCols={3} />
      {showSubTabs && (
        <div className="grid grid-cols-2 gap-1 bg-secondary p-1 rounded-xl">
          <SkeletonBlock className="h-8 bg-surface" />
          <SkeletonBlock className="h-8 bg-secondary" />
        </div>
      )}
      <div className="space-y-2">
        <RowCardSkeleton />
        <RowCardSkeleton />
        <RowCardSkeleton />
        <RowCardSkeleton />
      </div>
    </div>
  );
}

export function AdminPageSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading overview">
      <div className="grid grid-cols-3 gap-1 bg-secondary p-1 rounded-xl">
        <SkeletonBlock className="h-8 bg-surface" />
        <SkeletonBlock className="h-8 bg-secondary" />
        <SkeletonBlock className="h-8 bg-secondary" />
      </div>
      <HeroCardSkeleton statCols={3} />
      <SkeletonBlock className="h-10 w-full rounded-2xl bg-surface border border-border" />
      <div className="space-y-2">
        <RowCardSkeleton />
        <RowCardSkeleton />
        <RowCardSkeleton />
        <RowCardSkeleton />
      </div>
    </div>
  );
}

export function EventsPageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading events">
      <Card padding="sm" className="rounded-2xl space-y-3">
        <div className="flex items-center gap-2.5">
          <SkeletonBlock className="w-7 h-7 rounded-lg" />
          <div className="space-y-1.5">
            <SkeletonBlock className="h-3.5 w-28" />
            <SkeletonBlock className="h-2.5 w-48" />
          </div>
        </div>
        <SkeletonBlock className="h-10 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-2.5">
          <SkeletonBlock className="h-10 rounded-xl" />
          <SkeletonBlock className="h-10 rounded-xl" />
        </div>
        <SkeletonBlock className="h-10 w-full rounded-xl" />
      </Card>
      <div className="space-y-2">
        <RowCardSkeleton />
        <RowCardSkeleton />
        <RowCardSkeleton />
      </div>
    </div>
  );
}

export function MembersPageSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading members">
      <SkeletonBlock className="h-14 w-full rounded-xl" />
      <SkeletonBlock className="h-3.5 w-40" />
      <div className="space-y-2">
        <RowCardSkeleton />
        <RowCardSkeleton />
        <RowCardSkeleton />
        <RowCardSkeleton />
      </div>
    </div>
  );
}

export function AppBootSkeleton() {
  return (
    <div className="min-h-dvh bg-canvas-outer flex justify-center overflow-x-clip">
      <div className="w-full max-w-md bg-canvas min-h-dvh shadow-sm flex flex-col">
        <header className="bg-surface border-b border-border px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <SkeletonBlock className="w-9 h-9 rounded-xl" />
              <div className="space-y-1.5">
                <SkeletonBlock className="h-3.5 w-28" />
                <SkeletonBlock className="h-2.5 w-20" />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <SkeletonBlock className="w-8 h-8 rounded-lg" />
              <SkeletonBlock className="w-8 h-8 rounded-lg" />
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 pt-4 pb-28">
          <PageLedgerSkeleton />
        </main>
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-surface border-t border-border px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-3">
            <SkeletonBlock className="h-9 rounded-lg" />
            <SkeletonBlock className="h-9 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}
