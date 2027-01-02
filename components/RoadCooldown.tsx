'use client';

import { useEffect, useState } from 'react';
import { waitText } from '@/lib/road-limits';

/** Current time, re-read every second while `active`. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** Small "⏳ ৯:৫৮ পর আবার আপডেট দিতে পারবেন" pill with a live countdown. */
export default function RoadCooldown({ until, daily = false, compact = false }: { until: number; daily?: boolean; compact?: boolean }) {
  const now = useNow(until > Date.now());
  const left = until - now;
  if (left <= 0) return null;
  return (
    <p
      role="status"
      data-testid="road-cooldown"
      className={`flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 font-semibold text-ink ${compact ? 'px-2.5 py-1.5 text-[13px]' : 'px-3 py-2.5 text-[13px]'}`}
    >
      <span aria-hidden>⏳</span>
      <span>
        <b className="tabular-nums text-amber-300">{waitText(left)}</b> পর আবার আপডেট দিতে পারবেন
        {daily ? ' (২৪ ঘণ্টায় সর্বোচ্চ ৫ বার)' : ' (প্রতি ১০ মিনিটে একবার)'}
      </span>
    </p>
  );
}
