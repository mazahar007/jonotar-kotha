'use client';

import { useMemo, useRef, useState } from 'react';
import { dayName } from '@/lib/weather/time';
import { deg, n1, sky } from '@/lib/weather/words';
import type { DayWx } from '@/lib/weather/types';
import Stage3D from './Stage3D';
import { Shape, clamp, hex, mix, model, norm, type G, type Paint, type RGB } from './stage';

const COLD = hex(0x2563eb);
const MILD = hex(0xfbbf24);
const HOT = hex(0xdc2626);
/** ১০° নীল, ২৪° হলুদ, ৩৮° লাল; সব দিনে, সব জেলায় একই */
const warm = (t: number): RGB => (t < 24 ? mix(COLD, MILD, clamp((t - 10) / 14)) : mix(MILD, HOT, clamp((t - 24) / 14)));
/** চওড়া পর্দায় থামগুলো ছড়িয়ে বসে, নইলে মাঝখানে জড়ো হয়ে থাকে */
const gapFor = () => (window.innerWidth >= 1100 ? 0.92 : window.innerWidth >= 760 ? 0.68 : 0.5);

/** দশ দিন পাশাপাশি: সামনে তাপমাত্রার থাম (নিচ = সর্বনিম্ন, মাথা = সর্বোচ্চ), পেছনে বৃষ্টির থাম */
export default function Days3D({ days, asOf, open, onPick }: { days: DayWx[]; asOf: number; open: number | null; onPick: (at: number) => void }) {
  const [GAP] = useState(gapFor);
  const live = useRef({ days, open });
  live.current = { days, open };
  const tags = useRef<(HTMLSpanElement | null)[]>([]);
  const feet = useRef<(HTMLSpanElement | null)[]>([]);
  const n = days.length;
  const x = (i: number) => (i - (n - 1) / 2) * GAP;
  const scale = useMemo(() => {
    const lo = Math.min(...days.map((d) => d.min ?? 99));
    const hi = Math.max(...days.map((d) => d.max ?? -99));
    // মাপের তলা সর্বনিম্নের কিছুটা নিচে, যাতে দিনে-দিনে তফাত চোখে পড়ে; সংখ্যা মাথায় লেখা
    return { y: (t: number) => 0.18 + ((t - lo) / Math.max(8, hi - lo)) * 1.15, r: (r: number) => (clamp(r / Math.max(20, ...days.map((d) => d.r ?? 0))) ** 0.6) * 1.25 };
  }, [days]);
  const ys = useRef(scale);
  ys.current = scale;

  const setup = useMemo(
    () => (g: G): Paint => {
      const cube = g.buf(new Shape().box(-0.5, 0, -0.5, 0.5, 1, 0.5, [1, 1, 1]).d);
      const pipe = g.buf(new Shape().tube([0, 0, 0], [0, 1, 0], 0.5, 0.5, [1, 1, 1], 14).tube([0, 1, 0], [0, 1.0001, 0], 0.5, 0, [1, 1, 1], 14).d);
      const pillar = g.buf([], g.buf([0]));
      let made: unknown = null;
      let grow = g.still ? 1 : 0;
      return (_, _t, dt) => {
        const { days: ds, open: on } = live.current;
        const s = ys.current;
        const X = (i: number) => (i - (ds.length - 1) / 2) * GAP;
        if (made !== ds) {
          made = ds;
          // প্রতি থামের গায়ে তাপের রং নিচ থেকে ওপরে বদলায়
          const sh = new Shape();
          ds.forEach((d, i) => {
            if (d.min == null || d.max == null) return;
            const [y0, y1] = [s.y(d.min), Math.max(s.y(d.max), s.y(d.min) + 0.05)];
            for (let k = 0; k < 8; k++) {
              const [a, b] = [y0 + ((y1 - y0) * k) / 8, y0 + ((y1 - y0) * (k + 1)) / 8];
              sh.tube([X(i), a, 0.16], [X(i), b, 0.16], 0.13, 0.13, warm(d.min + ((d.max - d.min) * (k + 0.5)) / 8), 14);
            }
            sh.ball([X(i), y1, 0.16], [0.13, 0.07, 0.13], warm(d.max), 7).ball([X(i), y0, 0.16], [0.13, 0.07, 0.13], warm(d.min), 7);
          });
          g.buf(sh.d, pillar);
        }
        grow = Math.min(1, grow + dt * 1.6);
        const e = 1 - (1 - grow) ** 3;
        g.light = { sun: norm([-0.5, 0.75, 0.6]), key: [0.42, 0.42, 0.4], amb: [0.66, 0.67, 0.7], fog: [0, 0, 0], thick: 0 };
        const w = ds.length * GAP + 0.25;
        g.mesh(cube, model(0, -0.09, -0.08, [w, 0.09, 1.05]), { tint: hex(0x33507a) });
        ds.forEach((d, i) => {
          if (d.at === on) g.mesh(cube, model(X(i), 0, -0.08, [GAP - 0.04, 0.012, 1.0]), { tint: hex(0x93b4ea) });
          const r = d.r ?? 0;
          if (r >= 0.1) g.mesh(pipe, model(X(i), 0, -0.34, [0.24, Math.max(0.03, s.r(r)) * e, 0.24]), { tint: hex(0x4b9bff), a: 0.92 });
          else g.mesh(pipe, model(X(i), 0, -0.34, [0.24, 0.008, 0.24]), { tint: hex(0x5d7cab) });
          // থাম কোথায় ভেসে আছে বোঝাতে সরু খুঁটি
          g.mesh(cube, model(X(i), 0, 0.16, [0.012, s.y(d.min ?? 0) * e, 0.012]), { tint: hex(0x9fb4d6) });
        });
        g.mesh(pillar, model(0, 0, 0, [1, e, 1]));
        ds.forEach((d, i) => {
          for (const [el, p] of [[tags.current[i], [X(i), s.y(d.max ?? 0) * e + 0.1, 0.16]], [feet.current[i], [X(i), -0.06, 0.52]]] as [HTMLSpanElement | null, [number, number, number]][]) {
            const q = g.spot(p);
            if (el && q) el.style.transform = `translate(-50%,${el === tags.current[i] ? '-100%' : '0'}) translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
          }
        });
        return grow < 1;
      };
    },
    [GAP]
  );
  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <Stage3D
        testid="wx-days3d"
        className="wx-days3d rounded-2xl"
        label={`${n} দিনের তাপমাত্রা আর বৃষ্টি। সব সংখ্যা নিচের তালিকায় আছে।`}
        cam={{ yaw: GAP > 0.8 ? -0.08 : -0.16, pitch: 0.3, dist: 4.5, at: [0, 0.72, 0], wide: (n * GAP) / 2 + 0.18 }}
        limit={{ yaw: 0.5, pitch: [0.12, 0.85] }}
        setup={setup}
        watch={[days, open]}
        onTap={(px, py, g) => {
          let best = -1;
          let d = 1e9;
          days.forEach((q, i) => {
            for (const p of [[x(i), 0.05, 0.16], [x(i), scale.y(q.max ?? 0), 0.16], [x(i), scale.y(((q.min ?? 0) + (q.max ?? 0)) / 2), 0.16], [x(i), 0.2, -0.34]] as [number, number, number][]) {
              const s = g.spot(p);
              const k = s ? Math.hypot(s[0] - px, (s[1] - py) * 0.4) : 1e9;
              if (k < d) [d, best] = [k, i];
            }
          });
          if (best >= 0 && d < 60) onPick(days[best].at);
        }}
      >
        <div className="pointer-events-none absolute inset-0 text-white" aria-hidden>
          {days.map((d, i) => (
            <span key={d.at}>
              <span ref={(e) => void (tags.current[i] = e)} className="wx-pin text-center">
                <span className="block text-base leading-tight">{sky(d.code, true).icon}</span>
                <b className="block text-sm leading-tight">{deg(d.max)}</b>
                <span className="block text-[11px] leading-tight text-white/80">{deg(d.min)}</span>
              </span>
              <span ref={(e) => void (feet.current[i] = e)} className="wx-pin text-center text-[11px] font-bold leading-tight">
                {dayName(d.at, asOf).replace('বার', '')}
                {(d.r ?? 0) >= 0.1 && <span className="block font-semibold text-sky-200">{n1(d.r)}</span>}
              </span>
            </span>
          ))}
        </div>
      </Stage3D>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-4 w-2.5 rounded-full" style={{ background: 'linear-gradient(#dc2626,#fbbf24,#2563eb)' }} /> সামনের থাম: রাতের সর্বনিম্ন থেকে দিনের সর্বোচ্চ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-4 w-2.5 rounded-sm bg-[#4b9bff]" /> পেছনের থাম: বৃষ্টি, মিমি
        </span>
      </p>
    </div>
  );
}
