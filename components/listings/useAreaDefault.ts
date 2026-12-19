'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { NO_AREA, type AreaValue } from './AreaFilter';
import { useMember } from '@/lib/member';

type Saved = { mode: 'all' } | { mode: 'custom'; area: AreaValue };
const has = (a: AreaValue) => !!(a.division || a.district || a.upazila || a.union);

/**
 * The area a location-based list starts with — the same rule as the roads and reports lists:
 *  - a logged-in member → their registered (home) বিভাগ / জেলা / উপজেলা / ইউনিয়ন;
 *  - a guest → no area (everywhere);
 *  - whatever the visitor picks (another area, or "সারা দেশ") is remembered in this browser, per list.
 */
export function useAreaDefault(key: string) {
  const { member } = useMember();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(key) || 'null');
      if (s?.mode === 'all') setSaved({ mode: 'all' });
      else if (s?.mode === 'custom' && s.area && has(s.area)) setSaved({ mode: 'custom', area: { ...NO_AREA, ...s.area } });
    } catch {
      /* ignore */
    }
    setRestored(true);
  }, [key]);

  const h = member && typeof member === 'object' ? member.home : null;
  const home: AreaValue | null = h && (h.division_id || h.district_id || h.upazila_id || h.union_id) ? { division: h.division_id ?? null, district: h.district_id ?? null, upazila: h.upazila_id ?? null, union: h.union_id ?? null } : null;

  const picked: AreaValue = saved?.mode === 'all' ? NO_AREA : saved?.mode === 'custom' ? saved.area : home ?? NO_AREA;
  // keep the same object while the four ids are unchanged, so effects that depend on it don't re-run
  const area = useMemo(() => picked, [picked.division, picked.district, picked.upazila, picked.union]); // eslint-disable-line react-hooks/exhaustive-deps

  const setArea = useCallback(
    (v: AreaValue) => {
      const s: Saved = has(v) ? { mode: 'custom', area: v } : { mode: 'all' };
      setSaved(s);
      try {
        localStorage.setItem(key, JSON.stringify(s));
      } catch {
        /* ignore */
      }
    },
    [key]
  );
  const reset = useCallback(() => {
    setSaved(null);
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }, [key]);

  return {
    area,
    setArea,
    /** false until the saved choice and the login state are known */
    ready: restored && member !== undefined,
    /** the visitor moved away from their own area */
    changed: saved !== null && !!home,
    reset,
    hasHome: !!home,
    /** the member's own registered area (null for guests) */
    homeArea: home ?? NO_AREA,
    homeLabel: member && typeof member === 'object' ? member.home_breadcrumb || '' : '',
  };
}

/** "📍 আপনার এলাকা দেখাচ্ছে" / "↺ আমার এলাকায় ফিরুন" line under an area filter. */
export function homeNote(isDefault: boolean, hasHome: boolean) {
  return isDefault && hasHome ? '📍 আপনার নিজের এলাকা দেখাচ্ছে — বদলাতে ফিল্টার ব্যবহার করুন' : '';
}
