'use client';

import { bnNum } from '@/lib/time';

/**
 * Page numbers: ‹ আগের · ১ ২ … ৯ · পরের ›. Long runs are shortened with "…".
 * Renders nothing when everything fits on one page.
 */
export default function Pager({
  page,
  pages,
  onPage,
  testId,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
  testId?: string;
}) {
  if (pages <= 1) return null;
  const btn = 'inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl px-3 text-sm font-bold transition disabled:opacity-40';
  const nums = Array.from({ length: pages }, (_, k) => k + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return (
    <nav className="flex flex-wrap items-center justify-center gap-1.5 pt-4" aria-label="পেজ" data-testid={testId}>
      <button disabled={page === 1} onClick={() => onPage(page - 1)} className={`${btn} border border-line bg-surface text-ink`}>
        ‹ আগের
      </button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - nums[i - 1] > 1 && <span className="text-sm text-ink-soft">…</span>}
          <button
            onClick={() => onPage(n)}
            aria-current={n === page ? 'page' : undefined}
            className={`${btn} ${n === page ? 'btn-gradient text-white' : 'border border-line bg-surface text-ink'}`}
          >
            {bnNum(n)}
          </button>
        </span>
      ))}
      <button disabled={page === pages} onClick={() => onPage(page + 1)} className={`${btn} border border-line bg-surface text-ink`}>
        পরের ›
      </button>
    </nav>
  );
}

/** The slice of `items` for page `page` (1-based), with the page clamped to range. */
export function paginate<T>(items: T[], page: number, per: number): { rows: T[]; page: number; pages: number; from: number; to: number } {
  const pages = Math.max(1, Math.ceil(items.length / per));
  const p = Math.min(Math.max(1, page), pages);
  const start = (p - 1) * per;
  return { rows: items.slice(start, start + per), page: p, pages, from: items.length ? start + 1 : 0, to: Math.min(start + per, items.length) };
}
