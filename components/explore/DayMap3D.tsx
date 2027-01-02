'use client';

import { useEffect, useRef, useState } from 'react';
import { DISTRICT, KINDS, type Place } from '@/lib/explore/data';
import type { Trip } from '@/lib/explore/plan';
import { bnNum } from '@/lib/time';
import type { DayScene, Mark } from './dayScene';
import { kmText } from './km';

export interface DayRow {
  p: Place;
  trip: Trip;
}

/** The day-trip map. Pins, distances and the list below it all speak of the same places. */
export default function DayMap3D({ from, rows, picked, hot, onPick, onFail }: { from: string; rows: DayRow[]; picked: string | null; hot: string | null; onPick(id: string | null): void; onFail(): void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const lines = useRef<SVGSVGElement>(null);
  const scene = useRef<DayScene | null>(null);
  const [ready, setReady] = useState(false);
  const cb = useRef({ onFail, picked });
  cb.current = { onFail, picked };

  /** Put each label above its pin, moving it up where two would overlap, with a thin line back to the pin. */
  const place = useRef((marks: Mark[]) => {
    const box = layer.current;
    const svg = lines.current;
    if (!box || !svg) return;
    const W = box.clientWidth;
    const H = box.clientHeight;
    const taken: [number, number, number, number][] = [];
    const seen: Record<string, HTMLElement> = {};
    for (const el of box.querySelectorAll<HTMLElement>('[data-mark]')) seen[el.dataset.mark!] = el;
    for (const l of svg.querySelectorAll<SVGLineElement>('line')) l.style.display = 'none';
    // chosen first, then from the front of the scene to the back
    const order = [...marks].sort((a, b) => Number(b.id === cb.current.picked) - Number(a.id === cb.current.picked) || Number(a.id.startsWith('ring')) - Number(b.id.startsWith('ring')) || b.y - a.y);
    for (const m of order) {
      const el = seen[m.id];
      if (!el) continue;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const ring = m.id.startsWith('ring');
      const x = ring ? m.x - w / 2 : Math.max(4, Math.min(W - w - 4, m.x - w / 2));
      let y = ring ? m.y - h / 2 : m.y - h - 6;
      const hits = () => taken.find(([a, b, c, d]) => x < a + c + 3 && x + w + 3 > a && y < b + d + 3 && y + h + 3 > b);
      if (ring) {
        // a ring number is only a help: drop it rather than cover a place
        el.style.visibility = hits() || x < 0 || x + w > W || y + h > H ? 'hidden' : 'visible';
      } else {
        for (let i = 0, t = hits(); t && i < 12; i++, t = hits()) y = t[1] - h - 4;
        if (y < 4) {
          // no room above: go below instead
          y = m.y + 8;
          for (let i = 0, t = hits(); t && i < 12; i++, t = hits()) y = t[1] + t[3] + 4;
        }
        el.style.visibility = 'visible';
        const l = svg.querySelector<SVGLineElement>(`line[data-line="${m.id}"]`);
        if (l && Math.abs(y + h - m.y) > 14) {
          l.style.display = '';
          l.setAttribute('x1', `${x + w / 2}`);
          l.setAttribute('y1', `${y > m.y ? y : y + h}`);
          l.setAttribute('x2', `${m.x}`);
          l.setAttribute('y2', `${m.y}`);
        }
      }
      if (el.style.visibility !== 'hidden') taken.push([x, y, w, h]);
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
  });

  useEffect(() => {
    let dead = false;
    let seer: IntersectionObserver | null = null;
    const build = async () => {
      try {
        const { createDayScene } = await import('./dayScene');
        if (dead || !cv.current) return;
        const s = createDayScene(cv.current, {
          dark: document.documentElement.classList.contains('dark'),
          lite: matchMedia('(pointer: coarse)').matches || innerWidth < 800,
          still: matchMedia('(prefers-reduced-motion: reduce)').matches,
          onMarks: (m) => place.current(m),
          onLost: () => cb.current.onFail(),
        });
        scene.current = s;
        seer = new IntersectionObserver(([e]) => s.run(e.isIntersecting));
        seer.observe(cv.current);
        setReady(true);
      } catch (e) {
        console.error('day map failed:', e);
        if (!dead) cb.current.onFail();
      }
    };
    build();
    return () => {
      dead = true;
      seer?.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready) scene.current?.set(from, rows.map(({ p }) => ({ id: p.id, lat: p.lat, lng: p.lng, color: KINDS[p.kind].color })));
  }, [ready, from, rows]);
  useEffect(() => {
    if (ready) scene.current?.select(picked);
  }, [ready, picked, from, rows]);
  useEffect(() => scene.current?.hot(hot), [hot, ready]);

  // one finger or the mouse turns the map sideways; up and down still scrolls the page
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const tool = 'flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface/90 text-lg font-bold text-ink';
  return (
    <div className="relative h-[25rem] overflow-hidden rounded-2xl border border-line sm:h-[30rem]" data-testid="day-map" data-ready={ready}>
      <canvas
        ref={cv}
        className="absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
        role="img"
        aria-label={`${DISTRICT[from].name} আর কাছের ${bnNum(rows.length)}টি জায়গার থ্রিডি ম্যাপ, দূরত্বসহ। একই তথ্য নিচের তালিকায় আছে।`}
        onPointerDown={(e) => {
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          scene.current?.turn((e.clientX - d.x) * 0.008, e.pointerType === 'mouse' ? (e.clientY - d.y) * 0.005 : 0);
          d.x = e.clientX;
          d.y = e.clientY;
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
      <svg ref={lines} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        {[...rows.map((r) => r.p.id), 'home'].map((id) => (
          <line key={id} data-line={id} stroke="var(--ink-soft)" strokeWidth="1.5" style={{ display: 'none' }} />
        ))}
      </svg>
      <div ref={layer} className="pointer-events-none absolute inset-0 overflow-hidden text-ink">
        <span data-mark="home" className="btn-gradient invisible absolute left-0 top-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold sm:text-sm">{DISTRICT[from].name} শহর</span>
        {rows.map(({ p, trip }) => {
          const on = picked === p.id;
          return (
            <button
              key={p.id}
              type="button"
              data-mark={p.id}
              onClick={() => onPick(on ? null : p.id)}
              aria-pressed={on}
              aria-label={`${p.name}, ${kmText(trip)}`}
              className={`pointer-events-auto invisible absolute left-0 top-0 flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-xs font-extrabold shadow-sm sm:px-2.5 ${on ? 'z-10 border-transparent bg-ink text-cream' : hot === p.id ? 'border-brand bg-surface' : 'border-line bg-surface'}`}
            >
              <span aria-hidden>{KINDS[p.kind].emoji}</span>
              <span className={on ? '' : 'hidden sm:inline'}>{p.name}</span>
              <span className={on ? '' : 'text-brand'}>{kmText(trip)}</span>
            </button>
          );
        })}
        {[10, 20, 30, 40, 50, 60, 80].map((k) => (
          <span key={k} data-mark={`ring-${k}`} className="invisible absolute left-0 top-0 whitespace-nowrap rounded px-1 text-[11px] font-bold text-ink-soft">{bnNum(k)} কিমি</span>
        ))}
      </div>
      <div className="absolute bottom-3 right-3 flex flex-col gap-2">
        <button type="button" className={tool} onClick={() => scene.current?.zoom(0.8)} aria-label="কাছে আনুন">＋</button>
        <button type="button" className={tool} onClick={() => scene.current?.zoom(1.25)} aria-label="দূরে নিন">−</button>
        <button type="button" className={tool} onClick={() => { onPick(null); scene.current?.reset(); }} aria-label="শুরুর মতো করুন">⟲</button>
      </div>
      {!ready && <p className="absolute inset-0 flex items-center justify-center bg-overlay text-sm font-semibold text-ink-soft">থ্রিডি ম্যাপ আসছে…</p>}
    </div>
  );
}
