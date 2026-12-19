'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SampleSectionHead from './SampleSectionHead';
import ListingCard, { ListingDetail } from './listings/ListingCard';
import CropPriceBoard from './listings/CropPriceBoard';
import { AGRO_TILES, AgroAlerts } from './agro/AgroHubTop';
import { type AreaValue } from './listings/AreaFilter';
import { useAreaDefault } from './listings/useAreaDefault';
import { IconChevronRight } from './icons';
import { KINDS, type Listing, type ListingKind, type ListingPage } from '@/lib/listings-types';

/**
 * Home: the newest few of চাকরির বাজার / এগ্রো বিজনেস হাব / ভ্রমণ গাইড. Phones swipe a row of
 * cards; wide screens show a grid. Uses the visitor's saved area when there is one.
 */
export default function HomeListingsSection({ kind }: { kind: ListingKind }) {
  const cfg = KINDS[kind];
  const [rows, setRows] = useState<Listing[] | null>(null);
  const [open, setOpen] = useState<Listing | null>(null);
  const [area, setArea] = useState<AreaValue | null>(null);

  // the member's own area by default (guest: everywhere); a choice made on the section's page is used too
  const ad = useAreaDefault(`jk_area_${kind}`);
  useEffect(() => {
    if (!ad.ready) return;
    const a = cfg.depth === 'union' ? ad.area : { ...ad.area, union: null };
    setArea(a);
    const u = new URLSearchParams({ kind, limit: '6' });
    if (a.upazila) u.set('upazila', String(a.upazila));
    else if (a.district) u.set('district', String(a.district));
    else if (a.division) u.set('division', String(a.division));
    fetch(`/api/listings?${u}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ListingPage | null) => setRows(d?.rows ?? []))
      .catch(() => setRows([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, ad.ready, ad.area.division, ad.area.district, ad.area.upazila, ad.area.union]);

  const d = ({ job: ['চাকরি', 'এলাকার', 'চাকরির বাজার'], agro: ['কৃষি', 'এগ্রো', 'বিজনেস হাব'], travel: ['ভ্রমণ', 'ঘুরে আসুন —', 'ভ্রমণ গাইড'] } as Record<string, string[]>)[kind] ?? ['', cfg.title, ''];
  const cols = kind === 'job' ? 'lg:grid-cols-3' : 'lg:grid-cols-3';

  return (
    <section className="space-y-8" data-testid={`home-${kind}`}>
      <SampleSectionHead
        badge={d[0]}
        color="emerald"
        title={d[1]}
        gradient={d[2]}
        subtext={cfg.subtitle}
        size="page"
        split
        action={
          <Link href={cfg.path} className="group inline-flex min-h-11 items-center gap-x-1.5 rounded-xl border border-line-strong px-5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-overlay">
            সব দেখুন
            <IconChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        }
      />
      {kind === 'agro' && area && (
        <>
          <AgroAlerts compact area={area} />
          <CropPriceBoard compact area={area} areaName={area.union || area.upazila || area.district || area.division ? 'আপনার এলাকা' : ''} />
          <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0" aria-label="এগ্রো হাবের সেবা">
            {AGRO_TILES.map((x) => (
              <Link key={x.href} href={x.href} className="flex shrink-0 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2.5 text-sm font-bold text-ink transition hover:border-emerald-500/50">
                <span className="text-xl" aria-hidden>
                  {x.emoji}
                </span>
                {x.title}
              </Link>
            ))}
          </nav>
        </>
      )}
      {rows === null ? (
        <div className={`grid gap-4 sm:grid-cols-2 ${cols}`}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={`${kind === 'job' ? 'h-44' : 'h-72'} animate-pulse rounded-3xl bg-overlay`} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Link href={cfg.path} className="block rounded-3xl border border-dashed border-line p-6 text-center text-sm text-ink-soft transition hover:bg-overlay">
          {cfg.emoji} {cfg.emptyText} <span className="font-bold text-brand">{cfg.title} পেজে যান</span>
        </Link>
      ) : (
        <div
          className={`no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 ${cols}`}
          data-testid={`home-${kind}-cards`}
        >
          {rows.map((l) => (
            <div key={l.id} className="flex w-[82%] shrink-0 snap-start sm:w-auto [&>button]:w-full">
              <ListingCard l={l} onOpen={setOpen} />
            </div>
          ))}
        </div>
      )}
      {open && <ListingDetail l={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
