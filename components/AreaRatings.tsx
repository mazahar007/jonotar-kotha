'use client';

import { useEffect, useState } from 'react';
import { IconStar } from '@/components/icons';
import { bnNum } from '@/lib/time';
import type { AreaRating } from '@/lib/types';

const RATED_KEY = 'jk_rated_areas';

/** 1 to 5 stars for an area, one vote per area from each device. */
export default function AreaRatings({ ratings }: { ratings: AreaRating[] }) {
  const [areaRatings, setAreaRatings] = useState(ratings);
  const [myStars, setMyStars] = useState<Record<number, number>>({});
  const [hover, setHover] = useState<{ id: number; s: number } | null>(null);
  const [rateMsg, setRateMsg] = useState<{ id: number; text: string } | null>(null);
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
  if (!areaRatings.length) return null;
  return (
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
  );
}
