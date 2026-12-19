'use client';

import { ListSkeleton } from '@/components/Skeleton';
import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/components/ConfirmProvider';
import { BTN_CANCEL, BTN_DELETE, BTN_EDIT } from './adminStyles';
import AreaFilter, { NO_AREA, type AreaValue } from './listings/AreaFilter';
import { BAZAR_CATEGORIES, BAZAR_UNITS, type Market, type MarketItem, type PriceReport } from '@/lib/bazar-types';
import { bnNum, timeAgoBn } from '@/lib/time';
import Select from './Select';

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand';
const labelCls = 'mb-1.5 block text-xs font-semibold text-ink-soft';

type View = 'prices' | 'items' | 'markets';
interface AdminData {
  items: MarketItem[];
  markets: Market[];
  reports: PriceReport[];
  needs_sql?: boolean;
}

async function post(body: unknown) {
  const res = await fetch('/api/admin/bazar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || 'কাজটি করা যায়নি');
  return d;
}

/**
 * Admin "বাজারদর": the commodity list, the markets, and the last 7 days of
 * price reports (who sent what — delete a wrong one). The admin can also
 * enter a price directly.
 */
export default function AdminBazar() {
  const ask = useConfirm();
  const [view, setView] = useState<View>('prices');
  const [data, setData] = useState<AdminData | null>(null);
  const [districts, setDistricts] = useState<{ id: number; name_bn: string }[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [item, setItem] = useState<Partial<MarketItem> | null>(null);
  const [market, setMarket] = useState<Partial<Market> | null>(null);
  const [mArea, setMArea] = useState<AreaValue>(NO_AREA);
  const [filterArea, setFilterArea] = useState<AreaValue>(NO_AREA);
  const [price, setPrice] = useState({ item_id: '', market_id: '', price: '' });

  const load = useCallback(async () => {
    const u = new URLSearchParams();
    if (filterArea.union) u.set('union', String(filterArea.union));
    else if (filterArea.upazila) u.set('upazila', String(filterArea.upazila));
    else if (filterArea.district) u.set('district', String(filterArea.district));
    else if (filterArea.division) u.set('division', String(filterArea.division));
    const d = await fetch(`/api/admin/bazar?${u}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    setData(d ?? { items: [], markets: [], reports: [] });
  }, [filterArea]);
  useEffect(() => {
    load();
    fetch('/api/locations/districts')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setDistricts(d))
      .catch(() => {});
  }, [load]);

  async function run(body: unknown, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      await post(body);
      setMsg({ ok: true, text: ok });
      await load();
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'কাজটি করা যায়নি' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const tabs: { id: View; label: string; n: number }[] = [
    { id: 'prices', label: '💹 জানানো দাম (৭ দিন)', n: data?.reports.length ?? 0 },
    { id: 'items', label: '🛒 পণ্য', n: data?.items.length ?? 0 },
    { id: 'markets', label: '📍 বাজার', n: data?.markets.length ?? 0 },
  ];

  return (
    <div className="space-y-4">
      <p className="rounded-2xl border border-line bg-surface p-3.5 text-xs leading-relaxed text-ink-soft">
        🛒 সদস্যরা <b>/bazar</b> পেজ থেকে দাম জানান। গত ২৪ ঘণ্টার দামের মাঝামাঝি (median) দেখানো হয় আর অস্বাভাবিক দাম বাদ পড়ে। আগে অন্তত একটা <b>বাজার</b> যোগ করুন — বাজার ছাড়া কেউ দাম জানাতে পারবে না।
      </p>
      {data?.needs_sql && (
        <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm font-semibold text-ink">
          ⚠️ ডাটাবেসে বাজারদরের টেবিল নেই — Supabase SQL Editor-এ <b>supabase/schema-v26-bazar.sql</b> চালান, তারপর রিফ্রেশ করুন।
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setView(t.id);
              setMsg(null);
              setItem(null);
              setMarket(null);
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${view === t.id ? 'bg-brand text-white' : 'bg-surface text-ink-soft'}`}
          >
            {t.label}
            <span className={`rounded-full px-1.5 text-[10px] ${view === t.id ? 'bg-white/25' : 'bg-overlay'}`}>{bnNum(t.n)}</span>
          </button>
        ))}
        {view === 'items' && !item && (
          <button onClick={() => setItem({ name: '', unit: 'কেজি', category: BAZAR_CATEGORIES[0], sort_order: 100, is_active: true })} className="btn-gradient ml-auto rounded-lg px-3 py-1.5 text-xs font-bold text-white">
            + নতুন পণ্য
          </button>
        )}
        {view === 'markets' && !market && (
          <button onClick={() => {
              setMArea(filterArea);
              setMarket({ name: '', district_id: null, sort_order: 100 });
            }} className="btn-gradient ml-auto rounded-lg px-3 py-1.5 text-xs font-bold text-white">
            + নতুন বাজার
          </button>
        )}
      </div>
      {msg && <p className={`text-sm font-semibold ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}

      {data === null ? (
        <ListSkeleton rows={4} />
      ) : view === 'prices' ? (
        <>
          {/* admin price entry */}
          <div className="grid gap-2 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem_auto] sm:items-end">
            <label className="block">
              <span className={labelCls}>পণ্য</span>
              <Select className={inputCls} value={price.item_id} onChange={(e) => setPrice({ ...price, item_id: e.target.value })}>
                <option value="">— বেছে নিন —</option>
                {data.items.filter((i) => i.is_active).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} (প্রতি {i.unit})
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className={labelCls}>বাজার</span>
              <Select className={inputCls} value={price.market_id} onChange={(e) => setPrice({ ...price, market_id: e.target.value })}>
                <option value="">— বেছে নিন —</option>
                {data.markets.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className={labelCls}>দাম (৳)</span>
              <input className={inputCls} type="number" min={0} value={price.price} onChange={(e) => setPrice({ ...price, price: e.target.value })} />
            </label>
            <button
              disabled={busy}
              onClick={async () => {
                if (await run({ action: 'price', data: price }, 'দাম যোগ হয়েছে')) setPrice({ ...price, price: '' });
              }}
              className="btn-gradient min-h-11 rounded-xl px-5 text-sm font-bold text-white disabled:opacity-50"
            >
              দাম দিন
            </button>
          </div>
          {data.reports.length === 0 ? (
            <Empty text="গত ৭ দিনে কেউ দাম জানায়নি।" />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              {data.reports.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-2.5 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {r.item_name} · {r.market_name}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {r.by_admin ? 'অ্যাডমিন' : r.member_name ? `সদস্য: ${r.member_name}` : 'নমুনা / অজানা'} · {timeAgoBn(r.created_at)}
                    </p>
                  </div>
                  <p className="shrink-0 font-bold text-ink">৳{bnNum(r.price)}</p>
                  <button
                    onClick={async () => {
                      if (await ask({ message: 'এই দামটি মুছে যাবে।' })) run({ action: 'delete', kind: 'price', id: r.id }, 'মুছে ফেলা হয়েছে');
                    }}
                    className={BTN_DELETE}
                  >
                    মুছুন
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : view === 'items' ? (
        <>
          {item && (
            <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>পণ্যের নাম *</span>
                <input className={inputCls} value={item.name ?? ''} onChange={(e) => setItem({ ...item, name: e.target.value })} maxLength={80} placeholder="যেমন: পেঁয়াজ (দেশি)" />
              </label>
              <label className="block">
                <span className={labelCls}>একক</span>
                <input className={inputCls} list="jk-units" value={item.unit ?? ''} onChange={(e) => setItem({ ...item, unit: e.target.value })} maxLength={20} />
                <datalist id="jk-units">
                  {BAZAR_UNITS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </label>
              <label className="block">
                <span className={labelCls}>ধরন</span>
                <Select className={inputCls} value={item.category ?? ''} onChange={(e) => setItem({ ...item, category: e.target.value })}>
                  {BAZAR_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className={labelCls}>ক্রম (ছোট সংখ্যা আগে)</span>
                <input className={inputCls} type="number" value={item.sort_order ?? 100} onChange={(e) => setItem({ ...item, sort_order: Number(e.target.value) })} />
              </label>
              <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
                <input type="checkbox" checked={item.is_active !== false} onChange={(e) => setItem({ ...item, is_active: e.target.checked })} />
                পেজে দেখাবে
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <button
                  disabled={busy}
                  onClick={async () => {
                    const { id, ...rest } = item;
                    if (await run({ action: 'item', id: id ?? null, data: rest }, id ? 'সংরক্ষণ হয়েছে' : 'যোগ হয়েছে')) setItem(null);
                  }}
                  className="btn-gradient min-h-11 flex-1 rounded-xl text-sm font-bold text-white disabled:opacity-50"
                >
                  সংরক্ষণ করুন
                </button>
                <button onClick={() => setItem(null)} className={`${BTN_CANCEL} min-h-11 rounded-xl px-5 text-sm`}>
                  বাতিল
                </button>
              </div>
            </div>
          )}
          {data.items.length === 0 ? (
            <Empty text="কোনো পণ্য নেই।" />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              {data.items.map((i) => (
                <div key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {i.name} {!i.is_active && <span className="text-xs font-normal text-amber-300">(লুকানো)</span>}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {i.category} · প্রতি {i.unit}
                    </p>
                  </div>
                  <button onClick={() => setItem(i)} className={BTN_EDIT}>
                    এডিট
                  </button>
                  <button
                    onClick={async () => {
                      if (await ask({ message: `“${i.name}” আর এর সব দাম মুছে যাবে। শুধু লুকাতে চাইলে এডিট করে “পেজে দেখাবে” বন্ধ করুন।` })) run({ action: 'delete', kind: 'item', id: i.id }, 'মুছে ফেলা হয়েছে');
                    }}
                    className={BTN_DELETE}
                  >
                    মুছুন
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {market && (
            <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>বাজারের নাম *</span>
                <input className={inputCls} value={market.name ?? ''} onChange={(e) => setMarket({ ...market, name: e.target.value })} maxLength={100} placeholder="যেমন: … কাঁচাবাজার" />
              </label>
              <div className="sm:col-span-2">
                <span className={labelCls}>বাজারটা কোথায় (বিভাগ → জেলা → উপজেলা → ইউনিয়ন)</span>
                <AreaFilter value={mArea} onChange={setMArea} depth="union" allLabel="বাছুন —" compact testId="market-area" />
              </div>
              <label className="block">
                <span className={labelCls}>ক্রম</span>
                <input className={inputCls} type="number" value={market.sort_order ?? 100} onChange={(e) => setMarket({ ...market, sort_order: Number(e.target.value) })} />
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <button
                  disabled={busy}
                  onClick={async () => {
                    const { id, ...rest } = market;
                    delete (rest as Partial<Market>).district_name;
                    delete (rest as Partial<Market>).area_label;
                    const body = { ...rest, division_id: mArea.division, district_id: mArea.district, upazila_id: mArea.upazila, union_id: mArea.union };
                    if (!mArea.district) return setMsg({ ok: false, text: 'এলাকা বাছুন (অন্তত জেলা)' });
                    if (await run({ action: 'market', id: id ?? null, data: body }, id ? 'সংরক্ষণ হয়েছে' : 'যোগ হয়েছে')) setMarket(null);
                  }}
                  className="btn-gradient min-h-11 flex-1 rounded-xl text-sm font-bold text-white disabled:opacity-50"
                >
                  সংরক্ষণ করুন
                </button>
                <button onClick={() => setMarket(null)} className={`${BTN_CANCEL} min-h-11 rounded-xl px-5 text-sm`}>
                  বাতিল
                </button>
              </div>
            </div>
          )}
          <div className="rounded-2xl border border-line bg-surface p-3">
            <p className="mb-2 text-xs font-bold text-ink-soft">কোন এলাকার বাজার দেখবেন (সর্বোচ্চ ৩০০টা একসাথে)</p>
            <AreaFilter value={filterArea} onChange={setFilterArea} depth="union" compact testId="market-filter" />
          </div>
          {data.markets.length === 0 ? (
            <Empty text="কোনো বাজার নেই — “+ নতুন বাজার” চাপুন।" />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              {data.markets.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">📍 {m.name}</p>
                    {(m.area_label || m.district_name) && <p className="text-xs text-ink-soft">📍 {m.area_label || m.district_name}</p>}
                  </div>
                  <button
                    onClick={() => {
                      setMarket(m);
                      setMArea({ division: m.division_id ?? null, district: m.district_id ?? null, upazila: m.upazila_id ?? null, union: m.union_id ?? null });
                    }}
                    className={BTN_EDIT}
                  >
                    এডিট
                  </button>
                  <button
                    onClick={async () => {
                      if (await ask({ message: `“${m.name}” আর এই বাজারের সব দাম মুছে যাবে।` })) run({ action: 'delete', kind: 'market', id: m.id }, 'মুছে ফেলা হয়েছে');
                    }}
                    className={BTN_DELETE}
                  >
                    মুছুন
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-soft">{text}</p>;
}
