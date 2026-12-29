'use client';

import { useEffect, useMemo, useState } from 'react';
import RoadCard from './RoadCard';
import Scene3D, { type Label3D } from './three/Scene3D';
import type { TownData } from './three/roadTown';
import { bnNum } from '@/lib/time';
import { ROAD_STATUS_LABEL, type Road, type RoadStatus } from '@/lib/types';

const load = () => import('./three/roadTown');
const BAD: RoadStatus[] = ['bad', 'closed', 'incident', 'accident', 'power_out', 'gas_out', 'water_out'];
const WARN: RoadStatus[] = ['traffic', 'traffic_light', 'waterlogged', 'repair', 'fair'];
/** যেটা আগে জানা দরকার: রাস্তা বন্ধ বা দুর্ঘটনা, তারপর জ্যাম-পানি, শেষে স্বাভাবিক */
const weight = (r: Road) => (r.current_statuses.some((s) => BAD.includes(s)) ? 0 : r.current_statuses.some((s) => WARN.includes(s)) ? 1 : r.current_statuses.length ? 2 : 3);

/** রাস্তার থ্রিডি শহর; নিচের এলাকা আর অবস্থার ফিল্টারে যা আছে, এখানেও তা-ই। */
export default function RoadTown({ roads }: { roads: Road[] }) {
  const [wide, setWide] = useState(true);
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 640px)');
    const f = () => setWide(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  const per = wide ? 12 : 6;
  const sorted = useMemo(() => roads.map((r, i) => ({ r, i })).sort((a, b) => weight(a.r) - weight(b.r) || a.i - b.i).map((x) => x.r), [roads]);
  const pages = Math.max(1, Math.ceil(sorted.length / per));
  const at = Math.min(page, pages - 1);
  const shown = useMemo(() => sorted.slice(at * per, at * per + per), [sorted, at, per]);
  const picked = shown.find((r) => r.id === sel) ?? null;
  const data = useMemo<TownData>(() => ({ tiles: shown.map((r) => ({ id: r.id, spot: r.kind === 'spot', statuses: r.current_statuses })), sel: picked?.id ?? null }), [shown, picked?.id]);
  const labels = useMemo<Label3D[]>(
    () =>
      shown.map((r) => {
        const s = r.current_statuses;
        return {
          id: String(r.id),
          rank: r.id === sel ? 0 : 1 + weight(r),
          tone: r.id === sel ? 'on' : s.some((x) => BAD.includes(x)) ? 'bad' : s.some((x) => WARN.includes(x)) ? 'warn' : s.length ? 'good' : 'plain',
          text: (
            <>
              {r.name.length > 20 ? `${r.name.slice(0, 19)}…` : r.name}
              <span className="block text-xs font-bold leading-tight">{s.length ? s.map((x) => ROAD_STATUS_LABEL[x]).join(', ') : 'আপডেট নেই'}</span>
            </>
          ),
        };
      }),
    [shown, sel]
  );
  const go = (d: number) => {
    setSel(null);
    setPage((at + d + pages) % pages);
  };

  return (
    <section className="grid gap-4 lg:gap-6 lg:has-[canvas]:grid-cols-[minmax(0,1fr)_360px]" data-testid="road-town" aria-label="রাস্তার থ্রিডি শহর">
      <div className="min-w-0">
        <Scene3D
          load={load}
          data={data}
          labels={labels}
          onPick={(id) => setSel(sel === Number(id) ? null : Number(id))}
          label="রাস্তার থ্রিডি শহর, প্রতিটা ব্লক একটা রোড বা মোড়। সবগুলোর অবস্থা নিচের তালিকায় আছে।"
          hint="ব্লকে চাপ দিলে ওই রাস্তার খবর"
          height="h-[440px] sm:h-[500px] lg:h-[580px]"
          flat={null}
          below={
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <p className="text-[13px] leading-relaxed text-ink-soft">নকশা করা শহর, আসল মানচিত্র নয়। গাড়ি, পানি বা ব্যারিকেড এসেছে মানুষের জানানো অবস্থা থেকে।</p>
              {pages > 1 && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" onClick={() => go(-1)} aria-label="আগের রাস্তাগুলো" className="flex h-11 w-11 items-center justify-center rounded-xl bg-overlay font-bold text-ink">
                    ‹
                  </button>
                  <span className="text-[13px] font-bold text-ink-soft">
                    {bnNum(at + 1)}/{bnNum(pages)}
                  </span>
                  <button type="button" onClick={() => go(1)} aria-label="পরের রাস্তাগুলো" className="flex h-11 w-11 items-center justify-center rounded-xl bg-overlay font-bold text-ink">
                    ›
                  </button>
                </div>
              )}
            </div>
          }
        />
      </div>
      <div className="min-w-0 lg:[:has(canvas)>&]:pt-11" data-testid="road-town-side">
        {picked ? (
          <RoadCard key={picked.id} road={picked} />
        ) : (
          <div className="rounded-3xl bg-overlay p-5">
            <h2 className="text-lg font-bold leading-snug text-ink">আগে যেগুলো জানা দরকার</h2>
            <ul className="mt-3 grid gap-1 lg:grid-cols-3 lg:[section:has(canvas)_&]:grid-cols-1">
              {sorted.slice(0, wide ? 6 : 3).map((r, i) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setPage(Math.floor(i / per));
                      setSel(r.id);
                    }}
                    className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 text-left transition hover:bg-overlay-strong"
                  >
                    <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${['bg-red-500', 'bg-orange-500', 'bg-emerald-500', 'bg-slate-400'][weight(r)]}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{r.name}</span>
                      <span className="block truncate text-[13px] text-ink-soft">
                        {r.current_statuses.length ? r.current_statuses.map((s) => ROAD_STATUS_LABEL[s]).join(', ') : 'আপডেট নেই'}
                        {r.latest_update ? ` · ${r.latest_update.time_ago}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
