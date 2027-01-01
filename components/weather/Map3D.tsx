'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { DISTRICTS } from '@/lib/weather/places';
import { createScene, type Scene } from './scene';

/** সমতল মানচিত্রে যা রং দিয়ে বোঝায়, এখানে সেটাই উচ্চতা দিয়েও */
export interface Map3DProps {
  /** প্রতি জেলা, DISTRICTS-এর ক্রমে */
  fills: string[];
  heights: number[];
  rain: number[];
  codes: number[];
  labels: string[];
  day: boolean;
  sel: string;
  warned: Set<string>;
  title: string;
  onPick: (id: string) => void;
  onFail: () => void;
}
/** সব সময় নাম দেখানো: বিভাগীয় শহর আর কক্সবাজার */
const NAMED = ['dhaka', 'mymensingh', 'chattogram', 'rajshahi', 'khulna', 'sylhet', 'rangpur', 'barishal', 'coxsbazar'];
const INDEX = new Map(DISTRICTS.map((d, i) => [d.id, i]));

/** CSS রং (color-mix, var) → WebGL-এর সংখ্যা, ব্রাউজারকে দিয়েই হিসাব করিয়ে */
function reader(host: HTMLElement) {
  const probe = document.createElement('i');
  probe.style.display = 'none';
  host.appendChild(probe);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  const seen = new Map<string, [number, number, number]>();
  return {
    rgb(css: string): [number, number, number] {
      const had = seen.get(css);
      if (had) return had;
      probe.style.backgroundColor = css;
      g.fillStyle = '#64748b';
      g.fillStyle = getComputedStyle(probe).backgroundColor;
      g.fillRect(0, 0, 1, 1);
      const [r, a, b] = g.getImageData(0, 0, 1, 1).data;
      const v: [number, number, number] = [r / 255, a / 255, b / 255];
      seen.set(css, v);
      return v;
    },
    clear: () => seen.clear(),
    remove: () => probe.remove(),
  };
}

export default function Map3D(p: Map3DProps) {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const names = useRef<(HTMLSpanElement | null)[]>([]);
  const scene = useRef<Scene | null>(null);
  const read = useRef<ReturnType<typeof reader> | null>(null);
  const live = useRef(p);
  live.current = p;
  const [theme, setTheme] = useState(0);
  const selI = INDEX.get(p.sel) ?? -1;
  const shown = useMemo(() => [...new Set([selI, ...NAMED.map((id) => INDEX.get(id)!)])].filter((i) => i >= 0), [selI]);
  const shownRef = useRef(shown);
  shownRef.current = shown;

  useEffect(() => {
    const el = cv.current;
    const host = box.current;
    if (!el || !host) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    /** নামগুলো ব্লকের মাথায় বসাই; একটার ওপর আরেকটা পড়লে পরেরটা লুকাই */
    const place = () => {
      const put: [number, number, number, number][] = [];
      shownRef.current.forEach((i, k) => {
        const n = names.current[k];
        if (!n || !scene.current) return;
        const [x, y] = scene.current.spot(i);
        const [w, h] = [n.offsetWidth, n.offsetHeight];
        const r: [number, number, number, number] = [x - w / 2, y - h - 4, x + w / 2, y - 4];
        const out = r[0] < 2 || r[2] > host.clientWidth - 2 || r[1] < 2 || r[3] > host.clientHeight - 2;
        const over = put.some((q) => r[0] < q[2] + 3 && r[2] + 3 > q[0] && r[1] < q[3] + 2 && r[3] + 2 > q[1]);
        const ok = k === 0 ? !out : !out && !over;
        n.style.transform = `translate(${r[0].toFixed(1)}px,${r[1].toFixed(1)}px)`;
        n.style.visibility = ok ? 'visible' : 'hidden';
        if (ok) put.push(r);
      });
    };
    const s = createScene(el, DISTRICTS, still, place, () => live.current.onFail());
    if (!s) {
      live.current.onFail();
      return;
    }
    scene.current = s;
    read.current = reader(host);
    const io = new IntersectionObserver((e) => s.show(e[e.length - 1].isIntersecting));
    io.observe(el);
    const mo = new MutationObserver(() => {
      read.current?.clear();
      setTheme((x) => x + 1);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    setTheme((x) => x + 1);
    return () => {
      io.disconnect();
      mo.disconnect();
      read.current?.remove();
      scene.current = null;
      s.stop();
    };
  }, []);

  useEffect(() => {
    const r = read.current;
    if (!scene.current || !r) return;
    scene.current.set({ h: p.heights, rgb: p.fills.map((f) => r.rgb(f)), rain: p.rain, code: p.codes, day: p.day, sel: selI, warned: [...p.warned].map((id) => INDEX.get(id) ?? -1).filter((i) => i >= 0) });
  }, [p.heights, p.fills, p.rain, p.codes, p.day, p.warned, p.labels, selI, theme]);

  const drag = useRef<{ x: number; y: number; far: number } | null>(null);
  const btn = 'flex h-11 w-11 items-center justify-center rounded-xl bg-black/45 text-xl font-bold text-white backdrop-blur transition hover:bg-black/65';
  return (
    <div ref={box} className="wx-sky wx-3d relative overflow-hidden rounded-2xl" data-sky="clear" data-day={p.day ? 1 : 0} data-testid="wx-3d">
      <canvas
        ref={cv}
        className="wx-3d-cv block w-full"
        role="img"
        tabIndex={0}
        aria-label={`${p.title}। বাম-ডান তীর চাপলে ঘোরে। সব জেলার সংখ্যা নিচের তালিকায় আছে।`}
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
          // আঙুলে ওপর-নিচ টানলে পাতা স্ক্রল হয়, ঘোরে শুধু পাশে টানলে
          scene.current?.turn(dx * 0.008, e.pointerType === 'mouse' ? dy * 0.005 : 0);
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d || d.far > 8 || !scene.current) return;
          const r = e.currentTarget.getBoundingClientRect();
          const i = scene.current.pick(e.clientX - r.left, e.clientY - r.top);
          if (i >= 0) p.onPick(DISTRICTS[i].id);
        }}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
          if (!k) return;
          e.preventDefault();
          scene.current?.turn(k[0], k[1]);
        }}
      />
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {shown.map((i, k) => (
          <span key={DISTRICTS[i].id} ref={(n) => void (names.current[k] = n)} className={`wx-3d-name ${k === 0 && i === selI ? 'wx-3d-on' : ''}`}>
            {DISTRICTS[i].name} <b>{p.labels[i]}</b>
          </span>
        ))}
      </div>
      <div className="absolute right-2 top-2 flex flex-col gap-1.5">
        <button type="button" className={btn} onClick={() => scene.current?.zoom(0.85)} aria-label="কাছে আনুন">+</button>
        <button type="button" className={btn} onClick={() => scene.current?.zoom(1.18)} aria-label="দূরে নিন">−</button>
        <button type="button" className={btn} onClick={() => scene.current?.home()} aria-label="আগের মতো করুন">⟲</button>
      </div>
    </div>
  );
}
