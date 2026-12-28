'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import SampleSectionHead from '@/components/SampleSectionHead';
import { IconFlame, IconMegaphone, IconPin, IconShield, IconStar, IconUsers, IconX } from '@/components/icons';
import { KIND_COLORS, type LeafletMapHandle } from '@/components/LeafletMap';
import { bnNum } from '@/lib/time';
import type { AreaRating, MapIncident } from '@/lib/types';

// Leaflet touches `window` — load it in the browser only.
const LeafletMap = dynamic(() => import('@/components/LeafletMap'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-ink-soft">ম্যাপ লোড হচ্ছে…</div>,
});

const KINDS: { key: string; label: string; Icon: (p: { className?: string }) => React.ReactNode }[] = [
  { key: 'flood', label: 'বন্যা স্তর', Icon: IconPin },
  { key: 'women_safety', label: 'নারী নিরাপত্তা', Icon: IconShield },
  { key: 'road_broken', label: 'রাস্তা ভাঙা', Icon: IconFlame },
  { key: 'shelter', label: 'নিরাপদ আশ্রয়', Icon: IconShield },
  { key: 'volunteer', label: 'স্বেচ্ছাসেবক', Icon: IconUsers },
];
const kindOf = (k: string) => KINDS.find((x) => x.key === k) ?? KINDS[3];

/**
 * Live map page: heading, kind filter chips (with counts), a big theme-aware
 * map with "আমার অবস্থান" / "সব দেখুন" controls and an info card for the
 * selected point, then the clickable list and the area safety votes.
 */
const RATED_KEY = 'jk_rated_areas';

export default function MapClient({ incidents, ratings }: { incidents: MapIncident[]; ratings: AreaRating[] }) {
  // Area ratings: 1–5 stars, one per area per device (server cookie + local memory).
  const [areaRatings, setAreaRatings] = useState(ratings);
  const [myStars, setMyStars] = useState<Record<number, number>>({});
  const [hover, setHover] = useState<{ id: number; s: number } | null>(null);
  const [rateMsg, setRateMsg] = useState<{ id: number; text: string } | null>(null);
  const [selected, setSelected] = useState<MapIncident | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [locMsg, setLocMsg] = useState('');
  const handle = useRef<LeafletMapHandle | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const m of incidents) c[m.kind] = (c[m.kind] ?? 0) + 1;
    return c;
  }, [incidents]);
  const kinds = KINDS.filter((k) => counts[k.key]);
  const visible = incidents.filter((m) => !hidden.includes(m.kind));

  function toggle(k: string) {
    setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]));
    if (selected?.kind === k) setSelected(null);
  }

  useEffect(() => {
    try {
      setMyStars(JSON.parse(localStorage.getItem(RATED_KEY) ?? '{}'));
    } catch {
      /* storage unavailable */
    }
  }, []);

  async function rate(id: number, stars: number) {
    if (myStars[id]) return;
    const next = { ...myStars, [id]: stars };
    setMyStars(next);
    try {
      localStorage.setItem(RATED_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
    try {
      const res = await fetch('/api/area-ratings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, stars }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.rating) {
        setAreaRatings((rs) => rs.map((r) => (r.id === id ? { ...r, ...d.rating } : r)));
        setRateMsg({ id, text: 'ধন্যবাদ! আপনার রেটিং যোগ হয়েছে' });
      } else {
        setRateMsg({ id, text: d.error ?? 'রেটিং দেওয়া যায়নি' });
      }
    } catch {
      setRateMsg({ id, text: 'ইন্টারনেট সংযোগ নেই — পরে চেষ্টা করুন' });
    }
  }


  const ctrl =
    'flex h-11 items-center gap-1.5 rounded-xl border border-line bg-surface/95 px-3 text-[13px] font-bold text-ink shadow-lg backdrop-blur transition hover:border-line-strong';

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SampleSectionHead
          badge="লাইভ ম্যাপ"
          color="teal"
          title="এলাকার"
          gradient="লাইভ ম্যাপ"
          subtext="বন্যা, ভাঙা রাস্তা, নারী নিরাপত্তা ঝুঁকি, নিরাপদ আশ্রয় আর স্বেচ্ছাসেবক — সব এক মানচিত্রে। ধরন বেছে দেখুন, যেকোনো বিন্দুতে ট্যাপ করুন।"
          size="page"
          split
          action={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1.5 text-[13px] font-bold text-red-300 ring-1 ring-red-500/25">
              <span className="blink-dot inline-block h-2 w-2 rounded-full bg-red-500" />
              লাইভ · {bnNum(incidents.length)}টি স্থান
            </span>
          }
        />

        {/* kind filter */}
        <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:flex-wrap" role="group" aria-label="ধরন অনুযায়ী দেখুন">
          {kinds.map((k) => {
            const on = !hidden.includes(k.key);
            return (
              <button
                key={k.key}
                type="button"
                onClick={() => toggle(k.key)}
                aria-pressed={on}
                className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-bold transition ${
                  on ? 'bg-surface text-ink ring-1 ring-inset ring-[color:var(--line-strong)]' : 'bg-transparent text-ink-soft line-through opacity-60 ring-1 ring-inset ring-[color:var(--line)]'
                }`}
              >
                <span className="h-3 w-3 rounded-full ring-2 ring-white/70" style={{ background: KIND_COLORS[k.key] }} />
                {k.label}
                <span className="text-ink-soft">{bnNum(counts[k.key])}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* map */}
          <div className="relative isolate h-[60vh] min-h-[380px] overflow-hidden rounded-3xl border border-line bg-surface shadow-xl lg:h-[640px]">
            <LeafletMap
              incidents={incidents}
              focus={selected}
              onSelect={setSelected}
              hiddenKinds={hidden}
              handleRef={handle}
              onLocateError={(m) => {
                setLocMsg(m);
                setTimeout(() => setLocMsg(''), 4000);
              }}
            />
            <div className="absolute left-3 top-3 z-[500] flex gap-2">
              <button type="button" onClick={() => handle.current?.locate()} className={ctrl} aria-label="আমার অবস্থান দেখুন">
                <IconPin className="h-4 w-4 text-brand" /> আমার অবস্থান
              </button>
              <button type="button" onClick={() => handle.current?.fitAll()} className={ctrl}>
                সব দেখুন
              </button>
            </div>
            {locMsg && (
              <p className="absolute inset-x-3 top-16 z-[500] rounded-xl bg-red-600/90 px-3 py-2 text-[13px] font-semibold text-white">{locMsg}</p>
            )}
            {selected && (
              <div className="absolute inset-x-3 bottom-3 z-[500] flex items-center gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-2xl backdrop-blur sm:right-auto sm:max-w-sm" data-testid="map-info">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: KIND_COLORS[selected.kind] ?? '#3b82f6' }}>
                  {(() => {
                    const I = kindOf(selected.kind).Icon;
                    return <I className="h-5 w-5" />;
                  })()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{selected.label}</p>
                  <p className="text-[13px] text-ink-soft">
                    {kindOf(selected.kind).label}
                    {selected.area_label ? ` · ${selected.area_label}` : ''}
                  </p>
                  {selected.description && <p className="mt-0.5 line-clamp-3 text-[13px] text-ink">{selected.description}</p>}
                </div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl btn-gradient px-3 py-2 text-[13px] font-bold text-white"
                >
                  পথ দেখুন
                </a>
                <button type="button" onClick={() => setSelected(null)} aria-label="বন্ধ করুন" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-overlay text-ink-soft">
                  <IconX className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-6">
            {/* list */}
            <section className="jk-card p-5">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-ink">ম্যাপে যা আছে</h2>
                  <p className="text-[13px] text-ink-soft">ট্যাপ করলে ম্যাপে দেখাবে</p>
                </div>
                <span className="text-[13px] text-ink-soft">{bnNum(visible.length)}টি</span>
              </div>
              <div className="mt-4 max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {visible.map((m) => {
                  const k = kindOf(m.kind);
                  const active = selected?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelected(m);
                        if (window.innerWidth < 1024) window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        active ? 'border-brand/50 bg-brand/10' : 'border-line bg-overlay hover:bg-overlay-strong'
                      }`}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: KIND_COLORS[m.kind] ?? '#3b82f6' }}>
                        <k.Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{m.label}</span>
                        <span className="block truncate text-[13px] text-ink-soft">
                          {k.label}
                          {m.area_label ? ` · ${m.area_label}` : ''}
                        </span>
                      </span>
                    </button>
                  );
                })}
                {visible.length === 0 && <p className="py-4 text-center text-sm text-ink-soft">কোনো ধরন বাছাই করা নেই।</p>}
              </div>
            </section>

            {/* area safety ratings — tap a star (1–5) */}
            <section className="jk-card p-5" data-testid="area-ratings">
              <h2 className="text-lg font-bold text-ink">এলাকা নিরাপত্তা রেটিং</h2>
              <p className="text-[13px] text-ink-soft">এলাকা কতটা নিরাপদ? তারায় ট্যাপ করে ১–৫ রেটিং দিন</p>
              <div className="mt-4 space-y-2">
                {areaRatings.map((r) => {
                  const score = Number(r.score);
                  const mine = myStars[r.id];
                  const shown = hover?.id === r.id ? hover.s : mine ?? 0;
                  return (
                    <div key={r.id} className="rounded-2xl border border-line bg-overlay p-3">
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{r.area}</p>
                          <p className="mt-0.5 flex items-center gap-0.5 text-[13px] text-ink-soft">
                            {[1, 2, 3, 4, 5].map((i) => (
                              <IconStar
                                key={i}
                                className={`h-3.5 w-3.5 ${i <= Math.round(score) ? 'fill-current text-amber-400' : 'text-ink-soft/30'}`}
                              />
                            ))}
                            <span className="ml-1">
                              {bnNum(score.toFixed(1))} · {bnNum(r.votes)} ভোট
                            </span>
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                            score >= 4 ? 'bg-emerald-500/15 text-[color:var(--chip-green-tx)]' : score >= 3 ? 'bg-amber-500/15 text-[color:var(--chip-amber-tx)]' : 'bg-red-500/15 text-[color:var(--chip-red-tx)]'
                          }`}
                        >
                          {score >= 4 ? 'নিরাপদ' : score >= 3 ? 'মোটামুটি' : 'ঝুঁকিপূর্ণ'}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                        <span className="text-[13px] font-semibold text-ink-soft">
                          {mine ? 'আপনার রেটিং' : 'আপনার রেটিং দিন'}
                        </span>
                        <div className="flex items-center" onMouseLeave={() => setHover(null)}>
                          {[1, 2, 3, 4, 5].map((i) => (
                            <button
                              key={i}
                              type="button"
                              disabled={!!mine}
                              onMouseEnter={() => !mine && setHover({ id: r.id, s: i })}
                              onClick={() => rate(r.id, i)}
                              aria-label={`${r.area}: ${bnNum(i)} তারা`}
                              className="flex h-11 w-10 items-center justify-center transition active:scale-90 disabled:cursor-default"
                            >
                              <IconStar className={`h-6 w-6 ${i <= shown ? 'fill-current text-amber-400' : 'text-ink-soft/40'}`} />
                            </button>
                          ))}
                        </div>
                      </div>
                      {rateMsg?.id === r.id && <p className="mt-1 text-right text-[13px] font-semibold text-emerald-600">{rateMsg.text}</p>}
                    </div>
                  );
                })}
              </div>
            </section>

            <Link href="/report" className="flex items-center gap-3 rounded-3xl btn-gradient p-5 text-white">
              <IconMegaphone className="h-6 w-6 shrink-0" />
              <span>
                <span className="block font-bold">ম্যাপে নেই এমন সমস্যা?</span>
                <span className="block text-[13px] text-white/80">রিপোর্ট করুন — যাচাইয়ের পর দেখানো হবে</span>
              </span>
            </Link>
          </div>
        </div>
      </main>
      <BottomNav />
    </>
  );
}
