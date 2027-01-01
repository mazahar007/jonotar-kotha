'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { getStoredToken, useMember } from '@/lib/member';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { AgroMeta } from '@/lib/agro-types';
import type { Listing } from '@/lib/listings-types';
import MessageButton from '@/components/dm/MessageButton';

const hdr = (): Record<string, string> => {
  const t = getStoredToken();
  return { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) };
};
const isMachine = (l: Listing) => l.kind === 'agro' && l.category === 'কৃষি যন্ত্র ভাড়া';
const inputCls = 'min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';

/** Stars with partial fill (4.5 → four and a half gold stars). Empty stars stay visible in both themes. */
export function Stars({ value, size = 'text-sm' }: { value: number; size?: string }) {
  const v = Math.max(0, Math.min(5, value || 0));
  return (
    <span className={`relative inline-block whitespace-nowrap align-middle leading-none ${size}`} role="img" aria-label={`৫-এর মধ্যে ${bnNum(v)} তারা`}>
      <span className="text-slate-300 dark:text-slate-600" aria-hidden>★★★★★</span>
      <span className="absolute inset-y-0 left-0 overflow-hidden text-amber-400" style={{ width: `${(v / 5) * 100}%` }} aria-hidden>
        ★★★★★
      </span>
    </span>
  );
}

/** Big, easy-to-read rating: score out of 5, stars, how many people rated, and the 5★…1★ bars. */
export function RatingSummary({ avg, count, dist, compact = false }: { avg: number | null; count: number; dist?: number[]; compact?: boolean }) {
  if (!count)
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3" data-testid="rating-summary">
        <Stars value={0} size="text-2xl" />
        <p className="text-sm font-semibold text-ink-soft">এখনো কেউ রেটিং দেননি</p>
      </div>
    );
  const a = avg ?? 0;
  const tone = a >= 4 ? 'text-emerald-600 dark:text-emerald-400' : a >= 3 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400';
  const word = a >= 4.5 ? 'অসাধারণ' : a >= 4 ? 'খুব ভালো' : a >= 3 ? 'ভালো' : a >= 2 ? 'মোটামুটি' : 'দুর্বল';
  return (
    <div className={`grid items-center gap-4 rounded-2xl bg-surface p-4 ${dist && !compact ? 'sm:grid-cols-[auto_minmax(0,1fr)]' : ''}`} data-testid="rating-summary">
      <div className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-1">
        <p className="leading-none">
          <span className={`text-4xl font-extrabold ${tone}`} data-testid="rating-avg">{bnNum(a.toFixed(1))}</span>
          <span className="text-base font-bold text-ink-soft"> / ৫</span>
        </p>
        <div>
          <Stars value={a} size="text-2xl" />
          <p className="mt-1 text-[13px] font-semibold text-ink-soft">
            <span className={tone}>{word}</span> · <b className="text-ink">{bnNum(count)}</b> জন রেটিং দিয়েছেন
          </p>
        </div>
      </div>
      {dist && !compact && (
        <ul className="space-y-1" aria-label="তারা অনুযায়ী রেটিং">
          {[5, 4, 3, 2, 1].map((n) => {
            const c = dist[n - 1] ?? 0;
            return (
              <li key={n} className="flex items-center gap-2 text-[13px]">
                <span className="w-7 shrink-0 font-bold text-ink">{bnNum(n)}★</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-strong">
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${count ? (c / count) * 100 : 0}%` }} />
                </span>
                <span className="w-8 shrink-0 text-right text-ink-soft">{bnNum(c)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Extra parts of an agro / group-sale listing's sheet: seller rating + badge, machine booking, group-sale progress. */
export default function AgroDetailPanel({ l }: { l: Listing }) {
  const { member } = useMember();
  const [meta, setMeta] = useState<AgroMeta | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    fetch(`/api/agro/meta/${l.id}`, { headers: hdr() })
      .then((r) => (r.ok ? r.json() : null))
      .then(setMeta)
      .catch(() => setMeta(null));
  }, [l.id]);
  useEffect(load, [load]);

  async function call(url: string, body: unknown, okText: string, method = 'POST') {
    setMsg(null);
    const res = await fetch(url, { method, headers: hdr(), body: JSON.stringify(body) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) return setMsg({ ok: false, text: d?.error || 'হয়নি' }), false;
    setMsg({ ok: true, text: okText });
    load();
    return true;
  }

  if (!meta) return <div className="h-20 animate-pulse rounded-2xl bg-overlay" />;
  const loginLink = (
    <Link href={`/signin?returnTo=${encodeURIComponent(l.kind === 'coop' ? '/agro/coop' : '/agro')}`} className="font-bold text-brand underline">
      লগইন করুন
    </Link>
  );

  return (
    <div className="space-y-4" data-testid="agro-panel">
      {isMachine(l) && <Booking l={l} meta={meta} member={!!member} loginLink={loginLink} call={call} />}
      {l.kind === 'coop' && meta.coop && <Coop l={l} meta={meta} member={!!member} loginLink={loginLink} call={call} />}
      {meta.seller && <Seller l={l} meta={meta} member={!!member} call={call} />}
      {msg && <p className={`rounded-xl px-3 py-2 text-sm font-semibold ${msg.ok ? 'bg-emerald-500/12 text-[color:var(--chip-green-tx)]' : 'bg-red-500/10 text-[color:var(--chip-red-tx)]'}`}>{msg.text}</p>}
    </div>
  );
}

type Call = (url: string, body: unknown, okText: string, method?: string) => Promise<boolean>;

function Seller({ l, meta, member, call }: { l: Listing; meta: AgroMeta; member: boolean; call: Call }) {
  const s = meta.seller!;
  const [stars, setStars] = useState(meta.my_rating ?? 0);
  const [comment, setComment] = useState('');
  return (
    <div className="rounded-2xl border border-line bg-overlay/60 p-4" data-testid="agro-seller">
      <p className="text-[13px] font-bold uppercase tracking-wide text-ink-soft">{l.kind === 'coop' ? 'আয়োজক' : 'বিক্রেতা'}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-lg font-bold text-[color:var(--chip-green-tx)]">{(s.name ?? '?').charAt(0)}</span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-base font-bold text-ink">
            {s.name ?? 'সদস্য'}
            {s.verified && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">✓ যাচাইকৃত {l.kind === 'coop' ? 'আয়োজক' : 'বিক্রেতা'}</span>}
          </p>
          {s.count > 0 && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm">
              <Stars value={s.avg ?? 0} size="text-base" />
              <b className="text-ink">{bnNum((s.avg ?? 0).toFixed(1))}</b>
              <span className="text-ink-soft">({bnNum(s.count)})</span>
            </p>
          )}
        </div>
        {!meta.is_owner && <MessageButton listingId={l.id} member={member} />}
      </div>
      <div className="mt-3">
        <RatingSummary avg={s.avg} count={s.count} dist={s.dist} />
      </div>
      {s.recent.some((r) => r.comment) && (
        <ul className="mt-3 space-y-1.5">
          {s.recent.filter((r) => r.comment).slice(0, 3).map((r, i) => (
            <li key={i} className="rounded-xl bg-surface px-3 py-2 text-sm text-ink">
              <span className="flex items-center justify-between gap-2">
                <b className="truncate text-[13px] text-ink">{r.rater ?? 'সদস্য'}</b>
                <Stars value={r.stars} size="text-sm" />
              </span>
              <span className="mt-0.5 block text-ink">“{r.comment}”</span>
              <span className="text-xs text-ink-soft">{timeAgoBn(r.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
      {member && !meta.is_owner && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="text-[13px] font-bold text-ink-soft">{meta.my_rating ? 'আপনার রেটিং বদলান' : 'লেনদেন করেছেন? রেটিং দিন'}</p>
          <div className="mt-1 flex items-center gap-1" role="radiogroup" aria-label="তারা">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setStars(n)} aria-label={`${n} তারা`} className={`text-3xl leading-none ${n <= stars ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}`} data-testid={`rate-${n}`}>
                ★
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} placeholder="ছোট মন্তব্য (ঐচ্ছিক)" className={inputCls} />
            <button
              type="button"
              disabled={!stars}
              onClick={() => call('/api/agro/ratings', { listing_id: l.id, stars, comment }, '⭐ রেটিং দেওয়া হয়েছে')}
              className="shrink-0 rounded-xl bg-amber-500 px-4 text-sm font-bold text-white disabled:opacity-40"
              data-testid="rate-send"
            >
              দিন
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- machine booking ---------- */

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const BN_MONTH = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const STATUS_BN = { requested: 'অপেক্ষায়', accepted: 'নিশ্চিত ✓', declined: 'গ্রহণ হয়নি', cancelled: 'বাতিল' } as const;

function Month({ base, booked, from, to, onPick }: { base: Date; booked: { from: string; to: string }[]; from: string; to: string; onPick: (d: string) => void }) {
  const first = new Date(base.getFullYear(), base.getMonth(), 1);
  const days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 1) % 7; // week starts on Saturday
  const today = ymd(new Date());
  return (
    <div className="min-w-0">
      <p className="mb-1 text-center text-[13px] font-bold text-ink">
        {BN_MONTH[base.getMonth()]} {bnNum(base.getFullYear())}
      </p>
      <div className="grid grid-cols-7 gap-0.5 text-center text-xs text-ink-soft">
        {['শ', 'র', 'সো', 'ম', 'বু', 'বৃ', 'শু'].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: lead }).map((_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: days }).map((_, i) => {
          const d = ymd(new Date(base.getFullYear(), base.getMonth(), i + 1));
          const taken = booked.some((b) => d >= b.from && d <= b.to);
          const past = d < today;
          const picked = from && d >= from && d <= (to || from);
          return (
            <button
              key={d}
              type="button"
              disabled={taken || past}
              onClick={() => onPick(d)}
              className={`aspect-square rounded-md text-[11px] font-semibold transition ${
                taken ? 'bg-red-500/80 text-white' : picked ? 'bg-emerald-600 text-white' : past ? 'text-ink-soft/30' : 'bg-surface text-ink hover:bg-emerald-500/20'
              }`}
              title={taken ? 'বুক করা' : undefined}
            >
              {bnNum(i + 1)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Booking({ l, meta, member, loginLink, call }: { l: Listing; meta: AgroMeta; member: boolean; loginLink: React.ReactNode; call: Call }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const now = new Date();
  const pick = (d: string) => {
    if (!from || (from && to) || d < from) {
      setFrom(d);
      setTo('');
    } else setTo(d);
  };
  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4" data-testid="agro-booking">
      <p className="font-bold text-ink">🗓️ কবে খালি আছে — বুকিং</p>
      <p className="mb-3 text-[13px] text-ink-soft">
        <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-red-500/80 align-middle" /> বুক করা ·{' '}
        <span className="mx-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-600 align-middle" /> আপনার বাছাই — প্রথমে শুরুর দিন, তারপর শেষ দিনে চাপুন
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Month base={now} booked={meta.booked} from={from} to={to} onPick={pick} />
        <Month base={new Date(now.getFullYear(), now.getMonth() + 1, 1)} booked={meta.booked} from={from} to={to} onPick={pick} />
      </div>
      {meta.is_owner ? (
        <p className="mt-3 text-sm text-ink">
          এটা আপনার যন্ত্র — অনুরোধগুলো দেখুন{' '}
          <Link href="/agro/bookings" className="font-bold text-brand underline">
            আমার বুকিং
          </Link>
          -এ।
        </p>
      ) : meta.my_booking && meta.my_booking.status !== 'cancelled' && meta.my_booking.status !== 'declined' ? (
        <p className="mt-3 rounded-xl bg-surface px-3 py-2 text-sm text-ink">
          আপনার অনুরোধ: {meta.my_booking.date_from} → {meta.my_booking.date_to} · <b>{STATUS_BN[meta.my_booking.status]}</b> ·{' '}
          <Link href="/agro/bookings" className="font-bold text-brand underline">
            আমার বুকিং
          </Link>
        </p>
      ) : !member ? (
        <p className="mt-3 text-sm text-ink">বুকিং অনুরোধ পাঠাতে {loginLink}।</p>
      ) : (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-ink">
            বাছাই: <b>{from || '—'}</b> {to && <>→ <b>{to}</b></>}
          </p>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="কী কাজ, কত বিঘা, কোথায় (ফোন নম্বর নয়)" className={inputCls} />
          <button
            type="button"
            disabled={!from}
            onClick={async () => {
              if (await call('/api/agro/bookings', { listing_id: l.id, date_from: from, date_to: to || from, note }, '✅ বুকিং অনুরোধ পাঠানো হয়েছে — মালিক নিশ্চিত করলে জানানো হবে')) {
                setFrom('');
                setTo('');
                setNote('');
              }
            }}
            className="min-h-11 w-full rounded-xl bg-emerald-600 text-sm font-bold text-white disabled:opacity-40"
            data-testid="booking-send"
          >
            বুকিং অনুরোধ পাঠান
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- group sale ---------- */

function Coop({ l, meta, member, loginLink, call }: { l: Listing; meta: AgroMeta; member: boolean; loginLink: React.ReactNode; call: Call }) {
  const c = meta.coop!;
  const target = Number(l.extra?.target) || 0;
  const unit = String(l.extra?.unit ?? '');
  const pct = target ? Math.min(100, Math.round((c.total / target) * 100)) : 0;
  const [qty, setQty] = useState(c.mine ? String(c.mine) : '');
  const closed = !!l.expires_at && +new Date(l.expires_at) < Date.now();
  return (
    <div className="rounded-2xl border border-teal-500/30 bg-teal-500/[0.06] p-4" data-testid="agro-coop">
      <p className="font-bold text-ink">🤝 গ্রুপের অগ্রগতি</p>
      <p className="mt-1 text-2xl font-extrabold text-ink">
        {bnNum(c.total)} {unit}
        {target > 0 && (
          <span className="text-sm font-semibold text-ink-soft">
            {' '}
            / লক্ষ্য {bnNum(target)} {unit}
          </span>
        )}
      </p>
      {target > 0 && (
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-overlay">
          <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="mt-1 text-[13px] text-ink-soft">
        {bnNum(c.members)} জন কৃষক যোগ দিয়েছেন{target > 0 && <> · {bnNum(pct)}% পূর্ণ</>}
      </p>
      {closed ? (
        <p className="mt-3 text-sm font-semibold text-ink-soft">যোগ দেওয়ার সময় শেষ।</p>
      ) : !member ? (
        <p className="mt-3 text-sm text-ink">যোগ দিতে {loginLink}।</p>
      ) : meta.is_owner ? (
        <p className="mt-3 text-sm text-ink">এটা আপনার খোলা গ্রুপ।</p>
      ) : (
        <div className="mt-3 flex gap-2">
          <input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" placeholder={`আপনার পরিমাণ (${unit || 'একক'})`} className={inputCls} data-testid="coop-qty" />
          <button
            type="button"
            disabled={!qty}
            onClick={() => call(`/api/agro/coop/${l.id}`, { quantity: Number(qty) }, c.mine ? '✅ পরিমাণ বদলানো হয়েছে' : '✅ গ্রুপে যোগ দিয়েছেন')}
            className="shrink-0 rounded-xl bg-teal-600 px-4 text-sm font-bold text-white disabled:opacity-40"
            data-testid="coop-join"
          >
            {c.mine ? 'বদলান' : 'যোগ দিন'}
          </button>
          {c.mine != null && (
            <button type="button" onClick={() => call(`/api/agro/coop/${l.id}`, { quantity: 0 }, 'গ্রুপ থেকে সরে এসেছেন').then((ok) => ok && setQty(''))} className="shrink-0 rounded-xl px-3 text-sm font-bold text-red-500">
              বের হন
            </button>
          )}
        </div>
      )}
    </div>
  );
}
