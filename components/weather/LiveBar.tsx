'use client';

import { timeAgoBn } from '@/lib/time';
import { clock } from '@/lib/weather/time';
import { refreshAll } from './useWeather';

/** শেষ কখন তথ্য এসেছে, আর সব অংশ একসঙ্গে নতুন করে আনার বোতাম */
export default function LiveBar({ at, old, busy, now }: { at: number; old: boolean; busy: boolean; now: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-line bg-surface px-4 py-1.5 text-sm" data-testid="wx-live">
      <p className="flex min-w-0 items-center gap-2.5 text-ink-soft">
        <i className="wx-dot h-2.5 w-2.5 shrink-0 rounded-full" data-old={old ? 1 : 0} aria-hidden />
        <span>
          <b className="text-ink">{old ? 'এখন নতুন তথ্য আসছে না' : `সর্বশেষ আপডেট ${clock(at)}`}</b>
          {old ? `, শেষ এসেছে ${clock(at)}` : ''} ({timeAgoBn(new Date(at).toISOString(), now)})। পাতা খোলা থাকলে নিজে নিজে নতুন হয়।
        </span>
      </p>
      <button type="button" onClick={refreshAll} disabled={busy} className="min-h-11 font-bold text-brand disabled:opacity-60" data-testid="wx-reload">
        {busy ? 'আনছি…' : '↻ এখনই আপডেট করুন'}
      </button>
    </div>
  );
}
