'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { SceneApi, SceneMaker, Stage } from './stage';

export interface Label3D {
  id: string;
  text: ReactNode;
  /** যত কম, তত আগে জায়গা পায় */
  rank?: number;
  tone?: 'plain' | 'on' | 'good' | 'bad' | 'warn' | 'dim';
}

const KEY = 'jk_3d';
type Mode = 'wait' | 'ask' | '3d' | 'flat';

/** এক দমে সব না বানিয়ে মাঝে মাঝে ছাড়ি, যাতে তখনও চাপ আর স্ক্রল কাজ করে */
const breath = () => new Promise<void>((r) => setTimeout(r, 0));

/** WebGL আছে কি না, আর ভিজিটর নিজে সাধারণ ভিউ বেছেছেন কি না */
function firstMode(): Mode {
  try {
    if (localStorage.getItem(KEY) === '0') return 'flat';
  } catch {
    /* storage unavailable */
  }
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2');
  if (!gl) return 'flat';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  // ডেটা সাশ্রয় চালু থাকলে থ্রিডি নিজে থেকে নামে না
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ? 'ask' : '3d';
}

/**
 * থ্রিডি দৃশ্যের বাক্স। three.js আর দৃশ্যের কোড শুধু বাক্সটা পর্দার কাছে এলে নামে।
 * থ্রিডি না চললে, বা ভিজিটর "সাধারণ" বাছলে, `flat` দেখায়।
 */
export default function Scene3D<D>({
  load,
  data,
  labels = [],
  label,
  onPick,
  flat,
  height = 'h-[380px] sm:h-[460px] lg:h-[520px]',
  children,
  below,
  hint = 'টেনে ঘোরান, চাপ দিয়ে বেছে নিন',
  testId,
}: {
  load: () => Promise<{ default: SceneMaker<D> }>;
  data: D;
  labels?: Label3D[];
  /** স্ক্রিন রিডারের জন্য দৃশ্যের বর্ণনা */
  label: string;
  onPick?: (id: string) => void;
  flat: ReactNode;
  height?: string;
  /** দৃশ্যের ওপরে বসা বাড়তি জিনিস */
  children?: ReactNode;
  /** দৃশ্যের ঠিক নিচে, শুধু থ্রিডি চললে */
  below?: ReactNode;
  hint?: string;
  testId?: string;
}) {
  const [mode, setMode] = useState<Mode>('wait');
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<Stage | null>(null);
  const api = useRef<SceneApi<D> | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);
  const spans = useRef(new Map<string, HTMLElement>());
  const live = useRef({ data, labels, onPick });
  live.current = { data, labels, onPick };

  useEffect(() => setMode(firstMode()), []);
  useEffect(() => {
    if (mode !== '3d' || near || !box.current) return;
    // পাতার লেখা আর তালিকা আগে, থ্রিডির কোড তার পরে
    let stop = () => {};
    const go = () => {
      const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
      let off = false;
      const f = () => !off && setNear(true);
      if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 1200 });
      else setTimeout(f, 250);
      return () => (off = true);
    };
    const io = new IntersectionObserver(
      (e) => {
        if (!e.some((x) => x.isIntersecting)) return;
        io.disconnect();
        if (document.readyState === 'complete') stop = go();
        else {
          const f = () => (stop = go());
          window.addEventListener('load', f, { once: true });
          stop = () => window.removeEventListener('load', f);
        }
      },
      { rootMargin: '300px' }
    );
    io.observe(box.current);
    return () => {
      io.disconnect();
      stop();
    };
  }, [mode, near]);

  const fail = useCallback(() => {
    setBroken(true);
    setMode('flat');
  }, []);

  /** লেবেলগুলো জিনিসের মাথায় বসাই; একটার ওপর আরেকটা পড়লে কম দরকারিটা লুকাই */
  const place = useCallback(() => {
    const s = stage.current;
    const a = api.current;
    if (!s || !a) return;
    const put: number[][] = [];
    const b = bar.current;
    if (b) put.push([b.offsetLeft, b.offsetTop, b.offsetLeft + b.offsetWidth, b.offsetTop + b.offsetHeight]);
    const order = [...live.current.labels].sort((x, y) => (x.rank ?? 5) - (y.rank ?? 5));
    for (const l of order) {
      const n = spans.current.get(l.id);
      if (!n) continue;
      const at = a.anchor(l.id);
      const p = at && s.spot(at);
      if (!p) {
        n.style.visibility = 'hidden';
        continue;
      }
      const w = n.offsetWidth;
      const h = n.offsetHeight;
      const must = (l.rank ?? 5) <= 0;
      let [x, y] = [p[0] - w / 2, p[1] - h - 4];
      const off = p[0] < -10 || p[0] > s.W + 10 || p[1] < -10 || p[1] > s.H + 30;
      x = Math.max(4, Math.min(s.W - w - 4, x));
      y = Math.max(4, Math.min(s.H - h - 4, y));
      const hit = put.some((q) => x < q[2] + 3 && x + w + 3 > q[0] && y < q[3] + 2 && y + h + 2 > q[1]);
      const ok = !off && (!hit || must);
      n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      n.style.visibility = ok ? 'visible' : 'hidden';
      if (ok) put.push([x, y, x + w, y + h]);
    }
  }, []);

  useEffect(() => {
    if (mode !== '3d' || !near || !cv.current) return;
    const el = cv.current;
    let gone = false;
    let io: IntersectionObserver | null = null;
    let mo: MutationObserver | null = null;
    (async () => {
      try {
        const [{ Stage: S }, { default: make }] = await Promise.all([import('./stage'), load()]);
        await breath();
        if (gone) return;
        const isDark = () => document.documentElement.classList.contains('dark');
        const s = new S(el, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, dark: isDark(), onFrame: place, onLost: fail });
        stage.current = s;
        await breath();
        if (gone) return s.stop();
        api.current = make(s);
        api.current.set(live.current.data);
        io = new IntersectionObserver((e) => s.show(e[e.length - 1].isIntersecting));
        io.observe(el);
        mo = new MutationObserver(() => {
          if (isDark() === s.dark) return;
          s.setDark(isDark());
          api.current?.set(live.current.data);
        });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        setReady(true);
      } catch (e) {
        console.error('3d scene:', e);
        if (!gone) fail();
      }
    })();
    return () => {
      gone = true;
      io?.disconnect();
      mo?.disconnect();
      stage.current?.stop();
      stage.current = null;
      api.current = null;
      setReady(false);
    };
    // load is a stable module-level import per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, near, place, fail]);

  useEffect(() => {
    api.current?.set(data);
  }, [data]);
  useEffect(() => stage.current?.draw(), [labels, ready]);

  function choose(m: '3d' | 'flat') {
    setMode(m);
    try {
      localStorage.setItem(KEY, m === '3d' ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
  }

  const drag = useRef<{ x: number; y: number; far: number } | null>(null);
  const btn =
    'flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface/90 text-lg font-bold text-ink shadow-lg backdrop-blur transition hover:border-line-strong active:scale-95';
  const flatOn = mode === 'flat';

  return (
    <div data-testid={testId}>
      {!broken && (
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-xs text-ink-soft">{flatOn ? '' : hint}</p>
          <div className="flex shrink-0 rounded-full border border-line bg-surface p-0.5" role="group" aria-label="কীভাবে দেখবেন">
            {(['3d', 'flat'] as const).map((k) => {
              const on = k === 'flat' ? flatOn : !flatOn;
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => choose(k)} className={`min-h-11 rounded-full px-4 text-xs font-bold transition ${on ? 'bg-ink text-[var(--bg)]' : 'text-ink-soft hover:text-ink'}`}>
                  {k === '3d' ? 'থ্রিডি' : 'সাধারণ'}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {flatOn ? (
        flat
      ) : (
        <div ref={box} className={`jk3d relative isolate overflow-hidden rounded-3xl border border-line ${height}`}>
          {mode === 'ask' ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm text-ink-soft">আপনার ফোনে ডেটা সাশ্রয় চালু আছে।</p>
              <button type="button" onClick={() => choose('3d')} className="btn-gradient min-h-11 rounded-xl px-5 text-sm font-bold">
                থ্রিডি খুলুন
              </button>
            </div>
          ) : (
            <>
              <canvas
                ref={cv}
                className="absolute inset-0 h-full w-full cursor-grab outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand active:cursor-grabbing"
                style={{ touchAction: 'pan-y' }}
                role="img"
                tabIndex={0}
                aria-label={label}
                onPointerDown={(e) => {
                  drag.current = { x: e.clientX, y: e.clientY, far: 0 };
                  if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d) return;
                  const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
                  d.far += Math.abs(dx) + Math.abs(dy);
                  d.x = e.clientX;
                  d.y = e.clientY;
                  // আঙুলে ওপর-নিচ টানলে পাতা স্ক্রল হয়, দৃশ্য ঘোরে পাশে টানলে
                  if (d.far > 6) stage.current?.turn(dx * 0.007, e.pointerType === 'mouse' ? dy * 0.005 : 0);
                }}
                onPointerUp={(e) => {
                  const d = drag.current;
                  drag.current = null;
                  if (!d || d.far > 8 || !stage.current) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const id = stage.current.pick(e.clientX - r.left, e.clientY - r.top);
                  if (id != null) live.current.onPick?.(id);
                }}
                onPointerCancel={() => (drag.current = null)}
                onKeyDown={(e) => {
                  const k = ({ ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] } as Record<string, number[]>)[e.key];
                  if (!k) return;
                  e.preventDefault();
                  stage.current?.turn(k[0], k[1]);
                }}
              />
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
                {labels.map((l) => (
                  <span
                    key={l.id}
                    ref={(n) => {
                      if (n) spans.current.set(l.id, n);
                      else spans.current.delete(l.id);
                    }}
                    className="jk3d-label"
                    data-tone={l.tone ?? 'plain'}
                    style={{ visibility: 'hidden' }}
                  >
                    {l.text}
                  </span>
                ))}
              </div>
              {!ready && <p className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-ink-soft">থ্রিডি খুলছে…</p>}
              <div ref={bar} className="absolute bottom-3 right-3 flex gap-1.5 sm:bottom-auto sm:top-3 sm:flex-col">
                <button type="button" className={btn} onClick={() => stage.current?.zoom(0.82)} aria-label="কাছে আনুন">+</button>
                <button type="button" className={btn} onClick={() => stage.current?.zoom(1.22)} aria-label="দূরে নিন">−</button>
                <button type="button" className={btn} onClick={() => stage.current?.reset()} aria-label="শুরুর জায়গায় ফিরুন">⟲</button>
              </div>
              {children}
            </>
          )}
        </div>
      )}
      {!flatOn && below}
      {broken && <p className="mt-2 text-xs text-ink-soft">এই ব্রাউজারে থ্রিডি চলছে না, তাই সাধারণ ভিউ দেখানো হচ্ছে।</p>}
    </div>
  );
}
