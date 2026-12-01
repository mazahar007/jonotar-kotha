'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import { IconFlame, IconMap, IconPin, IconShield, IconStar, IconUsers } from '@/components/icons';
import { KIND_COLORS } from '@/components/LeafletMap';
import { bnNum } from '@/lib/time';
import type { AreaRating, MapIncident } from '@/lib/types';

// Leaflet touches `window` — load it in the browser only.
const LeafletMap = dynamic(() => import('@/components/LeafletMap'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-ink-soft">ম্যাপ লোড হচ্ছে…</div>,
});

const kindStyle: Record<string, { Icon: (p: { className?: string }) => React.ReactNode; label: string }> = {
  flood: { Icon: IconPin, label: 'বন্যা স্তর' },
  women_safety: { Icon: IconShield, label: 'নারী নিরাপত্তা' },
  road_broken: { Icon: IconFlame, label: 'রাস্তা ভাঙা' },
  shelter: { Icon: IconShield, label: 'নিরাপদ আশ্রয়' },
  volunteer: { Icon: IconUsers, label: 'স্বেচ্ছাসেবক' },
};

/**
 * Phase 29 — live map page in the home design: hero title, a real
 * OpenStreetMap map (LeafletMap) in a hairline card, and a side column with
 * the clickable incident list + area safety ratings.
 */
export default function MapClient({
  incidents,
  ratings,
}: {
  incidents: MapIncident[];
  ratings: AreaRating[];
}) {
  const [voted, setVoted] = useState<number | null>(null);
  const [selected, setSelected] = useState<MapIncident | null>(null);

  async function vote(id: number) {
    setVoted(id);
    try {
      await fetch('/api/area-ratings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
    } catch {
      /* offline — vote counted locally only */
    }
  }

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          as="h1"
          icon={<IconMap className="h-6 w-6" />}
          tileClassName="bg-sky-500/15 text-sky-300"
          title="এলাকার লাইভ ম্যাপ"
          subtitle="বন্যা, ভাঙা রাস্তা, নারী নিরাপত্তা ঝুঁকি আর নিরাপদ আশ্রয় — সব এক মানচিত্রে"
          action={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-300 ring-1 ring-red-500/25">
              <span className="blink-dot inline-block h-2 w-2 rounded-full bg-red-500" />
              লাইভ · {bnNum(incidents.length)}টি সক্রিয় ঘটনা
            </span>
          }
        />

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="relative isolate h-[380px] overflow-hidden rounded-3xl border border-line bg-surface sm:h-[480px] lg:h-[600px]">
            <LeafletMap incidents={incidents} focus={selected} onSelect={setSelected} />
          </div>

          <div className="min-w-0 space-y-6">
            {/* clickable incident list (also the legend) */}
            <section className="rounded-3xl border border-line bg-surface p-5">
              <h2 className="text-lg font-bold text-ink">ম্যাপে যা আছে</h2>
              <p className="text-xs text-ink-soft">যেকোনোটিতে ট্যাপ করলে ম্যাপে দেখাবে</p>
              <div className="mt-4 space-y-2">
                {incidents.map((m) => {
                  const s = kindStyle[m.kind] ?? kindStyle.shelter;
                  const active = selected?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelected(m)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        active ? 'border-line-strong bg-overlay-strong' : 'border-line bg-overlay hover:bg-overlay-strong'
                      }`}
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ background: KIND_COLORS[m.kind] ?? '#3b82f6' }}
                      >
                        <s.Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{m.label}</span>
                        <span className="block text-xs text-ink-soft">{s.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Area safety rating */}
            <section className="rounded-3xl border border-line bg-surface p-5">
              <h2 className="text-lg font-bold text-ink">এলাকা নিরাপত্তা রেটিং</h2>
              <p className="text-xs text-ink-soft">আপনার এলাকা নিরাপদ মনে হলে ভোট দিন</p>
              <div className="mt-4 space-y-2">
                {ratings.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-line bg-overlay p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{r.area}</p>
                      <p className="flex items-center gap-1 text-xs text-ink-soft">
                        <IconStar className="h-3.5 w-3.5 text-amber-400" />
                        {bnNum(Number(r.score).toFixed(1))} · {bnNum(r.votes + (voted === r.id ? 1 : 0))} ভোট
                      </p>
                    </div>
                    <button
                      onClick={() => vote(r.id)}
                      disabled={voted === r.id}
                      className="btn-gradient shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
                    >
                      {voted === r.id ? 'ভোট দিয়েছেন ✓' : 'নিরাপদ ভোট'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
      <BottomNav />
    </>
  );
}
