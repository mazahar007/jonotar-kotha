'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SampleSectionHead from './SampleSectionHead';
import { Trend } from './BazarClient';
import { useAreaDefault } from './listings/useAreaDefault';
import { IconChevronRight } from './icons';
import { bnNum } from '@/lib/time';
import type { BazarData } from '@/lib/bazar-types';

/** Home: a quick look at today's prices (all markets together) with a link to /bazar. */
export default function HomeBazarSection() {
  const [data, setData] = useState<BazarData | null>(null);
  // the member's own area by default; the visitor's choice on the বাজারদর page is used too
  const ad = useAreaDefault('jk_area_bazar');
  useEffect(() => {
    if (!ad.ready) return;
    const a = ad.area;
    const u = new URLSearchParams();
    if (a.union) u.set('union', String(a.union));
    else if (a.upazila) u.set('upazila', String(a.upazila));
    else if (a.district) u.set('district', String(a.district));
    else if (a.division) u.set('division', String(a.division));
    fetch(`/api/bazar?${u}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => setData(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ad.ready, ad.area.division, ad.area.district, ad.area.upazila, ad.area.union]);

  const all = new Map((data?.summaries ?? []).filter((s) => s.market_id === null).map((s) => [s.item_id, s]));
  // Items with a price today first, at most 8.
  const rows = (data?.items ?? [])
    .map((it) => ({ it, s: all.get(it.id) }))
    .filter((x) => x.s && (x.s.today != null || x.s.last_known != null))
    .sort((a, b) => Number(b.s?.today != null) - Number(a.s?.today != null) || a.it.sort_order - b.it.sort_order)
    .slice(0, 8);

  return (
    <section className="space-y-8" data-testid="home-bazar">
      <SampleSectionHead
        badge="বাজারদর"
        color="emerald"
        title="আজকের"
        gradient="বাজারদর"
        subtext="চাল, ডাল, তেল, পেঁয়াজ, ডিম, মাছের দাম — এলাকার মানুষের জানানো, গতকালের সাথে তুলনাসহ।"
        size="page"
        split
        action={
          <Link href="/bazar" className="group inline-flex min-h-11 items-center gap-x-1.5 rounded-xl border border-line-strong px-5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-overlay">
            সব দাম দেখুন
            <IconChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        }
      />
      {data === null ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-overlay" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Link href="/bazar" className="block rounded-3xl border border-dashed border-line p-6 text-center text-sm text-ink-soft transition hover:bg-overlay">
          🛒 আজকের দাম এখনো কেউ জানায়নি — <span className="font-bold text-brand">বাজারদর পেজে যান</span>
        </Link>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {rows.map(({ it, s }) => (
            <Link key={it.id} href="/bazar" className="min-w-0 rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-line-strong">
              <p className="truncate text-sm font-semibold text-ink">{it.name}</p>
              <p className="mt-1 text-xl font-bold text-ink">
                ৳{bnNum(Math.round((s!.today ?? s!.last_known)!))}
                <span className="ml-1 text-xs font-normal text-ink-soft">/{it.unit}</span>
              </p>
              <Trend s={s} />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
