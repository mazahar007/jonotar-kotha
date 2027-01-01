'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { getStoredToken, useMember } from '@/lib/member';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { Listing } from '@/lib/listings-types';
import type { TourRatingInfo } from '@/lib/tours';
import { RatingSummary, Stars } from '../agro/AgroDetailPanel';

const hdr = (): Record<string, string> => {
  const t = getStoredToken();
  return { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) };
};

const SOCIAL: { key: string; label: string; emoji: string; tone: string }[] = [
  { key: 'facebook', label: 'ফেসবুক পেজ', emoji: '📘', tone: 'bg-blue-600 text-white' },
  { key: 'instagram', label: 'ইনস্টাগ্রাম', emoji: '📸', tone: 'bg-pink-600 text-white' },
  { key: 'youtube', label: 'ইউটিউব', emoji: '▶️', tone: 'bg-red-600 text-white' },
  { key: 'website', label: 'ওয়েবসাইট', emoji: '🌐', tone: 'bg-slate-700 text-white' },
];

/** The two rating chips on a card: our members' rating and the Google rating the admin copied from the Google page. */
export function TourMeta({ l }: { l: Listing }) {
  const e = l.extra ?? {};
  const gr = typeof e.google_rating === 'number' ? e.google_rating : null;
  const r = l.rating;
  return (
    <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px]" data-testid="tour-card-meta">
      {r && r.count > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 font-bold text-ink">
          <span className="text-amber-500">★</span> {bnNum((r.avg ?? 0).toFixed(1))}
          <span className="font-semibold text-ink-soft">· {bnNum(r.count)} রেটিং</span>
        </span>
      ) : (
        <span className="rounded-full bg-overlay px-2 py-0.5 font-semibold text-ink-soft">এখনো রেটিং নেই</span>
      )}
      {gr != null && (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/12 px-2 py-0.5 font-bold text-ink">
          <span className="font-extrabold text-blue-500">G</span> {bnNum(gr.toFixed(1))}
          {typeof e.google_count === 'number' && <span className="font-semibold text-ink-soft">· {bnNum(e.google_count)}</span>}
        </span>
      )}
    </span>
  );
}

/** Detail sheet of a ট্যুর সেবা: services, social pages, Google reviews, members' ratings. */
export default function TourPanel({ l }: { l: Listing }) {
  const { member } = useMember();
  const e = l.extra ?? {};
  const [info, setInfo] = useState<TourRatingInfo | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    fetch(`/api/tours/ratings?listing_id=${l.id}`, { headers: hdr(), cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: TourRatingInfo | null) => {
        setInfo(d);
        if (d?.mine) {
          setStars(d.mine.stars);
          setComment(d.mine.comment);
        }
      })
      .catch(() => setInfo(null));
  }, [l.id]);
  useEffect(load, [load]);

  async function send() {
    setMsg(null);
    const res = await fetch('/api/tours/ratings', { method: 'POST', headers: hdr(), body: JSON.stringify({ listing_id: l.id, stars, comment }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) return setMsg({ ok: false, text: d?.error || 'হয়নি' });
    setMsg({ ok: true, text: '⭐ রেটিং দেওয়া হয়েছে' });
    load();
  }

  const links = SOCIAL.filter((s) => typeof e[s.key] === 'string' && e[s.key]);
  const gr = typeof e.google_rating === 'number' ? e.google_rating : null;
  const gl = typeof e.google_link === 'string' ? e.google_link : '';
  const back = `/signin?returnTo=${encodeURIComponent('/travel/tours')}`;

  return (
    <div className="space-y-4" data-testid="tour-panel">
      {links.length > 0 && (
        <div>
          <p className="mb-2 text-[13px] font-bold text-ink-soft">সোশ্যাল মিডিয়া ও ওয়েবসাইট</p>
          <div className="flex flex-wrap gap-2">
            {links.map((s) => (
              <a key={s.key} href={String(e[s.key])} target="_blank" rel="noopener noreferrer nofollow" className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold ${s.tone}`}>
                <span aria-hidden>{s.emoji}</span> {s.label}
              </a>
            ))}
          </div>
        </div>
      )}

      {gl && (
        <div className="rounded-2xl border border-line bg-overlay/60 p-4" data-testid="tour-google">
          <p className="text-[13px] font-bold uppercase tracking-wide text-ink-soft">Google রিভিউ</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {gr != null ? (
              <p className="flex items-center gap-2">
                <span className="text-3xl font-extrabold text-ink">{bnNum(gr.toFixed(1))}</span>
                <span>
                  <Stars value={gr} size="text-xl" />
                  {typeof e.google_count === 'number' && <span className="block text-[13px] font-semibold text-ink-soft">{bnNum(e.google_count)}টি রিভিউ</span>}
                </span>
              </p>
            ) : (
              <p className="text-sm text-ink-soft">রিভিউ গুগলের পেজে দেখুন</p>
            )}
            <a href={gl} target="_blank" rel="noopener noreferrer nofollow" className="ml-auto inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700">
              Google-এ রিভিউ পড়ুন ↗
            </a>
          </div>
          <p className="mt-2 text-xs text-ink-soft">গুগলের রেটিং ও সংখ্যা এডমিন গুগল পেজ থেকে দেখে লিখেছেন — সর্বশেষটা গুগলে দেখুন।</p>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-overlay/60 p-4" data-testid="tour-members-rating">
        <p className="text-[13px] font-bold uppercase tracking-wide text-ink-soft">জনতার কথা সদস্যদের রেটিং</p>
        <div className="mt-2">
          {info ? <RatingSummary avg={info.avg} count={info.count} dist={info.dist} /> : <div className="h-20 animate-pulse rounded-2xl bg-overlay" />}
        </div>
        {info && info.recent.some((r) => r.comment) && (
          <ul className="mt-3 space-y-1.5">
            {info.recent
              .filter((r) => r.comment)
              .map((r, i) => (
                <li key={i} className="rounded-xl bg-surface px-3 py-2 text-sm text-ink">
                  <span className="flex items-center justify-between gap-2">
                    <b className="truncate text-[13px]">{r.rater ?? 'সদস্য'}</b>
                    <Stars value={r.stars} size="text-sm" />
                  </span>
                  <span className="mt-0.5 block">“{r.comment}”</span>
                  <span className="text-xs text-ink-soft">{timeAgoBn(r.created_at)}</span>
                </li>
              ))}
          </ul>
        )}
        <div className="mt-3 border-t border-line pt-3">
          {member ? (
            <>
              <p className="text-[13px] font-bold text-ink-soft">{info?.mine ? 'আপনার রেটিং বদলান' : 'সেবা নিয়েছেন? রেটিং দিন'}</p>
              <div className="mt-1 flex items-center gap-1" role="radiogroup" aria-label="তারা">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setStars(n)} aria-label={`${n} তারা`} className={`text-3xl leading-none ${n <= stars ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}`} data-testid={`tour-rate-${n}`}>
                    ★
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input value={comment} onChange={(ev) => setComment(ev.target.value)} maxLength={300} placeholder="ছোট মন্তব্য (ঐচ্ছিক)" className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand" />
                <button type="button" disabled={!stars} onClick={send} className="shrink-0 rounded-xl bg-amber-500 px-4 text-sm font-bold text-white disabled:opacity-40" data-testid="tour-rate-send">
                  দিন
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-soft">
              রেটিং দিতে{' '}
              <Link href={back} className="font-bold text-brand underline">
                লগইন করুন
              </Link>
            </p>
          )}
          {msg && <p className={`mt-2 rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/12 text-[color:var(--chip-green-tx)]' : 'bg-red-500/10 text-[color:var(--chip-red-tx)]'}`}>{msg.text}</p>}
        </div>
      </div>
    </div>
  );
}
