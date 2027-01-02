'use client';

import { useEffect, useState } from 'react';
import type { LocationIds } from './types';
import { areaQuery, hasArea } from './area-scope';
import type { SafetyScoreResponse } from '@/app/api/safety-score/route';

/** The safety score of an area (null = everywhere). `off` waits, e.g. until the member's area is known. */
export function useSafety(area: LocationIds | null, off = false) {
  const [data, setData] = useState<SafetyScoreResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(true);
  const q = hasArea(area) ? `?${areaQuery(area)}` : '';
  const [n, again] = useState(0);
  useEffect(() => {
    if (off) return;
    let alive = true;
    setBusy(true);
    fetch(`/api/safety-score${q}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: SafetyScoreResponse) => {
        if (!alive) return;
        setData(d);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [q, off, n]);
  return { data, failed, busy, retry: () => again((x) => x + 1) };
}
