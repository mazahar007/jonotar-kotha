'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import AreaFilter, { NO_AREA, type AreaValue } from './AreaFilter';
import Dropdown from '../Dropdown';
import { IconX } from '../icons';
import { getStoredToken, useMember } from '@/lib/member';
import { bnNum, timeAgoBn } from '@/lib/time';
import type { CropBoard, CropSummary } from '@/lib/crop-prices-types';

const taka = (n: number | null) => (n == null ? '—' : `৳${bnNum(Math.round(n).toLocaleString('en-IN'))}`);

function boardUrl(a: AreaValue, fresh = false) {
  const u = new URLSearchParams();
  if (a.union) u.set('union', String(a.union));
  else if (a.upazila) u.set('upazila', String(a.upazila));
  else if (a.district) u.set('district', String(a.district));
  else if (a.division) u.set('division', String(a.division));
  if (fresh) u.set('fresh', String(Date.now()));
  return `/api/crop-prices?${u}`;
}

/** ▲ / ▼ against yesterday. */
function Change({ s }: { s: CropSummary }) {
  if (s.today == null || s.yesterday == null) return null;
  const d = s.today - s.yesterday;
  if (Math.abs(d) < 0.5) return <span className="text-xs font-bold text-ink-soft">= গতকালের মতো</span>;
  const pct = Math.round((Math.abs(d) / s.yesterday) * 100);
  return (
    <span className={`whitespace-nowrap text-xs font-bold ${d > 0 ? 'text-emerald-500' : 'text-red-500'}`} title="কৃষকের দাম: বাড়লে কৃষকের লাভ">
      {d > 0 ? '▲' : '▼'} ৳{bnNum(Math.round(Math.abs(d)))} ({bnNum(pct)}%)
    </span>
  );
}

/**
 * ইউনিয়নভিত্তিক ফসলের দাম — today's farm-gate price per crop in the chosen area
 * (robust median of members' reports in the last 24 h), with the change since yesterday.
 */
export default function CropPriceBoard({
  area,
  areaName,
  compact = false,
}: {
  area: AreaValue;
  /** name of the picked area for the heading ('' = whole country) */
  areaName?: string;
  /** home page: at most 8 crops, no long notes */
  compact?: boolean;
}) {
  const { member } = useMember();
  const [board, setBoard] = useState<CropBoard | null>(null);
  const [reporting, setReporting] = useState(false);
  const [toast, setToast] = useState('');

  const load = useCallback(
    (fresh = false) => {
      fetch(boardUrl(area, fresh))
        .then((r) => (r.ok ? r.json() : null))
        .then((d: CropBoard | null) => setBoard(d ?? { crops: [], summaries: [], level: 'all', area: null, computed_at: '' }))
        .catch(() => setBoard({ crops: [], summaries: [], level: 'all', area: null, computed_at: '' }));
    },
    [area]
  );
  useEffect(() => {
    setBoard(null);
    load();
  }, [load]);

  const byId = new Map((board?.crops ?? []).map((c) => [c.id, c]));
  const rows = (board?.summaries ?? [])
    .filter((s) => byId.has(s.crop_id) && (s.today != null || s.last_known != null))
    .sort((a, b) => Number(b.today != null) - Number(a.today != null) || (byId.get(a.crop_id)!.sort_order - byId.get(b.crop_id)!.sort_order))
    .slice(0, compact ? 8 : 60);
  const lastAt = (board?.summaries ?? []).reduce<string | null>((a, s) => (s.last_at && (!a || s.last_at > a) ? s.last_at : a), null);
  const where = areaName || 'সারা দেশ';

  return (
    <section className="jk-solid rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] via-transparent to-lime-500/[0.06] p-4 sm:p-5" data-testid="crop-board">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-ink sm:text-xl">🌾 আজকের ফসলের দাম — {where}</h2>
          <p className="mt-0.5 text-[13px] text-ink-soft">
            কৃষকের হাতে পাওয়া দাম (খামার/হাট), কৃষক ও সদস্যদের জানানো · গত ২৪ ঘণ্টার মাঝামাঝি দাম
            {lastAt && <> · শেষ আপডেট {timeAgoBn(lastAt)}</>}
          </p>
        </div>
        {member ? (
          <button onClick={() => setReporting(true)} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-emerald-700" data-testid="crop-report-open">
            ＋ দাম জানান
          </button>
        ) : (
          <Link href="/signin?returnTo=/agro" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl border border-line-strong px-4 text-sm font-bold text-ink hover:bg-overlay">
            লগইন করে দাম জানান
          </Link>
        )}
      </div>

      <div className="mt-4">
        {board === null ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-overlay" />
            ))}
          </div>
        ) : board.needs_sql ? (
          <p className="text-sm text-ink-soft">ফসলের দামের টেবিল এখনো চালু হয়নি।</p>
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-5 text-center text-sm text-ink-soft">
            {where}-এ আজ এখনো কেউ ফসলের দাম জানায়নি। {member ? 'প্রথম দামটা আপনিই জানান।' : 'লগইন করে প্রথম দামটা জানান।'}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4" data-testid="crop-cards">
            {rows.map((s, i) => {
              const c = byId.get(s.crop_id)!;
              const stale = s.today == null;
              return (
                <div key={s.crop_id} className={`min-w-0 rounded-2xl border border-line bg-surface p-3 ${compact && i > 3 ? 'hidden sm:block' : ''} ${stale ? 'opacity-75' : ''}`} data-testid="crop-card">
                  <p className="truncate text-sm font-semibold text-ink">{c.name}</p>
                  <p className="mt-0.5 text-xl font-extrabold text-ink">
                    {taka(s.today ?? s.last_known)}
                    <span className="ml-1 text-[13px] font-medium text-ink-soft">/{c.unit}</span>
                  </p>
                  {stale ? (
                    <p className="text-xs text-ink-soft">শেষ জানা দাম · {s.last_known_at ? timeAgoBn(s.last_known_at) : ''}</p>
                  ) : (
                    <>
                      <Change s={s} />
                      {!compact && (
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {s.min != null && s.max != null && s.min !== s.max ? `${taka(s.min)}–${taka(s.max)} · ` : ''}
                          {bnNum(s.n)} জন জানিয়েছেন
                        </p>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {board?.is_demo && rows.length > 0 && <p className="mt-2 text-xs text-amber-500">নমুনা দাম — ডাটাবেস যুক্ত হলে আসল দাম দেখাবে।</p>}
      </div>

      {reporting && (
        <ReportCropPrice
          crops={board?.crops ?? []}
          defaultArea={area}
          onClose={() => setReporting(false)}
          onDone={() => {
            setReporting(false);
            setToast('✅ ধন্যবাদ! দাম যোগ হয়েছে।');
            setTimeout(() => setToast(''), 4000);
            load(true);
          }}
        />
      )}
      {toast && (
        <div className="fixed inset-x-4 bottom-24 z-[90] mx-auto max-w-md rounded-2xl bg-emerald-600 px-4 py-3 text-center text-sm font-bold text-white shadow-xl" role="status">
          {toast}
        </div>
      )}
    </section>
  );
}

/** "দাম জানান" — crop, price, and the union it was sold/quoted at. Also used by the admin. */
export function ReportCropPrice({
  crops,
  defaultArea,
  admin = false,
  onClose,
  onDone,
}: {
  crops: { id: number; name: string; unit: string }[];
  defaultArea?: AreaValue;
  admin?: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [crop, setCrop] = useState('');
  const [price, setPrice] = useState('');
  const [area, setArea] = useState<AreaValue>(defaultArea ?? NO_AREA);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const unit = crops.find((c) => String(c.id) === crop)?.unit;

  async function send() {
    setMsg('');
    if (!crop) return setMsg('ফসল বেছে নিন');
    if (!price) return setMsg('দাম লিখুন');
    if (!area.upazila) return setMsg('উপজেলা (আর পারলে ইউনিয়ন) বেছে নিন');
    setBusy(true);
    const t = getStoredToken();
    const res = await fetch('/api/crop-prices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(admin ? { 'x-as-admin': '1' } : t ? { 'x-member-token': t } : {}) },
      body: JSON.stringify({ crop_id: Number(crop), price, division_id: area.division, district_id: area.district, upazila_id: area.upazila, union_id: area.union }),
    }).catch(() => null);
    setBusy(false);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) return setMsg(d?.error || 'পাঠানো যায়নি');
    onDone();
  }

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" data-testid="crop-report">
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-ink">🌾 আজকের ফসলের দাম জানান</h3>
            <p className="text-[13px] text-ink-soft">কৃষক আজ হাটে/খামারে যে দাম পেয়েছেন বা যে দাম চলছে।</p>
          </div>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="rounded-full p-2 text-ink-soft hover:bg-overlay">
            <IconX className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-3">
          <Dropdown label="ফসল" testId="crop-pick" value={crop} onChange={setCrop} placeholder="ফসল বেছে নিন" options={crops.map((c) => ({ value: String(c.id), label: `${c.name} (প্রতি ${c.unit})` }))} />
          <label className="block">
            <span className="mb-1 block text-[13px] font-bold text-ink-soft">দাম (৳{unit ? `, প্রতি ${unit}` : ''})</span>
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="যেমন ১২৫০" className="min-h-12 w-full rounded-2xl border border-line bg-surface px-4 text-lg font-bold text-ink outline-none focus:border-brand" data-testid="crop-price" />
          </label>
          <div>
            <span className="mb-1.5 block text-[13px] font-bold text-ink-soft">কোথায় (উপজেলা জরুরি, ইউনিয়ন দিলে ভালো)</span>
            <AreaFilter value={area} onChange={setArea} depth="union" allLabel="বাছুন —" compact />
          </div>
          {msg && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-[color:var(--chip-red-tx)]">{msg}</p>}
          <button onClick={send} disabled={busy} className="min-h-12 w-full rounded-2xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60" data-testid="crop-send">
            {busy ? 'পাঠানো হচ্ছে…' : 'দাম জমা দিন'}
          </button>
        </div>
      </div>
    </div>
  );
}
