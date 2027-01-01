'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Tile } from './ui/ServiceTile';
import { SECTION_ID } from '@/lib/section-id';

const Sheet = dynamic(() => import('./ui/Sheet'), { ssr: false });

/** Scrolls to a section and stays with it while the ones above are still arriving. */
function goTo(key: string) {
  const el = document.getElementById(`ghat-${key}`);
  if (!el) return;
  const until = Date.now() + 2500;
  let stop = false;
  const end = () => (stop = true);
  for (const e of ['wheel', 'touchstart', 'keydown'] as const) window.addEventListener(e, end, { once: true, passive: true });
  const step = () => {
    if (stop) return;
    const board = el.querySelector('.jk-head') ?? el;
    const y = board.getBoundingClientRect().top - Math.min(170, innerHeight * 0.2);
    if (Math.abs(y) > 6) window.scrollTo({ top: scrollY + y, behavior: 'instant' });
    if (Date.now() < until) setTimeout(step, 120);
  };
  step();
}

/** Home: which section this is, and a list to jump to any other. */
export default function SectionGuide({ keys }: { keys: string[] }) {
  const [now, setNow] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const next = useRef<string | null>(null);
  const list = keys.filter((k) => SECTION_ID[k]);
  const sig = list.join();
  useEffect(() => {
    // the section that holds the middle of the screen
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          const k = e.target.id.slice(5);
          if (e.isIntersecting) setNow(k);
          else setNow((n) => (n === k ? null : n));
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    for (const k of sig.split(',')) {
      const el = document.getElementById(`ghat-${k}`);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [sig]);
  const id = now ? SECTION_ID[now] : undefined;
  const last = useRef(id);
  if (id) last.current = id;
  const show = last.current ?? SECTION_ID[list[0]];
  if (!show) return null;
  const close = () => {
    setOpen(false);
    const k = next.current;
    next.current = null;
    if (k) setTimeout(() => goTo(k), 30);
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`এখন ${show.name}। সব সেকশন দেখুন`} className="jk-guide" data-off={id ? undefined : ''} style={{ '--sc': show.color } as CSSProperties} data-testid="section-guide">
        <Tile icon={show.icon} tone="slate" size="sm" />
        <span className="min-w-0 truncate">{show.name}</span>
        <span aria-hidden className="text-[11px]">▲</span>
      </button>
      {open && (
        <Sheet title="হোমে কী কী আছে" onClose={close} testId="section-list">
          <ul className="grid gap-1 sm:grid-cols-2">
            {list.map((k) => {
              const s = SECTION_ID[k];
              return (
                <li key={k}>
                  <button type="button" onClick={() => { next.current = k; close(); }} aria-current={k === now ? 'true' : undefined} className={`flex min-h-14 w-full items-center gap-3 rounded-2xl p-2 text-left ${k === now ? 'bg-overlay-strong' : 'hover:bg-overlay'}`}>
                    <span className="jk-gtile" style={{ '--g1': `color-mix(in srgb, ${s.color} 78%, #fff)`, '--g2': s.color } as CSSProperties}>
                      <Tile icon={s.icon} tone="slate" size="sm" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-base font-bold leading-snug text-ink">{s.name}</span>
                      <span className="block text-[13px] leading-snug text-ink-soft">{s.does}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
    </>
  );
}
