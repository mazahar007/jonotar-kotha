'use client';

import Link from '@/components/ui/WarmLink';
import { useMemo, useState } from 'react';
import type { Category, Report } from '@/lib/types';
import { useAreaScope } from './AreaScope';
import AreaPill from './AreaPill';
import ReportCard from './ReportCard';
import { FilterChips } from './ui/kit';
import SampleSectionHead from './SampleSectionHead';
import { IconChevronRight } from './icons';

/**
 * Home reports: the newest of the visitor's area as cards, each with how far it has come.
 * Phones show three, wide screens six; the rest are on /reports.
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
      .slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, reports, scope.sel]);

  return (
    <section className="relative w-full">
      <div className="space-y-5">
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
              className="jk-more"
            >
              সব রিপোর্ট দেখুন
              <IconChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          }
        />

        <div className="flex flex-wrap items-center gap-2">
          {/* members: their area (changeable); guests: latest everywhere */}
          {scope.isMember && <AreaPill scope={scope} />}
          <Link href="/report" className="btn-gradient inline-flex min-h-12 items-center rounded-full px-5 text-[15px] font-bold text-white">
            ✍️ সমস্যা জানান
          </Link>
        </div>

        {/* Category chips (working filters) */}
        <FilterChips value={active} onChange={setActive} label="ক্যাটাগরি" wrap options={categories.map((c) => ({ value: c.name, label: c.name }))} />

        {scope.loading ? (
          <div className="h-72 animate-pulse rounded-3xl bg-overlay" aria-hidden />
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-line bg-surface p-8 text-center">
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
          <>
            <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3" data-testid="home-reports">
              {items.map((r, i) => (
                <div key={r.id} className={i > 2 ? 'hidden md:block' : ''}>
                  <ReportCard report={r} />
                </div>
              ))}
            </div>
            {items.length > 3 && (
              <Link href="/reports" className="jk-chip w-full justify-center !min-h-12 md:hidden">
                আরও রিপোর্ট দেখুন
              </Link>
            )}
          </>
        )}
      </div>
    </section>
  );
}
