/** একই টেস্ট, কোন সেন্টারে কত: দাম যত বেশি, ভবন তত উঁচু। সবচেয়ে কম দামের ভবনটা সবুজ। */
import * as T from 'three';
import { Kit, rnd } from './kit';
import type { SceneMaker } from './stage';

export interface TowerData {
  rows: { id: number; price: number }[];
  sel: number | null;
}
const make: SceneMaker<TowerData> = (st) => {
  const g = new T.Group();
  st.scene.add(g);
  let key = '';
  let towers = new Map<string, { o: T.Object3D; x: number; z: number; h: number }>();
  let grow = 0;
  let wide = 6;
  let ring: T.Mesh | null = null;
  const view = (jump: boolean) => st.home({ x: 0, y: 1.1, z: 0, yaw: -0.28, pitch: 0.42, dist: (wide / Math.min(1.75, st.aspect)) * 1.8 + 2.6 }, jump);

  function build(d: TowerData) {
    st.clear(g);
    g.clear();
    st.scene.add(g);
    towers = new Map();
    const n = d.rows.length;
    // সরু পর্দায় দুই-তিন সারি, চওড়া পর্দায় লম্বা রাস্তা
    const cols = Math.max(3, Math.min(n, st.aspect < 0.9 ? 5 : st.aspect < 1.3 ? 6 : 9));
    const lines = Math.ceil(n / cols);
    wide = cols * 1.25;
    const [lo, hi] = [Math.min(...d.rows.map((r) => r.price)), Math.max(...d.rows.map((r) => r.price))];
    const floor = new Kit();
    const dark = st.dark;
    floor.box(0, -0.14, 0, wide + 1, 0.12, lines * 2 + 0.7, dark ? '#25304d' : '#e6ecf5');
    d.rows.forEach((r, i) => {
      const [c, l] = [i % cols, Math.floor(i / cols)];
      const x = (c - (Math.min(cols, n - l * cols) - 1) / 2) * 1.25;
      // সস্তাগুলো সামনে
      const z = ((lines - 1) / 2 - l) * 2;
      const f = hi === lo ? 0.3 : (r.price - lo) / (hi - lo);
      const h = 0.75 + (r.price / hi) * 2.5;
      const col = new T.Color(i === 0 ? '#10b981' : '#3b82f6').lerp(new T.Color(i === 0 ? '#10b981' : f > 0.5 ? '#f43f5e' : '#8b5cf6'), i === 0 ? 0 : f);
      const k = new Kit();
      k.box(0, 0, 0, 0.82, h, 0.74, col).box(0, h, 0, 0.9, 0.07, 0.82, col.clone().lerp(new T.Color('#fff'), 0.55));
      k.box(0, h + 0.07, 0, 0.34, 0.2, 0.3, '#f8fafc').box(0, h + 0.1, 0.16, 0.045, 0.14, 0.02, '#ef4444').box(0, h + 0.145, 0.16, 0.14, 0.045, 0.02, '#ef4444');
      k.box(0, 0, 0.375, 0.2, 0.26, 0.02, '#0f172a');
      for (let y = 0.4, q = 0; y < h - 0.2; y += 0.27, q++)
        for (const wx of [-0.25, 0, 0.25]) {
          const lit = rnd(r.id, q * 3 + wx * 10) > (dark ? 0.35 : 0.75);
          k.box(wx, y, 0.375, 0.15, 0.14, 0.02, lit ? '#fef3c7' : dark ? '#1e2a4a' : '#dbeafe');
        }
      const m = k.mesh();
      const o = new T.Group();
      o.add(m);
      o.position.set(x, -0.02, z);
      o.userData.id = r.id;
      g.add(o);
      towers.set(String(r.id), { o, x, z, h });
      floor.cyl(x + 0.62, 0, z + 0.62, 0.03, 0.18, '#7c5a3a').ball(x + 0.62, 0.28, z + 0.62, 0.14, dark ? '#2f855a' : '#4ade80');
    });
    g.add(floor.mesh({ shadow: false }));
    ring = new T.Mesh(new T.RingGeometry(0.62, 0.72, 40), new T.MeshBasicMaterial({ color: '#f59e0b' }));
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    g.add(ring);
    st.pickables = [...towers.values()].map((t) => t.o);
    st.light(Math.max(5, wide * 0.8));
    grow = st.still ? 1 : 0;
  }
  st.tick = (t, dt) => {
    if (grow >= 1) return false;
    grow = Math.min(1, grow + dt * 1.4);
    let i = 0;
    for (const x of towers.values()) {
      const f = Math.max(0.02, Math.min(1, grow * 1.6 - (i++ / towers.size) * 0.6));
      x.o.scale.y = 1 - (1 - f) ** 3;
    }
    st.shadows();
    return true;
  };
  let last: TowerData | null = null;
  st.onSize = () => {
    if (last) {
      build(last);
      view(true);
      api.set(last);
    }
  };
  const api = {
    set(d: TowerData) {
      const k = `${st.dark}|${d.rows.map((r) => `${r.id}:${r.price}`).join()}`;
      if (k !== key) {
        const first = !key;
        key = k;
        build(d);
        view(first);
      }
      last = d;
      const s = d.sel != null ? towers.get(String(d.sel)) : null;
      if (ring) {
        ring.visible = !!s;
        if (s) ring.position.set(s.x, 0.0, s.z);
      }
      st.shadows();
      st.draw();
    },
    anchor(id: string) {
      const t = towers.get(id);
      return t ? new T.Vector3(t.x, t.h * t.o.scale.y + 0.32, t.z) : null;
    },
  };
  return api;
};
export default make;
