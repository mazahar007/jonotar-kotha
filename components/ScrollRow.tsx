'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * A horizontally scrolling row that also works with a mouse: ‹ › arrow buttons
 * appear on the side that has more items (pointer devices only), over a soft
 * fade so that no item is half hidden. The mouse wheel keeps scrolling the page.
 */
export default function ScrollRow({
  children,
  className = '',
  testId,
  role,
  ariaLabel,
}: {
  children: React.ReactNode;
  className?: string;
  testId?: string;
  role?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    // only a change draws again, not every step of a swipe
    setEdge((e) => (e.left === left && e.right === right ? e : { left, right }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const c of Array.from(el.children)) ro.observe(c);
    const mo = new MutationObserver(measure);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, [measure]);

  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.7), behavior: 'smooth' });
  };

  const btn =
    'absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-lg font-bold text-ink shadow-md transition hover:bg-overlay active:scale-90 [@media(pointer:fine)]:flex';

  return (
    <div className="relative">
      {edge.left && (
        <>
          <button type="button" aria-label="আগের গুলো দেখুন" onClick={() => go(-1)} className={`${btn} left-0`} data-testid={testId ? `${testId}-prev` : undefined}>
            ‹
          </button>
        </>
      )}
      <div ref={ref} className={`jk-row ${className}`} data-l={edge.left || undefined} data-r={edge.right || undefined} data-testid={testId} role={role} aria-label={ariaLabel}>
        {children}
      </div>
      {edge.right && (
        <>
          <button type="button" aria-label="আরও দেখুন" onClick={() => go(1)} className={`${btn} right-0`} data-testid={testId ? `${testId}-next` : undefined}>
            ›
          </button>
        </>
      )}
    </div>
  );
}
