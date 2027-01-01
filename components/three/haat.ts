/** থ্রিডি হাট: প্রতি ধরনের পণ্যের একটা দোকান, পণ্যের ওপর লাল তীর মানে বেড়েছে, সবুজ মানে কমেছে। */
import * as T from 'three';
import { Kit, rnd } from './kit';
import type { SceneMaker } from './stage';

export interface HaatItem {
  id: number;
  name: string;
  /** গতকালের চেয়ে: ১ বেড়েছে, -১ কমেছে, ০ একই বা তুলনা নেই */
  move: -1 | 0 | 1;
  /** খোঁজা বা বাছাইয়ের বাইরে হলে false */
  on: boolean;
}
export interface HaatData {
  stalls: { cat: string; items: HaatItem[] }[];
  /** যে দোকানের সামনে দাঁড়ানো */
  cat: string | null;
  sel: number | null;
}
/** এক দোকানে সবচেয়ে বেশি এতগুলো ঝুড়ি; বাকিগুলো নিচের তালিকায় */
export const STALL_MAX = 12;

const CLOTH = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9', '#ec4899'];

/** নাম দেখে পণ্যের চেহারা */
function goods(k: Kit, name: string, seed: number) {
  const n = name;
  const sack = (c: string, bag = '#c9a36b') => k.cyl(0, 0, 0, 0.2, 0.2, bag).ring(0, 0.2, 0, 0.19, 0.035, bag, [Math.PI / 2, 0, 0]).heap(0, 0.19, 0, 0.18, 0.13, c);
  const crate = (c = '#a87443') => {
    k.box(0, 0, 0, 0.46, 0.05, 0.38, c);
    for (const z of [-0.18, 0.18]) k.box(0, 0.05, z, 0.46, 0.11, 0.025, c);
    for (const x of [-0.22, 0.22]) k.box(x, 0.05, 0, 0.025, 0.11, 0.36, c);
  };
  const pile = (c: string[], r: number, sy = 1) => {
    crate();
    const nx = Math.max(2, Math.floor(0.4 / (r * 2)));
    const nz = Math.max(2, Math.floor(0.32 / (r * 2)));
    for (let l = 0; l < 2; l++)
      for (let i = 0; i < nx - l; i++)
        for (let j = 0; j < nz - l; j++) {
          const s = rnd(seed + i * 7, j + l * 9);
          k.ball((i - (nx - l - 1) / 2) * r * 2.05, 0.05 + r + l * r * 1.5, (j - (nz - l - 1) / 2) * r * 2.05, r * (0.9 + s * 0.18), c[Math.floor(s * c.length)], sy);
        }
  };
  const bottles = (c: string, cap: string) => {
    for (const [x, z, h] of [[-0.13, 0.05, 0.34], [0.02, -0.06, 0.4], [0.15, 0.07, 0.3]]) k.cyl(x, 0, z, 0.075, h, c).cyl(x, h, z, 0.03, 0.06, c).cyl(x, h + 0.05, z, 0.036, 0.04, cap).box(x, h * 0.3, z + 0.072, 0.09, h * 0.35, 0.012, '#ffffff');
  };
  const fish = (c: string, belly: string) => {
    k.box(0, 0, 0, 0.5, 0.08, 0.36, '#e2f1fb');
    for (let i = 0; i < 6; i++) k.box(-0.19 + (i % 3) * 0.19, 0.08, -0.1 + Math.floor(i / 3) * 0.2, 0.09, 0.05, 0.08, '#f8fdff', [0.3 * i, i, 0]);
    for (const [z, y] of [[-0.07, 0.17], [0.09, 0.15]]) k.ball(0, y, z, 0.18, c, 0.36, 0.3).ball(0.02, y - 0.015, z + 0.01, 0.165, belly, 0.32, 0.3).cone(-0.2, y - 0.07, z, 0.07, 0.13, c, [0, 0, -Math.PI / 2]).ball(0.13, y + 0.02, z + 0.045, 0.014, '#0f172a');
  };
  const meat = () => {
    k.box(0, 0, 0, 0.5, 0.05, 0.36, '#f1f5f9');
    for (const [x, z, r] of [[-0.12, 0, 0.3], [0.1, 0.06, -0.4], [0.06, -0.09, 0.9]]) k.ball(x, 0.12, z, 0.12, '#b91c1c', 0.6, 0.8, [0, r, 0]).ball(x + 0.03, 0.155, z, 0.07, '#fecaca', 0.5, 0.6);
  };
  const eggs = (c: string) => {
    k.box(0, 0, 0, 0.5, 0.05, 0.38, '#94a3b8');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) k.ball(-0.19 + i * 0.095, 0.1, -0.135 + j * 0.09, 0.04, c, 1.28);
  };
  const long = (c: string, tip: string) => {
    crate();
    for (let i = 0; i < 16; i++) k.ball(-0.15 + rnd(seed, i) * 0.3, 0.12 + rnd(i, seed) * 0.08, -0.11 + rnd(i, 3) * 0.22, 0.085, c, 0.2, 0.2, [rnd(i) * 0.5, rnd(i, 8) * 3, rnd(i, 5) * 0.5]);
    k.ball(0, 0.2, 0, 0.03, tip);
  };
  if (/ডাল/.test(n)) sack(/মুগ/.test(n) ? '#e8c547' : /ছোলা|বুট/.test(n) ? '#d6a15c' : '#f0722f');
  else if (/চাল|চিড়া|মুড়ি/.test(n)) sack(/লাল/.test(n) ? '#d79b78' : '#fbf7ea');
  else if (/আটা|ময়দা|সুজি/.test(n)) sack('#ffffff', '#e2c9a0');
  else if (/চিনি|লবণ|নুন/.test(n)) sack('#ffffff', '#93c5fd');
  else if (/তেল|ঘি/.test(n)) bottles(/সরিষ/.test(n) ? '#d97706' : '#fbbf24', '#dc2626');
  else if (/দুধ/.test(n)) bottles('#ffffff', '#3b82f6');
  else if (/পেঁয়াজ/.test(n)) pile(['#c0517a', '#a83c67', '#d06d8f'], 0.066, 0.92);
  else if (/আলু/.test(n)) pile(['#d2a566', '#c4934f', '#dcb57c'], 0.07, 0.85);
  else if (/রসুন/.test(n)) pile(['#faf5ef', '#efe4e8'], 0.055, 0.9);
  else if (/আদা|হলুদ/.test(n)) pile(['#d8a94f', '#c98f36'], 0.06, 0.7);
  else if (/টমেটো/.test(n)) pile(['#ef4444', '#dc2626'], 0.07, 0.88);
  else if (/শুকনা.*মরিচ|মরিচ.*শুকনা|গুঁড়া.*মরিচ|মরিচ.*গুঁড়া/.test(n)) long('#b91c1c', '#7f1d1d');
  else if (/মরিচ/.test(n)) long('#16a34a', '#15803d');
  else if (/বেগুন/.test(n)) long('#6d28d9', '#166534');
  else if (/শসা|পটল|ঢেঁড়স|করলা|শিম|বরবটি|লাউ/.test(n)) long('#4d9f3a', '#2f6b22');
  else if (/গাজর/.test(n)) long('#f97316', '#16a34a');
  else if (/কপি|শাক/.test(n)) pile(['#65a30d', '#84cc16'], 0.09, 0.85);
  else if (/লেবু/.test(n)) pile(['#a3e635', '#84cc16'], 0.055);
  else if (/ডিম/.test(n)) eggs(/হাঁস|সাদা/.test(n) ? '#f8fafc' : '#d9a273');
  else if (/মুরগ/.test(n)) {
    k.box(0, 0, 0, 0.44, 0.04, 0.34, '#a87443').ball(-0.02, 0.19, 0, 0.15, /দেশি|সোনালি/.test(n) ? '#b45309' : '#ffffff', 0.85, 0.8).ball(0.12, 0.33, 0, 0.07, /দেশি|সোনালি/.test(n) ? '#92400e' : '#ffffff').cone(0.21, 0.29, 0, 0.025, 0.07, '#f59e0b', [0, 0, -1.57]).ball(0.11, 0.41, 0, 0.03, '#ef4444', 1, 0.4).cone(-0.2, 0.2, 0, 0.08, 0.18, '#e2e8f0', [0, 0, 0.9]);
  } else if (/মাংস|গরু|খাসি|ছাগল/.test(n)) meat();
  else if (/মাছ|ইলিশ|রুই|কাতল|পাঙ্গাস|তেলাপিয়া|চিংড়ি/.test(n)) fish(/ইলিশ/.test(n) ? '#94a3b8' : /পাঙ্গাস/.test(n) ? '#64748b' : '#9a7b6a', '#e8eef5');
  else if (/মসলা|জিরা|এলাচ|দারুচিনি|গুঁড়া|ধনিয়া/.test(n)) {
    const c = ['#ca8a04', '#b91c1c', '#92400e'];
    c.forEach((x, i) => k.cyl(-0.15 + i * 0.15, 0, i % 2 ? 0.06 : -0.03, 0.09, 0.07, '#cbd5e1').cone(-0.15 + i * 0.15, 0.07, i % 2 ? 0.06 : -0.03, 0.08, 0.12, x));
  } else {
    crate();
    for (let i = 0; i < 5; i++) k.box(-0.14 + (i % 3) * 0.14, 0.05 + Math.floor(i / 3) * 0.11, 0, 0.12, 0.11, 0.2, CLOTH[(i + seed) % CLOTH.length]);
  }
}

const make: SceneMaker<HaatData> = (st) => {
  const root = new T.Group();
  st.scene.add(root);
  /** পেছনের সারি উঁচু ধাপে, যাতে সামনের ছাউনিতে ঢাকা না পড়ে */
  const STEP = 1.35;
  interface Spot { o: T.Group; x: number; y: number; z: number; mark: T.Mesh | null; goods: T.Mesh; item: HaatItem; up: number }
  let spots = new Map<string, Spot>();
  let stalls = new Map<string, { x: number; y: number; z: number }>();
  let bulbs: T.Mesh | null = null;
  let key = '';
  let cur: HaatData | null = null;
  let R = 6;
  let lines = 2;
  let wideAll = 9;

  const view = (jump: boolean) => st.home({ x: 0, y: 0.95 + ((lines - 1) * STEP) / 2, z: 0, yaw: -0.16, pitch: 0.4, dist: Math.max(wideAll / st.aspect, 3.2 + (lines - 1) * (STEP + 1.3)) * 1.72 + 2.6 }, jump);

  function build(d: HaatData) {
    st.clear(root);
    root.clear();
    st.scene.add(root);
    spots = new Map();
    stalls = new Map();
    const n = d.stalls.length;
    const cols = st.aspect < 0.95 ? 2 : Math.min(n, n > 4 ? Math.ceil(n / 2) : n);
    const [GX, GZ] = [3.05, 3.3];
    const rows = Math.ceil(n / cols);
    lines = rows;
    wideAll = cols * GX + 0.6;
    R = Math.max(cols * GX, rows * GZ * 0.9) / 2 + 0.5;
    const g = new Kit();
    const dark = st.dark;
    // মাঠ আর হাঁটার পথ
    g.cyl(0, -0.16, 0, R * 1.5, 0.12, dark ? '#24304c' : '#e9e2d3', undefined, 64);
    for (let i = 0; i < 26; i++) {
      const a = rnd(i) * 6.28;
      const r = R * (0.2 + rnd(i, 4) * 1.15);
      g.cyl(Math.cos(a) * r, -0.045, Math.sin(a) * r, 0.18 + rnd(i, 9) * 0.25, 0.012, dark ? '#2b3858' : '#ddd3bf');
    }
    const lamp = new Kit();
    d.stalls.forEach((s, i) => {
      const [c, l] = [i % cols, Math.floor(i / cols)];
      const inRow = Math.min(cols, n - l * cols);
      const X = (c - (inRow - 1) / 2) * GX;
      const Z = (l - (rows - 1) / 2) * GZ;
      const Y = (rows - 1 - l) * STEP;
      stalls.set(s.cat, { x: X, y: Y, z: Z });
      if (Y && c === 0) {
        const wide = inRow * GX + 0.5;
        g.box(0, 0, Z + 0.1, wide, Y, GZ - 0.1, dark ? '#2d3a5e' : '#d9ceb8');
        for (let q = 0; q < 4; q++) g.box(0, Y - STEP, Z + GZ / 2 + 0.12 + q * 0.16, 1.3, (STEP * (4 - q)) / 5, 0.16, dark ? '#4a5a86' : '#c7b999');
      }
      const cloth = CLOTH[i % CLOTH.length];
      const wood = dark ? '#8a6239' : '#a97b4b';
      const list = s.items.slice(0, STALL_MAX);
      const per = Math.min(4, Math.max(2, Math.ceil(list.length / (list.length > 8 ? 3 : 2))));
      const tiers = Math.max(1, Math.ceil(list.length / per));
      const W = 2.5;
      // ধাপে ধাপে উঁচু কাউন্টার
      for (let t = 0; t < Math.max(2, tiers); t++) {
        const [y, z] = [0.42 + t * 0.26, Z + 0.62 - t * 0.5];
        g.box(X, Y, z, W, y, 0.5, wood).box(X, Y + y, z, W + 0.06, 0.04, 0.54, dark ? '#a27a4d' : '#c89a66');
        if (t === 0) g.box(X, Y + 0.05, z + 0.255, W, y - 0.08, 0.02, cloth);
      }
      const back = Z + 0.62 - (Math.max(2, tiers) - 1) * 0.5 - 0.35;
      for (const x of [-1, 1]) g.cyl(X + x * (W / 2), Y, back, 0.045, 2.25, wood).cyl(X + x * (W / 2), Y, Z + 0.86, 0.045, 1.98, wood);
      // ডোরাকাটা ছাউনি
      const depth = 1.15;
      for (let q = 0; q < 8; q++) {
        const x = X - W / 2 - 0.05 + ((q + 0.5) * (W + 0.1)) / 8;
        g.box(x, Y + 2.18, back + 0.28, (W + 0.1) / 8, 0.05, depth, q % 2 ? '#ffffff' : cloth, [0.16, 0, 0]);
        g.box(x, Y + 1.9, back + 0.28 + depth / 2, (W + 0.1) / 8, 0.2, 0.03, q % 2 ? '#ffffff' : cloth);
      }
      for (let q = 0; q < 6; q++) lamp.ball(X - W / 2 + (q + 0.5) * (W / 6), Y + 1.86 - Math.sin(((q + 0.5) / 6) * Math.PI) * 0.06, back + 0.9, 0.04, '#ffe9a8');
      list.forEach((it, j) => {
        const [a, t] = [j % per, Math.floor(j / per)];
        const cnt = Math.min(per, list.length - t * per);
        const o = new T.Group();
        const x = X + (a - (cnt - 1) / 2) * (W / per);
        const y = Y + 0.46 + t * 0.26;
        const z = Z + 0.62 - t * 0.5;
        const k = new Kit();
        goods(k, it.name, it.id);
        const m = k.mesh();
        m.scale.setScalar(1.08);
        o.add(m);
        o.position.set(x, y, z);
        o.userData.id = it.id;
        root.add(o);
        spots.set(String(it.id), { o, x, y, z, mark: null, goods: m, item: it, up: 0 });
      });
    });
    for (let i = 0; i < 8; i++) {
      const [x, z] = [((i % 2 ? 1 : -1) * (wideAll + 1.1 + rnd(i) * 1.1)) / 2, -rows * GZ * 0.5 + Math.floor(i / 2) * 1.9];
      g.cyl(x, 0, z, 0.09, 0.8, '#7c5a3a').ball(x, 1.25, z, 0.55, dark ? '#3f9a68' : '#5fbf6a', 1.15).ball(x + 0.3, 1.0, z + 0.15, 0.36, dark ? '#34865a' : '#4fae5c');
    }
    root.add(g.mesh());
    bulbs = lamp.mesh({ glow: 1 });
    root.add(bulbs);
    st.light(R * 1.35);
  }

  const arrow = (up: boolean) => {
    const k = new Kit();
    const c = up ? '#ef4444' : '#10b981';
    if (up) k.cone(0, 0.18, 0, 0.11, 0.15, c).cyl(0, 0, 0, 0.042, 0.19, c);
    else k.cone(0, 0, 0, 0.11, 0.15, c, [Math.PI, 0, 0]).cyl(0, 0.14, 0, 0.042, 0.19, c);
    return k.mesh({ glow: 1 });
  };

  st.tick = (t, dt) => {
    let go = false;
    for (const s of spots.values()) {
      const want = cur?.sel === s.item.id ? 1 : 0;
      s.up += (want - s.up) * (st.still ? 1 : 1 - Math.exp(-dt * 9));
      s.o.position.y = s.y + s.up * 0.12;
      s.o.scale.setScalar(1 + s.up * 0.28);
      if (s.mark?.visible) {
        go = true;
        s.mark.scale.setScalar(cur?.cat ? 0.6 : 1);
        s.mark.position.y = 0.52 + (st.still ? 0 : Math.sin(t * 3 + s.item.id) * 0.035);
      }
      if (Math.abs(want - s.up) > 0.01) {
        go = true;
        st.shadows();
      }
    }
    return go;
  };
  st.onSize = () => {
    if (!cur) return;
    key = '';
    api.set(cur, true);
  };

  const api = {
    set(d: HaatData, jump = false) {
      const k = `${st.dark}|${d.stalls.map((s) => s.cat + s.items.map((i) => i.id).join('.')).join('|')}`;
      const fresh = k !== key;
      if (fresh) {
        key = k;
        build(d);
        view(jump || !cur);
      }
      cur = d;
      for (const s of d.stalls)
        for (const it of s.items) {
          const p = spots.get(String(it.id));
          if (!p) continue;
          p.item = it;
          const mat = p.goods.material as T.MeshLambertMaterial;
          mat.transparent = !it.on;
          mat.opacity = it.on ? 1 : 0.16;
          mat.needsUpdate = true;
          const want = it.on ? it.move : 0;
          if ((p.mark?.userData.m ?? 0) !== want) {
            if (p.mark) st.clear(p.mark);
            p.mark = want ? arrow(want > 0) : null;
            if (p.mark) {
              p.mark.userData.m = want;
              p.o.add(p.mark);
            }
          }
        }
      const s = d.cat ? stalls.get(d.cat) : null;
      if (s) st.look({ x: s.x, y: s.y + 0.85, z: s.z + 0.2, yaw: 0, pitch: 0.42, dist: Math.max(5.2, 5.2 / Math.min(1, st.aspect * 0.86)) });
      else st.reset();
      st.pickables = [...spots.values()].map((x) => x.o);
      st.shadows();
      st.draw();
    },
    anchor(id: string) {
      if (id.startsWith('s:')) {
        const s = stalls.get(id.slice(2));
        return s ? new T.Vector3(s.x, s.y + 2.5, s.z - 0.1) : null;
      }
      const p = spots.get(id);
      return p ? new T.Vector3(p.x, p.o.position.y + (p.mark ? 0.9 : 0.5), p.z) : null;
    },
  };
  return api;
};
export default make;
