'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMember } from '@/lib/member';
import { getAir, getForecast, getJson } from '@/lib/weather/api';
import { isLive } from '@/lib/weather/cap';
import { DEFAULT_PLACE, placeOfArea } from '@/lib/weather/places';
import type { AlertFeed, Air, Forecast, OfficialAlert, Place } from '@/lib/weather/types';

const KEY = 'jk_weather';
interface Saved {
  place?: Place;
  favs?: Place[];
}
const okPlace = (p: unknown): p is Place => {
  const o = p as Place | null;
  return !!o && typeof o.id === 'string' && typeof o.name === 'string' && Number.isFinite(o.lat) && Number.isFinite(o.lng) && typeof o.d === 'string';
};
function read(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}') as Saved;
    return { place: okPlace(s.place) ? s.place : undefined, favs: Array.isArray(s.favs) ? s.favs.filter(okPlace).slice(0, 6) : [] };
  } catch {
    return {};
  }
}
function write(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ব্যক্তিগত মোডে মনে থাকে না, পাতা তবু চলে */
  }
}

/** কোন জায়গার আবহাওয়া: ভিজিটর যা বেছেছেন, নইলে সদস্যের নিজের এলাকা, নইলে ময়মনসিংহ */
export function usePlace() {
  const { member } = useMember();
  const [saved, setSaved] = useState<Saved | null>(null);
  useEffect(() => setSaved(read()), []);
  const h = member && typeof member === 'object' ? member.home : null;
  const home = useMemo(() => placeOfArea(h?.upazila_id, h?.district_id), [h?.upazila_id, h?.district_id]);
  const ready = saved !== null && (!!saved.place || member !== undefined);
  const place = saved?.place ?? home ?? DEFAULT_PLACE;
  const favs = saved?.favs ?? [];
  const update = useCallback((f: (s: Saved) => Saved) => {
    setSaved((s) => {
      const n = f(s ?? read());
      write(n);
      return n;
    });
  }, []);
  return {
    ready,
    place,
    favs,
    /** ভিজিটর নিজে কিছু বাছেননি, সদস্যের এলাকাও জানা নেই */
    guessed: ready && !saved?.place && !home,
    pick: useCallback((p: Place) => update((s) => ({ ...s, place: p })), [update]),
    toggleFav: useCallback((p: Place) => update((s) => ({ ...s, favs: s.favs?.some((x) => x.id === p.id) ? s.favs.filter((x) => x.id !== p.id) : [p, ...(s.favs ?? [])].slice(0, 6) })), [update]),
  };
}

const ALL = 'wx-refresh';
/** "এখনই নতুন করে দেখুন": পাতার সব অংশ একসঙ্গে নতুন তথ্য আনে */
export const refreshAll = () => window.dispatchEvent(new Event(ALL));

/**
 * পাতা খোলা থাকতে নিজে নিজে নতুন তথ্য আনা। অন্য ট্যাবে বা পর্দা বন্ধ থাকলে কল যায় না;
 * ফিরে এলে বা ইন্টারনেট ফিরলে সঙ্গে সঙ্গে দেখে নেয়।
 */
export function useFresh(run: (force: boolean) => void, ms: number, on = true) {
  const fn = useRef(run);
  fn.current = run;
  useEffect(() => {
    if (!on) return;
    let last = Date.now();
    const go = (force: boolean) => {
      last = Date.now();
      fn.current(force);
    };
    const look = () => document.visibilityState === 'visible' && Date.now() - last >= ms && go(false);
    const back = () => go(false);
    const all = () => go(true);
    const id = setInterval(look, 60e3);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('online', back);
    window.addEventListener(ALL, all);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('online', back);
      window.removeEventListener(ALL, all);
    };
  }, [ms, on]);
}

/** প্রতি মিনিটে এগোয়, যাতে "কত আগে" আর মেয়াদ ঠিক থাকে */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => document.visibilityState === 'visible' && setNow(Date.now());
    const id = setInterval(tick, 30e3);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return now;
}

export interface WxState {
  data: Forecast | null;
  old: boolean;
  failed: boolean;
  busy: boolean;
}

export function useForecast(place: Place, ready: boolean) {
  const [st, setSt] = useState<WxState>({ data: null, old: false, failed: false, busy: true });
  const turn = useRef(0);
  const go = useCallback(
    (force: boolean, clear: boolean) => {
      const my = ++turn.current;
      setSt((s) => ({ ...s, data: clear ? null : s.data, busy: true, failed: false }));
      getForecast(place, force)
        .then((r) => my === turn.current && setSt({ data: r.data, old: r.old, failed: false, busy: false }))
        .catch(() => my === turn.current && setSt({ data: null, old: false, failed: true, busy: false }));
    },
    [place]
  );
  useEffect(() => {
    if (ready) go(false, true);
  }, [ready, go]);
  useFresh((force) => go(force, false), 15 * 60e3, ready);
  return { ...st, reload: () => go(true, false) };
}

export function useAir(place: Place, ready: boolean) {
  const [air, setAir] = useState<{ data: Air | null; failed: boolean; old: boolean }>({ data: null, failed: false, old: false });
  const turn = useRef(0);
  const go = useCallback(
    (force: boolean) => {
      const my = ++turn.current;
      getAir(place, force)
        .then((r) => my === turn.current && setAir({ data: r.data, failed: false, old: r.old }))
        .catch(() => my === turn.current && setAir({ data: null, failed: true, old: false }));
    },
    [place]
  );
  useEffect(() => {
    if (!ready) return;
    setAir({ data: null, failed: false, old: false });
    go(false);
  }, [ready, go]);
  useFresh(go, 31 * 60e3, ready);
  return { ...air, reload: () => go(true) };
}

export interface AlertState {
  /** loading: আনা হচ্ছে, down: পাওয়া যায়নি বা অনেক পুরোনো, ok: ভরসা করা যায় */
  state: 'loading' | 'down' | 'ok';
  at: number | null;
  live: OfficialAlert[];
  past: OfficialAlert[];
}
/** এর চেয়ে পুরোনো কপি দেখে "সতর্কতা নেই" বলা যায় না */
const TRUST = 2 * 3600e3;

export function useAlerts(now: number): AlertState & { reload: () => void } {
  const [feed, setFeed] = useState<AlertFeed | null | undefined>(undefined);
  const load = useCallback(() => {
    getJson('/weather/alerts.json')
      .then((j) => {
        const f = j as AlertFeed;
        setFeed(f?.ok && Array.isArray(f.alerts) ? f : null);
      })
      .catch(() => setFeed((f) => f ?? null));
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useFresh(load, 10 * 60e3);
  return useMemo(() => {
    const all = feed?.alerts ?? [];
    const rank = { Extreme: 0, Severe: 1, Moderate: 2, Unknown: 3, Minor: 4 };
    return {
      state: feed === undefined ? 'loading' : !feed || now - feed.at > TRUST ? 'down' : 'ok',
      at: feed?.at ?? null,
      // পুরোনো কপিতেও চালু সতর্কতা থাকলে সেটা দেখাই, লুকাই না
      live: all.filter((a) => isLive(a, now)).sort((a, b) => rank[a.severity] - rank[b.severity] || b.sent - a.sent),
      past: all.filter((a) => !isLive(a, now)).slice(0, 5),
      reload: load,
    };
  }, [feed, now, load]);
}
