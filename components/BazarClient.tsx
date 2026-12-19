'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import { IconAlert, IconCheck, IconClock, IconX } from '@/components/icons';
import { getStoredToken, useMember } from '@/lib/member';
import { bnNum, timeAgoBn } from '@/lib/time';
import { BAZAR_CATEGORIES, type BazarData, type MarketItem, type PriceSummary } from '@/lib/bazar-types';
import Select from './Select';
import AreaFilter, { NO_AREA, type AreaValue } from './listings/AreaFilter';
import { useAreaDefault } from './listings/useAreaDefault';

const taka = (n: number | null) => (n == null ? '—' : `৳${bnNum(Math.round(n))}`);

/** ▲ / ▼ / = against yesterday's median. */
export function Trend({ s }: { s?: PriceSummary }) {
  if (!s || s.today == null || s.yesterday == null) return null;
  const d = s.today - s.yesterday;
  if (Math.abs(d) < 0.5) return <span className="text-xs font-bold text-ink-soft">= গতকালের মতো</span>;
  const up = d > 0;
  return (
    <span className={`whitespace-nowrap text-xs font-bold ${up ? 'text-red-600' : 'text-emerald-600'}`}>
      {up ? '▲' : '▼'} ৳{bnNum(Math.round(Math.abs(d)))}
    </span>
  );
}

/**
 * আজকের বাজারদর — everyday prices by local market. Today's price is the
 * median of the last 24 hours' reports from members; ▲▼ compares with
 * yesterday. Logged-in members can report what they paid.
 */
export default function BazarClient() {
  const { member } = useMember();
  const [data, setData] = useState<BazarData | null>(null);
  const [market, setMarket] = useState<number | 'all'>('all');
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [report, setReport] = useState<MarketItem | null | 'pick'>(null);
  const [areaName, setAreaName] = useState('');
  // the member's own area by default (like the roads list); the visitor's choice is remembered
  const ad = useAreaDefault('jk_area_bazar');
  const { area, ready } = ad;

  const url = useCallback(
    (fresh = false) => {
      const u = new URLSearchParams();
      if (area.union) u.set('union', String(area.union));
      else if (area.upazila) u.set('upazila', String(area.upazila));
      else if (area.district) u.set('district', String(area.district));
      else if (area.division) u.set('division', String(area.division));
      if (market !== 'all') u.set('market', String(market));
      if (fresh) u.set('fresh', String(Date.now()));
      return `/api/bazar?${u}`;
    },
    [area, market]
  );

  // the CDN copy is fine for browsing; right after sending a price, read past it so the new price shows
  const load = useCallback(
    (fresh = false) => {
      fetch(url(fresh))
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setData(d ?? { items: [], markets: [], summaries: [] }))
        .catch(() => setData({ items: [], markets: [], summaries: [] }));
    },
    [url]
  );
  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  function pickArea(a: AreaValue) {
    ad.setArea(a);
    setMarket('all');
  }
  function pickMarket(v: number | 'all') {
    setMarket(v);
  }
  const areaActive = !!(area.division || area.district || area.upazila || area.union);

  const sumOf = useMemo(() => {
    const m = new Map<string, PriceSummary>();
    for (const s of data?.summaries ?? []) m.set(`${s.item_id}:${s.market_id ?? 'all'}`, s);
    return (itemId: number) => m.get(`${itemId}:${market}`);
  }, [data, market]);

  const cats = useMemo(() => BAZAR_CATEGORIES.filter((c) => (data?.items ?? []).some((i) => i.category === c)), [data]);
  const query = q.trim().toLowerCase();
  const items = (data?.items ?? []).filter((i) => (cat === 'all' || i.category === cat) && (!query || i.name.toLowerCase().includes(query)));
  const grouped = cats
    .filter((c) => cat === 'all' || c === cat)
    .map((c) => ({ c, rows: items.filter((i) => i.category === c) }))
    .filter((g) => g.rows.length);
  const lastUpdate = (data?.summaries ?? []).filter((s) => s.market_id === (market === 'all' ? null : market)).reduce<string | null>((a, s) => (s.last_at && (!a || s.last_at > a) ? s.last_at : a), null);
  const marketName = market === 'all' ? (areaName ? `${areaName}-এর সব বাজার` : 'সারা দেশ') : data?.markets.find((m) => m.id === market)?.name ?? '';

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          as="h1"
          gradient
          icon={<span className="text-2xl" aria-hidden>🛒</span>}
          tileClassName="bg-emerald-500/15 text-emerald-300"
          title="আজকের বাজারদর"
          subtitle="চাল, ডাল, তেল, পেঁয়াজ, ডিম, মাছ-মাংসের দাম — এলাকার মানুষের জানানো, বাজার অনুযায়ী।"
          action={
            member ? (
              <button onClick={() => setReport('pick')} className="btn-gradient inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-bold text-white">
                + দাম জানান
              </button>
            ) : member === null ? (
              <Link href="/register?returnTo=/bazar" className="inline-flex min-h-11 items-center rounded-xl border border-line-strong px-5 text-sm font-semibold text-ink transition hover:bg-overlay">
                দাম জানাতে লগইন করুন
              </Link>
            ) : null
          }
        />

        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-amber-500/10 p-3.5 ring-1 ring-amber-500/25">
          <IconAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <p className="text-sm leading-relaxed text-ink">
            দাম সদস্যদের জানানো — গত ২৪ ঘণ্টার জানানো দামের <b>মাঝামাঝি</b> দেখানো হয়, তাই একজনের ভুলে দাম বদলায় না। দোকান ও মান অনুযায়ী কিছু কম-বেশি হতে পারে।
          </p>
        </div>

        {/* area: বিভাগ → জেলা → উপজেলা → ইউনিয়ন */}
        <div className="mt-5 space-y-2 rounded-3xl border border-line bg-surface/70 p-3 sm:p-4">
          <p className="text-xs font-bold text-ink-soft">📍 কোন এলাকার বাজারদর?</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <AreaFilter value={area} onChange={pickArea} depth="union" testId="bazar-area" onLabel={setAreaName} />
            {areaActive && (
              <button onClick={() => pickArea(NO_AREA)} className="min-h-10 self-start rounded-xl px-3 text-sm font-bold text-brand underline underline-offset-2">
                ✕ সারা দেশ
              </button>
            )}
            {ad.changed && (
              <button onClick={() => (ad.reset(), setMarket('all'))} className="min-h-10 self-start rounded-xl px-3 text-sm font-bold text-emerald-500 underline underline-offset-2" data-testid="area-reset">
                📍 আমার এলাকা
              </button>
            )}
          </div>
          {areaActive && data && data.markets.length === 0 && !data.needs_sql && <p className="text-xs text-ink-soft">এই এলাকায় এখনো কোনো বাজার যোগ হয়নি — নিচে এলাকার সব দাম একসাথে দেখাচ্ছে।</p>}
        </div>

        {/* market picker */}
        {data && data.markets.length > 0 && areaActive && (
          <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="বাজার">
            {[{ id: 'all' as const, name: areaName ? `${areaName}-এর সব বাজার` : 'সব বাজার' }, ...data.markets].map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={market === m.id}
                onClick={() => pickMarket(m.id)}
                className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-bold transition ${
                  market === m.id ? 'border-transparent btn-gradient text-white' : 'border-line bg-surface text-ink-soft hover:text-ink'
                }`}
              >
                📍 {m.name}
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="পণ্য খুঁজুন… (যেমন: পেঁয়াজ)"
            className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-4 text-[15px] text-ink outline-none focus:border-brand"
            aria-label="পণ্য খুঁজুন"
          />
          {lastUpdate && (
            <p className="flex shrink-0 items-center gap-1.5 text-xs text-ink-soft">
              <IconClock className="h-3.5 w-3.5" /> সর্বশেষ আপডেট: {timeAgoBn(lastUpdate)}
            </p>
          )}
        </div>
        {cats.length > 1 && (
          <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
            {['all', ...cats].map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${cat === c ? 'bg-brand text-white' : 'bg-overlay text-ink-soft hover:text-ink'}`}
              >
                {c === 'all' ? 'সব পণ্য' : c}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5" data-testid="bazar-list">
          {data === null ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-3xl bg-overlay" />
              ))}
            </div>
          ) : data.needs_sql || data.items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line p-8 text-center">
              <p className="text-3xl" aria-hidden>🛒</p>
              <p className="mt-2 font-bold text-ink">শীঘ্রই আসছে</p>
              <p className="mt-1 text-sm text-ink-soft">বাজারদর চালু করা হচ্ছে — কিছুদিন পর আবার দেখুন।</p>
            </div>
          ) : grouped.length === 0 ? (
            <p className="rounded-3xl border border-line bg-surface p-6 text-center text-sm text-ink-soft">কিছু পাওয়া যায়নি।</p>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
              {grouped.map((g) => (
                <section key={g.c} className="min-w-0 overflow-hidden rounded-3xl border border-line bg-surface">
                  <h2 className="border-b border-line bg-overlay px-4 py-2.5 text-sm font-bold text-ink">{g.c}</h2>
                  <ul>
                    {g.rows.map((it) => {
                      const s = sumOf(it.id);
                      const price = s?.today ?? null;
                      return (
                        <li key={it.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-ink">{it.name}</p>
                            <p className="text-xs text-ink-soft">
                              প্রতি {it.unit}
                              {s && s.count > 0 && ` · ${bnNum(s.count)} জনের তথ্য`}
                              {price == null && s?.last_known != null && s.last_known_at && ` · শেষ দাম ${timeAgoBn(s.last_known_at)}`}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            {price != null ? (
                              <>
                                <p className="text-lg font-bold leading-tight text-ink">{taka(price)}</p>
                                {s && s.min != null && s.max != null && s.max - s.min >= 1 ? (
                                  <p className="text-[11px] text-ink-soft">
                                    {taka(s.min)}–{taka(s.max)}
                                  </p>
                                ) : null}
                                <Trend s={s} />
                              </>
                            ) : s?.last_known != null ? (
                              <p className="text-base font-bold text-ink-soft">{taka(s.last_known)}</p>
                            ) : (
                              <p className="text-xs text-ink-soft">আজ কেউ জানায়নি</p>
                            )}
                          </div>
                          {member && (
                            <button
                              onClick={() => setReport(it)}
                              aria-label={`${it.name}-এর দাম জানান`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-overlay text-lg font-bold text-ink transition hover:bg-overlay-strong"
                            >
                              +
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
        {data && !data.needs_sql && data.items.length > 0 && (
          <p className="mt-6 text-center text-xs text-ink-soft">
            {marketName} · দাম টাকায় · {data.is_demo ? 'নমুনা তথ্য' : 'সদস্যদের জানানো তথ্য'}
          </p>
        )}
      </main>
      {report && data && (
        <ReportPrice
          data={data}
          item={report === 'pick' ? null : report}
          market={market === 'all' ? null : market}
          area={area}
          onClose={() => setReport(null)}
          onDone={() => load(true)}
        />
      )}
      <BottomNav />
    </>
  );
}

function ReportPrice({
  data,
  item,
  market,
  area,
  onClose,
  onDone,
}: {
  data: BazarData;
  item: MarketItem | null;
  market: number | null;
  area: AreaValue;
  onClose: () => void;
  onDone: () => void;
}) {
  const [itemId, setItemId] = useState<number | ''>(item?.id ?? '');
  const [marketId, setMarketId] = useState<number | ''>(market ?? data.markets[0]?.id ?? '');
  // pick where the price was seen: area → market (the markets of that area are fetched on demand)
  const [rArea, setRArea] = useState<AreaValue>(area);
  const [markets, setMarkets] = useState(data.markets);
  useEffect(() => {
    const u = new URLSearchParams();
    if (rArea.union) u.set('union', String(rArea.union));
    else if (rArea.upazila) u.set('upazila', String(rArea.upazila));
    else if (rArea.district) u.set('district', String(rArea.district));
    else if (rArea.division) u.set('division', String(rArea.division));
    else return setMarkets([]);
    fetch(`/api/bazar/markets?${u}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((m) => {
        setMarkets(Array.isArray(m) ? m : []);
        setMarketId((cur) => (Array.isArray(m) && m.some((x: { id: number }) => x.id === cur) ? cur : m?.[0]?.id ?? ''));
      })
      .catch(() => setMarkets([]));
  }, [rArea]);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const it = data.items.find((x) => x.id === itemId);

  async function send() {
    setErr('');
    if (!itemId) return setErr('পণ্য বেছে নিন');
    if (!marketId) return setErr('বাজার বেছে নিন');
    const p = Number(price.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))));
    if (!p || p <= 0) return setErr('দাম লিখুন');
    setBusy(true);
    try {
      const t = getStoredToken();
      const res = await fetch('/api/bazar/prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) },
        body: JSON.stringify({ item_id: itemId, market_id: marketId, price: p }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'পাঠানো যায়নি');
      setDone(true);
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'পাঠানো যায়নি');
    } finally {
      setBusy(false);
    }
  }

  const sel = 'w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] text-ink outline-none focus:border-brand';
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="দাম জানান" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl border border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-bold text-ink">আজকের দাম জানান</p>
            <p className="text-xs text-ink-soft">আজ আপনি যে দামে কিনেছেন বা বাজারে দেখেছেন</p>
          </div>
          <button onClick={onClose} aria-label="বন্ধ করুন" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-overlay text-ink">
            <IconX className="h-4 w-4" />
          </button>
        </div>
        {done ? (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white">
              <IconCheck className="h-6 w-6" />
            </span>
            <p className="mt-3 font-bold text-ink">ধন্যবাদ! দাম যোগ হয়েছে।</p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                onClick={() => {
                  setDone(false);
                  setPrice('');
                  setItemId('');
                }}
                className="min-h-11 rounded-xl border border-line px-5 text-sm font-bold text-ink"
              >
                আরেকটা জানান
              </button>
              <button onClick={onClose} className="min-h-11 rounded-xl bg-overlay px-5 text-sm font-bold text-ink">
                ঠিক আছে
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            <Select className={sel} value={itemId} onChange={(e) => setItemId(e.target.value ? Number(e.target.value) : '')} aria-label="পণ্য">
              <option value="">— পণ্য বেছে নিন —</option>
              {BAZAR_CATEGORIES.map((c) => {
                const rows = data.items.filter((i) => i.category === c);
                return rows.length ? (
                  <optgroup key={c} label={c}>
                    {rows.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} (প্রতি {i.unit})
                      </option>
                    ))}
                  </optgroup>
                ) : null;
              })}
            </Select>
            <div>
              <p className="mb-1.5 text-xs font-bold text-ink-soft">কোথাকার বাজার?</p>
              <AreaFilter value={rArea} onChange={setRArea} depth="union" allLabel="বাছুন —" compact />
            </div>
            <Select className={sel} value={marketId} onChange={(e) => setMarketId(e.target.value ? Number(e.target.value) : '')} aria-label="বাজার" disabled={markets.length === 0}>
              <option value="">{markets.length ? '— বাজার বেছে নিন —' : rArea.division || rArea.district ? 'এই এলাকায় কোনো বাজার নেই' : '— আগে এলাকা বাছুন —'}</option>
              {markets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.area_label ? `, ${m.area_label}` : m.district_name ? `, ${m.district_name}` : ''}
                </option>
              ))}
            </Select>
            <div className="flex items-center overflow-hidden rounded-2xl border border-line bg-surface focus-within:border-brand">
              <span className="pl-4 text-lg font-bold text-ink-soft">৳</span>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                inputMode="decimal"
                placeholder="দাম"
                className="min-w-0 flex-1 bg-transparent px-2 py-3 text-lg font-bold text-ink outline-none"
                aria-label="দাম (টাকা)"
              />
              {it && <span className="pr-4 text-sm text-ink-soft">প্রতি {it.unit}</span>}
            </div>
            {err && <p className="text-sm font-semibold text-red-500">{err}</p>}
            <button onClick={send} disabled={busy} className="btn-gradient min-h-12 w-full rounded-2xl text-sm font-bold text-white disabled:opacity-50">
              {busy ? 'পাঠানো হচ্ছে…' : 'পাঠান'}
            </button>
            <p className="text-center text-[11px] text-ink-soft">একই পণ্যের দাম ৩ ঘণ্টার মধ্যে আবার দিলে আগেরটা বদলে যাবে।</p>
          </div>
        )}
      </div>
    </div>
  );
}
