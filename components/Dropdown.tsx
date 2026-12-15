'use client';

import { useEffect, useRef, useState } from 'react';

export interface DropdownOption {
  value: string;
  label: string;
  /** Heading shown above the first option of each group. */
  group?: string;
  disabled?: boolean;
}

const CHEVRON = (
  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
);

/** Close an open popup on an outside tap or Esc. */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close, ref]);
}

const LIST_CLS = 'menu-dropdown absolute left-0 right-0 top-full z-40 mt-1.5 max-h-64 overflow-y-auto rounded-2xl p-1.5 shadow-xl shadow-black/30';
const itemCls = (selected: boolean) =>
  `flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-sm transition ${
    selected ? 'bg-brand/15 font-bold text-ink' : 'text-ink-soft hover:bg-overlay hover:text-ink'
  }`;

/**
 * Themed dropdown (replaces the phone's native, dark full-screen picker).
 * Closes on outside tap / Esc; the open list scrolls to and highlights the
 * current choice. Long lists (over 10) get a search box.
 */
export default function Dropdown({
  value,
  options,
  onChange,
  label,
  className = '',
  testId,
  disabled = false,
  compact = false,
  placeholder,
  id,
}: {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  label: string;
  className?: string;
  testId?: string;
  disabled?: boolean;
  /** Smaller trigger for dense admin forms. */
  compact?: boolean;
  /** Shown when `value` matches no option. */
  placeholder?: string;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const current = options.find((o) => o.value === value);
  const searchable = options.length > 10;
  const shown = q.trim() ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())) : options;
  useDismiss(open, () => setOpen(false), ref);

  useEffect(() => {
    if (!open) {
      setQ('');
      return;
    }
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  return (
    <div ref={ref} className={`relative ${className}`} data-testid={testId}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        id={id}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 border bg-surface text-left text-sm text-ink outline-none transition disabled:cursor-not-allowed disabled:opacity-55 ${
          compact ? 'min-h-11 rounded-xl px-3' : 'min-h-12 rounded-2xl px-4'
        } ${open ? 'border-brand' : 'border-line'}`}
      >
        <span className={`min-w-0 flex-1 truncate ${current ? '' : 'text-ink-soft'}`}>{current?.label ?? placeholder ?? label}</span>
        <svg className={`h-4 w-4 shrink-0 text-ink-soft transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden>
          {CHEVRON}
        </svg>
      </button>
      {open && (
        // preventDefault: inside a <label>, a tap here must not re-click the trigger
        <div className={LIST_CLS} onClick={(e) => e.preventDefault()}>
          {searchable && (
            <input
              // desktop only: on phones focusing would pop the keyboard over the list
              autoFocus={typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="খুঁজুন…"
              aria-label={`${label} খুঁজুন`}
              className="mb-1.5 min-h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
            />
          )}
          <ul ref={listRef} role="listbox" aria-label={label}>
            {shown.map((o, i) => {
              const selected = o.value === value;
              const head = o.group && o.group !== shown[i - 1]?.group ? o.group : null;
              return (
                <li key={`${o.group ?? ''}|${o.value}`} role="presentation">
                  {head && <p className="px-3.5 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-wide text-ink-soft">{head}</p>}
                  <div
                    role="option"
                    aria-selected={selected}
                    aria-disabled={o.disabled || undefined}
                    onClick={() => {
                      if (o.disabled) return;
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={`${itemCls(selected)} ${o.disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <span className="min-w-0 truncate">{o.label}</span>
                    {selected && <span aria-hidden className="text-brand">✓</span>}
                  </div>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-3.5 py-3 text-sm text-ink-soft">কিছু পাওয়া যায়নি</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/**
 * Free-text field with a themed suggestion list under it (instead of the
 * browser's native datalist). The typed text is always kept.
 */
export function SuggestInput({
  value,
  onChange,
  suggestions,
  label,
  placeholder,
  disabled = false,
  maxLength,
  className = '',
}: {
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  label: string;
  placeholder?: string;
  disabled?: boolean;
  maxLength?: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), ref);
  const t = value.trim().toLowerCase();
  const shown = suggestions.filter((s) => !t || (s.toLowerCase().includes(t) && s.toLowerCase() !== t)).slice(0, 30);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <input
        value={value}
        aria-label={label}
        disabled={disabled}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none transition focus:border-brand disabled:cursor-not-allowed disabled:opacity-55"
      />
      {open && !disabled && shown.length > 0 && (
        <ul role="listbox" aria-label={label} className={LIST_CLS} onClick={(e) => e.preventDefault()}>
          {shown.map((s) => (
            <li key={s} role="option" aria-selected={s === value} onClick={() => { onChange(s); setOpen(false); }} className={itemCls(s === value)}>
              <span className="min-w-0 truncate">{s}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
