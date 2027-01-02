'use client';

import Link from '@/components/ui/WarmLink';
import { useEffect, useState } from 'react';
import SampleSectionHead from './SampleSectionHead';
import ListingCard, { ListingDetail } from './listings/ListingCard';
import { useAreaDefault } from './listings/useAreaDefault';
import ScrollRow from './ScrollRow';
import { IconChevronRight } from './icons';
import { KINDS, type Listing, type ListingKind, type ListingPage } from '@/lib/listings-types';

const HEAD = { lost: ['হারানো-প্রাপ্তি', 'হারিয়েছে, না', 'পাওয়া গেছে?'], rent: ['বাসা ও টিউশন', 'এলাকায়', 'বাসা আর শিক্ষক'] };
const TABS: Record<'lost' | 'rent', { label: string; kind: ListingKind; q: string }[]> = {
  lost: [
    { label: 'হারিয়েছে', kind: 'lost', q: '&side=হারিয়েছে' },
    { label: 'পাওয়া গেছে', kind: 'lost', q: '&side=পাওয়া গেছে' },
  ],
  rent: [
    { label: 'বাসা ভাড়া', kind: 'rent', q: '' },
    { label: 'টিউশন', kind: 'tuition', q: '' },
  ],
};

/** Home: হারানো-প্রাপ্তি, or বাসা ভাড়া ও টিউশন: two choices and the newest few of the reader's area. */
export default function HomeFindsSection({ sec }: { sec: 'lost' | 'rent' }) {
  const [tab, setTab] = useState(0);
  const [rows, setRows] = useState<Listing[] | null>(null);
  const [open, setOpen] = useState<Listing | null>(null);
  const t = TABS[sec][tab];
  const cfg = KINDS[t.kind];
  const ad = useAreaDefault(`jk_area_${t.kind}`);
  const a = ad.area;
  useEffect(() => {
    if (!ad.ready) return;
    let on = true;
    setRows(null);
    const u = new URLSearchParams({ kind: t.kind, limit: '3', state: 'open' });
    if (a.upazila) u.set('upazila', String(a.upazila));
    else if (a.district) u.set('district', String(a.district));
    else if (a.division) u.set('division', String(a.division));
    fetch(`/api/listings?${u}${t.q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ListingPage | null) => on && setRows(d?.rows ?? []))
      .catch(() => on && setRows([]));
    return () => {
      on = false;
    };
  }, [t.kind, t.q, ad.ready, a.division, a.district, a.upazila]);
  const h = HEAD[sec];

  return (
    <section className="space-y-4" data-testid={`home-${sec}`}>
      <SampleSectionHead badge={h[0]} title={h[1]} gradient={h[2]} size="page" action={<Link href={cfg.path} className="jk-more">সব দেখুন<IconChevronRight className="h-4 w-4" /></Link>} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-2" role="group" aria-label={h[0]}>
          {TABS[sec].map((x, i) => (
            <button key={x.label} type="button" onClick={() => setTab(i)} aria-pressed={i === tab} className="jk-chip">
              {x.label}
            </button>
          ))}
        </div>
        <Link href={`${cfg.path}?post=1`} className="jk-act ml-auto" data-kind="main">
          {cfg.postCta}
        </Link>
      </div>
      {rows === null ? (
        <div className="grid gap-4 sm:grid-cols-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className={`jk-card h-40 animate-pulse ${i ? 'hidden sm:block' : ''}`} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Link href={cfg.path} className="jk-card jk-solid block p-6 text-center text-base text-ink-soft">
          {cfg.emoji} {cfg.emptyText} <span className="font-bold text-brand">প্রথম খবরটা আপনি দিন</span>
        </Link>
      ) : (
        <ScrollRow className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0">
          {rows.map((l) => (
            <div key={l.id} className="flex w-[82%] shrink-0 snap-start sm:w-auto [&>button]:w-full">
              <ListingCard l={l} onOpen={setOpen} />
            </div>
          ))}
        </ScrollRow>
      )}
      {open && <ListingDetail l={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
