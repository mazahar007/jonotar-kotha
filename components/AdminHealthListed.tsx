'use client';

import { useCallback, useEffect, useState } from 'react';
import Dropdown from './Dropdown';
import { useConfirm } from './ConfirmProvider';
import { BTN_DELETE } from './adminStyles';
import { bnNum } from '@/lib/time';
import type { HealthDoctor, ListedPharmacy, ListedTest } from '@/lib/health-types';

type Kind = 'doctor' | 'test' | 'pharmacy';
const PER = 20;
const API: Record<Kind, string> = { doctor: '/api/health-services/doctors', test: '/api/health-services/test-prices', pharmacy: '/api/health-services/pharmacies' };
const TITLE: Record<Kind, string> = { doctor: '👨‍⚕️ প্রকাশিত ডাক্তারের তালিকা', test: '🧪 প্রকাশিত টেস্টের দামের তালিকা', pharmacy: '💊 ফার্মেসির তালিকা' };
const NOTE: Record<Kind, string> = {
  doctor: 'এগুলো প্রকাশিত তালিকা থেকে ইমপোর্ট করা ডাক্তার (যাচাই করা হয়নি)। ভুল থাকলে এখান থেকে মুছতে পারবেন; নতুন তালিকা CSV ইমপোর্টে যোগ হয়।',
  test: 'হাসপাতালের নিজস্ব দামের পাতা, sasthyaseba.com আর সরকারি ফি-চার্ট থেকে সংগ্রহ করা দাম — যাচাই করা হয়নি। এটা ডেটা-ফাইলের তালিকা, তাই এখানে শুধু দেখা যায়; নিজে যাচাই করা দাম “নতুন” বোতামে যোগ করুন।',
  pharmacy: 'OpenStreetMap থেকে নেওয়া ফার্মেসি (যাচাই করা হয়নি, ফোন নম্বর নেই)। নিজে যাচাই করা ফার্মেসি “প্রতিষ্ঠান” ট্যাবে যোগ করুন।',
};

/** Read-only browser (search + বিভাগ/জেলা + 20 per page) of the published lists the public /health page also shows. */
export default function AdminHealthListed({
  kind,
  total,
  districts,
  divisions,
  onChanged,
}: {
  kind: Kind;
  total: number;
  districts: { id: number; name_bn: string; division_id: number }[];
  divisions: { id: number; name_bn: string }[];
  onChanged?: () => void;
}) {
  const ask = useConfirm();
  const [q, setQ] = useState('');
  const [div, setDiv] = useState('all');
  const [dist, setDist] = useState('all');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<(HealthDoctor | ListedTest | ListedPharmacy)[] | null>(null);
  const [count, setCount] = useState(total);
  const [tick, setTick] = useState(0);
  const [err, setErr] = useState('');

  useEffect(() => setPage(0), [q, div, dist]);
  useEffect(() => {
    let live = true;
    setRows(null);
    const u = new URLSearchParams({ offset: String(page * PER), limit: String(PER), t: String(tick) });
    if (q.trim()) u.set('q', q.trim());
    if (dist !== 'all') u.set('district', dist);
    else if (div !== 'all') u.set('division', div);
    const t = setTimeout(
      () =>
        fetch(`${API[kind]}?${u}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (!live) return;
            setRows(d?.rows ?? []);
            setCount(typeof d?.total === 'number' ? d.total : 0);
          })
          .catch(() => live && setRows([])),
      q ? 300 : 0
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [kind, q, div, dist, page, tick]);

  const del = useCallback(
    async (r: HealthDoctor) => {
      if (!(await ask({ message: `“${r.name}” মুছে যাবে।` }))) return;
      const res = await fetch('/api/admin/health', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', entity: 'doctor', id: r.id }) });
      if (!res.ok) return setErr((await res.json().catch(() => ({}))).error || 'মোছা যায়নি');
      setErr('');
      setTick((n) => n + 1);
      onChanged?.();
    },
    [ask, onChanged]
  );

  const pages = Math.max(1, Math.ceil(count / PER));
  const filtered = q.trim() || div !== 'all' || dist !== 'all';
  return (
    <section className="mt-4 space-y-3 rounded-2xl border border-line bg-surface p-3 sm:p-4" data-testid={`admin-listed-${kind}`}>
      <div>
        <h3 className="font-extrabold text-ink">
          {TITLE[kind]} <span className="text-sm font-semibold text-ink-soft">· {bnNum(filtered ? count : total)}টি</span>
        </h3>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{NOTE[kind]}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_12rem]">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="খুঁজুন — নাম, জায়গা…" className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand" data-testid="listed-search" />
        <Dropdown compact label="বিভাগ" value={div} onChange={(v) => (setDiv(v), setDist('all'))} options={[{ value: 'all', label: 'সব বিভাগ' }, ...divisions.map((d) => ({ value: String(d.id), label: d.name_bn }))]} />
        <Dropdown compact label="জেলা" value={dist} onChange={setDist} options={[{ value: 'all', label: 'সব জেলা' }, ...districts.filter((d) => div === 'all' || d.division_id === Number(div)).map((d) => ({ value: String(d.id), label: d.name_bn }))]} />
      </div>
      {err && <p className="text-sm font-semibold text-red-500">{err}</p>}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
        {rows === null && <li className="p-6 text-center text-sm text-ink-soft">লোড হচ্ছে…</li>}
        {rows?.map((r) => (
          <li key={`${kind}-${r.id}`} className="flex items-start gap-3 p-3" data-testid="listed-row">
            <div className="min-w-0 flex-1 text-sm">
              {kind === 'doctor' && (
                <>
                  <b className="text-ink">{(r as HealthDoctor).name}</b>
                  <span className="block text-xs text-ink-soft">{[(r as HealthDoctor).specialty, (r as HealthDoctor).degrees].filter(Boolean).join(' · ')}</span>
                  <span className="block text-xs text-ink-soft">{[(r as HealthDoctor).facility_name || (r as HealthDoctor).chamber, (r as HealthDoctor).district_name].filter(Boolean).join(' · ')}</span>
                </>
              )}
              {kind === 'test' && (
                <>
                  <b className="text-ink">{(r as ListedTest).name}</b>
                  <span className="block text-xs text-ink-soft">
                    {(r as ListedTest).facility_name} · {(r as ListedTest).district_name ?? ''} · {(r as ListedTest).category}
                  </span>
                </>
              )}
              {kind === 'pharmacy' && (
                <>
                  <b className="text-ink">{(r as ListedPharmacy).name}</b>
                  <span className="block text-xs text-ink-soft">{[(r as ListedPharmacy).upazila, (r as ListedPharmacy).district_name, (r as ListedPharmacy).address].filter(Boolean).join(' · ')}</span>
                </>
              )}
            </div>
            {kind === 'test' && (
              <span className="shrink-0 text-right text-sm font-extrabold text-ink">
                ৳{bnNum((r as ListedTest).price.toLocaleString('en-IN'))}
                {(r as ListedTest).offer_price != null && <span className="block text-[11px] font-semibold text-emerald-600">অফার ৳{bnNum((r as ListedTest).offer_price!.toLocaleString('en-IN'))}</span>}
              </span>
            )}
            {kind === 'doctor' && (
              <button onClick={() => del(r as HealthDoctor)} className={`${BTN_DELETE} shrink-0`}>
                মুছুন
              </button>
            )}
          </li>
        ))}
        {rows && !rows.length && <li className="p-6 text-center text-sm text-ink-soft">মিলে এমন কিছু নেই।</li>}
      </ul>
      <div className="flex items-center justify-center gap-3">
        <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="min-h-10 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink hover:bg-overlay disabled:opacity-40" data-testid="listed-prev">
          ← আগের
        </button>
        <span className="rounded-xl bg-overlay px-4 py-2 text-sm font-bold text-ink">
          পাতা {bnNum(page + 1)} / {bnNum(pages)}
        </span>
        <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} className="min-h-10 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink hover:bg-overlay disabled:opacity-40" data-testid="listed-next">
          পরের →
        </button>
      </div>
    </section>
  );
}
