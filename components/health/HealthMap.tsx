'use client';

import { useMemo } from 'react';
import Scene3D, { type Label3D } from '@/components/three/Scene3D';
import type { HealthMapData, MapProp } from '@/components/three/healthMap';
import districts from '@/lib/three/districts.json';
import counts from '@/lib/three/health-map.json';
import { bnNum } from '@/lib/time';

const load = () => import('@/components/three/healthMap');
const C = counts as Record<string, number[]>;
const NAME = new Map(districts.map((d) => [d.sid, d.name]));
/** সারা দেশের ভিউতে সব সময় নাম থাকে: বিভাগীয় শহরগুলো */
const BIG = new Set(['ঢাকা', 'চট্টগ্রাম', 'রাজশাহী', 'খুলনা', 'সিলেট', 'বরিশাল', 'রংপুর', 'ময়মনসিংহ']);

const KIND: Record<MapProp, { col: number; title: string; unit: string; source: string }> = {
  hospital: { col: 0, title: 'কোন জেলায় কত হাসপাতাল ও ক্লিনিক', unit: 'টি', source: 'স্বাস্থ্য অধিদপ্তরের রেজিস্ট্রি, ১৪ ডিসেম্বর ২০২৬। কমিউনিটি ক্লিনিক ও ডায়াগনস্টিক সেন্টারসহ।' },
  doctor: { col: 3, title: 'কোন জেলায় কত ডাক্তারের তথ্য আছে', unit: ' জন', source: 'আমাদের তালিকার হিসাব, ১৫ ডিসেম্বর ২০২৬। জেলার মোট ডাক্তার নয়।' },
  pharmacy: { col: 4, title: 'কোন জেলায় কত ফার্মেসি তালিকায় আছে', unit: 'টি', source: '© OpenStreetMap contributors, ১ ডিসেম্বর ২০২৬। জেলার সব ফার্মেসি এতে নেই।' },
};

/** থ্রিডি না চললে একই তথ্যের সমতল মানচিত্র */
function FlatMap({ values, max, sel, inside, onPick }: { values: Record<number, number>; max: number; sel: number | null; inside: Set<number> | null; onPick: (sid: number) => void }) {
  return (
    <div className="jk-card flex justify-center p-4">
      <svg viewBox="0 0 720 1010" className="h-[380px] sm:h-[460px]" role="group" aria-label="জেলার মানচিত্র">
        {districts.map((d) => {
          const f = Math.sqrt((values[d.sid] ?? 0) / max);
          return (
            <path
              key={d.sid}
              d={d.rings.map((r) => 'M' + r.map((n, i) => (i % 2 ? `${n} ` : `${n},`)).join('') + 'Z').join('')}
              onClick={() => onPick(d.sid)}
              fill={`color-mix(in srgb, #8b5cf6 ${Math.round(12 + f * 88)}%, var(--surface2))`}
              stroke={sel === d.sid ? '#f59e0b' : 'var(--bg)'}
              strokeWidth={sel === d.sid ? 6 : 2}
              opacity={inside && !inside.has(d.sid) ? 0.25 : 1}
              className="cursor-pointer"
            >
              <title>{`${d.name}: ${bnNum(values[d.sid] ?? 0)}`}</title>
            </path>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * স্বাস্থ্য সেবার ৬৪ জেলার মানচিত্র। জেলায় চাপ দিলে নিচের তালিকার জেলা ফিল্টারই বদলায়,
 * তাই মানচিত্র আর ড্রপডাউন সব সময় একই জায়গা দেখায়।
 */
export default function HealthMap({
  kind,
  district,
  inside,
  onPick,
  onHide,
}: {
  onHide?: () => void;
  kind: MapProp;
  district: number | null;
  /** বাছাই করা বিভাগের জেলাগুলো */
  inside: number[] | null;
  onPick: (sid: number | null) => void;
}) {
  const k = KIND[kind];
  const values = useMemo(() => Object.fromEntries(Object.entries(C).map(([id, v]) => [Number(id), v[k.col]])) as Record<number, number>, [k]);
  const insideKey = inside?.join() ?? '';
  const data = useMemo<HealthMapData>(() => ({ values, prop: kind, sel: district, inside: insideKey ? insideKey.split(',').map(Number) : null }), [values, kind, district, insideKey]);
  const ranked = useMemo(() => {
    const ids = data.inside ?? districts.map((d) => d.sid);
    return ids.filter((id) => values[id] != null).sort((a, b) => values[b] - values[a]);
  }, [data.inside, values]);
  const labels = useMemo<Label3D[]>(
    () =>
      ranked.map((id, i) => ({
        id: String(id),
        rank: id === district ? 0 : BIG.has(NAME.get(id) ?? '') ? 1 + i / 100 : 3 + i / 100,
        tone: id === district ? 'on' : 'plain',
        text: (
          <>
            {NAME.get(id)} <b>{bnNum(values[id])}</b>
          </>
        ),
      })),
    [ranked, district, values]
  );
  const pick = (sid: number) => onPick(sid === district ? null : sid);
  const max = Math.max(1, ...Object.values(values));
  const top = values[ranked[0]] || 1;
  const d = district != null ? C[district] : null;

  return (
    <section className="jk-card p-3 sm:p-5" data-testid="health-map3d" aria-label={k.title}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
        <div className="min-w-0">
          <div className="mb-1 flex items-start justify-between gap-3">
            <h2 className="text-lg font-bold leading-snug text-ink sm:text-xl">{k.title}</h2>
            {onHide && (
              <button type="button" onClick={onHide} className="-mt-2 min-h-11 shrink-0 px-1 text-sm font-bold text-[color:var(--chip-blue-tx)]">
                লুকান
              </button>
            )}
          </div>
          <Scene3D
            load={load}
            data={data}
            labels={labels}
            label={`${k.title}। সব জেলার সংখ্যা পাশের তালিকায় আছে।`}
            hint="জেলায় চাপ দিলে নিচের তালিকা সেই জেলার হয়"
            height="h-[340px] sm:h-[460px] lg:h-[540px]"
            onPick={(id) => pick(Number(id))}
            flat={<FlatMap values={values} max={max} sel={district} inside={data.inside ? new Set(data.inside) : null} onPick={pick} />}
          />
        </div>
        <div className="flex min-w-0 flex-col">
          {d ? (
            <div className="rounded-2xl bg-overlay p-4" data-testid="health-map-picked">
              <p className="text-sm font-semibold text-ink-soft">{NAME.get(district!)} জেলা</p>
              <p className="mt-0.5 text-3xl font-bold text-ink">
                {bnNum(d[k.col])}
                <span className="text-base font-semibold text-ink-soft">{k.unit}</span>
              </p>
              {kind === 'hospital' && (
                <dl className="mt-3 space-y-1 text-sm">
                  {([['সরকারি', d[1]], ['বেসরকারি', d[0] - d[1]], ['এর মধ্যে কমিউনিটি ক্লিনিক', d[2]]] as const).map(([t, n]) => (
                    <div key={t} className="flex justify-between gap-3">
                      <dt className="text-ink-soft">{t}</dt>
                      <dd className="font-bold text-ink">{bnNum(n)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <button type="button" onClick={() => onPick(null)} className="mt-3 min-h-11 text-sm font-bold text-brand underline underline-offset-2">
                সব জেলা দেখুন
              </button>
            </div>
          ) : (
            <p className="hidden text-sm font-bold text-ink lg:block">সবচেয়ে বেশি যেখানে</p>
          )}
          {/* ফোনে পাশে টানা যায়, কম্পিউটারে লম্বা তালিকা */}
          <ol className="no-scrollbar -mx-3 mt-3 flex gap-2 overflow-x-auto px-3 lg:mx-0 lg:max-h-[560px] lg:flex-col lg:gap-1 lg:overflow-y-auto lg:px-0" data-testid="health-map-rank">
            {ranked.map((id) => (
              <li key={id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => pick(id)}
                  aria-pressed={id === district}
                  className={`relative flex min-h-11 w-full items-center justify-between gap-3 overflow-hidden rounded-xl px-3.5 text-sm transition lg:min-h-10 ${id === district ? 'bg-ink text-[var(--bg)]' : 'bg-overlay text-ink hover:bg-overlay-strong'}`}
                >
                  {id !== district && <span aria-hidden className="absolute inset-y-0 left-0 hidden bg-brand-dark/15 lg:block" style={{ width: `${(values[id] / top) * 100}%` }} />}
                  <span className="relative font-semibold">{NAME.get(id)}</span>
                  <span className="relative font-bold">{bnNum(values[id])}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-soft">{k.source} জেলার সীমানা: BBS/OCHA (CC BY-IGO)।</p>
    </section>
  );
}
