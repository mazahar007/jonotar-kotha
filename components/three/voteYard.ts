/** ভোটের উঠান: প্রতিটা উত্তরের একটা কাচের বাক্স। ভোট যত, ব্যালট তত ওপরে ওঠে। ফল লুকানো থাকলে বাক্স খালি। */
import * as T from 'three';
import { Kit, rnd } from './kit';
import type { SceneMaker } from './stage';

export interface VoteData {
  id: number;
  n: number;
  /** শতাংশ; null মানে ফল এখনো দেখানো যায় না */
  pct: number[] | null;
  /** যেটা বাছা বা যেটায় ভোট দেওয়া */
  sel: number | null;
}
export const TONES = ['#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#14b8a6', '#ec4899'];
const GAP = 1.5;
const TALL = 2.5;
const make: SceneMaker<VoteData> = (st) => {
  const g = new T.Group();
  st.scene.add(g);
  let key = '';
  let cols: { x: number; z: number; f: number; fill: T.Object3D; lid: T.Object3D; h: number }[] = [];
  let ring: T.Mesh | null = null;
  let paper: T.Mesh | null = null;
  let grow = 0;
  let wide = 6;
  let hide = false;
  let rows = 1;
  let last: VoteData | null = null;
  const view = (jump: boolean) => st.home({ x: 0, y: rows > 1 ? 0.95 : 1.05, z: 0, yaw: -0.2, pitch: rows > 1 ? 0.42 : 0.36, dist: Math.max(7.2, (wide / Math.min(2.1, st.aspect)) * 1.5 + (rows > 1 ? 4 : 1.6)) }, jump);

  function build(d: VoteData) {
    st.clear(g);
    g.clear();
    st.scene.add(g);
    cols = [];
    hide = !d.pct;
    const dark = st.dark;
    // সরু পর্দায় চারটার বেশি হলে দুই সারি
    const per = d.n > 4 && st.aspect < 1.5 ? Math.ceil(d.n / 2) : d.n;
    const lines = Math.ceil(d.n / per);
    wide = per * GAP + 1.2;
    rows = lines;
    const k = new Kit();
    // উঠান, পথ, ঘাস
    k.cyl(0, -0.34, 0, wide * 0.62 + lines * 0.35, 0.3, dark ? '#1f5a4c' : '#9fd58f', undefined, 9);
    k.cyl(0, -0.05, 0.1, wide * 0.5 + lines * 0.3, 0.06, dark ? '#3a4a66' : '#ead9b8', undefined, 24);
    const pct = d.pct ?? [];
    const top = Math.max(0, ...pct);
    const glass = new Kit();
    for (let i = 0; i < d.n; i++) {
      const l = Math.floor(i / per);
      const inRow = Math.min(per, d.n - l * per);
      const x = ((i % per) - (inRow - 1) / 2) * GAP;
      // প্রথম সারি পেছনে নয়, সামনে নয়: পেছনের সারিটা একটু উঁচু মঞ্চে
      const back = lines === 2 && l === 0;
      const z = lines === 1 ? 0 : back ? -1.0 : 0.95;
      const y = back ? 0.45 : 0;
      const col = new T.Color(TONES[i % 6]);
      if (back) k.box(x, 0, z, GAP, 0.45, 1.3, dark ? '#46557a' : '#d9c49c');
      k.box(x, y, z, 1.06, 0.22, 1.06, col).box(x, y + 0.22, z, 0.92, 0.05, 0.92, '#ffffff');
      // কোণের খুঁটি
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(x + a * 0.4, y + 0.27, z + b * 0.4, 0.05, TALL * 0.62, 0.05, dark ? '#cbd5e1' : '#f8fafc');
      const H = TALL * 0.62;
      glass.box(x, y + 0.27, z, 0.8, H, 0.8, dark ? '#9cc3ff' : '#dff1ff');
      // ব্যালট: শতকরা যত, স্তূপ তত
      const f = (pct[i] ?? 0) / 100;
      const b = new Kit();
      const n = Math.round(f * 22);
      for (let q = 0; q < n; q++) b.box((rnd(i, q) - 0.5) * 0.05, (q * H) / 22, (rnd(q, i) - 0.5) * 0.05, 0.68, (H / 22) * 0.78, 0.68, q % 3 === 0 ? '#ffffff' : col.clone().lerp(new T.Color('#fff'), q % 2 ? 0.12 : 0.34), [0, (rnd(i + 3, q) - 0.5) * 0.16, 0]);
      const fill = new T.Group();
      if (!b.empty) fill.add(b.mesh());
      fill.position.set(x, y + 0.28, z);
      const cap = new Kit();
      cap.box(0, 0, 0, 0.94, 0.12, 0.94, col.clone().lerp(new T.Color('#000'), 0.12)).box(0, 0.12, 0, 0.5, 0.02, 0.1, '#0f172a');
      // সবচেয়ে এগিয়ে থাকা বাক্সে পতাকা
      if (d.pct && top > 0 && pct[i] === top) cap.cyl(0.3, 0.12, -0.3, 0.025, 0.72, '#f8fafc').box(0.53, 0.56, -0.3, 0.44, 0.27, 0.03, '#16a34a').ball(0.5, 0.7, -0.28, 0.075, '#ef4444', 1, 0.3);
      const lid = new T.Group();
      lid.add(cap.mesh());
      lid.position.set(x, y + 0.27 + H, z);
      const hit = new T.Mesh(new T.BoxGeometry(1.2, H + 1, 1.2), new T.MeshBasicMaterial({ visible: false }));
      hit.position.set(x, y + H / 2 + 0.3, z);
      for (const o of [fill, lid, hit]) {
        o.userData.id = i;
        g.add(o);
      }
      cols.push({ x, z, f, fill, lid, h: y + 0.27 + H });
      // ভোট দিতে আসা মানুষ
      const p = d.pct ? Math.min(3, Math.round(f * 6)) : 1;
      if (!back) for (let q = 0; q < p; q++) man(k, x + (q - (p - 1) / 2) * 0.34, z + 1.05 + rnd(i, q) * 0.25, i * 7 + q);
    }
    for (const [x, z, r] of [[-wide * 0.55, -0.9, 0.42], [wide * 0.55, -0.7, 0.36], [-wide * 0.5, 1.2, 0.26], [wide * 0.52, 1.3, 0.3]]) k.cyl(x, -0.04, z, 0.07, 0.6, '#8b5e3c').ball(x, 0.85, z, r, dark ? '#2f855a' : '#4ade80', 1.15);
    g.add(k.mesh());
    const gl = glass.mesh({ opacity: dark ? 0.14 : 0.2, shadow: false });
    g.add(gl);
    ring = new T.Mesh(new T.RingGeometry(0.72, 0.86, 4, 1, Math.PI / 4), new T.MeshBasicMaterial({ color: '#f59e0b', side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    g.add(ring);
    const pk = new Kit();
    pk.box(0, 0, 0, 0.42, 0.3, 0.02, '#ffffff').box(-0.1, 0.17, 0.012, 0.1, 0.08, 0.01, '#16a34a').box(0.06, 0.2, 0.012, 0.16, 0.03, 0.01, '#94a3b8').box(0.02, 0.08, 0.012, 0.26, 0.03, 0.01, '#94a3b8');
    paper = pk.mesh();
    paper.visible = hide && !st.still;
    g.add(paper);
    st.pickables = g.children.filter((x) => x.userData.id != null);
    st.light(Math.max(5, wide * 0.8));
    grow = st.still ? 1 : 0;
    lift();
  }
  function man(k: Kit, x: number, z: number, s: number) {
    const c = ['#0ea5e9', '#f97316', '#22c55e', '#e11d48', '#a855f7'][s % 5];
    k.cone(x, 0, z, 0.13, 0.42, c).ball(x, 0.48, z, 0.09, ['#8d5a3b', '#a9714b', '#c58c5f'][s % 3]);
  }
  /** বাক্স ভরতে থাকে নিচ থেকে */
  function lift() {
    cols.forEach((c, i) => {
      const f = Math.max(0.001, Math.min(1, grow * 1.5 - (i / cols.length) * 0.5));
      c.fill.scale.y = 1 - (1 - f) ** 3;
    });
  }
  let begun = 0;
  st.tick = (t, dt) => {
    let moving = false;
    if (grow < 1) {
      grow = Math.min(1, grow + dt * 1.1);
      lift();
      st.shadows();
      moving = true;
    }
    // ফল লুকানো থাকলে একটা কাগজ একেক বাক্সে নামে, কয়েক দফা, তারপর থামে
    if (hide && paper && cols.length && !st.still) {
      if (!begun) begun = t;
      const at = (t - begun) / 1.7;
      if (at < cols.length * 2) {
        const c = cols[Math.floor(at) % cols.length];
        const f = at % 1;
        paper.visible = f < 0.94;
        paper.position.set(c.x, c.h + 0.95 - Math.max(0, f - 0.25) * 1.3, c.z);
        paper.rotation.y = (1 - f) * 0.9;
        return true;
      }
      paper.visible = false;
    }
    return moving;
  };
  st.onSize = () => {
    if (!last) return;
    key = '';
    build(last);
    view(true);
    api.set(last);
  };
  const keyOf = (d: VoteData) => `${st.dark}|${d.id}|${d.n}|${d.pct?.join() ?? '-'}`;
  const api = {
    set(d: VoteData) {
      const k = keyOf(d);
      if (k !== key) {
        const first = !last || last.id !== d.id;
        key = k;
        begun = 0;
        build(d);
        view(first);
      }
      last = d;
      const c = d.sel != null ? cols[d.sel] : null;
      if (ring) {
        ring.visible = !!c;
        if (c) ring.position.set(c.x, c.h - TALL * 0.62 - 0.26, c.z);
      }
      st.shadows();
      st.draw();
    },
    anchor(id: string) {
      const c = cols[Number(id)];
      return c ? new T.Vector3(c.x, c.h + 0.2, c.z) : null;
    },
  };
  return api;
};
export default make;
