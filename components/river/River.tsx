'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { measure, riverAt, type Layout } from './path';
import { firstMode, setMode, useMode } from './mode';

/**
 * The home page as one journey: a river runs down the whole page and every section is a landing
 * place on its bank. Text, cards and links are ordinary page content on top; this only paints the
 * land behind them, after the page is already usable, and stays still when nobody is moving.
 */
export default function River({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const mode = useMode();
  const [lay, setLay] = useState<Layout | null>(null);
  const [ready, setReady] = useState(false);
  const live = useRef<{ layout: (l: Layout) => void } | null>(null);

  useEffect(() => setMode(firstMode()), []);

  // where the sections are; again whenever a section loads and the page gets longer
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let id = 0;
    let last = '';
    const go = () => {
      cancelAnimationFrame(id);
      id = requestAnimationFrame(() => {
        const l = measure(el);
        const key = JSON.stringify([Math.round(l.w), Math.round(l.h), l.stops.map((s) => Math.round(s.y))]);
        if (key === last) return;
        last = key;
        setLay(l);
        live.current?.layout(l);
      });
    };
    const ro = new ResizeObserver(go);
    ro.observe(el);
    go();
    return () => {
      ro.disconnect();
      cancelAnimationFrame(id);
    };
  }, []);

  useEffect(() => {
    if (mode !== '3d' || !cv.current || !root.current) return;
    const canvas = cv.current;
    const el = root.current;
    let off = false;
    let end: (() => void) | undefined;
    const begin = () =>
      import('./run')
        .then(({ run }) => {
          if (off) return;
          const r = run(el, canvas, { onReady: () => setReady(true), onFail: () => setMode('flat') });
          live.current = r;
          end = r.stop;
          r.layout(measure(el));
        })
        .catch(() => setMode('flat'));
    // the page itself first; the land when the browser has nothing better to do
    const idle = () => {
      if (off) return;
      if ('requestIdleCallback' in window) requestIdleCallback(() => !off && begin(), { timeout: 2000 });
      else setTimeout(() => !off && begin(), 300);
    };
    if (document.readyState === 'complete') idle();
    else window.addEventListener('load', idle, { once: true });
    return () => {
      off = true;
      window.removeEventListener('load', idle);
      end?.();
      live.current = null;
      setReady(false);
    };
  }, [mode]);

  return (
    <div ref={root} className="jk-river section-fullbleed relative isolate overflow-clip" data-river={mode === '3d' ? (ready ? 'on' : 'wait') : mode}>
      {lay && !(mode === '3d' && ready) && <PlainRiver lay={lay} pictures={mode === 'flat'} />}
      {mode === '3d' && <canvas ref={cv} aria-hidden className="pointer-events-none absolute left-0 top-0 -z-10 block w-full" />}
      {children}
    </div>
  );
}

/** The same land without 3D: one drawn river and a still picture of each scene. */
function PlainRiver({ lay, pictures }: { lay: Layout; pictures: boolean }) {
  const pts: [number, number][] = [];
  for (let y = -40; y <= lay.h + 40; y += 24) pts.push([y, 0]);
  const side = (q: number, grow: number) => pts.map(([y]) => { const [x, w] = riverAt(lay, y); return `${(x + q * (w / 2) * grow).toFixed(1)} ${y}`; });
  const d = (grow: number) => `M${side(-1, grow).join('L')}L${side(1, grow).reverse().join('L')}Z`;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <svg width={lay.w} height={lay.h} className="absolute left-0 top-0">
        <path d={d(1)} style={{ fill: 'var(--bank)' }} />
        <path d={d(0.82)} style={{ fill: 'var(--water)' }} />
      </svg>
      {pictures &&
        lay.stops.map((s) => {
          const key = /^custom-/.test(s.key) ? 'custom' : s.key;
          const css = { left: s.x - s.k * 7, top: s.y - s.k * 6, width: s.k * 14, height: s.k * 9 };
          return ['light', 'dark'].map((t) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s.key + t} src={`/home/river/${key}-${t}.webp`} alt="" loading="lazy" decoding="async" style={css} className={`absolute max-w-none ${t === 'light' ? '[.dark_&]:hidden' : 'hidden [.dark_&]:block'}`} />
          ));
        })}
    </div>
  );
}

/** "থ্রিডি / সাধারণ" for the whole page */
export function RiverSwitch() {
  const mode = useMode();
  return (
    <div className="flex rounded-full border border-line bg-surface p-0.5" role="group" aria-label="পাতার ছবি কীভাবে দেখবেন">
      {(['3d', 'flat'] as const).map((k) => (
        <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k, true)} className={`min-h-10 rounded-full px-3.5 text-[13px] font-bold transition ${mode === k ? 'bg-ink text-[var(--bg)]' : 'text-ink-soft'}`}>
          {k === '3d' ? 'থ্রিডি' : 'সাধারণ'}
        </button>
      ))}
    </div>
  );
}
