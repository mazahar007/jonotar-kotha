'use client';

import { useRef, useState } from 'react';
import { bnNum } from '@/lib/time';
import { clock, dayName, hourOf } from '@/lib/weather/time';
import { deg, n0, n1, sky } from '@/lib/weather/words';
import type { Forecast } from '@/lib/weather/types';
import { Block } from './ui';

const W = 58; // এক ঘণ্টার চওড়া
const TH = 96;
const RH = 64;

/** ৪৮ ঘণ্টা: ওপরে তাপমাত্রার রেখা, নিচে আলাদা মাপে বৃষ্টির দাগ */
export default function Hours({ f }: { f: Forecast }) {
  const hs = f.hours.slice(0, 48);
  const [on, setOn] = useState(0);
  const strip = useRef<HTMLDivElement | null>(null);
  const ts = hs.map((h) => h.t ?? 0);
  const lo = Math.min(...ts) - 1;
  const hi = Math.max(...ts) + 1;
  const y = (t: number) => 26 + (1 - (t - lo) / (hi - lo || 1)) * (TH - 36);
  const x = (i: number) => i * W + W / 2;
  const top = Math.max(5, ...hs.map((h) => h.r ?? 0));
  const line = hs.map((h, i) => `${i ? 'L' : 'M'}${x(i)} ${y(h.t ?? lo).toFixed(1)}`).join('');
  const h = hs[Math.min(on, hs.length - 1)];
  const total = hs.slice(0, 24).reduce((s, q) => s + (q.r ?? 0), 0);
  if (!h) return null;
  const at = (clientX: number) => {
    const r = strip.current!.getBoundingClientRect();
    setOn(Math.max(0, Math.min(hs.length - 1, Math.floor((clientX - r.left) / W))));
  };
  return (
    <Block id="hours" icon="🕐" title="ঘণ্টায় ঘণ্টায়" note={`পাশে টেনে ${bnNum(hs.length)} ঘণ্টা পর্যন্ত দেখুন। কোনো ঘণ্টায় চাপ দিলে তার পুরো হিসাব নিচে দেখাবে।`}>
      <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6" tabIndex={0} role="group" aria-label="ঘণ্টাভিত্তিক পূর্বাভাস, তীর চিহ্ন দিয়ে সরান" onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const n = Math.max(0, Math.min(hs.length - 1, on + step));
        setOn(n);
        e.currentTarget.scrollTo({ left: x(n) - e.currentTarget.clientWidth / 2 });
      }}>
        <div ref={strip} className="relative cursor-pointer select-none" style={{ width: hs.length * W }} onPointerMove={(e) => e.pointerType === 'mouse' && at(e.clientX)} onClick={(e) => at(e.clientX)} data-testid="wx-hourstrip">
          <div aria-hidden className="absolute inset-y-0 rounded-2xl bg-overlay" style={{ left: on * W, width: W }} />
          <div className="relative flex">
            {hs.map((q, i) => (
              <div key={q.at} className="shrink-0 text-center" style={{ width: W }}>
                <p className="h-5 text-[11px] font-bold text-brand">{i === 0 || hourOf(q.at) === 0 ? dayName(q.at, f.asOf) : ''}</p>
                <p className="text-xs font-semibold text-ink-soft">{i === 0 ? 'এখন' : clock(q.at).replace(/^\S+ /, '')}</p>
                <p className="mt-1 text-2xl leading-8" aria-hidden>
                  {sky(q.code, q.day).icon}
                </p>
              </div>
            ))}
          </div>
          <svg width={hs.length * W} height={TH} className="relative block" aria-hidden>
            <path d={line} fill="none" stroke="var(--wx-hot)" strokeWidth={2} strokeLinejoin="round" />
            {hs.map((q, i) => (
              <g key={q.at}>
                <circle cx={x(i)} cy={y(q.t ?? lo)} r={i === on ? 5 : 3} fill="var(--wx-hot)" stroke="var(--surface)" strokeWidth={2} />
                <text x={x(i)} y={y(q.t ?? lo) - 10} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--ink)">
                  {deg(q.t)}
                </text>
              </g>
            ))}
          </svg>
          <svg width={hs.length * W} height={RH + 20} className="relative block" aria-hidden>
            <line x1={0} x2={hs.length * W} y1={RH} y2={RH} stroke="var(--line)" />
            {hs.map((q, i) => {
              const r = q.r ?? 0;
              const hgt = r > 0 ? Math.max(3, (r / top) * (RH - 18)) : 0;
              return (
                <g key={q.at}>
                  {hgt > 0 && <path d={`M${x(i) - 11} ${RH}v${-(hgt - Math.min(4, hgt / 2))}q0 ${-Math.min(4, hgt / 2)} 4 ${-Math.min(4, hgt / 2)}h14q4 0 4 ${Math.min(4, hgt / 2)}v${hgt - Math.min(4, hgt / 2)}z`} fill="var(--wx-rain)" />}
                  {r >= 0.5 && (
                    <text x={x(i)} y={RH - hgt - 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--ink)">
                      {n1(r)}
                    </text>
                  )}
                  <text x={x(i)} y={RH + 15} textAnchor="middle" fontSize={11} fill="var(--ink-soft)">
                    {q.pp == null ? '' : `${bnNum(q.pp)}%`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-0.5 w-4 rounded" style={{ background: 'var(--wx-hot)' }} /> তাপমাত্রা
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-3 w-2.5 rounded-sm" style={{ background: 'var(--wx-rain)' }} /> বৃষ্টি, মিমি{hs.some((q) => q.pp != null) ? ' (নিচে সম্ভাবনা)' : ''}
        </span>
        <span>২৪ ঘণ্টায় মোট {n1(total, ' মিমি')}</span>
      </p>
      <div className="mt-4 rounded-2xl bg-overlay px-4 py-3 text-sm leading-relaxed text-ink" aria-live="polite" data-testid="wx-hour">
        <b>
          {dayName(h.at, f.asOf)} {clock(h.at)}: {sky(h.code, h.day).text}, {deg(h.t)}
        </b>
        <span className="text-ink-soft">
          {h.feels != null ? ` (গায়ে লাগবে ${deg(h.feels)})` : ''}, বৃষ্টি {n1(h.r, ' মিমি')}
          {h.pp != null ? ` (সম্ভাবনা ${bnNum(h.pp)}%)` : ''}, বাতাস {n0(h.ws, ' কিমি/ঘণ্টা')}
          {h.gust != null ? `, দমকা ${n0(h.gust)}` : ''}, আর্দ্রতা {n0(h.rh, '%')}
        </span>
      </div>
    </Block>
  );
}
