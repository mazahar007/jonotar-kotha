'use client';

import { useMemo, useRef } from 'react';
import { sunAt } from '@/lib/weather/time';
import Stage3D from './Stage3D';
import { Shape, clamp, hex, mix, model, norm, rnd, type G, type Paint, type V3 } from './stage';

const white: V3 = [1, 1, 1];

/* ---------- সূর্যের পথ ---------- */

/** আকাশের গম্বুজে আজ সূর্য কোন পথে যাবে: পূর্বে উঠে দক্ষিণ ঘেঁষে পশ্চিমে */
export function SunPath3D({ now, rise, set, lat, lng, onFail }: { now: number; rise: number; set: number; lat: number; lng: number; onFail: () => void }) {
  const live = useRef({ now, rise, set, lat, lng });
  live.current = { now, rise, set, lat, lng };
  const tags = useRef<(HTMLSpanElement | null)[]>([]);
  const dirs = ['পূর্ব', 'দক্ষিণ', 'পশ্চিম', 'উত্তর'];
  const setup = useMemo(
    () => (g: G): Paint => {
      const land = new Shape();
      for (let i = 0; i < 40; i++) {
        const [a, b] = [(i / 40) * 6.2832, ((i + 1) / 40) * 6.2832];
        const at = (q: number, r: number, y: number): V3 => [Math.cos(q) * r, y, Math.sin(q) * r];
        land.tri([0, 0, 0], at(b, 1.12, 0), at(a, 1.12, 0), hex(0x4d9a3f));
        land.quad(at(a, 1.12, -0.1), at(a, 1.12, 0), at(b, 1.12, 0), at(b, 1.12, -0.1), hex(0x7a5a38)).quad(at(b, 1.12, -0.1), at(b, 1.12, 0), at(a, 1.12, 0), at(a, 1.12, -0.1), hex(0x7a5a38));
      }
      land.box(-0.11, 0, -0.08, 0.11, 0.12, 0.08, hex(0xe2c28f));
      for (const s of [1, -1]) land.quad([-0.14, 0.11, 0.11 * s], [0.14, 0.11, 0.11 * s], [0.14, 0.21, 0], [-0.14, 0.21, 0], hex(0xb4533a)).quad([0.14, 0.11, 0.11 * s], [-0.14, 0.11, 0.11 * s], [-0.14, 0.21, 0], [0.14, 0.21, 0], hex(0xb4533a));
      for (const [x, z] of [[-0.3, 0.15], [0.32, -0.2], [0.22, 0.3], [-0.42, -0.28]]) land.tube([x, 0, z], [x, 0.09, z], 0.014, 0.012, hex(0x6e4a2c), 5).ball([x, 0.15, z], [0.075, 0.085, 0.075], hex(0x2f7d32), 5);
      const lb = g.buf(land.d);
      const ball = g.buf(new Shape().ball([0, 0, 0], 1, white, 10).d);
      const path = g.buf([], g.buf([0]));
      const shade = g.buf([], g.buf([0]));
      const halo = g.buf([], g.buf([0]));
      let key = '';
      return () => {
        const p = live.current;
        // আমরা দক্ষিণে তাকিয়ে: পূর্ব বাঁয়ে
        const dir = (ms: number, r: number): V3 => {
          const s = sunAt(ms, p.lat, p.lng);
          return [-Math.sin(s.az) * Math.cos(s.alt) * r, Math.sin(s.alt) * r, Math.cos(s.az) * Math.cos(s.alt) * r];
        };
        const k = `${p.rise}_${p.lat}_${p.lng}`;
        if (k !== key) {
          key = k;
          const d: number[] = [];
          for (let i = 0; i <= 44; i++) d.push(...dir(p.rise + ((p.set - p.rise) * i) / 44, 1.06), i % 11 ? 0.028 : 0.05, 1, 0.8, 0.35, 0.95);
          g.buf(d, path);
        }
        const up = p.now >= p.rise && p.now <= p.set;
        const s = dir(p.now, 1.06);
        g.light = { sun: norm(up ? [s[0], Math.max(0.2, s[1]), s[2]] : [0.2, 0.9, 0.4]), key: up ? [0.62, 0.55, 0.42] : [0.12, 0.14, 0.22], amb: up ? [0.52, 0.54, 0.58] : [0.4, 0.44, 0.58], fog: [0, 0, 0], thick: 0 };
        g.mesh(lb);
        if (up && s[1] > 0.08) {
          // ঘরের ছায়া: সূর্যের উল্টো দিকে, সূর্য যত নিচে তত লম্বা
          const l = Math.min(0.75, (0.2 * Math.hypot(s[0], s[2])) / s[1]);
          const w = Math.hypot(s[0], s[2]) || 1;
          const [dx, dz] = [(-s[0] / w) * l, (-s[2] / w) * l];
          const [nx, nz] = [(-s[2] / w) * 0.1, (s[0] / w) * 0.1];
          const q = (x: number, z: number) => [x, 0.004, z, 0, 1, 0, 0, 0, 0];
          g.buf([[nx, nz], [-nx, -nz], [dx - nx, dz - nz], [nx, nz], [dx - nx, dz - nz], [dx + nx, dz + nz]].flatMap(([x, z]) => q(x, z)), shade);
          g.mesh(shade, undefined, { a: 0.32, flat: 1 });
        }
        g.dots(path, undefined, 0.4);
        if (up) {
          g.dots(g.buf([...s, 0.62, 1, 0.75, 0.25, 0.5], halo));
          g.mesh(ball, model(...s, 0.095), { tint: [1, 0.86, 0.32], flat: 1 });
        }
        ([[-1.2, 0], [0, -1.2], [1.2, 0], [0, 1.2]] as const).forEach(([x, z], i) => {
          const q = g.spot([x, 0.02, z]);
          const el = tags.current[i];
          if (q && el) el.style.transform = `translate(-50%,-50%) translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
        });
        return false;
      };
    },
    []
  );
  return (
    <Stage3D testid="wx-sun3d" className="wx-dome rounded-2xl" label="আজ সূর্য কোন পথে যাবে আর এখন কোথায়।" cam={{ yaw: 0.32, pitch: 0.42, dist: 3.15, at: [0, 0.2, 0], wide: 1.42 }} limit={{ yaw: 3.2, pitch: [0.12, 1.2] }} setup={setup} watch={[now, rise, lat, lng]} onFail={onFail}>
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {dirs.map((d, i) => (
          <span key={d} ref={(e) => void (tags.current[i] = e)} className="wx-pin rounded bg-black/45 px-1.5 text-[11px] font-bold text-white">
            {d}
          </span>
        ))}
      </div>
    </Stage3D>
  );
}

/* ---------- চাঁদ ---------- */

export function Moon3D({ age, onFail }: { age: number; onFail: () => void }) {
  const live = useRef(age);
  live.current = age;
  const setup = useMemo(
    () => (g: G): Paint => {
      const s = new Shape().ball([0, 0, 0], 1, white, 26);
      // গর্তের দাগ: রং একটু গাঢ়
      const pits = Array.from({ length: 22 }, (_, i) => {
        const [a, b] = [(rnd(i, 2) - 0.5) * 2.6, (rnd(i, 5) - 0.5) * 2.4];
        return { at: [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], r: 0.1 + rnd(i, 9) * 0.27, k: 0.72 + rnd(i, 11) * 0.14 };
      });
      for (let i = 0; i < s.d.length; i += 9) {
        let k = 0.94 + rnd(i) * 0.05;
        for (const p of pits) if (Math.hypot(s.d[i] - p.at[0], s.d[i + 1] - p.at[1], s.d[i + 2] - p.at[2]) < p.r) k = Math.min(k, p.k);
        [s.d[i + 6], s.d[i + 7], s.d[i + 8]] = [k, k * 0.97, k * 0.88];
      }
      const b = g.buf(s.d);
      return () => {
        // অমাবস্যায় সূর্য চাঁদের পেছনে, পূর্ণিমায় আমাদের পেছনে; বাড়ন্ত চাঁদ ডানে আলো
        const q = live.current * 2 * Math.PI;
        g.light = { sun: [Math.sin(q), 0, -Math.cos(q)], key: [1.05, 1.02, 0.94], amb: [0.1, 0.12, 0.19], fog: [0, 0, 0], thick: 0 };
        g.mesh(b);
        return false;
      };
    },
    []
  );
  return <Stage3D testid="wx-moon3d" className="wx-moon shrink-0 rounded-2xl" label="আজকের চাঁদ যতটুকু আলোকিত।" cam={{ yaw: 0, pitch: 0.05, dist: 3.9, at: [0, 0, 0], wide: 1.15 }} setup={setup} watch={[age]} onFail={onFail} />;
}

/* ---------- বাতাসের ধুলা ---------- */

/** দুই ঘনমিটার বাতাস: এক ফোঁটা = ১ মাইক্রোগ্রাম সূক্ষ্ম ধুলা */
export function Dust3D({ pm, limit, tone, onFail }: { pm: number; limit: number; tone: number; onFail: () => void }) {
  const live = useRef({ pm, limit, tone });
  live.current = { pm, limit, tone };
  const setup = useMemo(
    () => (g: G): Paint => {
      const edge: number[] = [];
      const c = [-0.5, 0.5];
      for (const a of c) for (const b of c) for (const [p, q] of [[[-0.5, a, b], [0.5, a, b]], [[a, -0.5, b], [a, 0.5, b]], [[a, b, -0.5], [a, b, 0.5]]]) edge.push(...p, 1, ...q, 1);
      const box = g.buf(edge);
      const floor = g.buf(new Shape().box(-0.5, -0.52, -0.5, 0.5, -0.5, 0.5, white).d);
      const bufs = [g.buf([], g.buf([0])), g.buf([], g.buf([0]))];
      return (_, t) => {
        const p = live.current;
        g.light = { sun: norm([-0.4, 0.8, 0.5]), key: [0.4, 0.4, 0.4], amb: [0.6, 0.62, 0.66], fog: [0, 0, 0], thick: 0 };
        const T = g.still ? 0 : t;
        [[p.pm, p.tone], [p.limit, 0x34d399]].forEach(([n, k], s) => {
          const x = s ? 0.68 : -0.68;
          const m = model(x, 0, 0);
          const d: number[] = [];
          const col = hex(k);
          for (let i = 0; i < Math.min(600, Math.round(n)); i++) {
            const w = (q: number, v: number) => (((q + T * v) % 1) + 1) % 1;
            d.push((w(rnd(i, 1 + s), 0.012 + rnd(i, 6) * 0.02) - 0.5) * 0.96, (w(rnd(i, 2 + s), (rnd(i, 7) - 0.5) * 0.02) - 0.5) * 0.96, (w(rnd(i, 3 + s), (rnd(i, 8) - 0.5) * 0.03) - 0.5) * 0.96, 0.034 + rnd(i, 4) * 0.022, ...mix(col, white, rnd(i, 9) * 0.3), 0.95);
          }
          g.mesh(floor, m, { tint: hex(0x5b6b86), a: 0.6 });
          g.dots(g.buf(d, bufs[s]), m, 0.45);
          g.lines(box, [0.75, 0.83, 0.95], 0.65, m);
        });
        return !g.still;
      };
    },
    []
  );
  return <Stage3D testid="wx-dust3d" className="wx-dust rounded-2xl" label={`দুই বাক্স বাতাস পাশাপাশি: এখন ${Math.round(pm)} আর সীমা ${limit} মাইক্রোগ্রাম সূক্ষ্ম ধুলা।`} cam={{ yaw: -0.38, pitch: 0.3, dist: 2.75, at: [0, -0.04, 0], wide: 1.42 }} limit={{ yaw: 0.9, pitch: [0.08, 0.9] }} setup={setup} watch={[pm, tone]} onFail={onFail} />;
}

/* ---------- সাগরের ঢেউ ---------- */

const N = 44;
/** ঢেউয়ের উচ্চতা মানুষ আর নৌকার পাশে মাপমতো: ১ একক = ১ মিটার */
export function Sea3D({ h, period, onFail }: { h: number; period: number; onFail: () => void }) {
  const live = useRef({ h, period });
  live.current = { h, period };
  const setup = useMemo(
    () => (g: G): Paint => {
      const water = g.buf([], g.buf([0]));
      const man = g.buf(new Shape().tube([0, 0, 0], [0, 0.82, 0], 0.13, 0.15, hex(0x1e3a8a), 8).tube([0, 0.82, 0], [0, 1.42, 0], 0.2, 0.17, hex(0xf97316), 8).ball([0, 1.58, 0], 0.13, hex(0x8a5a3a), 7).tube([-0.24, 1.36, 0], [-0.3, 0.78, 0], 0.05, 0.05, hex(0x8a5a3a), 6).tube([0.24, 1.36, 0], [0.3, 0.78, 0], 0.05, 0.05, hex(0x8a5a3a), 6).d);
      const jetty = g.buf(new Shape().box(-0.75, -0.14, -0.6, 0.75, 0, 0.6, hex(0x8b6a45), hex(0xa9855a)).tube([-0.6, -3, 0.4], [-0.6, 0, 0.4], 0.07, 0.07, hex(0x6e4a2c), 6).tube([0.6, -3, 0.4], [0.6, 0, 0.4], 0.07, 0.07, hex(0x6e4a2c), 6).d);
      const hull = new Shape();
      const n = 10;
      const X = (i: number) => (i / n - 0.5) * 7.5;
      const wd = (i: number) => 0.95 * Math.sin((i / n) * Math.PI) ** 0.55;
      const y = (i: number) => 0.75 + 1.1 * (i / n - 0.5) ** 2 * 4 * 0.6;
      for (let i = 0; i < n; i++)
        for (const m of [1, -1]) {
          const [a, b, c, d]: V3[] = [[X(i), -0.25, 0], [X(i + 1), -0.25, 0], [X(i + 1), y(i + 1), wd(i + 1) * m], [X(i), y(i), wd(i) * m]];
          hull.quad(a, b, c, d, i % 2 ? hex(0xb91c1c) : hex(0xc2410c)).quad(a, d, c, b, hex(0x7c4a26));
        }
      for (let i = 1; i < n - 1; i++) hull.quad([X(i), 0.5, wd(i) * 0.86], [X(i + 1), 0.5, wd(i + 1) * 0.86], [X(i + 1), 0.5, -wd(i + 1) * 0.86], [X(i), 0.5, -wd(i) * 0.86], hex(0xa9855a));
      hull.box(-2.2, 0.5, -0.55, -0.7, 1.75, 0.55, hex(0xf1f5f9), hex(0x2563eb)).tube([0.5, 0.5, 0], [0.5, 3.1, 0], 0.05, 0.035, hex(0x6e4a2c), 6).box(0.5, 2.55, -0.02, 1.15, 3, 0.02, hex(0x16a34a));
      const boat = g.buf(hull.d);
      const cur = { h: 0, p: 7 };
      let first = true;
      return (_, t, dt) => {
        const L = live.current;
        const k = first || g.still ? 1 : 1 - Math.exp(-dt * 3);
        first = false;
        cur.h += (L.h - cur.h) * k;
        cur.p += (Math.max(3, L.period || 7) - cur.p) * k;
        const T = g.still ? 0 : t;
        const w = (2 * Math.PI) / cur.p;
        // এক ঢেউ থেকে আরেক ঢেউয়ের আসল দূরত্ব অনেক বেশি, ছবিতে ধরাতে ছোট করা
        const at = (x: number, z: number) => (cur.h / 2) * (0.82 * Math.sin(x * 0.62 + z * 0.12 - T * w) + 0.18 * Math.sin(x * 1.5 - z * 0.9 - T * w * 1.7));
        const d: number[] = [];
        const [x0, x1, z0, z1] = [-7.2, 7.2, -3.6, 3];
        const px = (i: number) => x0 + ((x1 - x0) * i) / N;
        const pz = (j: number) => z0 + ((z1 - z0) * j) / 14;
        const put = (x: number, z: number) => {
          const y1 = at(x, z);
          const nx = -(at(x + 0.1, z) - at(x - 0.1, z)) / 0.2;
          const nz = -(at(x, z + 0.1) - at(x, z - 0.1)) / 0.2;
          const l = Math.hypot(nx, 1, nz);
          const q = clamp(0.5 + y1 / Math.max(0.5, cur.h));
          d.push(x, y1, z, nx / l, 1 / l, nz / l, 0.06 + q * 0.18, 0.36 + q * 0.3, 0.56 + q * 0.26);
        };
        for (let i = 0; i < N; i++)
          for (let j = 0; j < 14; j++) {
            const [a, b, c, e] = [px(i), px(i + 1), pz(j), pz(j + 1)];
            for (const [x, z] of [[a, c], [a, e], [b, e], [a, c], [b, e], [b, c]]) put(x, z);
          }
        // পানির কাটা পাশ, যেন কাচের পাত্রে সাগর
        const side = (x: number, y1: number, z: number, nx: number, nz: number, deep: number) => d.push(x, y1, z, nx, 0, nz, 0.03 + 0.05 * (1 - deep), 0.2 + 0.18 * (1 - deep), 0.38 + 0.2 * (1 - deep));
        for (let i = 0; i < N; i++) {
          const [a, b] = [px(i), px(i + 1)];
          side(a, -2.6, z1, 0, 1, 1), side(b, -2.6, z1, 0, 1, 1), side(b, at(b, z1), z1, 0, 1, 0), side(a, -2.6, z1, 0, 1, 1), side(b, at(b, z1), z1, 0, 1, 0), side(a, at(a, z1), z1, 0, 1, 0);
        }
        for (const [x, s] of [[x0, -1], [x1, 1]])
          for (let j = 0; j < 14; j++) {
            const [a, b] = [pz(j), pz(j + 1)];
            side(x, -2.6, a, s, 0, 1), side(x, -2.6, b, s, 0, 1), side(x, at(x, b), b, s, 0, 0), side(x, -2.6, a, s, 0, 1), side(x, at(x, b), b, s, 0, 0), side(x, at(x, a), a, s, 0, 0);
          }
        g.light = { sun: norm([-0.45, 0.7, 0.5]), key: [0.62, 0.6, 0.55], amb: [0.6, 0.63, 0.68], fog: [0, 0, 0], thick: 0 };
        g.mesh(g.buf(new Float32Array(d), water));
        const bx = 1.9;
        const slope = (at(bx + 2, -0.6) - at(bx - 2, -0.6)) / 4;
        g.mesh(boat, model(bx, (at(bx - 1.5, -0.6) + at(bx + 1.5, -0.6)) / 2, -0.6, 1, 0, Math.atan(slope) * 0.8));
        // ঘাট স্থির; ঢেউয়ের মাথা পাটাতন ছাড়িয়ে গেলে বোঝা যায় কত বড়
        g.mesh(jetty, model(-5.1, 0.55, 1.2));
        g.mesh(man, model(-5.1, 0.55, 1.2));
        return !g.still;
      };
    },
    []
  );
  return <Stage3D testid="wx-sea3d" className="wx-seabox rounded-2xl" label={`${h.toFixed(1)} মিটার ঢেউ, পাশে মানুষ আর মাছ ধরার নৌকা মাপমতো।`} cam={{ yaw: -0.26, pitch: 0.24, dist: 15, at: [0, 0.25, 0], wide: 7.9 }} limit={{ yaw: 0.7, pitch: [0.08, 0.8] }} setup={setup} watch={[h, period]} onFail={onFail} />;
}
