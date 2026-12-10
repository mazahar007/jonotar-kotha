/**
 * Shown at once while the next page is being prepared (instead of the old
 * page just sitting there after a tap).
 */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-24 lg:pt-28" aria-busy="true" aria-live="polite">
      <span className="sr-only">লোড হচ্ছে…</span>
      <div className="animate-pulse space-y-6">
        <div className="h-6 w-28 rounded-full bg-overlay-strong" />
        <div className="h-10 w-3/4 max-w-xl rounded-2xl bg-overlay-strong" />
        <div className="h-4 w-full max-w-2xl rounded-full bg-overlay" />
        <div className="h-4 w-2/3 max-w-lg rounded-full bg-overlay" />
        <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-44 rounded-3xl border border-line bg-surface" />
          ))}
        </div>
      </div>
    </main>
  );
}
