'use client';

import { useState } from 'react';
import Sheet from './Sheet';
import { IconCheck, IconChevronDown, IconPin, IconSearch } from '../icons';
import { makeMatcher } from '@/lib/search-match';

export interface AreaLevel {
  /** বিভাগ, জেলা … */
  name: string;
  value: string | null;
  options: { value: string; label: string }[];
}

/**
 * One button that says which area is showing. A tap opens the names step by step:
 * বিভাগ → জেলা → উপজেলা → ইউনিয়ন. Each choice works at once, so people can stop at any step.
 */
export default function AreaPicker({
  levels,
  onPick,
  onReset,
  allLabel = 'সারা দেশ',
  testId,
  className = '',
}: {
  /** widest first; a level's options arrive once the one before it is chosen */
  levels: AreaLevel[];
  /** value null = "সব" at this level (deeper levels are cleared by the caller) */
  onPick: (level: number, value: string | null) => void;
  /** shown as "আমার এলাকা" when given */
  onReset?: () => void;
  allLabel?: string;
  testId?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [q, setQ] = useState('');
  const nameOf = (l: AreaLevel) => (l.value == null ? null : (l.options.find((o) => o.value === l.value)?.label ?? '…'));
  const chosen = levels.map(nameOf).filter((x): x is string => !!x);
  const depth = levels.findIndex((l) => l.value == null);
  const last = depth < 0 ? levels.length - 1 : depth;
  const cur = Math.min(step, last);
  const lv = levels[cur];
  const go = (i: number) => (setStep(i), setQ(''));
  const match = makeMatcher(q);
  const shown = q.trim() ? lv.options.filter((o) => match([o.label])) : lv.options;
  const where = cur > 0 ? nameOf(levels[cur - 1]) : allLabel;

  return (
    <div className={className} data-testid={testId}>
      <button
        type="button"
        onClick={() => (go(last), setOpen(true))}
        aria-haspopup="dialog"
        className="jk-field flex min-h-[52px] w-full items-center gap-2.5 px-3.5 text-left"
        data-testid={testId ? `${testId}-open` : undefined}
      >
        <IconPin className="h-5 w-5 shrink-0 text-brand" />
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-ink">{chosen.length ? [...chosen].reverse().join(', ') : allLabel}</span>
        <IconChevronDown className="h-5 w-5 shrink-0 text-ink-soft" />
      </button>
      {open && (
        <Sheet
          title="কোন এলাকা দেখবেন?"
          onClose={() => setOpen(false)}
          testId={testId ? `${testId}-sheet` : undefined}
          footer={
            <button type="button" onClick={() => setOpen(false)} className="btn-gradient min-h-12 w-full rounded-2xl text-base font-bold">
              {chosen.length ? `${chosen[chosen.length - 1]} দেখুন` : `${allLabel} দেখুন`}
            </button>
          }
        >
          {(chosen.length > 0 || onReset) && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {chosen.length > 0 && (
                <button type="button" onClick={() => (onPick(0, null), go(0))} className="jk-chip">
                  {allLabel}
                </button>
              )}
              {levels.map((l, i) =>
                l.value == null ? null : (
                  <button key={l.name} type="button" onClick={() => go(i)} aria-pressed={cur === i} className="jk-chip" title={`${l.name} বদলান`}>
                    {nameOf(l)}
                  </button>
                )
              )}
              {onReset && (
                <button type="button" onClick={() => (onReset(), setOpen(false))} className="jk-chip" data-testid="area-reset">
                  <IconPin className="h-4 w-4" /> আমার এলাকা
                </button>
              )}
            </div>
          )}
          <p className="mb-2 text-sm font-semibold text-ink-soft" aria-live="polite">
            {lv.value != null ? `${lv.name} বদলান` : `${where}: ${lv.name} বেছে নিন`}
          </p>
          {lv.options.length > 14 && (
            <div className="relative mb-3">
              <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${lv.name}র নাম লিখুন`} aria-label={`${lv.name} খুঁজুন`} className="jk-field min-h-12 w-full pl-11 pr-4 text-base" />
            </div>
          )}
          {lv.options.length === 0 ? (
            <p className="rounded-2xl bg-overlay p-5 text-center text-[15px] text-ink-soft">এখানে আর ছোট এলাকার নাম নেই। এই পর্যন্তই দেখানো হবে।</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {shown.map((o) => {
                const on = lv.value === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      onPick(cur, o.value);
                      go(Math.min(cur + 1, levels.length - 1));
                    }}
                    className={`flex min-h-12 min-w-0 items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-left text-[15px] font-semibold leading-snug transition active:scale-[0.97] ${on ? 'bg-brand text-white' : 'bg-overlay text-ink hover:bg-overlay-strong'}`}
                  >
                    <span className="min-w-0 break-words">{o.label}</span>
                    {on && <IconCheck className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
              {shown.length === 0 && <p className="col-span-full py-4 text-center text-[15px] text-ink-soft">এই নামে কিছু নেই।</p>}
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
