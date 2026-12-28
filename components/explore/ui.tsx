'use client';

import { useEffect, useState } from 'react';
import { DISTRICTS, KINDS, whereOf, type Place } from '@/lib/explore/data';
import { MONTHS } from '@/lib/explore/plan';
import type { Src } from '@/lib/explore/guide';
import { bnNum } from '@/lib/time';

/** Small pieces shared by the sections of the travel library page. */
export const money = (n: number) => `৳${bnNum(n.toLocaleString('en-IN'))}`;
export const bnDate = (d: string) => `${bnNum(Number(d.slice(8)))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
export const card = 'rounded-3xl border border-line bg-surface p-4 sm:p-6';
export const field = 'mt-1 min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink';
export const label = 'block text-sm font-semibold text-ink-soft';
export const chip = (on: boolean) => `min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${on ? 'btn-gradient' : 'border border-line bg-surface'}`;
const byName = [...DISTRICTS].sort((a, b) => a.name.localeCompare(b.name, 'bn'));

export const A = ({ s }: { s: Src }) => (
  <a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.t}</a>
);

export function Title({ children, sub, id }: { children: React.ReactNode; sub?: React.ReactNode; id?: string }) {
  return (
    <header id={id} className="mb-4 scroll-mt-28">
      <h2 className="text-2xl font-extrabold leading-snug sm:text-3xl">{children}</h2>
      {sub && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-soft sm:text-base">{sub}</p>}
    </header>
  );
}

export function BookRow({ p, onBook, right, on }: { p: Place; onBook(id: string): void; right?: React.ReactNode; on?: boolean }) {
  return (
    <button type="button" onClick={() => onBook(p.id)} aria-pressed={on} className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-overlay ${on ? 'bg-brand/10 ring-2 ring-brand' : ''}`}>
      <span className="flex h-11 w-8 shrink-0 items-center justify-center rounded-[4px] text-base" style={{ background: KINDS[p.kind].color }} aria-hidden>
        {KINDS[p.kind].emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-snug">{p.name}</span>
        <span className="block text-xs text-ink-soft">{whereOf(p)} · {KINDS[p.kind].name}</span>
      </span>
      {right && <span className="shrink-0 text-right text-sm font-bold">{right}</span>}
    </button>
  );
}

export function DistrictSelect({ value, onChange }: { value: string; onChange(v: string): void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={field}>
      {byName.map((d) => (
        <option key={d.id} value={d.id}>{d.name}</option>
      ))}
    </select>
  );
}

export function Num({ text, value, min, max, step = 1, onChange }: { text: string; value: number; min: number; max: number; step?: number; onChange(n: number): void }) {
  // free typing; the number is only taken when it is in range
  const [t, setT] = useState(String(value));
  useEffect(() => setT(String(value)), [value]);
  return (
    <label className={label}>
      {text}
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        value={t}
        onChange={(e) => {
          setT(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== '' && n >= min && n <= max) onChange(Math.round(n));
        }}
        onBlur={() => setT(String(value))}
        className={field}
      />
    </label>
  );
}
