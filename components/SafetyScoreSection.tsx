'use client';

import Link from '@/components/ui/WarmLink';
import type { ReactNode } from 'react';
import { useAreaScope } from './AreaScope';
import AreaPill from './AreaPill';
import SampleSectionHead from './SampleSectionHead';
import { Tile } from './ui/ServiceTile';
import { IconChevronDown, IconChevronRight } from './icons';
import type { ServiceIcon, Tone } from '@/lib/services-catalog';
import { GRADE_META, MIN_REPORTS, MIN_ROADS, SCORE_DISCLAIMER, type Grade } from '@/lib/safety-score';
import { bnNum, timeAgoBn } from '@/lib/time';
import { useSafety } from '@/lib/use-safety';

/** Half a dial in three plain zones, with a needle at the score. */
function Dial({ score, grade }: { score: number | null; grade: Grade | null }) {
  const at = (v: number, r: number): [number, number] => {
    const a = Math.PI * (1 - v / 100);
    return [100 + Math.cos(a) * r, 100 - Math.sin(a) * r];
  };
  const arc = (a: number, b: number) => {
    const [x1, y1] = at(a, 80);
    const [x2, y2] = at(b, 80);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}A80 80 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };
  const zones: [Grade, number, number][] = [['risk', 2, 43], ['caution', 47, 68], ['safe', 72, 98]];
  return (
    <div className="relative mx-auto w-[210px]" role="img" aria-label={score == null ? 'স্কোর দেওয়ার মতো রিপোর্ট নেই' : `সেফটি স্কোর ১০০-তে ${bnNum(score)}`}>
      <svg viewBox="0 0 200 112" className="w-full" aria-hidden>
        {zones.map(([g, a, b]) => (
          <path key={g} d={arc(a, b)} fill="none" stroke={score == null ? 'var(--line-strong)' : GRADE_META[g].ring} strokeWidth={18} strokeLinecap="round" opacity={score == null || g === grade ? 1 : 0.28} />
        ))}
        {score != null && (
          <g className="transition-transform duration-700" style={{ transform: `rotate(${score * 1.8 - 90}deg)`, transformOrigin: '100px 100px' }}>
            <path d="M96 100L100 32L104 100Z" style={{ fill: 'var(--ink)' }} />
          </g>
        )}
        <circle cx="100" cy="100" r="9" style={{ fill: 'var(--ink)' }} />
      </svg>
      <p className="-mt-1 text-center font-bold leading-tight text-ink">
        {score == null ? (
          <span className="text-xl text-ink-soft">স্কোর নেই</span>
        ) : (
          <>
            <span className="text-4xl">{bnNum(score)}</span>
            <span className="text-base text-ink-soft"> / ১০০</span>
          </>
        )}
      </p>
    </div>
  );
}

function Share({ label, n, of, good, unit = 'টি' }: { label: string; n: number; of: number; good: boolean; unit?: string }) {
  return (
    <li>
      <p className="flex items-baseline justify-between gap-3 text-[15px]">
        <span className="font-semibold text-ink">{label}</span>
        <span className="shrink-0 font-bold text-ink">
          {bnNum(of)}
          {unit}র মধ্যে {bnNum(n)}
          {unit}
        </span>
      </p>
      <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-overlay-strong" aria-hidden>
        <span className={`block h-full rounded-full transition-[width] duration-700 ${good ? 'bg-emerald-500' : 'bg-red-500'}`} style={{ width: `${of ? (n / of) * 100 : 0}%` }} />
      </span>
    </li>
  );
}

const TOOLS: { href: string; title: string; text: string; icon: ServiceIcon; tone: Tone }[] = [
  { href: '/sos', title: 'জরুরি SOS', text: 'বিশ্বস্তদের সতর্কবার্তা আর লাইভ অবস্থান পাঠান', icon: 'sos', tone: 'red' },
  { href: '/map?l=shelter,women_safety,flood,hospital', title: 'কাছের আশ্রয় ও হাসপাতাল', text: 'ম্যাপে দেখে পথ জেনে নিন', icon: 'map', tone: 'teal' },
  { href: '/report', title: 'সমস্যা জানান', text: 'রিপোর্ট করলে অন্যরাও সাবধান হয়', icon: 'report', tone: 'blue' },
  { href: '/locker', title: 'প্রমাণ লকার', text: 'ছবি আর ভিডিও নিরাপদে রাখুন', icon: 'lock', tone: 'amber' },
];

const TREND: Record<string, ReactNode> = {
  up: <span className="text-[color:var(--chip-green-tx)]">▲ আগের ৯০ দিনের চেয়ে ভালো</span>,
  down: <span className="text-[color:var(--chip-red-tx)]">▼ আগের ৯০ দিনের চেয়ে খারাপ</span>,
  same: <span className="text-ink-soft">আগের ৯০ দিনের মতোই</span>,
};
const BASIS = { low: 'কম তথ্যের ওপর', medium: 'মাঝারি তথ্যের ওপর', good: 'যথেষ্ট তথ্যের ওপর' } as const;

/**
 * How safe is my area: the member's own area first, a dial, what it rests on in plain counts,
 * the unsolved problems to know about, and the tools for a bad moment.
 */
export default function SafetyScoreSection() {
  const scope = useAreaScope('jk_safety_area');
  const { data, failed, busy, retry } = useSafety(scope.sel, scope.loading);
  const b = data?.breakdown;
  const meta = data?.grade ? GRADE_META[data.grade] : null;
  const small = scope.sel && (scope.sel.upazila_id || scope.sel.thana_id || scope.sel.union_id) && scope.sel.district_id;

  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-8" data-testid="home-safety">
      <div className="lg:self-end">
        <SampleSectionHead badge="নিরাপত্তা" title="আপনার এলাকা" gradient="কতটা নিরাপদ?" size="page" />
      </div>

      <div className="jk-card jk-solid min-w-0 p-4 sm:p-6 lg:row-span-2" aria-busy={busy}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <AreaPill scope={scope} />
          {scope.active && small && data && data.score == null && (
            <button type="button" className="jk-more" onClick={() => scope.pick({ ...scope.sel!, upazila_id: null, thana_id: null, union_id: null })}>
              পুরো জেলা দেখুন <IconChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
        {failed && !data ? (
          <button type="button" onClick={retry} className="mt-5 min-h-32 w-full rounded-2xl bg-overlay px-4 text-[15px] font-bold text-ink">
            আনা যায়নি, আবার চেষ্টা করুন
          </button>
        ) : !data || !b ? (
          <div className="mt-5 h-72 animate-pulse rounded-2xl bg-overlay" />
        ) : (
          <div className={`transition-opacity ${busy ? 'opacity-60' : ''}`}>
            <div className="mt-4 grid items-center gap-x-6 gap-y-4 sm:grid-cols-[210px_minmax(0,1fr)]">
              <Dial score={data.score} grade={data.grade} />
              <div className="text-center sm:text-left" aria-live="polite">
                {meta ? (
                  <>
                    <p className={`text-xl font-bold ${meta.color}`}>{meta.label}</p>
                    <p className="mt-0.5 text-[15px] leading-relaxed text-ink">{meta.advice}</p>
                    {b.trend !== 'none' && <p className="mt-1 text-sm font-bold">{TREND[b.trend]}</p>}
                    <p className="mt-1 text-sm text-ink-soft">{BASIS[data.basis!]} হিসাব</p>
                  </>
                ) : (
                  <div data-testid="safety-no-data">
                    <p className="text-lg font-bold leading-snug text-ink">বলার মতো তথ্য এখনো আসেনি</p>
                    <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">
                      {data.area_of} গত ৯০ দিনে {b.total_reports ? `মাত্র ${bnNum(b.total_reports)}টি` : 'কোনো'} রিপোর্ট {b.total_reports ? 'এসেছে' : 'আসেনি'}। স্কোর দিতে অন্তত {bnNum(MIN_REPORTS)}টি লাগে। রিপোর্ট নেই মানেই নিরাপদ, তা নয়।
                    </p>
                  </div>
                )}
              </div>
            </div>

            {(b.total_reports > 0 || b.roads_known > 0) && (
              <ul className="mt-5 space-y-3.5 border-t border-line pt-4">
                {b.total_reports > 0 && <Share label="গুরুতর সমস্যার রিপোর্ট" n={b.serious_reports} of={b.total_reports} good={false} />}
                {b.total_reports > 0 && <Share label="সমাধান হয়েছে" n={b.resolved_reports} of={b.total_reports} good />}
                {b.roads_known > 0 && <Share label="রাস্তা চলাচলের মতো" n={b.roads_ok} of={b.roads_known} good />}
              </ul>
            )}

            {data.watch.length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                <h3 className="text-base font-bold text-ink">বের হওয়ার আগে জেনে নিন</h3>
                <ul className="mt-1 divide-y divide-[color:var(--line)]">
                  {data.watch.map((w) => (
                    <li key={w.id}>
                      <Link href={`/reports/${w.id}`} prefetch={false} className="group flex min-h-14 items-center gap-3 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:underline">{w.title}</span>
                          <span className="mt-0.5 block text-[13px] text-ink-soft">
                            {w.category}, {timeAgoBn(w.created_at)}
                            {w.confirmed > 0 && `, ${bnNum(w.confirmed)} জন দেখেছেন`}
                          </span>
                        </span>
                        <IconChevronRight className="h-4 w-4 shrink-0 text-ink-soft" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <details className="group mt-4 rounded-2xl bg-overlay">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-[15px] font-bold text-ink [&::-webkit-details-marker]:hidden">
                <span className="flex-1">স্কোরটা কীভাবে হয়?</span>
                <IconChevronDown className="h-5 w-5 text-ink-soft transition-transform group-open:rotate-180" />
              </summary>
              <ul className="list-disc space-y-1.5 px-4 pb-4 pl-8 text-[15px] leading-relaxed text-ink-soft">
                <li>রিপোর্টের সংখ্যা নয়, রিপোর্টগুলো গড়ে কতটা গুরুতর সেটা দেখা হয়। তাই বেশি মানুষ রিপোর্ট করলে স্কোর কমে না।</li>
                <li>সমাধান হওয়া, পুরোনো আর কেউ নিশ্চিত করেনি এমন রিপোর্ট কম গোনা হয়।</li>
                <li>অন্তত {bnNum(MIN_ROADS)}টি রাস্তার খবর থাকলে চার ভাগের এক ভাগ আসে রাস্তা থেকে।</li>
              </ul>
            </details>
          </div>
        )}
        <p className="mt-4 text-[13px] leading-relaxed text-ink-soft">{SCORE_DISCLAIMER}, পুলিশ বা প্রশাসনের রেটিং নয়।</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:self-start">
        {TOOLS.map((t) => (
          <Link key={t.title} href={t.href} className="jk-card flex min-w-0 flex-col items-start gap-2 p-3 sm:p-4">
            <Tile icon={t.icon} tone={t.tone} size="sm" />
            <span className="text-[15px] font-bold leading-snug text-ink sm:text-base">{t.title}</span>
            <span className="hidden text-sm leading-snug text-ink-soft sm:block">{t.text}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
