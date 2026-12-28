'use client';

import { useEffect, useMemo, useState } from 'react';
import ScrollRow from '@/components/ScrollRow';
import Scene3D, { type Label3D } from '@/components/three/Scene3D';
import type { TowerData } from '@/components/three/priceTowers';
import { COMPARE_TESTS, type TestComparePage } from '@/lib/health-types';
import { bnNum } from '@/lib/time';

const load = () => import('@/components/three/priceTowers');
const taka = (n: number) => `৳${bnNum(n)}`;
/** "Popular Diagnostic Centre Ltd., Rangpur" → ভবনের মাথায় বসার মতো ছোট নাম */
const short = (s: string) => s.replace(/\b(diagnostic|centre|center|ltd|limited|hospital|medical|college|and|&|services?)\b\.?/gi, ' ').replace(/[(),.]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ') || s;

/** একই টেস্টের দাম কোন সেন্টারে কত, কম থেকে বেশি। */
export default function TestCompare({ division, district }: { division: number | null; district: number | null }) {
  const [test, setTest] = useState(COMPARE_TESTS[0]);
  const [page, setPage] = useState<TestComparePage | null>(null);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => {
    const u = new URLSearchParams({ name: test.name });
    if (division) u.set('division', String(division));
    if (district) u.set('district', String(district));
    let live = true;
    setFailed(false);
    fetch(`/api/health-services/test-compare?${u}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => live && (setPage(d), setSel(null)))
      .catch(() => live && (setPage(null), setFailed(true)));
    return () => {
      live = false;
    };
  }, [test, division, district]);
  const rows = useMemo(() => page?.rows ?? [], [page]);
  const data = useMemo<TowerData>(() => ({ rows: rows.map((r) => ({ id: r.id, price: r.price })), sel }), [rows, sel]);
  const labels = useMemo<Label3D[]>(
    () =>
      rows.map((r, i) => ({
        id: String(r.id),
        rank: r.id === sel ? 0 : i === 0 ? 0.5 : i === rows.length - 1 ? 1 : 2 + i / 100,
        tone: r.id === sel ? 'on' : i === 0 ? 'good' : 'plain',
        text: (
          <>
            {short(r.facility_name)} <b>{taka(r.price)}</b>
          </>
        ),
      })),
    [rows, sel]
  );
  const [lo, hi] = [rows[0]?.price ?? 0, rows[rows.length - 1]?.price ?? 0];

  const list = (
    <ol className="space-y-1.5" data-testid="test-compare-list">
      {rows.map((r, i) => (
        <li key={r.id}>
          <button
            type="button"
            onClick={() => setSel(sel === r.id ? null : r.id)}
            aria-pressed={sel === r.id}
            className={`w-full rounded-xl px-3.5 py-2.5 text-left transition ${sel === r.id ? 'bg-overlay-strong' : 'bg-overlay hover:bg-overlay-strong'}`}
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-sm font-semibold text-ink">{r.facility_name}</span>
              <span className={`shrink-0 text-sm font-bold ${i === 0 ? 'text-[color:var(--chip-green-tx)]' : 'text-ink'}`}>{taka(r.price)}</span>
            </span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-overlay-strong">
              <span className="block h-full rounded-full" style={{ width: `${(r.price / hi) * 100}%`, background: i === 0 ? '#10b981' : '#6366f1' }} />
            </span>
            {sel === r.id && (
              <span className="mt-2 block text-xs leading-relaxed text-ink-soft">
                {r.district_name ? `${r.district_name} · ` : ''}তালিকায় নাম: {r.name}
                {r.full_price > r.price && ` · ছাড়ের আগে ${taka(r.full_price)}`}
              </span>
            )}
          </button>
          {sel === r.id && /^https:\/\//.test(r.source_url) && (
            <a href={r.source_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-block px-3.5 text-xs font-bold text-brand underline underline-offset-2">
              দামের উৎস দেখুন
            </a>
          )}
        </li>
      ))}
    </ol>
  );

  return (
    <section className="mb-6 rounded-3xl border border-line bg-surface/60 p-3 sm:p-5" data-testid="test-compare">
      <h2 className="text-lg font-bold leading-snug text-ink sm:text-xl">একই টেস্ট, কোথায় কত</h2>
      <p className="mt-1 text-sm text-ink-soft" aria-live="polite">
        {rows.length > 1 && hi > lo
          ? `${test.bn}: সবচেয়ে কম ${taka(lo)}, সবচেয়ে বেশি ${taka(hi)}। ${bnNum(rows.length)}টি সেন্টারের দাম।`
          : rows.length
            ? `${test.bn}: ${bnNum(rows.length)}টি সেন্টারের দাম আছে, ${taka(lo)}।`
            : 'টেস্ট বাছলে সেন্টারগুলোর দাম পাশাপাশি আসে।'}
      </p>
      <ScrollRow className="no-scrollbar -mx-3 mt-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [@media(pointer:fine)]:mx-0 [@media(pointer:fine)]:px-0" testId="test-compare-chips">
        {COMPARE_TESTS.map((t) => (
          <button
            key={t.name}
            type="button"
            onClick={() => setTest(t)}
            aria-pressed={test.name === t.name}
            className={`min-h-10 shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition ${test.name === t.name ? 'bg-brand text-white' : 'bg-overlay text-ink-soft hover:text-ink'}`}
          >
            {t.bn}
          </button>
        ))}
      </ScrollRow>
      {failed ? (
        <p className="mt-4 rounded-2xl bg-overlay p-6 text-center text-sm text-ink-soft">দাম আনা যায়নি। একটু পরে আবার চেষ্টা করুন।</p>
      ) : page && rows.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-overlay p-6 text-center text-sm text-ink-soft">এই এলাকার কোনো সেন্টারের {test.bn}-এর দাম আমাদের তালিকায় নেই। এলাকার ফিল্টার মুছে সারা দেশের দাম দেখুন।</p>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
          <div className="min-w-0">
            {rows.length > 0 ? (
              <Scene3D
                load={load}
                data={data}
                labels={labels}
                label={`${test.bn} টেস্টের দাম, প্রতিটা ভবন একটা সেন্টার। সব দাম পাশের তালিকায় আছে।`}
                hint="ভবন যত উঁচু, দাম তত বেশি"
                height="h-[320px] sm:h-[420px]"
                onPick={(id) => setSel(sel === Number(id) ? null : Number(id))}
                flat={<div className="lg:hidden" />}
              />
            ) : (
              <div className="h-[320px] animate-pulse rounded-3xl bg-overlay sm:h-[420px]" />
            )}
          </div>
          <div className="min-w-0 lg:max-h-[466px] lg:overflow-y-auto lg:pr-1">{list}</div>
        </div>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">সেন্টারগুলোর প্রকাশিত দাম, ১৯ ডিসেম্বর ২০২৬-এ নেওয়া। আমরা যাচাই করিনি, যাওয়ার আগে ফোন করে নিশ্চিত হোন।</p>
    </section>
  );
}
