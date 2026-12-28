/**
 * হোম পেজের ছোট্ট এলাকা: একেকটা দালান বা মাঠ একেকটা সেবা। চাপ দিলে সেই পাতা খোলে।
 * নকশা মাত্র, কোনো আসল জায়গা নয়।
 */
import * as T from 'three';
import { Kit, rnd } from './kit';
import type { SceneMaker } from './stage';

export interface HomeTownData {
  /** যে সেবাগুলো মেনুতে চালু আছে তাদের লিংক */
  on: string[];
  sel: string | null;
}

/** জায়গা: [x, z] */
const SPOT: Record<string, [number, number]> = {
  '/health': [-4.7, -2.35],
  '/reports': [-1.95, -2.35],
  '/jobs': [1.95, -2.35],
  '/blood': [4.7, -2.35],
  '/bazar': [-4.7, 2.35],
  '/roads': [-1.95, 2.35],
  '/agro': [1.95, 2.35],
  '/travel': [4.7, 2.35],
};
const TOP: Record<string, number> = { '/health': 2.5, '/reports': 2.1, '/jobs': 3.05, '/blood': 1.9, '/bazar': 1.65, '/roads': 1.55, '/agro': 1.2, '/travel': 1.85 };

function tree(k: Kit, x: number, z: number, h = 0.7, dark = false) {
  k.cyl(x, 0, z, 0.045, h * 0.45, '#8b5e3c', undefined, 8);
  k.ball(x, h * 0.72, z, h * 0.34, dark ? '#2f8f6b' : '#43b581').ball(x + h * 0.14, h * 0.95, z + 0.04, h * 0.22, dark ? '#37a57b' : '#5fcf98');
}
function person(k: Kit, x: number, z: number, c: string) {
  k.cone(x, 0, z, 0.075, 0.26, c, undefined, 10).ball(x, 0.31, z, 0.055, '#e8b48a');
}

const PLOT: Record<string, (k: Kit, lit: Kit, dark: boolean) => void> = {
  // হাসপাতাল
  '/health': (k, lit) => {
    k.box(0, 0, -0.1, 1.7, 1.15, 1, '#f8fafc').box(0, 1.15, -0.1, 1.8, 0.08, 1.1, '#e2e8f0').box(0, 1.23, -0.15, 0.95, 0.72, 0.75, '#ffffff').box(0, 1.95, -0.15, 1.03, 0.07, 0.83, '#ef4444');
    lit.box(0, 1.48, 0.232, 0.1, 0.34, 0.02, '#ef4444').box(0, 1.6, 0.232, 0.34, 0.1, 0.02, '#ef4444');
    for (const x of [-0.62, -0.3, 0.3, 0.62]) for (const y of [0.25, 0.7]) lit.box(x, y, 0.405, 0.17, 0.25, 0.012, '#8fd3ff');
    k.box(0, 0, 0.42, 0.36, 0.5, 0.05, '#3b82f6').box(0, 0.54, 0.55, 0.6, 0.05, 0.36, '#ef4444');
    // অ্যাম্বুলেন্স
    k.box(0.72, 0.09, 0.82, 0.5, 0.26, 0.24, '#ffffff').box(1.03, 0.09, 0.82, 0.14, 0.18, 0.24, '#ffffff').box(0.72, 0.2, 0.945, 0.5, 0.05, 0.01, '#ef4444').box(0.7, 0.35, 0.82, 0.12, 0.06, 0.1, '#3b82f6');
    for (const x of [0.56, 0.98]) for (const z of [0.72, 0.93]) k.cyl(x, 0.02, z, 0.065, 0.04, '#0f172a', [Math.PI / 2, 0, 0], 10);
  },
  // পৌরসভা ভবন: রিপোর্ট
  '/reports': (k, lit) => {
    k.box(0, 0, 0, 1.75, 0.14, 1.2, '#cbd5e1').box(0, 0.14, -0.1, 1.5, 0.8, 0.85, '#dbeafe').box(0, 0.94, 0, 1.68, 0.1, 1.12, '#2563eb');
    k.cone(0, 1.04, 0, 0.98, 0.42, '#3b82f6', [0, Math.PI / 4, 0], 4);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) k.cyl(x, 0.14, 0.42, 0.06, 0.8, '#ffffff');
    lit.box(0, 0.14, 0.335, 0.28, 0.5, 0.012, '#fde68a');
    k.cyl(0, 1.42, 0, 0.02, 0.55, '#94a3b8', undefined, 8).box(0.17, 1.72, 0, 0.34, 0.2, 0.015, '#10b981').cyl(0.17, 1.79, 0.012, 0.06, 0.012, '#ef4444', [Math.PI / 2, 0, 0], 16);
    person(k, -0.5, 0.95, '#f59e0b');
    person(k, -0.2, 1.05, '#8b5cf6');
    person(k, 0.45, 0.98, '#10b981');
  },
  // অফিস: চাকরি
  '/jobs': (k, lit, dark) => {
    const tower = (x: number, z: number, w: number, h: number, c: string) => {
      k.box(x, 0, z, w, h, w, c).box(x, h, z, w * 1.05, 0.06, w * 1.05, '#ede9fe');
      for (let i = 0; i < Math.floor(h / 0.32); i++)
        for (const o of [-0.26, 0, 0.26]) {
          const on = rnd(i, x * 9 + o) > 0.35;
          lit.box(x + o * w * 1.05, 0.14 + i * 0.32, z + w / 2 + 0.006, w * 0.17, 0.17, 0.012, on ? '#fde68a' : dark ? '#475a86' : '#c4b5fd');
        }
    };
    tower(-0.32, -0.15, 0.95, 2.45, '#7c5cf0');
    tower(0.55, 0.2, 0.72, 1.4, '#9f85f7');
    k.cyl(-0.32, 2.5, -0.15, 0.02, 0.4, '#94a3b8', undefined, 8).ball(-0.32, 2.93, -0.15, 0.05, '#ef4444');
    person(k, -0.55, 0.85, '#0ea5e9');
    person(k, 0.05, 0.95, '#f43f5e');
  },
  // রক্তদান কেন্দ্র
  '/blood': (k, lit) => {
    k.box(0, 0, -0.1, 1.35, 0.72, 0.95, '#ffe4e6').box(0, 0.72, -0.1, 1.48, 0.09, 1.08, '#e11d48');
    lit.box(-0.36, 0.2, 0.382, 0.26, 0.28, 0.012, '#fecdd3').box(0.4, 0.2, 0.382, 0.26, 0.28, 0.012, '#fecdd3');
    k.box(0.02, 0, 0.4, 0.3, 0.46, 0.04, '#9f1239');
    // ওপরে রক্তের ফোঁটা
    k.ball(0, 1.12, -0.1, 0.27, '#ef4444').cone(0, 1.2, -0.1, 0.235, 0.5, '#ef4444', undefined, 18);
    person(k, 0.5, 0.75, '#ef4444');
  },
  // হাট
  '/bazar': (k) => {
    const stall = (x: number, z: number, a: string, goods: string[]) => {
      k.box(x, 0, z, 0.8, 0.3, 0.5, '#b7793f').box(x, 0.3, z, 0.86, 0.04, 0.56, '#e7b36f');
      goods.forEach((c, i) => k.heap(x - 0.27 + i * 0.27, 0.34, z + 0.02, 0.12, 0.14, c));
      for (const dx of [-0.4, 0.4]) for (const dz of [-0.26, 0.26]) k.cyl(x + dx, 0, z + dz, 0.02, 0.95, '#8b5e3c', undefined, 6);
      for (let i = 0; i < 6; i++) k.box(x - 0.4 + i * 0.16, 0.95, z, 0.16, 0.05, 0.72, i % 2 ? '#ffffff' : a);
    };
    stall(-0.55, -0.35, '#10b981', ['#f97316', '#facc15', '#ef4444']);
    stall(0.5, -0.35, '#f59e0b', ['#22c55e', '#a3e635', '#f8fafc']);
    stall(-0.05, 0.62, '#3b82f6', ['#dc2626', '#fde68a', '#16a34a']);
    person(k, 0.72, 0.5, '#8b5cf6');
    person(k, -0.85, 0.42, '#0ea5e9');
    person(k, 0.85, 0.85, '#f43f5e');
  },
  // ট্রাফিক মোড়: রোড
  '/roads': (k, lit) => {
    k.cyl(0, 0, 0, 0.82, 0.06, '#94a3b8', undefined, 32).cyl(0, 0.06, 0, 0.7, 0.03, '#5b6680', undefined, 32).cyl(0, 0.08, 0, 0.3, 0.09, '#7bc89c', undefined, 24);
    k.cyl(0, 0.1, 0, 0.035, 1.15, '#475569', undefined, 10).box(0, 0.9, 0, 0.24, 0.6, 0.2, '#1e293b');
    lit.ball(0, 1.38, 0.1, 0.066, '#ef4444').ball(0, 1.2, 0.1, 0.066, '#f59e0b').ball(0, 1.02, 0.1, 0.066, '#22c55e');
    // সিএনজি আর বাস
    k.box(-0.5, 0.12, 0.3, 0.32, 0.2, 0.18, '#16a34a').box(-0.5, 0.32, 0.3, 0.3, 0.05, 0.18, '#facc15');
    k.box(0.45, 0.13, -0.32, 0.55, 0.28, 0.2, '#ef4444').box(0.45, 0.27, -0.215, 0.48, 0.09, 0.01, '#bfe6ff');
  },
  // ক্ষেত
  '/agro': (k, _lit, dark) => {
    k.box(0, 0, 0, 1.95, 0.05, 1.8, dark ? '#6b5436' : '#c19a63');
    for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) {
      const x = -0.84 + i * 0.21;
      const z = -0.74 + r * 0.26;
      if (x > 0.2 && z < -0.05) continue;
      k.cone(x, 0.05, z, 0.055, 0.2 + rnd(r, i) * 0.09, r % 3 === 2 ? '#eab308' : '#4ade80', undefined, 6);
    }
    // খড়ের ঘর
    k.box(0.58, 0.05, -0.5, 0.56, 0.36, 0.46, '#e0b27c').cone(0.58, 0.41, -0.5, 0.52, 0.38, '#b7793f', [0, Math.PI / 4, 0], 4).box(0.58, 0.05, -0.265, 0.15, 0.25, 0.02, '#7c4a21');
    // ট্রাক্টর
    k.box(0.1, 0.2, 0.93, 0.34, 0.14, 0.18, '#dc2626').box(0.0, 0.34, 0.93, 0.16, 0.17, 0.17, '#1e293b').cyl(-0.04, 0.1, 1.03, 0.13, 0.05, '#0f172a', [Math.PI / 2, 0, 0], 14).cyl(-0.04, 0.1, 0.83, 0.13, 0.05, '#0f172a', [Math.PI / 2, 0, 0], 14).cyl(0.24, 0.07, 1.02, 0.07, 0.05, '#0f172a', [Math.PI / 2, 0, 0], 12);
  },
  // পাহাড় আর নদী: ভ্রমণ
  '/travel': (k, _lit, dark) => {
    k.cone(-0.3, 0, -0.5, 0.85, 1.45, dark ? '#2b8f74' : '#3fae8b', undefined, 7).cone(0.45, 0, -0.62, 0.62, 0.98, dark ? '#36a386' : '#5cc7a3', undefined, 7).cone(-0.3, 1.1, -0.5, 0.206, 0.352, '#f8fafc', undefined, 7);
    k.box(0.05, 0, 0.5, 1.95, 0.045, 0.85, dark ? '#2f7fc4' : '#5db7f0');
    tree(k, -0.82, -0.02, 0.6, dark);
    tree(k, 0.88, -0.08, 0.5, dark);
  },
};

const CAR = ['#3b82f6', '#f59e0b', '#ef4444', '#10b981', '#8b5cf6', '#f8fafc'];
const make: SceneMaker<HomeTownData> = (st) => {
  const root = new T.Group();
  st.scene.add(root);
  let cars: { o: T.Mesh; axis: 'x' | 'z'; dir: number; p: number; v: number }[] = [];
  let boat: T.Mesh | null = null;
  let clouds: T.Mesh[] = [];
  let plots = new Map<string, T.Group>();
  let key = '';
  let cur: HomeTownData | null = null;

  function build(d: HomeTownData) {
    for (const c of [...root.children]) st.clear(c);
    cars = [];
    clouds = [];
    plots = new Map();
    st.pickables = [];
    const dark = st.dark;
    const k = new Kit();
    const grass = dark ? '#2a4d55' : '#bfe6c8';
    k.box(0, -0.42, 0, 12.6, 0.42, 8.2, dark ? '#1b2745' : '#9db1d2').box(0, -0.02, 0, 12.4, 0.03, 8, grass);
    const road = dark ? '#3f4966' : '#77819a';
    const pave = dark ? '#5d6886' : '#e8edf5';
    k.box(0, 0, 0, 12.4, 0.03, 1.4, pave).box(0, 0.005, 0, 12.4, 0.035, 1.05, road).box(0, 0.001, 0, 1.25, 0.03, 8, pave).box(0, 0.0055, 0, 0.95, 0.035, 8, road);
    for (let i = 0; i < 15; i++) {
      const x = -5.9 + i * 0.84;
      if (Math.abs(x) > 0.8) k.box(x, 0.036, 0, 0.36, 0.008, 0.04, '#f8fafc');
    }
    for (let i = 0; i < 10; i++) {
      const z = -3.7 + i * 0.82;
      if (Math.abs(z) > 0.8) k.box(0, 0.036, z, 0.04, 0.008, 0.36, '#f8fafc');
    }
    for (const [x, z, h] of [[-3.3, -1.1, 0.62], [-3.35, -3.55, 0.75], [3.32, -1.15, 0.6], [3.3, -3.5, 0.78], [-3.3, 1.1, 0.6], [-3.35, 3.55, 0.7], [3.33, 1.12, 0.56], [5.95, -1.05, 0.6], [-5.95, -1.05, 0.6], [-5.95, 3.6, 0.66], [-5.95, 1.1, 0.55]]) tree(k, x, z, h, dark);
    root.add(k.mesh());

    for (const id of Object.keys(SPOT)) {
      const g = new T.Group();
      g.position.set(SPOT[id][0], 0.012, SPOT[id][1]);
      const b = new Kit();
      const lit = new Kit();
      b.box(0, 0, 0, 2.3, 0.02, 2.25, dark ? '#36606a' : '#d9f2df');
      PLOT[id](b, lit, dark);
      g.add(b.mesh());
      if (!lit.empty) g.add(lit.mesh({ glow: 1 }));
      if (d.on.includes(id)) {
        g.userData.id = id;
        st.pickables.push(g);
        plots.set(id, g);
      }
      root.add(g);
    }
    CAR.forEach((c, i) => {
      const v = new Kit();
      const bus = i % 3 === 2;
      const L = bus ? 0.62 : 0.4;
      v.box(0, 0.05, 0, L, bus ? 0.26 : 0.11, 0.2, c);
      if (bus) v.box(0, 0.17, 0, L * 0.9, 0.09, 0.206, '#bfe6ff');
      else v.box(-0.02, 0.16, 0, 0.22, 0.09, 0.175, '#22304f');
      for (const x of [-L * 0.3, L * 0.3]) v.cyl(x, 0.0, 0, 0.05, 0.215, '#0f172a', [Math.PI / 2, 0, 0], 8);
      const o = v.mesh({ shadow: false });
      const axis = i < 4 ? 'x' : 'z';
      const dir = i % 2 ? 1 : -1;
      if (axis === 'x') o.rotation.y = dir > 0 ? 0 : Math.PI;
      else o.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      root.add(o);
      cars.push({ o, axis, dir, p: rnd(i, 3) * 12, v: 0.7 + rnd(i, 8) * 0.5 });
    });
    const s = new Kit();
    s.ball(0, 0.03, 0, 0.36, '#8b4a21', 0.28, 0.34).box(-0.04, 0.05, 0, 0.3, 0.13, 0.19, '#d9a05b').cyl(0.13, 0.06, 0, 0.012, 0.62, '#5b371a', undefined, 6).box(0.015, 0.3, 0, 0.22, 0.34, 0.012, '#fbbf24');
    boat = s.mesh({ shadow: false });
    root.add(boat);
    for (let i = 0; i < 3; i++) {
      const c = new Kit();
      c.ball(0, 0, 0, 0.42, '#ffffff', 0.55).ball(0.42, -0.04, 0.05, 0.3, '#ffffff', 0.55).ball(-0.42, -0.05, 0, 0.28, '#ffffff', 0.55);
      const o = c.mesh({ opacity: dark ? 0.22 : 0.8 });
      o.position.set(-4 + i * 4.3, 3.5 + rnd(i) * 0.5, -3.4 + rnd(i, 2) * 1.6);
      clouds.push(o);
      root.add(o);
    }
    move(0, 0);
    st.light(9);
    st.shadows();
  }
  function move(t: number, dt: number) {
    for (const c of cars) {
      c.p += dt * c.v;
      const len = c.axis === 'x' ? 12 : 7.6;
      const p = ((c.p % len) - len / 2) * c.dir;
      if (c.axis === 'x') c.o.position.set(p, 0.05, c.dir * 0.26);
      else c.o.position.set(-c.dir * 0.23, 0.05, p);
    }
    if (boat) boat.position.set(4.75 + Math.sin(t * 0.35) * 0.55, 0.06 + Math.sin(t * 1.6) * 0.014, 2.88);
    clouds.forEach((c, i) => (c.position.x = ((t * 0.12 + i * 4.3 + 5) % 14) - 7));
    plots.forEach((g, id) => (g.position.y += ((cur?.sel === id ? 0.22 : 0.012) - g.position.y) * Math.min(1, dt * 8 || 1)));
  }
  const frame = () => {
    // সরু পর্দায় দূরে সরে আর একটু ওপর থেকে দেখি, যাতে পুরো এলাকা ধরে
    const a = st.aspect;
    st.home({ x: a < 1.2 ? 0 : 0.35, y: 0.1, z: 0.35, yaw: a < 1.2 ? 0.44 : 0.34, pitch: a < 1.2 ? 0.8 : 0.64, dist: a < 1.2 ? 23.5 / Math.max(0.75, a) ** 0.72 : Math.max(17, 28.4 / a) });
  };
  st.onSize = frame;
  frame();
  st.tick = (t, dt) => (move(t, dt), true);
  const at = new T.Vector3();
  return {
    set(d) {
      cur = d;
      const k = `${st.dark}|${d.on.join()}`;
      if (k !== key) {
        key = k;
        build(d);
      }
      st.draw();
    },
    anchor(id) {
      const s = SPOT[id];
      return s ? at.set(s[0], TOP[id], s[1]) : null;
    },
  };
};
export default make;
