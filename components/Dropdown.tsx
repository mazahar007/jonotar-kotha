'use client';

import { useEffect, useRef, useState } from 'react';

export interface DropdownOption {
  value: string;
  label: string;
}

/**
 * Themed dropdown (replaces the phone's native, dark full-screen picker).
 * Closes on outside tap / Esc; the open list scrolls and highlights the
 * current choice.
 */
export default function Dropdown({
  value,
  options,
  onChange,
  label,
  className = '',
  testId,
}: {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  label: string;
  className?: string;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`} data-testid={testId}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border bg-surface px-4 text-left text-sm text-ink outline-none transition ${
          open ? 'border-brand' : 'border-line'
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{current?.label}</span>
        <svg className={`h-4 w-4 shrink-0 text-ink-soft transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>
      {open && (
        <ul
          ref={listRef}
          role="listbox"
          aria-label={label}
          className="menu-dropdown absolute left-0 right-0 top-full z-40 mt-1.5 max-h-64 overflow-y-auto rounded-2xl p-1.5 shadow-xl shadow-black/30"
        >
          {options.map((o) => {
            const selected = o.value === value;
            return (
              <li
                key={o.value}
                role="option"
                aria-selected={selected}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-sm transition ${
                  selected ? 'bg-brand/15 font-bold text-ink' : 'text-ink-soft hover:bg-overlay hover:text-ink'
                }`}
              >
                <span className="min-w-0 truncate">{o.label}</span>
                {selected && <span aria-hidden className="text-brand">✓</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
