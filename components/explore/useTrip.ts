'use client';

import { useCallback, useEffect, useState } from 'react';
import { DISTRICT, PLACE } from '@/lib/explore/data';
import { DEFAULT_PREFS, type TripPrefs } from '@/lib/explore/plan';

const PREFS = 'jk_explore_trip';
const SAVED = 'jk_explore_saved';
export const read = (k: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? 'null');
  } catch {
    return null;
  }
};
export const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private mode: works for this visit only */
  }
};

/** Trip details and saved books: kept in this browser only, never sent anywhere. */
export function useTrip() {
  const [prefs, setP] = useState<TripPrefs>(DEFAULT_PREFS);
  const [saved, setS] = useState<string[]>([]);
  useEffect(() => {
    const p = read(PREFS) as Partial<TripPrefs> | null;
    if (p && typeof p === 'object') {
      const n = { ...DEFAULT_PREFS };
      for (const k of ['people', 'days', 'budget', 'room', 'food', 'local', 'ticket', 'kids', 'share'] as const) if (typeof p[k] === 'number' && p[k]! >= 0) n[k] = p[k]!;
      if (typeof p.from === 'string' && DISTRICT[p.from]) n.from = p.from;
      if (p.mode === 'train' || p.mode === 'air') n.mode = p.mode;
      if (p.seat === 'snigdha') n.seat = p.seat;
      if (p.group === 'solo' || p.group === 'family') n.group = p.group;
      n.kids = Math.min(n.kids, n.people - 1);
      setP(n);
    }
    const s = read(SAVED);
    if (Array.isArray(s)) setS(s.filter((x) => typeof x === 'string' && PLACE[x]));
  }, []);
  const setPrefs = useCallback((c: Partial<TripPrefs>) => {
    setP((o) => {
      const n = { ...o, ...c };
      write(PREFS, n);
      return n;
    });
  }, []);
  const toggleSaved = useCallback((id: string) => {
    setS((o) => {
      const n = o.includes(id) ? o.filter((x) => x !== id) : [...o, id];
      write(SAVED, n);
      return n;
    });
  }, []);
  return { prefs, setPrefs, saved, toggleSaved };
}

/** Copy, or the phone's own share sheet when there is one. */
export async function shareText(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
