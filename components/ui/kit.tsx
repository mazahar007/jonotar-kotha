'use client';

import { useState, type ReactNode } from 'react';
import ScrollRow from '../ScrollRow';
import { IconAlert, IconChevronDown, IconSearch, IconX } from '../icons';
import { bnNum } from '@/lib/time';

/** Lakh-style commas in Bangla digits: ২০,৬৭১ */
export const bnCount = (n: number) => bnNum(n.toLocaleString('en-IN'));

/** The one search box used by every list. */
export function SearchBox({ value, onChange, placeholder, label = 'খুঁজুন', testId }: { value: string; onChange: (v: string) => void; placeholder: string; label?: string; testId?: string }) {
  return (
    <div className="relative min-w-0 flex-1">
      <IconSearch className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        type="search"
        enterKeyHint="search"
        placeholder={placeholder}
        aria-label={label}
        data-testid={testId}
        className="jk-field min-h-[52px] w-full pl-12 pr-12 text-base [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="খোঁজা মুছুন" className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft hover:text-ink">
          <IconX className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

export interface ChipOption {
  value: string;
  label: string;
  n?: number;
  emoji?: string;
  /** a small colour dot (a Tailwind bg class) */
  dot?: string;
}
/** Filter chips: one row that slides, with the number of results on each. */
export function FilterChips({ value, onChange, options, label = 'ধরন', testId, wrap = false }: { value: string; onChange: (v: string) => void; options: ChipOption[]; label?: string; testId?: string; /** wide screens show every chip, on as many lines as it takes */ wrap?: boolean }) {
  return (
    <ScrollRow className={`${wrap ? 'lg:flex-wrap ' : ''}no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 [@media(pointer:fine)]:mx-0 [@media(pointer:fine)]:px-0`} testId={testId} role="group" ariaLabel={label}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value} className="jk-chip">
          {o.dot && <span aria-hidden className={`h-2.5 w-2.5 rounded-full ring-2 ring-white/25 ${o.dot}`} />}
          {o.emoji && <span aria-hidden>{o.emoji}</span>}
          {o.label}
          {o.n != null && <span className="jk-chip-n">{bnCount(o.n)}</span>}
        </button>
      ))}
    </ScrollRow>
  );
}

/** Where the data comes from and how far to trust it: one line, the rest on a tap. */
export function SourceNote({ title, children, testId }: { title: ReactNode; children: ReactNode; testId?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl bg-amber-500/10 text-ink ring-1 ring-inset ring-amber-500/25" data-testid={testId}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold leading-snug">
        <IconAlert className="h-5 w-5 shrink-0 text-amber-500" />
        <span className="min-w-0 flex-1">{title}</span>
        <IconChevronDown className={`h-5 w-5 shrink-0 text-ink-soft transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <p className="px-3.5 pb-3.5 pl-11 text-sm leading-relaxed text-ink-soft">{children}</p>}
    </div>
  );
}

/** Nothing to show: say so, and give the way out. */
export function EmptyBox({ title, text, children, emoji = '🔍', testId }: { title: string; text?: string; children?: ReactNode; emoji?: string; testId?: string }) {
  return (
    <div className="jk-card flex flex-col items-center px-6 py-10 text-center" data-testid={testId}>
      <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-full bg-overlay text-3xl">{emoji}</span>
      <p className="mt-4 text-lg font-bold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[15px] leading-relaxed text-ink-soft">{text}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

/** Grey cards in the shape of the real ones while the list loads. */
export function CardSkeletons({ n = 6, className = 'grid gap-3 md:grid-cols-2' }: { n?: number; className?: string }) {
  return (
    <div className={className} aria-busy="true">
      <span className="sr-only">লোড হচ্ছে…</span>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="jk-card p-4" aria-hidden>
          <div className="flex animate-pulse gap-3">
            <span className="h-12 w-12 shrink-0 rounded-2xl bg-overlay-strong" />
            <span className="flex-1 space-y-2.5 pt-1">
              <span className="block h-4 w-3/4 rounded-full bg-overlay-strong" />
              <span className="block h-3 w-1/2 rounded-full bg-overlay" />
              <span className="block h-3 w-2/3 rounded-full bg-overlay" />
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

/** When an entry was checked: green when recent, amber when it may be old. */
export function Trust({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] text-ink-soft">
      <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** Where an entry came from. It says nothing about checking, so it has a neutral dot. */
export function From({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] text-ink-soft">
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-brand" />
      <span className="min-w-0 break-words">{children}</span>
    </span>
  );
}
