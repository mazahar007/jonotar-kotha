'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { Category, Report } from '@/lib/types';
import AreaScopeBar, { useAreaScope } from './AreaScope';
import ReportSpotlight from './ReportSpotlight';
import SampleSectionHead from './SampleSectionHead';
import { IconChevronRight } from './icons';

/**
 * Home "জনতার রিপোর্ট" — zilaseba reference split header (headline left,
 * subtext + "সব রিপোর্ট" right) + Phase 23 ReportSpotlight slider;
 * category chips filter the top 10.
 */
export default function HomeReportsSection({
  categories,
  reports,
}: {
  categories: Category[];
  reports: Report[];
}) {
  const [active, setActive] = useState('সব');
  const scope = useAreaScope();

  const items = useMemo(() => {
    // a member sees their registered area first; guests see the latest everywhere
    const inScope = reports.filter((r) => scope.matches(r));
    const filtered = active === 'সব' ? inScope : inScope.filter((r) => r.category === active);
    return [...filtered]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, reports, scope.sel]);

  return (
    <section className="relative w-full">
      <div className="space-y-8">
        <SampleSectionHead
          badge="রিপোর্ট"
          color="violet"
          title="এলাকার সমস্যা"
          gradient="ও সমাধান"
          subtext="✅ সমাধান পর্যন্ত নজর — ময়লা, পানি, ড্রেন, নিরাপত্তার মতো স্থায়ী সমস্যা জানান; যাচাই করুন, মন্তব্য দিন, সমাধান হলো কিনা দেখুন।"
          size="page"
          stacked
          split
          action={
            <Link
              href="/reports"
              className="group inline-flex min-h-11 items-center gap-x-1.5 rounded-xl border border-line-strong px-5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-overlay"
            >
              সব রিপোর্ট দেখুন
              <IconChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          }
        />

        {/* members: their area (changeable); guests: latest everywhere */}
        {scope.isMember ? (
          <AreaScopeBar scope={scope} compact />
        ) : (
          !scope.loading && <p className="text-sm font-semibold text-ink-soft">🕒 সব এলাকার সর্বশেষ রিপোর্ট</p>
        )}

        {/* Category chips (working filters) */}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setActive(c.name)}
              aria-pressed={active === c.name}
              className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition ${
                active === c.name
                  ? 'btn-gradient text-white'
                  : 'border border-line bg-overlay text-ink-soft hover:border-line-strong hover:text-ink'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {scope.loading ? (
          <div className="h-72 animate-pulse rounded-3xl bg-overlay" aria-hidden />
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line bg-surface p-8 text-center">
            <p className="font-bold text-ink">
              {scope.active ? 'এই এলাকায় এখনো কোনো রিপোর্ট নেই' : 'এই ক্যাটাগরিতে এখনো কোনো রিপোর্ট নেই'}
            </p>
            <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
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
          <ReportSpotlight items={items} />
        )}
      </div>
    </section>
  );
}
