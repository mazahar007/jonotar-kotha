'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AreaRatings from '@/components/AreaRatings';
import { AreaSheet } from '@/components/AreaPill';
import BottomNav from '@/components/BottomNav';
import ScrollRow from '@/components/ScrollRow';
import { IconChevronRight, IconMegaphone, IconNav, IconPin, IconX } from '@/components/icons';
import type { MapHandle, View } from '@/components/LeafletMap';
import type { LocationSelection } from '@/components/LocationPicker';
import { DEFAULT_LAYERS, LAYER, LAYERS, TILE_Z, fromWire, kmBetween, tileOf, type Pt, type Wire } from '@/lib/map-layers';
import { useMember } from '@/lib/member';
import { bnNum } from '@/lib/time';
import type { AreaRating, MapIncident } from '@/lib/types';

// Leaflet touches `window`: browser only.
const LeafletMap = dynamic(() => import('@/components/LeafletMap'), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-overlay" /> });

interface Start { lat: number; lng: number; zoom: number; name?: string }
const SAVED = 'jk_map';
const HOME: Start = { lat: 24.7471, lng: 90.4203, zoom: 14, name: 'ময়মনসিংহ' };
const kmText = (km: number) => (km < 1 ? `${bnNum(Math.max(10, Math.round(km * 100) * 10))} মি` : `${bnNum(km < 10 ? km.toFixed(1) : Math.round(km))} কিমি`);
const where = (a: { upazila_id?: number | null; district_id?: number | null }): Promise<Start | null> =>
  fetch(`/api/map/where?upazila_id=${a.upazila_id ?? ''}&district_id=${a.district_id ?? ''}`)
    .then((r) => r.json())
    .catch(() => null);

/** More about a place: where on the site it is written up. */
function moreLink(p: Pt): string | null {
  const q = encodeURIComponent(p.name.slice(0, 60));
  if (p.layer === 'travel') return `/travel/explore?book=${p.id.slice(1)}`;
  if (p.layer === 'pharmacy') return `/health?tab=pharmacy&q=${q}`;
  return LAYER[p.layer].tiled ? `/health?tab=hospitals&q=${q}` : null;
}
/** Directions to the pin; by name when the pin is only roughly right. */
const wayTo = (p: Pt) => `https://www.google.com/maps/dir/?api=1&destination=${p.approx ? encodeURIComponent(`${p.name} ${p.sub ?? ''}`) : `${p.lat},${p.lng}`}`;

/**
 * The map of the site: hospitals, clinics, test centres, pharmacies, places to visit and the live
 * pins. Lists come square by square for what is on the screen; the nearest ones are listed under it.
 */
export default function MapClient({ incidents, ratings }: { incidents: MapIncident[]; ratings: AreaRating[] }) {
  const { member } = useMember();
  const q = useSearchParams();
  const [start, setStart] = useState<Start | null>(null);
  const [on, setOn] = useState<string[]>(DEFAULT_LAYERS);
  const [view, setView] = useState<View | null>(null);
  const [got, setGot] = useState<Record<string, Pt[]>>({});
  const [failed, setFailed] = useState(0);
  const [travel, setTravel] = useState<Pt[] | null>(null);
  const [selected, setSelected] = useState<Pt | null>(null);
  const [stack, setStack] = useState<Pt[] | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [plain, setPlain] = useState(false);
  const [area, setArea] = useState(false);
  const [n, setN] = useState(12);
  const [finding, setFinding] = useState(false);
  const handle = useRef<MapHandle | null>(null);
  const asked = useRef(new Set<string>());
  const top = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLElement>(null);

  // Where to open: the link, then the last look, then the member's own area.
  useEffect(() => {
    if (start || member === undefined) return;
    let saved: { on?: string[]; at?: Start } = {};
    try {
      saved = JSON.parse(localStorage.getItem(SAVED) || '{}');
    } catch {
      /* fresh start */
    }
    const l = (q.get('l') ?? '').split(',').filter((k) => LAYER[k]);
    if (l.length) setOn(l);
    else if (Array.isArray(saved.on) && saved.on.some((k) => LAYER[k])) setOn(saved.on.filter((k) => LAYER[k]));
    const at = (q.get('at') ?? '').split(',').map(Number);
    if (at.length >= 2 && at.every(Number.isFinite)) return setStart({ lat: at[0], lng: at[1], zoom: at[2] || 15 });
    const d = Number(q.get('d'));
    if (d) return void where({ district_id: d }).then((p) => setStart(p ?? HOME));
    if (saved.at?.lat) return setStart(saved.at);
    const h = member?.home;
    if (h?.upazila_id || h?.district_id) return void where(h).then((p) => setStart(p ?? HOME));
    setStart(HOME);
  }, [member, start, q]);

  useEffect(() => {
    if (!view) return;
    try {
      localStorage.setItem(SAVED, JSON.stringify({ on, at: { lat: view.lat, lng: view.lng, zoom: view.zoom } }));
    } catch {
      /* this visit only */
    }
  }, [on, view]);

  // the squares in view, each asked for once
  const tiled = on.some((k) => LAYER[k].tiled);
  const near = !view || view.zoom >= TILE_Z;
  useEffect(() => {
    if (!view || !tiled || !near) return;
    const [x0, y0] = tileOf(view.n, view.w);
    const [x1, y1] = tileOf(view.s, view.e);
    const todo: [number, number][] = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (!asked.current.has(`${x},${y}`)) todo.push([x, y]);
    for (const [x, y] of todo.slice(0, 24)) {
      const k = `${x},${y}`;
      asked.current.add(k);
      fetch(`/api/map/tile?x=${x}&y=${y}`)
        .then((r) => (r.ok ? r.json() : r.status === 400 ? [] : Promise.reject()))
        .then((w: Wire[]) => setGot((g) => ({ ...g, [k]: w.map(fromWire) })))
        .catch(() => {
          asked.current.delete(k);
          setFailed((f) => f + 1);
        });
    }
  }, [view, tiled, near]);

  const wantTravel = on.includes('travel');
  useEffect(() => {
    if (!wantTravel || travel) return;
    fetch('/api/map/travel')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setTravel(d))
      .catch(() => {});
  }, [wantTravel, travel]);

  const pins = useMemo(() => incidents.filter((m) => LAYER[m.kind] && m.lat && m.lng).map((m): Pt => ({ id: `i${m.id}`, layer: m.kind, name: m.label, lat: m.lat, lng: m.lng, sub: m.area_label || undefined, text: m.description || undefined })), [incidents]);
  const points = useMemo(() => {
    const s = new Set(on);
    const all = [...pins, ...(travel ?? [])].filter((p) => s.has(p.layer));
    if (tiled && near) for (const g of Object.values(got)) for (const p of g) if (s.has(p.layer)) all.push(p);
    return all;
  }, [on, pins, travel, got, tiled, near]);

  const waiting = tiled && near && !!view && !Object.keys(got).length && !failed;
  const from = me && view && me.lat < view.n && me.lat > view.s && me.lng < view.e && me.lng > view.w ? me : view;
  const inView = useMemo(() => {
    if (!view || !from) return [];
    return (stack ?? points.filter((p) => p.lat <= view.n && p.lat >= view.s && p.lng <= view.e && p.lng >= view.w)).map((p) => ({ p, km: kmBetween(from, p) })).sort((a, b) => a.km - b.km);
  }, [points, view, from, stack]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    if (view)
      for (const p of [...pins, ...(travel ?? []), ...(near ? Object.values(got).flat() : [])]) if (p.lat <= view.n && p.lat >= view.s && p.lng <= view.e && p.lng >= view.w) c[p.layer] = (c[p.layer] ?? 0) + 1;
    return c;
  }, [pins, travel, got, view, near]);

  const say = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg((m) => (m === t ? '' : m)), 4500);
  };
  const locate = () => {
    if (!navigator.geolocation) return say('এই ব্রাউজারে অবস্থান জানা যায় না');
    setFinding(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        setFinding(false);
        setMe({ lat: c.latitude, lng: c.longitude });
        setStack(null);
        handle.current?.me(c.latitude, c.longitude);
        handle.current?.fly(c.latitude, c.longitude, 15);
      },
      () => {
        setFinding(false);
        say('অবস্থান পাওয়া যায়নি। ফোনের লোকেশন চালু করে অনুমতি দিন।');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };
  const goArea = (s: LocationSelection) => {
    setArea(false);
    where(s).then((p) => (p ? handle.current?.fly(p.lat, p.lng, p.zoom) : say('এই এলাকার অবস্থান জানা নেই')));
  };
  const onView = useCallback((v: View) => {
    setView(v);
    setN(12);
    setStack(null);
  }, []);
  const onStack = useCallback((g: Pt[]) => {
    setSelected(null);
    setStack(g);
    setTimeout(() => list.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60);
  }, []);
  const open = (p: Pt) => {
    setSelected(p);
    handle.current?.fly(p.lat, p.lng);
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const ctrl = 'flex min-h-12 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[15px] font-bold text-ink shadow-lg active:scale-95 transition';
  const S = selected && LAYER[selected.layer];
  const more = selected && moreLink(selected);

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-3">
        <h1 className="text-2xl font-bold leading-snug text-ink sm:text-4xl">কাছের সবকিছু ম্যাপে</h1>
        <p className="mt-1 max-w-2xl text-[15px] leading-relaxed text-ink-soft">যা দেখতে চান সেটায় চাপুন, তারপর যেকোনো চিহ্নে চাপলে নাম আর পথ পাবেন।</p>

        <div ref={top} className="scroll-mt-[calc(var(--clock-h,0px)+76px)] pt-3">
          <ScrollRow className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" ariaLabel="ম্যাপে কী দেখাবে" testId="map-layers">
            {LAYERS.filter((l) => l.tiled || l.key === 'travel' || pins.some((p) => p.layer === l.key)).map((l) => {
              const act = on.includes(l.key);
              return (
                <button key={l.key} type="button" aria-pressed={act} onClick={() => { setOn((o) => (act ? o.filter((k) => k !== l.key) : [...o, l.key])); setSelected((s) => (s?.layer === l.key ? null : s)); setStack(null); }} className="jk-layer" style={{ '--c': l.color } as React.CSSProperties}>
                  <span aria-hidden>{l.emoji}</span>
                  {l.label}
                  {act && !!counts[l.key] && <span className="tabular-nums opacity-85">{bnNum(counts[l.key])}</span>}
                </button>
              );
            })}
          </ScrollRow>

          <div className="mt-2 grid gap-4 lg:grid-cols-[minmax(0,1fr)_370px]">
            <div className="relative isolate h-[min(64svh,620px)] min-h-[320px] overflow-hidden rounded-3xl border border-line bg-surface shadow-xl lg:sticky lg:top-[calc(var(--clock-h,0px)+84px)] lg:h-[min(76svh,720px)]" data-testid="map-box">
              {start && <LeafletMap points={points} start={start} selected={selected} onSelect={setSelected} onStack={onStack} onView={onView} onPlain={() => setPlain(true)} handle={handle} />}
              <div className="pointer-events-none absolute left-3 right-16 top-3 z-[500] flex flex-wrap gap-2 [&>*]:pointer-events-auto">
                <button type="button" onClick={locate} className={ctrl}>
                  <IconNav className={`h-5 w-5 text-brand ${finding ? 'animate-pulse' : ''}`} /> {finding ? 'খুঁজছি…' : 'আমার কাছে'}
                </button>
                <button type="button" onClick={() => setArea(true)} className={ctrl} aria-haspopup="dialog">
                  <IconPin className="h-5 w-5 text-brand" /> এলাকা
                </button>
              </div>
              <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[500] space-y-2 [&>*]:pointer-events-auto">
                {msg && <p role="status" className="rounded-2xl bg-red-700 px-4 py-2.5 text-[15px] font-semibold text-white">{msg}</p>}
                {!msg && !selected && tiled && !near && <p role="status" className="mx-auto w-fit rounded-full bg-ink px-4 py-2 text-center text-sm font-bold text-[var(--bg)]">হাসপাতাল আর ফার্মেসি দেখতে আরও কাছে আসুন</p>}
                {!msg && !selected && waiting && <p role="status" className="mx-auto w-fit rounded-full bg-ink px-4 py-2 text-sm font-bold text-[var(--bg)]">আনা হচ্ছে…</p>}
                {selected && S && (
                  <div className="rounded-3xl border border-line bg-surface p-3.5 shadow-2xl sm:max-w-md" data-testid="map-info">
                    <div className="flex items-start gap-3">
                      <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl" style={{ background: `color-mix(in srgb, ${S.color} 18%, var(--surface))` }}>{S.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-3 break-words text-base font-bold leading-snug text-ink">{selected.name}</p>
                        <p className="mt-0.5 text-sm leading-snug text-ink-soft">{[selected.layer === 'travel' ? '' : S.one, selected.sub].filter(Boolean).join(', ')}</p>
                      </div>
                      <button type="button" onClick={() => setSelected(null)} aria-label="বন্ধ করুন" className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-overlay text-ink">
                        <IconX className="h-5 w-5" />
                      </button>
                    </div>
                    {selected.text && <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-ink">{selected.text}</p>}
                    {selected.approx && <p className="mt-2 text-[13px] font-semibold leading-snug text-[color:var(--chip-amber-tx)]">চিহ্নটা আনুমানিক, এলাকার কেন্দ্রে বসানো। যাওয়ার আগে ঠিকানা মিলিয়ে নিন।</p>}
                    <div className="mt-3 flex gap-2">
                      <a href={wayTo(selected)} target="_blank" rel="noopener noreferrer" className="btn-gradient flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[15px] font-bold text-white">
                        <IconNav className="h-5 w-5" /> পথ দেখুন
                      </a>
                      {more && (
                        <Link href={more} prefetch={false} className="flex min-h-12 flex-1 items-center justify-center rounded-xl border border-line px-3 text-[15px] font-bold text-ink">
                          বিস্তারিত
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0 space-y-4">
              {plain && <p className="jk-card px-4 py-3 text-sm leading-relaxed text-ink-soft" data-testid="map-plain">রাস্তার ছবি এখন আনা যাচ্ছে না, তাই জেলার সীমানা আর উপজেলার নাম দেখানো হচ্ছে। চিহ্নগুলো ঠিক জায়গাতেই আছে।</p>}
              <section ref={list} className="jk-card scroll-mt-[calc(var(--clock-h,0px)+84px)] p-4" data-testid="map-list">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-ink">{stack ? 'একই জায়গায় আছে' : me && from === me ? 'আপনার কাছে' : 'এই অংশে আছে'}</h2>
                  {stack ? (
                    <button type="button" onClick={() => setStack(null)} className="jk-more">সব দেখুন</button>
                  ) : (
                    <span className="text-sm font-semibold text-ink-soft">{bnNum(inView.length)}টি</span>
                  )}
                </div>
                <ul className="mt-1 divide-y divide-[color:var(--line)]">
                  {inView.slice(0, n).map(({ p, km }) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => open(p)} aria-pressed={selected?.id === p.id} className="flex min-h-16 w-full items-center gap-3 py-2 text-left">
                        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl" style={{ background: `color-mix(in srgb, ${LAYER[p.layer].color} 18%, var(--surface))` }}>{LAYER[p.layer].emoji}</span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 break-words text-[15px] font-semibold leading-snug text-ink">{p.name}</span>
                          <span className="block truncate text-[13px] text-ink-soft">{p.sub || LAYER[p.layer].one}</span>
                        </span>
                        <span className="shrink-0 text-[13px] font-bold text-ink-soft">{kmText(km)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {inView.length > n && (
                  <button type="button" onClick={() => setN((x) => x + 20)} className="mt-2 min-h-12 w-full rounded-xl bg-overlay text-[15px] font-bold text-ink">আরও দেখুন</button>
                )}
                {!inView.length && view && !waiting && (
                  <p className="py-6 text-center text-[15px] leading-relaxed text-ink-soft">{on.length ? (tiled && !near ? 'ম্যাপ একটু বড় করুন, তাহলে কাছের জায়গাগুলো আসবে।' : 'এই অংশে বাছাই করা কিছু নেই। ম্যাপটা সরিয়ে দেখুন।') : 'ওপর থেকে কী দেখতে চান সেটা বাছুন।'}</p>
                )}
                {!!inView.length && <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">দূরত্ব সোজা পথে, {me && from === me ? 'আপনার অবস্থান' : 'ম্যাপের মাঝখান'} থেকে। হাসপাতালের অবস্থান সরকারি রেজিস্ট্রির, ফার্মেসিরটা OpenStreetMap-এর, আমরা যাচাই করিনি।</p>}
              </section>
              <Link href="/report" className="btn-gradient flex items-center gap-3 rounded-3xl p-4 text-white">
                <IconMegaphone className="h-6 w-6 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold">ম্যাপে নেই এমন সমস্যা?</span>
                  <span className="block text-sm text-white/90">জানালে যাচাই করে বসানো হবে</span>
                </span>
                <IconChevronRight className="h-5 w-5 shrink-0" />
              </Link>
              <AreaRatings ratings={ratings} />
            </div>
          </div>
        </div>
      </main>
      {area && <AreaSheet title="কোন এলাকার ম্যাপ দেখবেন?" start={member?.home ?? null} onPick={goArea} onClose={() => setArea(false)} />}
      <BottomNav />
    </>
  );
}
