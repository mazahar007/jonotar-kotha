'use client';

import Link from '@/components/ui/WarmLink';
import { useEffect, useState } from 'react';
import SampleSectionHead from './SampleSectionHead';
import ListingCard, { ListingDetail } from './listings/ListingCard';
import { IconChevronRight, IconPin } from './icons';
import { CardSkeletons } from './ui/kit';
import { useMember } from '@/lib/member';
import { bnNum } from '@/lib/time';
import type { HomeTravel } from '@/lib/explore/home';
import type { Listing, ListingPage } from '@/lib/listings-types';

const TRIP = 'jk_explore_trip';
const trip = (): Record<string, unknown> => {
  try {
    const t = JSON.parse(localStorage.getItem(TRIP) || 'null');
    return t && typeof t === 'object' ? t : {};
  } catch {
    return {};
  }
};

/**
 * Home: real places from the travel library, near the visitor's district, each opening its book.
 * Places an admin or a member has added come first. The district is the one the library uses too.
 */
export default function HomeTravelSection() {
  const { member } = useMember();
  const [from, setFrom] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<HomeTravel | null>(null);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<Listing[]>([]);
  const [open, setOpen] = useState<Listing | null>(null);

  useEffect(() => {
    const f = trip().from;
    if (typeof f === 'string') setFrom(f);
    setReady(true);
    fetch('/api/listings?kind=travel&limit=3')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ListingPage | null) => setAdded((d?.rows ?? []).filter((l) => !l.sample)))
      .catch(() => {});
  }, []);

  const home = member?.home?.district_id ?? null;
  useEffect(() => {
    if (!ready || member === undefined) return;
    let alive = true;
    setBusy(true);
    fetch(`/api/explore/near${from ? `?from=${encodeURIComponent(from)}` : home ? `?district_id=${home}` : ''}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && d && setData(d))
      .catch(() => {})
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [ready, from, home, member === undefined]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (id: string) => {
    setFrom(id);
    try {
      localStorage.setItem(TRIP, JSON.stringify({ ...trip(), from: id }));
    } catch {
      /* this visit only */
    }
  };
  const places = data?.places.slice(0, Math.max(3, 6 - added.length)) ?? [];

  return (
    <section className="space-y-4" data-testid="home-travel">
      <SampleSectionHead
        badge="ভ্রমণ"
        color="emerald"
        title="ঘুরে আসুন —"
        gradient="ভ্রমণ গাইড"
        subtext="এলাকার দর্শনীয় স্থান: কীভাবে যাবেন, কখন যাবেন, কী দেখবেন।"
        size="page"
        split
        action={
          <Link href="/travel" className="jk-more">
            সব দেখুন
            <IconChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="jk-chip relative !min-h-12 cursor-pointer !pr-9">
          <span aria-hidden>📍</span>
          <span className="sr-only">আপনার জেলা</span>
          <select value={data?.from?.id ?? ''} onChange={(e) => e.target.value && pick(e.target.value)} className="-my-3 -ml-7 -mr-9 min-h-12 cursor-pointer appearance-none rounded-full bg-transparent pl-7 pr-9 text-base font-semibold text-ink outline-none" data-testid="home-travel-district">
            {!data?.from && <option value="">আপনার জেলা বাছুন</option>}
            {data?.districts.map(([id, name]) => (
              <option key={id} value={id}>
                {name} থেকে
              </option>
            ))}
          </select>
          <IconChevronRight className="pointer-events-none absolute right-3.5 h-4 w-4 rotate-90 text-ink-soft" />
        </label>
        <Link href="/travel/explore?view=3d" prefetch={false} className="btn-gradient inline-flex min-h-12 items-center rounded-full px-5 text-[15px] font-bold text-white">
          থ্রিডি পাঠাগারে ঢুকুন
        </Link>
        <Link href="/travel/explore?view=day" prefetch={false} className="jk-chip !min-h-12">
          🗺️ থ্রিডি ম্যাপে দূরত্ব
        </Link>
      </div>

      {!data ? (
        <CardSkeletons n={3} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" />
      ) : (
        <div className={`grid gap-3 transition-opacity duration-200 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 ${busy ? 'opacity-60' : ''}`} data-testid="home-travel-cards" aria-busy={busy}>
          {added.map((l) => (
            <ListingCard key={`l${l.id}`} l={l} onOpen={setOpen} />
          ))}
          {places.map((p, i) => (
            <Link key={p.id} href={`/travel/explore?book=${p.id}`} prefetch={false} className={`jk-card group min-w-0 flex-col p-4 ${i > 3 ? 'hidden sm:flex' : 'flex'}`}>
              <span className="flex items-center gap-3">
                <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-[28px]" style={{ background: `linear-gradient(145deg, color-mix(in srgb, ${p.color} 72%, #fff), ${p.color})` }}>
                  {p.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words text-[17px] font-bold leading-snug text-ink">{p.name}</span>
                  <span className="mt-0.5 block text-sm text-ink-soft">
                    {p.kind}, {p.where}
                  </span>
                </span>
              </span>
              <span className="mt-2.5 line-clamp-2 text-[15px] leading-relaxed text-ink-soft">{p.about}</span>
              <span className="mt-auto flex items-end justify-between gap-3 pt-3">
                <span className="min-w-0 text-sm font-semibold leading-snug text-ink">
                  {p.km !== null && data.from && (
                    <span className="flex items-center gap-1.5">
                      <IconPin className="h-4 w-4 shrink-0 text-ink-soft" />
                      {p.km < 8 ? `${data.from.name} শহরের কাছেই` : `${data.from.name} শহর থেকে প্রায় ${bnNum(p.km)} কিমি`}
                    </span>
                  )}
                  <span className={`block ${p.km !== null ? 'mt-1' : ''} ${p.good ? 'text-[color:var(--chip-green-tx)]' : 'font-normal text-ink-soft'}`}>{p.when}</span>
                </span>
                <span className="flex shrink-0 items-center gap-0.5 text-[15px] font-bold text-[color:var(--chip-blue-tx)]">
                  খুলুন <IconChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
      {open && <ListingDetail l={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
