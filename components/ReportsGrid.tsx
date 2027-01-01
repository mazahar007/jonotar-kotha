'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Category, Report, ReportStatus } from '@/lib/types';
import { STATUS_LABEL } from '@/lib/types';
import AreaScopeBar, { useAreaScope } from './AreaScope';
import Dropdown from './Dropdown';
import { CardSkeletons, FilterChips, SearchBox } from './ui/kit';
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
  // a search from the home page arrives as ?q=
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get('q');
    if (v) setQ(v);
  }, []);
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_13rem]">
        <SearchBox value={q} onChange={setQ} placeholder="রিপোর্ট খুঁজুন, বাংলা বা English" label="রিপোর্ট খুঁজুন" />
        <Dropdown
          label="অবস্থা"
          className="[&_button]:min-h-[52px]"
          value={status}
          onChange={(v) => setStatus(v as 'all' | ReportStatus)}
          options={[{ value: 'all', label: 'সব অবস্থা' }, ...(['urgent', 'pending', 'verified', 'in_progress', 'resolved'] as ReportStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))]}
        />
      </div>
      <AreaScopeBar scope={scope} />
      <FilterChips value={active} onChange={setActive} label="ক্যাটাগরি" options={categories.map((c) => ({ value: c.name, label: c.name, n: countOf(c.name) }))} />

      <div ref={top} className="scroll-mt-28" />
      {items.length > 0 && (
        <p className="text-[13px] font-semibold text-ink-soft" data-testid="reports-count">
          {scope.active ? `${scope.label} · ` : scope.isMember ? 'সব এলাকা · ' : 'সর্বশেষ · '}
          মোট {bnNum(items.length)}টি রিপোর্ট
          {items.length > PER_PAGE && ` · দেখানো হচ্ছে ${bnNum(pg.from)}–${bnNum(pg.to)}`}
        </p>
      )}

      {scope.loading ? (
        <CardSkeletons n={3} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" />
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
