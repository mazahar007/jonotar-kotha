'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getStoredToken } from '@/lib/member';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { MyAgroHub } from '@/lib/agro-types';
import { RatingSummary, Stars } from './AgroDetailPanel';

const STATUS: Record<string, { text: string; tone: string }> = {
  approved: { text: 'প্রকাশিত', tone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  pending: { text: 'অনুমোদনের অপেক্ষায়', tone: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
  rejected: { text: 'বাতিল', tone: 'bg-red-500/15 text-red-600 dark:text-red-400' },
  expired: { text: 'মেয়াদ শেষ', tone: 'bg-overlay-strong text-ink-soft' },
  hidden: { text: 'লুকানো', tone: 'bg-overlay-strong text-ink-soft' },
};
const st = (s: string) => STATUS[s] ?? { text: s, tone: 'bg-overlay-strong text-ink-soft' };

type Sub = 'ads' | 'ratings' | 'questions';

/** Dashboard → এগ্রো বিজনেস হাব: my agro ads, the ratings I got (and who gave them), my questions, bookings. */
export default function MyAgroHubPanel() {
  const [d, setD] = useState<MyAgroHub | null>(null);
  const [error, setError] = useState('');
  const [sub, setSub] = useState<Sub>('ads');

  useEffect(() => {
    const t = getStoredToken();
    fetch('/api/agro/mine', { cache: 'no-store', headers: t ? { 'x-member-token': t } : undefined })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
      .then(({ ok, d }) => (ok && !d.error ? setD(d) : setError(d?.error || 'তথ্য আনা যায়নি')))
      .catch(() => setError('তথ্য আনা যায়নি'));
  }, []);

  if (error) return <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-500">{error}</p>;
  if (!d)
    return (
      <div className="space-y-3">
        <div className="h-28 animate-pulse rounded-2xl bg-overlay" />
        <div className="h-40 animate-pulse rounded-2xl bg-overlay" />
      </div>
    );

  const live = d.ads.filter((a) => a.status === 'approved').length;
  const tabs: { k: Sub; label: string; n: number }[] = [
    { k: 'ads', label: 'আমার বিজ্ঞাপন', n: d.ads.length },
    { k: 'ratings', label: 'পাওয়া রেটিং', n: d.stats.count },
    { k: 'questions', label: 'আমার প্রশ্ন', n: d.questions.length },
  ];

  return (
    <div className="space-y-4" data-testid="my-agro">
      {/* summary */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'মোট বিজ্ঞাপন', v: d.ads.length, sub: `${bnNum(live)}টি প্রকাশিত` },
          { label: 'গড় রেটিং', v: d.stats.count ? (d.stats.avg ?? 0).toFixed(1) : '—', sub: `${bnNum(d.stats.count)} জন দিয়েছেন` },
          { label: 'আমার প্রশ্ন', v: d.questions.length, sub: `${bnNum(d.questions.reduce((s, q) => s + q.answers, 0))}টি উত্তর` },
          { label: 'যন্ত্র ভাড়া অনুরোধ', v: d.bookings.received, sub: d.bookings.pending ? `${bnNum(d.bookings.pending)}টি অপেক্ষায়` : `পাঠানো ${bnNum(d.bookings.sent)}` },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl border border-line bg-overlay/50 p-3">
            <p className="text-[11px] font-semibold text-ink-soft">{c.label}</p>
            <p className="mt-0.5 text-2xl font-extrabold text-ink">{typeof c.v === 'number' ? bnNum(c.v) : bnNum(c.v)}</p>
            <p className="text-[11px] text-ink-soft">{c.sub}</p>
          </div>
        ))}
      </div>
      {d.stats.verified && <p className="rounded-xl bg-emerald-600/10 px-3 py-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">✓ আপনি যাচাইকৃত বিক্রেতা — আপনার বিজ্ঞাপনে ব্যাজ দেখায়</p>}

      <div className="flex flex-wrap gap-2">
        <Link href="/agro" className="inline-flex min-h-10 items-center rounded-xl btn-gradient px-4 text-sm font-bold text-white">
          + নতুন বিজ্ঞাপন দিন
        </Link>
        <Link href="/agro/bookings" className="inline-flex min-h-10 items-center rounded-xl border border-line px-4 text-sm font-bold text-ink hover:bg-overlay">
          🚜 যন্ত্র ভাড়ার অনুরোধ
        </Link>
        <Link href="/agro/qa" className="inline-flex min-h-10 items-center rounded-xl border border-line px-4 text-sm font-bold text-ink hover:bg-overlay">
          ❓ কৃষি প্রশ্নোত্তর
        </Link>
      </div>

      <div className="flex gap-1.5 overflow-x-auto border-b border-line pb-2" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.k}
            type="button"
            role="tab"
            aria-selected={sub === t.k}
            onClick={() => setSub(t.k)}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${sub === t.k ? 'bg-brand/15 text-brand' : 'text-ink-soft hover:bg-overlay'}`}
          >
            {t.label} ({bnNum(t.n)})
          </button>
        ))}
      </div>

      {sub === 'ads' &&
        (d.ads.length === 0 ? (
          <Empty text="এখনো কোনো কৃষি বিজ্ঞাপন দেননি।" href="/agro" cta="এগ্রো হাবে বিজ্ঞাপন দিন" />
        ) : (
          <ul className="space-y-2">
            {d.ads.map((a) => (
              <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3" data-testid="my-agro-ad">
                {a.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-2xl">{a.kind === 'coop' ? '🤝' : '🌾'}</span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink">{a.title}</p>
                  <p className="truncate text-xs text-ink-soft">
                    {a.kind === 'coop' ? 'যৌথ বিক্রি' : a.category} · {a.area_label} · {timeAgoBn(a.created_at)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${st(a.status).tone}`}>{st(a.status).text}</span>
              </li>
            ))}
          </ul>
        ))}

      {sub === 'ratings' && (
        <div className="space-y-3">
          <RatingSummary avg={d.stats.avg} count={d.stats.count} dist={d.stats.dist} />
          {d.ratings.length === 0 ? (
            <Empty text="এখনো কেউ রেটিং দেননি। লেনদেনের পর ক্রেতাকে রেটিং দিতে বলুন।" />
          ) : (
            <ul className="space-y-2">
              {d.ratings.map((r) => (
                <li key={r.id} className="rounded-2xl border border-line bg-surface p-3" data-testid="my-agro-rating">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-sm">
                      <b className="text-ink">{r.rater ?? 'সদস্য'}</b> <span className="text-ink-soft">রেটিং দিয়েছেন</span>
                    </p>
                    <Stars value={r.stars} size="text-base" />
                  </div>
                  {r.comment && <p className="mt-1 text-sm text-ink">“{r.comment}”</p>}
                  <p className="mt-1 truncate text-[11px] text-ink-soft">
                    {r.listing_title ? `📌 ${r.listing_title} · ` : ''}
                    {timeAgoBn(r.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {sub === 'questions' &&
        (d.questions.length === 0 ? (
          <Empty text="কৃষি নিয়ে কোনো প্রশ্ন করেননি।" href="/agro/qa" cta="প্রশ্ন করুন" />
        ) : (
          <ul className="space-y-2">
            {d.questions.map((q) => (
              <li key={q.id}>
                <Link href={`/agro/qa?q=${q.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 hover:bg-overlay">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-ink">{q.title}</p>
                    <p className="text-xs text-ink-soft">
                      {bnNum(q.answers)}টি উত্তর{q.expert_answered ? ' · ✓ বিশেষজ্ঞ উত্তর দিয়েছেন' : ''} · {timeAgoBn(q.created_at)}
                    </p>
                  </div>
                  {q.status !== 'approved' && <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${st(q.status).tone}`}>{st(q.status).text}</span>}
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

function Empty({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-ink-soft">
      {text}
      {href && cta && (
        <Link href={href} className="mt-2 block font-bold text-brand underline">
          {cta}
        </Link>
      )}
    </div>
  );
}
