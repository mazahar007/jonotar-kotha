'use client';

import { useEffect, useState } from 'react';
import { ReportCropPrice } from './listings/CropPriceBoard';
import { bnNum, timeAgoBn } from '@/lib/time';
import { CROP_CATEGORIES, CROP_UNITS, type Crop, type CropReport } from '@/lib/crop-prices-types';

const inputCls = 'min-h-10 rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand';

/** Admin → এগ্রো বিজনেস হাব: the crop list (add, rename, unit, order, show/hide) and the latest price reports. */
export default function AdminCropPrices({ bare = false }: { bare?: boolean }) {
  const [open, setOpen] = useState(bare);
  const [crops, setCrops] = useState<Crop[] | null>(null);
  const [reports, setReports] = useState<CropReport[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [nw, setNw] = useState({ name: '', unit: 'মণ', category: 'সবজি' });
  const [msg, setMsg] = useState('');
  const [adding, setAdding] = useState(false);

  async function loadAll() {
    const [c, r] = await Promise.all([
      fetch('/api/admin/crops').then((x) => x.json()).catch(() => []),
      fetch('/api/admin/crop-prices').then((x) => x.json()).catch(() => ({ rows: [] })),
    ]);
    if (c?.error) setMsg(c.error);
    setCrops(Array.isArray(c) ? c : []);
    setReports(r?.rows ?? []);
    setNext(r?.next ?? null);
  }
  useEffect(() => {
    if (open && crops === null) loadAll();
  }, [open, crops]);

  async function save(patch: Partial<Crop>) {
    setMsg('');
    const res = await fetch('/api/admin/crops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(d.error || 'সংরক্ষণ হয়নি'), null;
    setCrops((cur) => {
      const list = cur ?? [];
      return list.some((c) => c.id === d.id) ? list.map((c) => (c.id === d.id ? d : c)) : [...list, d];
    });
    return d as Crop;
  }
  async function more() {
    if (!next) return;
    const r = await fetch(`/api/admin/crop-prices?cursor=${next}`).then((x) => x.json()).catch(() => null);
    setReports((cur) => [...(cur ?? []), ...(r?.rows ?? [])]);
    setNext(r?.next ?? null);
  }
  async function del(id: number) {
    if (!confirm('এই দামটা মুছবেন?')) return;
    const res = await fetch(`/api/admin/crop-prices/${id}`, { method: 'DELETE' });
    if (res.ok) setReports((cur) => (cur ?? []).filter((r) => r.id !== id));
  }
  const name = (id: number) => crops?.find((c) => c.id === id);

  return (
    <section className="rounded-2xl border-2 border-emerald-500/30 bg-surface" data-testid="admin-crop-prices">
      {!bare && <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-lg" aria-hidden>
          🌾
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-ink">ইউনিয়নভিত্তিক ফসলের দাম</span>
          <span className="block text-xs text-ink-soft">ফসলের তালিকা আর সদস্যদের জানানো দাম — ভুল/স্প্যাম দাম মুছে দিন</span>
        </span>
        <span className="text-sm text-ink-soft" aria-hidden>
          {open ? '▴' : '▾'}
        </span>
      </button>}
      {open && (
        <div className={`space-y-5 p-4 ${bare ? '' : 'border-t border-line'}`}>
          {msg && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-600">{msg}</p>}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="font-bold text-ink">ফসলের তালিকা</h4>
              <button onClick={() => setAdding(true)} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
                ＋ এডমিন হিসেবে দাম দিন
              </button>
            </div>
            {crops === null ? (
              <div className="h-24 animate-pulse rounded-2xl bg-overlay" />
            ) : (
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {crops.map((c) => (
                  <li key={c.id} className={`flex flex-wrap items-center gap-2 p-2.5 ${c.is_active ? '' : 'opacity-50'}`}>
                    <input defaultValue={c.name} onBlur={(e) => e.target.value.trim() !== c.name && save({ id: c.id, name: e.target.value })} className={`${inputCls} min-w-0 flex-1`} aria-label="নাম" />
                    <select value={c.unit} onChange={(e) => save({ id: c.id, unit: e.target.value })} className={inputCls} aria-label="একক">
                      {[...new Set([c.unit, ...CROP_UNITS])].map((u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                    <select value={c.category} onChange={(e) => save({ id: c.id, category: e.target.value })} className={inputCls} aria-label="ধরন">
                      {[...new Set([c.category, ...CROP_CATEGORIES])].map((u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                    <input type="number" defaultValue={c.sort_order} onBlur={(e) => Number(e.target.value) !== c.sort_order && save({ id: c.id, sort_order: Number(e.target.value) })} className={`${inputCls} w-16`} aria-label="ক্রম" />
                    <label className="flex items-center gap-1 text-xs font-semibold text-ink-soft">
                      <input type="checkbox" checked={c.is_active} onChange={(e) => save({ id: c.id, is_active: e.target.checked })} className="h-4 w-4" /> দেখান
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <input value={nw.name} onChange={(e) => setNw({ ...nw, name: e.target.value })} placeholder="নতুন ফসলের নাম" className={`${inputCls} min-w-0 flex-1`} data-testid="crop-new-name" />
              <select value={nw.unit} onChange={(e) => setNw({ ...nw, unit: e.target.value })} className={inputCls}>
                {CROP_UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
              <select value={nw.category} onChange={(e) => setNw({ ...nw, category: e.target.value })} className={inputCls}>
                {CROP_CATEGORIES.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
              <button
                onClick={async () => {
                  if (await save({ ...nw, sort_order: (crops?.length ?? 0) + 1 })) setNw({ ...nw, name: '' });
                }}
                className="rounded-xl border border-emerald-600 px-4 text-sm font-bold text-emerald-600"
                data-testid="crop-add"
              >
                যোগ করুন
              </button>
            </div>
          </div>

          <div>
            <h4 className="mb-2 font-bold text-ink">সর্বশেষ জানানো দাম</h4>
            {reports === null ? (
              <div className="h-24 animate-pulse rounded-2xl bg-overlay" />
            ) : reports.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-ink-soft">এখনো কেউ দাম জানায়নি</p>
            ) : (
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {reports.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 p-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <b className="text-ink">{name(r.crop_id)?.name ?? `#${r.crop_id}`}</b> · ৳{bnNum(Number(r.price))}/{name(r.crop_id)?.unit ?? ''}
                      <span className="block truncate text-xs text-ink-soft">
                        📍 {r.area_label} · {r.by_admin ? 'এডমিন' : `সদস্য #${r.member_id ?? '—'}`} · {timeAgoBn(r.created_at)}
                      </span>
                    </span>
                    <button onClick={() => del(r.id)} className="rounded-lg px-2.5 py-1 text-xs font-bold text-red-500 hover:bg-red-500/10">
                      মুছুন
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {next && (
              <button onClick={more} className="mt-2 rounded-xl border border-line px-4 py-2 text-sm font-bold text-ink">
                আরও দেখুন
              </button>
            )}
          </div>
        </div>
      )}
      {adding && crops && (
        <ReportCropPrice
          admin
          crops={crops.filter((c) => c.is_active)}
          onClose={() => setAdding(false)}
          onDone={() => {
            setAdding(false);
            loadAll();
          }}
        />
      )}
    </section>
  );
}
