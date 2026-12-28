'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { openStage, type G, type Paint, type Stage } from './stage';

/**
 * একটি ৩ডি দৃশ্যের জায়গা। পর্দার কাছে এলে তবেই GPU নেয়, দূরে গেলে ছেড়ে দেয়,
 * তাই এক পাতায় কয়েকটি দৃশ্য থাকলেও একসঙ্গে দু-একটির বেশি চলে না।
 * ৩ডি না চললে কিছুই দেখায় না; একই তথ্য পাশের লেখায় সব সময় থাকে।
 */
export default function Stage3D({ label, className = '', cam, limit, setup, watch, children, onTap, testid, onFail }: {
  label: string;
  className?: string;
  cam: G['cam'];
  /** কতটা ঘোরানো যাবে; না দিলে ঘোরে না */
  limit?: { yaw: number; pitch: [number, number] };
  setup: (g: G) => Paint;
  /** এগুলো বদলালে আবার আঁকে (setup নতুন করে চলে না, তাই সে মান ref থেকে পড়ে) */
  watch: unknown[];
  children?: ReactNode;
  onTap?: (x: number, y: number, g: G) => void;
  testid?: string;
  onFail?: () => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const st = useRef<Stage | null>(null);
  const [run, setRun] = useState(0);
  const [bad, setBad] = useState(false);
  const live = useRef({ setup, onFail, cam });
  live.current = { setup, onFail, cam };
  const turned = useRef<{ yaw: number; pitch: number } | null>(null);
  const shown = run % 2 === 1;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // বিজোড় = চালু, জোড় = বন্ধ; প্রতিবার নতুন canvas লাগে, ছেড়ে দেওয়া canvas আবার চলে না
    const io = new IntersectionObserver((e) => {
      const on = e[e.length - 1].isIntersecting;
      setRun((n) => (n % 2 === 1) === on ? n : n + 1);
    }, { rootMargin: '120px' });
    io.observe(el);
    return () => io.disconnect();
  }, [bad]);

  useEffect(() => {
    if (!shown || !cv.current) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fail = () => {
      setBad(true);
      live.current.onFail?.();
    };
    const s = openStage(cv.current, still, { ...live.current.cam, ...turned.current }, (g) => live.current.setup(g), fail);
    if (!s) return fail();
    st.current = s;
    return () => {
      st.current = null;
      s.stop();
    };
  }, [shown, run]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => st.current?.ask(), watch);

  const drag = useRef<{ x: number; y: number; far: number } | null>(null);
  const turn = (dx: number, dy: number) => {
    const s = st.current;
    if (!s || !limit) return;
    s.turn(dx, dy);
    const c = s.g.cam;
    c.yaw = Math.max(cam.yaw - limit.yaw, Math.min(cam.yaw + limit.yaw, c.yaw));
    c.pitch = Math.max(limit.pitch[0], Math.min(limit.pitch[1], c.pitch));
    turned.current = { yaw: c.yaw, pitch: c.pitch };
  };
  if (bad) return null;
  return (
    <div ref={box} className={`wx-stage relative overflow-hidden ${className}`} data-testid={testid} data-on={shown ? 1 : 0}>
      {shown && (
        <canvas
          key={run}
          ref={cv}
          className={`absolute inset-0 block h-full w-full ${limit ? 'wx-turn' : ''}`}
          role="img"
          tabIndex={limit ? 0 : undefined}
          aria-label={limit ? `${label} বাম-ডান তীর চাপলে ঘোরে।` : label}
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
            turn(dx * 0.007, e.pointerType === 'mouse' ? dy * 0.004 : 0);
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            drag.current = null;
            if (!d || d.far > 8 || !st.current || !onTap) return;
            const r = e.currentTarget.getBoundingClientRect();
            onTap(e.clientX - r.left, e.clientY - r.top, st.current.g);
          }}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key];
            if (!k || !limit) return;
            e.preventDefault();
            turn(k[0], k[1]);
          }}
        />
      )}
      {children}
    </div>
  );
}
