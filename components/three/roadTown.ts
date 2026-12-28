/**
 * রাস্তার থ্রিডি শহর: প্রতিটা রোড বা মোড় একেকটা ব্লক, আর তার অবস্থা চোখে দেখা যায়।
 * যানজটে গাড়ির সারি, জলাবদ্ধ হলে পানি, বন্ধ হলে ব্যারিকেড, বিদ্যুৎ না থাকলে অন্ধকার জানালা।
 * এটা নকশা, আসল মানচিত্র নয়।
 */
import * as T from 'three';
import type { RoadStatus } from '@/lib/types';
import { Kit, rnd } from './kit';
import type { SceneMaker } from './stage';

export interface TownData {
  tiles: { id: number; spot: boolean; statuses: RoadStatus[] }[];
  sel: number | null;
}
const CARS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#f8fafc', '#10b981', '#ec4899'];
const SIZE = 4;
const GAP = 0.45;

type Car = { o: T.Object3D; lane: number; axis: 'x' | 'z'; dir: 1 | -1; p: number; v: number; stop: number; jam: boolean; back: number };
interface Tile {
  id: number;
  g: T.Group;
  x: number;
  z: number;
  cars: Car[];
  water: T.Mesh | null;
  blink: T.Mesh[];
  lift: number;
}

const geo = new Map<string, T.BufferGeometry>();
function vehicle(kind: number, color: string): T.Mesh {
  const key = `${kind}${color}`;
  let g = geo.get(key);
  if (!g) {
    const k = new Kit();
    const wheel = (x: number, z: number, r = 0.06) => k.cyl(x, 0, z, r, 0.05, '#111827', [Math.PI / 2, 0, 0], 10);
    if (kind === 1) {
      // বাস
      k.box(0, 0.08, 0, 0.78, 0.34, 0.28, color).box(0, 0.42, 0, 0.74, 0.03, 0.26, '#ffffff');
      for (let i = 0; i < 5; i++) for (const z of [-0.142, 0.142]) k.box(-0.28 + i * 0.14, 0.23, z, 0.1, 0.12, 0.01, '#bae6fd');
      k.box(0.392, 0.22, 0, 0.01, 0.14, 0.22, '#bae6fd').box(-0.392, 0.14, 0.08, 0.012, 0.05, 0.06, '#ef4444').box(-0.392, 0.14, -0.08, 0.012, 0.05, 0.06, '#ef4444');
      for (const x of [-0.24, 0.24]) for (const z of [-0.13, 0.13]) wheel(x, z, 0.075);
    } else if (kind === 2) {
      // সিএনজি অটোরিকশা
      k.box(-0.02, 0.07, 0, 0.36, 0.13, 0.22, '#15803d').box(-0.04, 0.2, 0, 0.3, 0.13, 0.21, '#22c55e').box(-0.04, 0.33, 0, 0.33, 0.03, 0.23, '#14532d').box(0.115, 0.2, 0, 0.012, 0.12, 0.17, '#bae6fd').cone(0.19, 0.06, 0, 0.07, 0.13, '#15803d', [0, 0, -1.2]);
      wheel(0.17, 0, 0.055);
      wheel(-0.12, 0.1);
      wheel(-0.12, -0.1);
    } else {
      k.box(0, 0.06, 0, 0.5, 0.12, 0.24, color).box(-0.03, 0.18, 0, 0.27, 0.1, 0.21, '#1e293b').box(-0.03, 0.27, 0, 0.24, 0.02, 0.2, color);
      k.box(-0.252, 0.1, 0.08, 0.012, 0.04, 0.05, '#ef4444').box(-0.252, 0.1, -0.08, 0.012, 0.04, 0.05, '#ef4444').box(0.252, 0.1, 0.08, 0.012, 0.04, 0.05, '#fef9c3').box(0.252, 0.1, -0.08, 0.012, 0.04, 0.05, '#fef9c3');
      for (const x of [-0.15, 0.15]) for (const z of [-0.11, 0.11]) wheel(x, z);
    }
    g = k.geometry();
    g.userData.shared = true;
    geo.set(key, g);
  }
  const m = new T.Mesh(g, MAT);
  return m;
}
const MAT = new T.MeshLambertMaterial({ vertexColors: true });
MAT.userData.shared = true;

const make: SceneMaker<TownData> = (st) => {
  const root = new T.Group();
  st.scene.add(root);
  let tiles: Tile[] = [];
  let key = '';
  let cur: TownData | null = null;
  let R = 8;
  let ring: T.Mesh | null = null;

  function tile(id: number, spot: boolean, ss: RoadStatus[], X: number, Z: number): Tile {
    const g = new T.Group();
    g.position.set(X, 0, Z);
    g.userData.id = id;
    const has = (...x: RoadStatus[]) => x.some((s) => ss.includes(s));
    const dark = st.dark;
    const k = new Kit();
    const lit = new Kit();
    const none = ss.length === 0;
    const grass = none ? (dark ? '#3a4560' : '#d5dbe6') : dark ? '#2c4a4a' : '#cfe8cf';
    const asphalt = none ? (dark ? '#4b5672' : '#aab3c4') : dark ? '#3d4660' : '#6b7488';
    const pave = dark ? '#5a6583' : '#e3e8f0';
    k.box(0, -0.2, 0, SIZE, 0.2, SIZE, dark ? '#1c2741' : '#b8c3d6').box(0, 0, 0, SIZE, 0.04, SIZE, grass);
    // রাস্তা, মোড় হলে চারদিকে
    const roadZ = spot ? 0 : 0.75;
    k.box(0, 0.04, roadZ, SIZE, 0.03, 1.5, pave).box(0, 0.045, roadZ, SIZE, 0.035, 1.14, asphalt);
    if (spot) k.box(0, 0.04, 0, 1.5, 0.03, SIZE, pave).box(0, 0.0455, 0, 1.14, 0.035, SIZE, asphalt);
    for (let i = 0; i < 7; i++) {
      const x = -1.72 + i * 0.575;
      if (spot && Math.abs(x) < 0.8) continue;
      k.box(x, 0.08, roadZ, 0.28, 0.006, 0.035, '#f8fafc');
      if (spot) k.box(0, 0.08, x, 0.035, 0.006, 0.28, '#f8fafc');
    }
    if (spot) {
      k.cyl(0, 0.07, 0, 0.36, 0.09, pave, undefined, 28).cyl(0, 0.16, 0, 0.29, 0.03, grass, undefined, 28).cyl(0, 0.18, 0, 0.05, 0.42, '#94a3b8').ball(0, 0.68, 0, 0.1, '#f59e0b');
      for (const a of [0, 1, 2, 3]) for (let i = 0; i < 5; i++) {
        const o = -0.42 + i * 0.21;
        const w = a < 2;
        k.box(w ? (a ? 0.98 : -0.98) : o, 0.081, w ? o : a === 2 ? 0.98 : -0.98, w ? 0.26 : 0.1, 0.006, w ? 0.1 : 0.26, '#f8fafc');
      }
    }
    // ভবন: বিদ্যুৎ থাকলে জানালায় আলো
    const power = !has('power_out');
    const wall = ['#c7d2fe', '#fde2c4', '#bfe3f5', '#e9d5ff', '#d7f0dd', '#f8d7da'];
    const block = (x: number, z: number, w: number, d: number, h: number, s: number) => {
      const c = new T.Color(none ? '#b6bfce' : wall[Math.floor(rnd(id, s) * wall.length)]).multiplyScalar(dark ? 0.66 : 1);
      k.box(x, 0.04, z, w, h, d, c).box(x, 0.04 + h, z, w + 0.06, 0.05, d + 0.06, c.clone().multiplyScalar(0.8));
      if (rnd(id, s + 40) > 0.55) k.cyl(x + w * 0.2, h + 0.08, z, 0.09, 0.16, dark ? '#475569' : '#64748b');
      const cols = Math.max(1, Math.floor(w / 0.22));
      for (let y = 0.2; y < h - 0.1; y += 0.24)
        for (let i = 0; i < cols; i++) {
          const wx = x + (i - (cols - 1) / 2) * (w / cols);
          const on = power && !none && rnd(id * 7 + s, i + y * 10) > (dark ? 0.25 : 0.6);
          (on ? lit : k).box(wx, y, z + d / 2 + 0.005, 0.1, 0.13, 0.012, on ? '#ffe08a' : power ? (dark ? '#26324f' : '#8fb4d9') : '#0b1020');
          (on ? lit : k).box(x + w / 2 + 0.005, y, z + (i - (cols - 1) / 2) * (d / cols), 0.012, 0.13, 0.1, on ? '#ffe08a' : power ? (dark ? '#26324f' : '#8fb4d9') : '#0b1020');
        }
    };
    if (spot) {
      [[-1.36, -1.36], [1.36, -1.36], [-1.36, 1.36], [1.36, 1.36]].forEach(([x, z], i) => {
        if (i < 2) block(x, z, 0.95, 0.9, 0.8 + rnd(id, i) * 1.1, i);
        else block(x, z, 0.8, 0.75, 0.4 + rnd(id, i) * 0.35, i);
      });
    } else {
      let x = -1.88;
      for (let i = 0; i < 4; i++) {
        const w = 0.62 + rnd(id, i) * 0.34;
        if (x + w > 1.9) break;
        block(x + w / 2, -1.05 + rnd(id, i + 9) * 0.2, w, 0.95, 0.65 + rnd(id, i + 3) * 1.25, i);
        x += w + 0.12;
      }
      for (const [tx, s] of [[-1.55, 1], [-0.5, 0.8], [0.75, 0.9], [1.6, 1.1]]) k.cyl(tx, 0.04, 1.76, 0.035, 0.22, '#7c5a3a').ball(tx, 0.38, 1.76, 0.17 * s, none ? '#9aa5b8' : dark ? '#2f8f5b' : '#58b368', 1.1);
    }
    // রাস্তার বাতি
    for (const [lx, lz] of spot ? [[-0.88, -0.88], [0.88, 0.88]] : [[-1.1, 0.06], [1.1, 0.06]]) {
      k.cyl(lx, 0.07, lz, 0.022, 0.78, '#64748b').box(lx, 0.83, lz + 0.09, 0.05, 0.03, 0.2, '#64748b');
      (power && !none ? lit : k).box(lx, 0.8, lz + 0.14, 0.06, 0.03, 0.08, power && !none ? '#fff3b0' : '#1f2937');
    }
    const blink: T.Mesh[] = [];
    const flash = (x: number, y: number, z: number, c: string, r = 0.07) => {
      const b = new Kit().ball(x, y, z, r, c).mesh({ glow: 1 });
      blink.push(b);
      g.add(b);
    };
    const cone = (x: number, z: number) => k.box(x, 0.08, z, 0.14, 0.02, 0.14, '#1f2937').cone(x, 0.1, z, 0.055, 0.19, '#f97316').cyl(x, 0.17, z, 0.036, 0.035, '#ffffff');
    const barrier = (x: number, z: number, turn = false) => {
      for (let i = 0; i < 6; i++) k.box(turn ? x - 0.45 + i * 0.18 : x, 0.3, turn ? z : z - 0.45 + i * 0.18, turn ? 0.18 : 0.05, 0.13, turn ? 0.05 : 0.18, i % 2 ? '#ffffff' : '#ef4444');
      for (const o of [-0.42, 0.42]) k.cyl(turn ? x + o : x, 0.08, turn ? z : z + o, 0.025, 0.24, '#475569');
    };
    if (has('bad'))
      for (const [x, z, r] of [[-1.1, 0.25, 0.2], [-0.2, -0.28, 0.26], [0.75, 0.2, 0.17], [1.45, -0.2, 0.2], [0.25, 0.36, 0.12]]) {
        if (spot && Math.abs(x) < 0.5) continue;
        k.cyl(x, 0.079, roadZ + z, r * 1.18, 0.006, dark ? '#6b7280' : '#9ca3af', undefined, 9).cyl(x, 0.082, roadZ + z, r, 0.006, '#1f2937', undefined, 9);
      }
    if (has('bad')) cone(-0.62, roadZ + 0.3);
    if (has('closed')) {
      barrier(-1.2, roadZ);
      barrier(1.2, roadZ);
      if (spot) {
        barrier(0, -1.2, true);
        barrier(0, 1.2, true);
      }
      flash(-1.2, 0.5, roadZ, '#ef4444');
      flash(1.2, 0.5, roadZ, '#ef4444');
    }
    if (has('repair')) {
      const [x, z] = spot ? [1.2, 0.28] : [0.35, roadZ + 0.28];
      // রোলার
      k.cyl(x + 0.3, 0.08, z, 0.17, 0.34, '#475569', [Math.PI / 2, 0, 0]).box(x - 0.08, 0.2, z, 0.5, 0.16, 0.26, '#f59e0b').box(x - 0.18, 0.36, z, 0.22, 0.2, 0.22, '#fbbf24').box(x - 0.18, 0.56, z, 0.28, 0.03, 0.26, '#b45309').cyl(x - 0.24, 0.08, z, 0.12, 0.28, '#1f2937', [Math.PI / 2, 0, 0]);
      k.heap(x - 0.75, 0.08, z + 0.02, 0.2, 0.17, '#a3875f');
      for (const o of [-1.1, -0.45, 0.65]) cone(x + o > 1.85 ? 1.8 : x + o, roadZ + 0.02);
      flash(x - 0.18, 0.64, z, '#f59e0b', 0.05);
    }
    if (has('accident')) {
      const [x, z] = spot ? [-1.25, 0.05] : [0.1, roadZ];
      const a = vehicle(0, '#f8fafc');
      const b = vehicle(0, '#3b82f6');
      a.position.set(x - 0.2, 0.08, z - 0.08);
      a.rotation.set(0, 0.7, 0.1);
      b.position.set(x + 0.24, 0.08, z + 0.1);
      b.rotation.set(0.06, -0.9, -0.06);
      g.add(a, b);
      k.cone(x - 0.75, 0.08, z + 0.2, 0.12, 0.2, '#ef4444', undefined, 3).cone(x + 0.75, 0.08, z - 0.2, 0.12, 0.2, '#ef4444', undefined, 3);
      flash(x, 0.55, z, '#ef4444', 0.09);
    }
    if (has('incident')) {
      const [x, z] = spot ? [0.95, 0.95] : [-0.75, 0.12];
      for (let i = 0; i < 9; i++) {
        const [px, pz] = [x + (rnd(id, i) - 0.5) * 0.7, z + (rnd(i, id) - 0.5) * 0.35];
        k.cyl(px, 0.07, pz, 0.045, 0.19, CARS[i % CARS.length]).ball(px, 0.31, pz, 0.05, '#c58a63');
      }
      flash(x, 0.62, z, '#f97316', 0.08);
    }
    const body = k.mesh();
    g.add(body);
    if (!lit.empty) g.add(lit.mesh({ glow: 1 }));

    // চলন্ত গাড়ি
    const cars: Car[] = [];
    const blocked = has('closed');
    const jam = has('traffic');
    const flow = !blocked && !none;
    if (flow) {
      const n = jam ? 7 : has('traffic_light') ? 4 : has('accident', 'repair') ? 2 : 2;
      const lanes: [number, 1 | -1, 'x' | 'z'][] = spot ? [[0.47, 1, 'x'], [-0.47, -1, 'x'], [-0.47, 1, 'z'], [0.47, -1, 'z']] : [[0.28, 1, 'x'], [-0.28, -1, 'x']];
      for (const [li, [lane, dir, axis]] of lanes.entries()) {
        if (has('repair', 'accident') && li === 0) continue;
        const m = spot ? Math.ceil(n * 0.6) : n;
        for (let i = 0; i < m; i++) {
          const s = rnd(id * 3 + li, i);
          const kind = jam ? (s > 0.78 ? 1 : s > 0.42 ? 2 : 0) : s > 0.8 ? 1 : s > 0.55 ? 2 : 0;
          const o = vehicle(kind, CARS[Math.floor(rnd(i, id + li) * CARS.length)]);
          o.castShadow = true;
          g.add(o);
          // মোড়ের জ্যামে গোল চত্বরের দুপাশে দাঁড়িয়ে থাকে
          const p = jam && !spot ? -1.72 + i * (3.5 / Math.max(1, m - 1)) : ((i + s * 0.4) / m) * 3.6 - 1.8;
          cars.push({ o, lane: axis === 'x' ? roadZ + lane : lane, axis, dir, p, v: jam ? 0.1 : has('waterlogged') ? 0.35 : has('bad', 'traffic_light') ? 0.5 : 1.05 + s * 0.3, stop: s * 6, jam, back: 0 });
        }
      }
    }
    let water: T.Mesh | null = null;
    if (has('waterlogged')) {
      const pl = spot ? new T.PlaneGeometry(SIZE - 0.05, SIZE - 0.05) : new T.PlaneGeometry(SIZE - 0.05, 2.1);
      water = new T.Mesh(pl, new T.MeshLambertMaterial({ color: '#38bdf8', transparent: true, opacity: 0.62, emissive: '#0c4a6e', emissiveIntensity: 0.35 }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.17, spot ? 0 : roadZ + 0.16);
      g.add(water);
    }
    root.add(g);
    return { id, g, x: X, z: Z, cars, water, blink, lift: 0 };
  }

  function build(d: TownData) {
    st.clear(root);
    root.clear();
    st.scene.add(root);
    const n = d.tiles.length;
    const cols = Math.min(n, st.aspect < 0.95 ? 2 : st.aspect < 1.25 ? 3 : 4);
    const rows = Math.max(1, Math.ceil(n / Math.max(1, cols)));
    const G = SIZE + GAP;
    tiles = d.tiles.map((t, i) => {
      const [c, r] = [i % cols, Math.floor(i / cols)];
      const inRow = Math.min(cols, n - r * cols);
      return tile(t.id, t.spot, t.statuses, (c - (inRow - 1) / 2) * G, (r - (rows - 1) / 2) * G);
    });
    R = Math.max(cols, rows * 0.95) * G * 0.5;
    ring = new T.Mesh(new T.RingGeometry((SIZE / 2) * 1.41, (SIZE / 2) * 1.41 + 0.16, 4, 1, Math.PI / 4), new T.MeshBasicMaterial({ color: '#f59e0b' }));
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    root.add(ring);
    st.pickables = tiles.map((t) => t.g);
    st.light(R * 1.5);
    return { cols, rows };
  }
  let grid = { cols: 4, rows: 3 };
  const view = (jump: boolean) => {
    const w = grid.cols * (SIZE + GAP);
    const dep = grid.rows * (SIZE + GAP);
    st.home({ x: 0, y: 0, z: 0.8, yaw: 0.32, pitch: 0.82, dist: Math.max((w * 1.18) / st.aspect, dep * 1.16) * 1.66 + 1 }, jump);
  };

  st.tick = (t, dt) => {
    let go = false;
    for (const x of tiles) {
      const want = cur?.sel === x.id ? 0.35 : 0;
      if (Math.abs(want - x.lift) > 0.004) go = true;
      x.lift += (want - x.lift) * (st.still ? 1 : 1 - Math.exp(-dt * 8));
      x.g.position.y = x.lift;
      if (x.water && !st.still) {
        x.water.position.y = 0.17 + Math.sin(t * 1.4 + x.id) * 0.018;
        go = true;
      }
      for (const b of x.blink) {
        b.visible = st.still || Math.sin(t * 5 + x.id) > -0.2;
        go = true;
      }
      for (const c of x.cars) {
        go = true;
        if (!st.still) {
          // জ্যামে একটু এগোয়, আবার থামে; সারি হাতের সঙ্গে সঙ্গে ঘোরে
          const v = c.jam ? (Math.sin(t * 0.7 + (c.lane > 0 ? 0 : 2) + x.id) > 0.55 ? 0.32 : 0) : c.v;
          c.p += v * dt;
          if (c.p > 1.86) c.p -= 3.72;
        }
        const p = c.p * c.dir;
        // চত্বরের পাশ দিয়ে ঘুরে যাওয়ার দরকার নেই: লেনগুলো চত্বরের বাইরে
        if (c.axis === 'x') c.o.position.set(p, 0.08, c.lane);
        else c.o.position.set(c.lane, 0.08, p);
        c.o.rotation.y = c.axis === 'x' ? (c.dir > 0 ? 0 : Math.PI) : c.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        // টালির কিনারায় মিলিয়ে যায়
        const e = Math.min(1, Math.max(0.01, (1.9 - Math.abs(p)) / 0.22));
        c.o.scale.setScalar(e);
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
    set(d: TownData, jump = false) {
      const k = `${st.dark}|${d.tiles.map((t) => `${t.id}:${t.spot ? 1 : 0}:${t.statuses.join('.')}`).join('|')}`;
      if (k !== key) {
        key = k;
        grid = build(d);
        view(jump || !cur);
      }
      cur = d;
      const s = tiles.find((t) => t.id === d.sel);
      if (ring) {
        ring.visible = !!s;
        if (s) ring.position.set(s.x, 0.02, s.z);
      }
      if (s) st.look({ x: s.x, y: 0.3, z: s.z, dist: Math.max(9.5, 8.5 / Math.min(1, st.aspect)) });
      else st.reset();
      st.shadows();
      st.draw();
    },
    anchor(id: string) {
      const t = tiles.find((x) => String(x.id) === id);
      return t ? new T.Vector3(t.x, 1.55 + t.lift, t.z - 0.4) : null;
    },
  };
  return api;
};
export default make;
