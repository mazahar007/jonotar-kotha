'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Category, Report, ReportStatus } from '@/lib/types';
import { STATUS_LABEL } from '@/lib/types';
import AreaScopeBar, { useAreaScope } from './AreaScope';
import Dropdown from './Dropdown';
import Pager, { paginate } from './Pager';
import ReportCard from './ReportCard';
import { makeMatcher } from '@/lib/search-match';
import { bnNum } from '@/lib/time';

const PER_PAGE = 12;

/**
 * /reports page body. Members see their registered area first (and can pick
 * another বিভাগ…ইউনিয়ন or "সব এলাকা"); guests see the latest reports from
 * everywhere. Category chips with counts, status filter, bilingual search,
 * 12 per page.
 */
export default function ReportsGrid({ categories, reports }: { categories: Category[]; reports: Report[] }) {
  const scope = useAreaScope();
  const [active, setActive] = useState('সব');
  const [status, setStatus] = useState<'all' | ReportStatus>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const top = useRef<HTMLDivElement>(null);
  const matcher = useMemo(() => makeMatcher(q), [q]);

  const sorted = useMemo(
    () => [...reports].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [reports]
  );
  // area first, so the chip counts and the list agree
  const inScope = useMemo(
    () => sorted.filter((r) => scope.matches(r) && (status === 'all' || r.status === status) && matcher([r.title, r.description, r.category, r.location_name, r.union_name, r.upazila_name, r.district_name])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sorted, scope.sel, status, matcher]
  );
  const items = active === 'সব' ? inScope : inScope.filter((r) => r.category === active);
  const countOf = (name: string) => (name === 'সব' ? inScope.length : inScope.filter((r) => r.category === name).length);

  useEffect(() => setPage(1), [active, status, q, scope.sel]);
  const pg = paginate(items, page, PER_PAGE);
  const filtered = q.trim() !== '' || status !== 'all' || active !== 'সব';

  return (
    <div className="space-y-3.5">
      <AreaScopeBar scope={scope} />

      {/* search + status */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="relative">
          <svg className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="m20 20-3.5-3.5" />
          </svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            enterKeyHint="search"
            aria-label="রিপোর্ট খুঁজুন"
            placeholder="রিপোর্ট খুঁজুন — বাংলা / English"
            className="min-h-12 w-full rounded-2xl border border-line bg-surface pl-12 pr-12 text-[15px] text-ink outline-none transition focus:border-brand [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="খোঁজা মুছুন" className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-overlay text-sm text-ink-soft">
              ✕
            </button>
          )}
        </div>
        <Dropdown
          label="অবস্থা"
          value={status}
          onChange={(v) => setStatus(v as 'all' | ReportStatus)}
          options={[{ value: 'all', label: 'সব অবস্থা' }, ...(['urgent', 'pending', 'verified', 'in_progress', 'resolved'] as ReportStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))]}
        />
      </div>

      {/* categories with counts */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="ক্যাটাগরি">
        {categories.map((c) => {
          const on = active === c.name;
          return (
            <button
              key={c.id}
              role="tab"
              aria-selected={on}
              onClick={() => setActive(c.name)}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
                on ? 'btn-gradient text-white shadow-md' : 'border border-line bg-surface text-ink-soft hover:text-ink'
              }`}
            >
              {c.name}
              <span className={`rounded-full px-1.5 text-[11px] ${on ? 'bg-white/25' : 'bg-overlay'}`}>{bnNum(countOf(c.name))}</span>
            </button>
          );
        })}
      </div>

      <div ref={top} className="scroll-mt-28" />
      {items.length > 0 && (
        <p className="text-xs font-semibold text-ink-soft" data-testid="reports-count">
          {scope.active ? `${scope.label} · ` : scope.isMember ? 'সব এলাকা · ' : 'সর্বশেষ · '}
          মোট {bnNum(items.length)}টি রিপোর্ট
          {items.length > PER_PAGE && ` · দেখানো হচ্ছে ${bnNum(pg.from)}–${bnNum(pg.to)}`}
        </p>
      )}

      {scope.loading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-overlay" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface p-8 text-center" data-testid="reports-empty">
          <p className="text-3xl" aria-hidden>🗒️</p>
          <p className="mt-2 font-bold text-ink">
            {scope.active && !filtered ? 'এই এলাকায় এখনো কোনো রিপোর্ট নেই' : 'কিছু পাওয়া যায়নি'}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {filtered ? 'ফিল্টার বা খোঁজার লেখা বদলে দেখুন।' : 'আপনার চোখে পড়া সমস্যাটা প্রথমে আপনিই জানান।'}
          </p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            {filtered && (
              <button
                type="button"
                onClick={() => {
                  setActive('সব');
                  setStatus('all');
                  setQ('');
                }}
                className="min-h-11 rounded-xl border border-line px-5 text-sm font-bold text-ink"
              >
                ফিল্টার মুছুন
              </button>
            )}
            {scope.active && (
              <button type="button" onClick={scope.showAll} className="min-h-11 rounded-xl border border-line px-5 text-sm font-bold text-ink">
                সব এলাকার রিপোর্ট দেখুন
              </button>
            )}
            <Link href="/report" className="btn-gradient flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-bold text-white">
              ✍️ রিপোর্ট করুন
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 xl:grid-cols-3">
            {pg.rows.map((r) => (
              <ReportCard key={r.id} report={r} />
            ))}
          </div>
          <Pager
            page={pg.page}
            pages={pg.pages}
            onPage={(p) => {
              setPage(p);
              top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            testId="reports-pager"
          />
        </>
      )}
    </div>
  );
}
