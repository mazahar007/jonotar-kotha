/**
 * "৩ডিতে আকাশ": একটি গ্রামের ওপর বাছা ঘণ্টার পূর্বাভাস।
 * আমরা দক্ষিণে তাকিয়ে, তাই পূর্ব বাঁয়ে আর পশ্চিম ডানে; সূর্য বাঁ থেকে ডানে যায়।
 */
import { moonAt, sunAt } from '@/lib/weather/time';
import { Shape, clamp, hex, mix, model, norm, rnd, type G, type Paint, type RGB, type V3 } from './stage';

export interface Moment {
  at: number;
  code: number;
  /** মিমি/ঘণ্টা, কিমি/ঘণ্টা, ডিগ্রি (বাতাস যেদিক থেকে আসে) */
  rain: number;
  wind: number;
  from: number;
  lat: number;
  lng: number;
}
export const CAM: G['cam'] = { yaw: 0, pitch: 0.17, dist: 7.6, at: [0, 1.25, -0.6], wide: 3.5 };

const GREEN = hex(0x4d9a3f);
const PADDY = hex(0x7dbb42);
const EARTH = hex(0x9a7449);
const WOOD = hex(0x6e4a2c);
const WATER = hex(0x3f8fc0);

/** গাছ-ঘর যা নড়ে না */
function ground(): number[] {
  const s = new Shape();
  // মাঠ: গোল চাকতি, দূরে মিলিয়ে যায়
  for (let i = 0; i < 48; i++) {
    const [a, b] = [(i / 48) * 6.2832, ((i + 1) / 48) * 6.2832];
    s.tri([0, 0, 0], [Math.cos(b) * 24, 0, Math.sin(b) * 24], [Math.cos(a) * 24, 0, Math.sin(a) * 24], GREEN);
  }
  // ধানখেত, আইল দিয়ে ভাগ করা
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 5; c++) {
      const [x, z] = [-5.6 + c * 1.5, -5.4 - r * 1.4];
      s.box(x, 0, z, x + 1.38, 0.05, z + 1.26, mix(PADDY, GREEN, rnd(r, c) * 0.5), mix(PADDY, hex(0xc9c24a), rnd(c, r + 3) * 0.45));
    }
  // নদী, সামনে দিয়ে বাঁকা
  for (let i = 0; i < 24; i++) {
    const zz = (x: number) => 1.35 + Math.sin(x * 0.55) * 0.28;
    const [a, b] = [-9 + i * 0.75, -9 + (i + 1) * 0.75];
    s.quad([a, 0.012, zz(a) + 0.7], [b, 0.012, zz(b) + 0.7], [b, 0.012, zz(b) - 0.38], [a, 0.012, zz(a) - 0.38], WATER);
    s.quad([a, 0.02, zz(a) - 0.38], [b, 0.02, zz(b) - 0.38], [b, 0.02, zz(b) - 0.5], [a, 0.02, zz(a) - 0.5], hex(0xc2a878));
  }
  // উঠান আর ঘর: মাটির ভিটা, টিনের দোচালা
  s.box(-2.75, 0, -1.75, -0.35, 0.1, -0.1, EARTH, hex(0xb98f5e));
  s.box(-2.4, 0.1, -1.55, -0.75, 0.92, -0.6, hex(0xd9b98a));
  s.box(-1.72, 0.1, -0.61, -1.4, 0.66, -0.57, hex(0x2f6f8f));
  const [L, R, y, top, back, front, mid] = [-2.62, -0.53, 0.86, 1.42, -1.78, -0.36, -1.07];
  const tin = hex(0xa9b6bf);
  s.quad([L, y, front], [R, y, front], [R, top, mid], [L, top, mid], tin);
  s.quad([R, y, back], [L, y, back], [L, top, mid], [R, top, mid], mix(tin, [0.4, 0.45, 0.5], 0.3));
  s.quad([R, y - 0.02, front], [L, y - 0.02, front], [L, top - 0.02, mid], [R, top - 0.02, mid], hex(0x6b7780));
  for (const x of [-2.4, -0.75]) s.tri([x, 0.9, -1.55], [x, 0.9, -0.6], [x, top - 0.04, mid], hex(0xc9a878)).tri([x, 0.9, -0.6], [x, 0.9, -1.55], [x, top - 0.04, mid], hex(0xc9a878));
  for (const x of [-2.5, -1.58, -0.65]) s.tube([x, 0.1, -0.42], [x, 0.9, -0.42], 0.03, 0.03, WOOD, 6);
  // খড়ের গাদা
  s.tube([0.35, 0, -1.5], [0.35, 0.42, -1.5], 0.34, 0.4, hex(0xd8b04c), 12).tube([0.35, 0.42, -1.5], [0.35, 0.86, -1.5], 0.42, 0, hex(0xc99c37), 12);
  // দূরের গাছের সারি
  for (let i = 0; i < 26; i++) {
    const x = -13 + i * 1.04;
    const r = 0.5 + rnd(i, 4) * 0.55;
    s.ball([x + rnd(i), r * 0.7, -11.6 - rnd(i, 2) * 1.4], [r * 1.15, r, r], mix(hex(0x2f7a37), hex(0x5a9c3c), rnd(i, 9)), 5);
  }
  // ঝোপ আর আমগাছ
  s.tube([2.75, 0, -2.6], [2.75, 0.9, -2.6], 0.11, 0.08, WOOD, 7);
  for (const [x, y2, z, r] of [[2.75, 1.4, -2.6, 0.72], [2.25, 1.2, -2.45, 0.46], [3.25, 1.22, -2.5, 0.5], [2.8, 1.85, -2.7, 0.44]]) s.ball([x, y2, z], [r, r * 0.8, r], mix(hex(0x2f7d32), hex(0x58a63a), rnd(x, z)), 7);
  for (let i = 0; i < 7; i++) s.ball([-3.6 + rnd(i) * 0.7, 0.13, -0.9 + i * 0.12 - rnd(i, 3)], 0.16 + rnd(i, 5) * 0.12, hex(0x3f8f3a), 5);
  return s.d;
}
/** নারকেল গাছ, গোড়া মূলবিন্দুতে; বাতাসে পুরোটা হেলে */
function palm(): number[] {
  const s = new Shape();
  let p: V3 = [0, 0, 0];
  for (let i = 0; i < 6; i++) {
    const q: V3 = [0.02 * (i + 1) * (i + 1) * 0.35, (i + 1) * 0.36, 0];
    s.tube(p, q, 0.075 - i * 0.006, 0.07 - i * 0.006, mix(hex(0x8a6a48), hex(0x6e5236), i % 2), 7);
    p = q;
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.2832;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    let u: V3 = [p[0], p[1], 0];
    for (let k = 1; k <= 4; k++) {
      const r = k * 0.24;
      const v: V3 = [p[0] + cx * r, p[1] + 0.2 * Math.sin(k * 0.8) - 0.045 * k * k, cz * r];
      const [w0, w1] = [0.13 * Math.sin((k - 0.6) * 0.75 + 0.25), 0.13 * Math.sin((k + 0.4) * 0.75 + 0.25)];
      const g = mix(hex(0x2e8b3d), hex(0x6bb53f), rnd(i, k));
      const [nx, nz] = [-cz, cx];
      for (const m of [1, -1]) {
        const e0: V3 = [u[0] + nx * w0 * m, u[1] - 0.06, u[2] + nz * w0 * m];
        const e1: V3 = [v[0] + nx * w1 * m, v[1] - 0.07, v[2] + nz * w1 * m];
        s.quad(u, v, e1, e0, g).quad(u, e0, e1, v, mix(g, [0, 0, 0], 0.2));
      }
      u = v;
    }
  }
  for (const a of [0.4, 2.4, 4.6]) s.ball([p[0] + Math.cos(a) * 0.1, p[1] - 0.09, Math.sin(a) * 0.1], 0.07, hex(0x8fae3c), 5);
  return s.d;
}
function boat(): number[] {
  const s = new Shape();
  const n = 8;
  const w = (i: number) => 0.17 * Math.sin((i / n) * Math.PI) ** 0.6;
  const y = (i: number) => 0.1 + 0.2 * Math.abs(i / n - 0.5) ** 2 * 4;
  const x = (i: number) => (i / n - 0.5) * 1.5;
  for (let i = 0; i < n; i++)
    for (const m of [1, -1]) {
      const [a, b, c, d]: V3[] = [[x(i), 0, 0], [x(i + 1), 0, 0], [x(i + 1), y(i + 1), w(i + 1) * m], [x(i), y(i), w(i) * m]];
      s.quad(a, b, c, d, hex(0x5c3a22)).quad(a, d, c, b, hex(0x3f2817));
    }
  // ছই
  for (let i = 0; i < 6; i++) {
    const [a, b] = [(i / 6) * Math.PI, ((i + 1) / 6) * Math.PI];
    const at = (q: number, xx: number): V3 => [xx, 0.12 + Math.sin(q) * 0.24, Math.cos(q) * 0.16];
    s.quad(at(a, -0.28), at(a, 0.28), at(b, 0.28), at(b, -0.28), hex(0xc49a5a)).quad(at(a, 0.28), at(a, -0.28), at(b, -0.28), at(b, 0.28), hex(0x7a5c32));
  }
  return s.d;
}
/** এক খণ্ড মেঘ */
function cloud(seed: number): number[] {
  const s = new Shape();
  for (let i = 0; i < 6; i++) {
    const r = 0.34 + rnd(seed, i) * 0.3;
    s.ball([(i - 2.5) * 0.34, rnd(i, seed) * 0.2 - (Math.abs(i - 2.5) * 0.05), rnd(i + 5, seed) * 0.36 - 0.18], [r * 1.15, r * 0.74, r], [1, 1, 1], 7);
  }
  return s.d;
}
/** বাতাসের নিশান: ঝুলে থাকে, বাতাস বাড়লে সোজা হয় */
function sock(lift: number, t: number): number[] {
  const s = new Shape();
  let p: V3 = [0, 0, 0];
  for (let i = 0; i < 5; i++) {
    const a = -1.45 * (1 - lift) + Math.sin(t * (3 + lift * 5) - i * 0.9) * 0.12 * (0.25 + lift);
    const q: V3 = [p[0] + Math.cos(a) * 0.17, p[1] + Math.sin(a) * 0.17, 0];
    s.tube(p, q, 0.085 - i * 0.009, 0.076 - i * 0.009, i % 2 ? [1, 1, 1] : hex(0xf97316), 8);
    p = q;
  }
  return s.d;
}

export function village(read: () => Moment): (g: G) => Paint {
  return (g) => {
    const land = g.buf(ground());
    const tree = g.buf(palm());
    const nao = g.buf(boat());
    const clouds = [0, 1, 2].map((i) => g.buf(cloud(i + 1)));
    const ball = g.buf(new Shape().ball([0, 0, 0], 1, [1, 1, 1], 12).d);
    const pole = g.buf(new Shape().tube([0, 0, 0], [0, 1.5, 0], 0.022, 0.018, hex(0xe2e8f0), 6).d);
    const lamp = g.buf(new Shape().box(-2.12, 0.42, -0.6, -1.9, 0.64, -0.585, [1, 1, 1]).box(-1.2, 0.42, -0.6, -0.98, 0.64, -0.585, [1, 1, 1]).d);
    const stars = g.buf(Array.from({ length: 130 }, (_, i) => {
      const [a, e] = [(rnd(i) - 0.5) * 2.2, 0.16 + rnd(i, 3) * 0.8];
      return [Math.sin(a) * Math.cos(e) * 30, Math.sin(e) * 30, -Math.cos(a) * Math.cos(e) * 30, 0.08 + rnd(i, 8) * 0.12, 1, 1, 1, 0.5 + rnd(i, 6) * 0.5];
    }).flat());
    const wet = g.buf([], g.buf([0]));
    const flag = g.buf([], g.buf([0]));
    const bolt = g.buf([], g.buf([0]));
    let drops = -1;
    // মান হঠাৎ না বদলে গড়িয়ে যায়
    const now = { sun: 0, many: 0, dark: 0, fog: 0, rain: 0, wind: 0, dir: 0, x: 0, y: 0, mx: 0, my: 0 };
    let first = true;
    let drift = 0;
    let flash = 0;
    let next = 2;

    return (_, t, dt) => {
      const m = read();
      const sun = sunAt(m.at, m.lat, m.lng);
      const mn = moonAt(m.at, m.lat, m.lng);
      const foggy = m.code === 45 || m.code === 48;
      const storm = m.code >= 95;
      const goal = {
        sun: sun.alt,
        many: storm ? 14 : m.rain >= 0.1 || m.code >= 51 ? 13 : m.code === 3 ? 12 : m.code === 2 ? 6 : m.code === 1 ? 3 : foggy ? 4 : 0,
        dark: storm ? 0.62 : m.rain >= 4 ? 0.5 : m.rain >= 0.1 || m.code >= 51 ? 0.34 : m.code === 3 ? 0.18 : 0,
        fog: foggy ? 1 : 0,
        rain: m.rain,
        wind: m.wind,
        // আকাশের কোণ চেপে আনা, যাতে সকাল থেকে সন্ধ্যা এক ছবিতেই ধরে
        dir: 0,
        x: -Math.sin(sun.az) * 3.9,
        y: sun.alt * 3.5,
        mx: -Math.sin(mn.az) * 3.9,
        my: mn.alt * 3.5,
      };
      const k = first || g.still ? 1 : 1 - Math.exp(-dt * 5);
      let easing = false;
      (Object.keys(goal) as (keyof typeof goal)[]).forEach((q) => {
        const d = goal[q] - now[q];
        if (Math.abs(d) > 0.004) easing = true;
        now[q] += d * k;
      });
      first = false;
      const day = clamp((now.sun + 0.1) / 0.32);
      const dusk = clamp(1 - Math.abs(now.sun - 0.02) / 0.24) * (1 - now.dark) * (1 - now.fog * 0.7);
      const over = clamp(now.many / 13) * 0.75 + now.dark * 0.4;

      if (storm && !g.still) {
        next -= dt;
        if (next < 0) {
          flash = 1;
          next = 3.5 + Math.random() * 4;
          const s: number[] = [];
          let [x, y] = [-2.6 + Math.random() * 5.2, 3.5];
          for (let i = 0; i < 9; i++) {
            const [a, b] = [x + (Math.random() - 0.5) * 0.5, y - 0.38];
            for (const o of [-0.012, 0, 0.012]) s.push(x + o, y, -7, 1, a + o, b, -7, 1);
            [x, y] = [a, b];
          }
          g.buf(s, bolt);
        }
      }
      flash *= Math.exp(-dt * 5);

      let top = mix(hex(0x0b1533), hex(0x2f7fd6), day);
      let low = mix(hex(0x24335f), hex(0xbfe0f5), day);
      low = mix(low, hex(0xf59e63), dusk * 0.85);
      top = mix(top, hex(0x7a5a9c), dusk * 0.35);
      const grey = mix(hex(0x1c2536), hex(0x9aa9b8), day);
      top = mix(top, mix(grey, [0.12, 0.15, 0.2], now.dark * 0.9), clamp(over));
      low = mix(low, mix(grey, [0.3, 0.34, 0.4], now.dark * 0.6), clamp(over * 0.85));
      const mist = mix(hex(0x3a4558), hex(0xd7dde2), day);
      top = mix(top, mist, now.fog * 0.75);
      low = mix(low, mist, now.fog * 0.95);
      const lift = flash * 0.22;
      top = [top[0] + lift, top[1] + lift, top[2] + lift * 1.2];

      const sp: V3 = [now.x, 0.5 + now.y, -9];
      const see = g.spot(sp);
      const glow = clamp(now.sun * 6 + 0.6) * (1 - over * 0.85) * (1 - now.fog * 0.5);
      const hz = g.spot([0, 0, -24]);
      g.sky(top, low, hz ? 1 - (hz[1] / g.H) * 2 : 0, { at: see ? [(see[0] / g.W) * 2 - 1, 1 - (see[1] / g.H) * 2] : [0, 0], rgb: mix([1, 0.86, 0.55], [1, 0.55, 0.25], dusk), k: 0.75 * glow, tight: 2.6 });

      const clear = (1 - day) * (1 - over) * (1 - now.fog);
      if (clear > 0.05) g.dots(stars, model(0, 0, 0), 0.1);
      g.light = {
        sun: norm(now.sun > 0 ? [-Math.sin(sun.az) * 0.8, Math.max(0.25, now.sun * 1.2), 0.65] : [0.3, 0.8, 0.5]),
        key: mix(hex(0x1c2747), mix([0.72, 0.68, 0.58], [0.8, 0.45, 0.25], dusk), day * (1 - over * 0.75)),
        amb: mix(hex(0x3d4a73), mix([0.62, 0.66, 0.72], [0.5, 0.54, 0.6], over), day).map((v) => v + flash * 0.35) as RGB,
        fog: low,
        thick: 0.018 + now.fog * 0.16 + Math.min(0.05, now.rain * 0.006),
      };
      if (now.sun > -0.08) g.mesh(ball, model(...sp, 0.42), { tint: mix([1, 0.93, 0.62], [1, 0.62, 0.3], dusk), flat: 1, a: clamp(1 - over * 0.7) });
      if (now.my > -0.2 && day < 0.55) {
        // চাঁদের আলো পড়া দিক তার দশা থেকে
        const keep = g.light;
        const q = mn.age * 2 * Math.PI;
        g.light = { sun: norm([Math.sin(q), 0, -Math.cos(q)]), key: [1.05, 1, 0.86], amb: [0.13, 0.15, 0.22], fog: low, thick: 0 };
        g.mesh(ball, model(now.mx, 0.5 + now.my, -9, 0.34), { a: clamp((1 - day * 1.6) * (1 - over * 0.7) * (1 - now.fog * 1.2)) });
        g.light = keep;
      }
      g.mesh(land);
      const sway = clamp(now.wind / 45);
      // বাতাস যেদিকে যায়: from = উত্তর হলে আমাদের দিক থেকে দক্ষিণে
      const fr = (m.from * Math.PI) / 180;
      const go = [Math.sin(fr), Math.cos(fr)];
      const side = go[0];
      const wob = g.still ? 0 : Math.sin(t * (1.1 + sway * 2)) * (0.018 + sway * 0.06);
      const lean = -(side * sway * 0.3 + wob);
      for (const [x, z, s2, y2] of [[-3.05, -1.75, 1.05, 0.4], [1.35, -2.1, 1.22, 2.6], [1.95, -1.35, 0.92, 4.4]]) g.mesh(tree, lean3(x, z, s2, y2, lean));
      const bob = g.still ? 0 : Math.sin(t * 1.3) * 0.015;
      g.mesh(nao, model(1.0, 0.0 + bob, 1.62, 0.95, 0.12, bob * 1.5));
      g.mesh(lamp, undefined, { tint: mix([1, 0.78, 0.36], hex(0x35586b), day), flat: 1 - day });
      g.mesh(pole, model(2.75, 0, 0.1));
      g.buf(sock(clamp(now.wind / 28), g.still ? 0 : t), flag);
      g.mesh(flag, model(2.75, 1.46, 0.1, 1, Math.atan2(-go[1], side)));

      drift += dt * (0.05 + now.wind * 0.012) * (side >= 0 ? 1 : -1);
      const many = Math.round(now.many);
      const shade = mix(mix([1, 1, 1], hex(0x5f6b7a), now.dark), mix(hex(0x46557d), hex(0x2b3448), now.dark), 1 - day);
      const tint = mix(shade, [1, 0.72, 0.55], dusk * 0.4);
      const keep = g.light;
      g.light = { ...keep, thick: 0, key: keep.key.map((v) => v * 0.55) as RGB, amb: mix([0.72, 0.74, 0.8], [0.62, 0.64, 0.7], now.dark).map((v) => v + flash * 0.4) as RGB };
      for (let i = 0; i < many; i++) {
        const span = 13;
        const x = ((((rnd(i, 21) * span + drift * (0.7 + rnd(i, 2) * 0.6)) % span) + span) % span) - span / 2;
        g.mesh(clouds[i % 3], model(x, 2.75 + rnd(i, 12) * 0.95, -3.4 - rnd(i, 15) * 3.6, 0.85 + rnd(i, 18) * 0.75), { tint, a: clamp(1 - now.fog * 0.6) });
      }
      g.light = keep;

      if (now.rain >= 0.1) {
        const want = Math.round(60 + Math.min(340, now.rain * 42));
        if (want !== drops) {
          drops = want;
          g.buf(Array.from({ length: want }, (_, i) => {
            const [x, z, y] = [rnd(i) * 9 - 4.5, rnd(i, 7) * 6 - 3.6, rnd(i, 13) * 3.4];
            return [x, y, z, 0.15, x, y + 0.24, z, 1];
          }).flat(), wet);
        }
        // দুই থাক ফোঁটা পালা করে নামে, তাই জোড়া লাগার জায়গা চোখে পড়ে না
        const fall = g.still ? 0 : (t * 4.2) % 3.4;
        for (const y of [-fall, 3.4 - fall]) g.lines(wet, mix(hex(0x8fb0e0), hex(0xe5f1ff), day), 0.75, model(0, y, 0, 1, 0, -side * sway * 0.55));
      }
      if (flash > 0.25) g.lines(bolt, [1, 0.97, 0.8], flash);
      return !g.still || easing;
    };
  };
}
/** আগে গাছটা নিজের দিকে ঘোরাই, তারপর সবাই একই দিকে হেলে */
function lean3(x: number, z: number, s: number, yaw: number, lean: number): Float32Array {
  const [cy, sy, cl, sl] = [Math.cos(yaw), Math.sin(yaw), Math.cos(lean), Math.sin(lean)];
  return new Float32Array([cl * cy * s, sl * cy * s, -sy * s, 0, -sl * s, cl * s, 0, 0, cl * sy * s, sl * sy * s, cy * s, 0, x, 0, z, 1]);
}
