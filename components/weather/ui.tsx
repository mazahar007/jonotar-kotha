'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export const card = 'rounded-3xl border border-line bg-surface p-4 sm:p-6';

/** একটি অংশ: শিরোনাম, এক লাইনের ব্যাখ্যা, ভেতরের জিনিস */
export function Block({ id, icon, title, note, right, children }: { id: string; icon: string; title: string; note?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className={`wx-anchor ${card}`} aria-labelledby={`${id}-h`} data-testid={`wx-${id}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-h`} className="text-xl font-bold leading-snug text-ink sm:text-2xl">
            <span aria-hidden className="mr-2">
              {icon}
            </span>
            {title}
          </h2>
          {note ? <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">{note}</p> : null}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

/** পর্দার কাছে এলে তবেই true: নিচের অংশের তথ্য আগে থেকে নামিয়ে ডেটা খরচ করি না */
export function useSeen<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return;
    if (!('IntersectionObserver' in window)) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setSeen(true), { rootMargin: '300px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen];
}

export function Fail({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong px-4 py-5 text-sm text-ink-soft" role="status" data-testid="wx-fail">
      <p>{text}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-3 min-h-11 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink transition hover:bg-overlay">
          আবার চেষ্টা করুন
        </button>
      )}
    </div>
  );
}

export const Bone = ({ className = 'h-32' }: { className?: string }) => <div aria-hidden className={`animate-pulse rounded-2xl bg-overlay ${className}`} />;

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; t: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-overlay p-1" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={`min-h-11 shrink-0 rounded-xl px-3.5 text-sm font-bold transition ${value === o.v ? 'bg-[#2563eb] text-white shadow' : 'text-ink-soft hover:text-ink'}`}
        >
          {o.t}
        </button>
      ))}
    </div>
  );
}
