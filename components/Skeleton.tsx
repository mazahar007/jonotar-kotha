/**
 * Grey placeholder blocks in the shape of what is coming — shown for the moment data is on
 * its way, instead of a "লোড হচ্ছে…" line. Screen readers still hear "লোড হচ্ছে".
 */
export function ListSkeleton({ rows = 3, className = '' }: { rows?: number; className?: string }) {
  return (
    <div className={`animate-pulse space-y-3 ${className}`} aria-busy="true" aria-live="polite" data-testid="list-skeleton">
      <span className="sr-only">লোড হচ্ছে…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-overlay-strong" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-2/3 rounded-full bg-overlay-strong" />
            <div className="h-3 w-1/2 rounded-full bg-overlay" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">লোড হচ্ছে…</span>
      <div className="animate-pulse space-y-5">
        <div className="h-40 rounded-3xl bg-overlay-strong" />
        <div className="h-6 w-1/2 max-w-sm rounded-full bg-overlay-strong" />
        <div className="h-4 w-2/3 max-w-md rounded-full bg-overlay" />
        <ListSkeleton rows={3} />
      </div>
    </main>
  );
}
