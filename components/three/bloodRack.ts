/** আট গ্রুপের রক্তের ব্যাগ: ভেতরে যত রক্ত, তত দাতা। গ্রুপ বাছলে যারা দিতে পারেন তাদের ব্যাগ থেকে নল নামে। */
import * as T from 'three';
import { Kit } from './kit';
import type { SceneMaker } from './stage';

export interface RackData {
  groups: { g: string; n: number }[];
  need: string | null;
  /** যে গ্রুপগুলো থেকে নেওয়া যায় */
  from: string[];
}
const make: SceneMaker<RackData> = (st) => {
  const root = new T.Group();
  st.scene.add(root);
  interface Bag { g: string; o: T.Group; x: number; y: number; z: number; liquid: T.Mesh; lvl: number; goal: number; shell: T.Mesh }
  let bags: Bag[] = [];
  let tubes: { m: T.Mesh; c: T.CatmullRomCurve3; drops: T.Mesh[] }[] = [];
  let heart: T.Object3D | null = null;
  let key = '';
  let tkey = '';
  let cur: RackData | null = null;
  let cols = 8;
  let H = 0;

  const W = 1.5;
  function bagShape(w: number, h: number) {
    const s = new T.Shape();
    const r = 0.18;
    s.moveTo(-w / 2 + r, 0).lineTo(w / 2 - r, 0).quadraticCurveTo(w / 2, 0, w / 2, r).lineTo(w / 2, h - r).quadraticCurveTo(w / 2, h, w / 2 - r, h).lineTo(-w / 2 + r, h).quadraticCurveTo(-w / 2, h, -w / 2, h - r).lineTo(-w / 2, r).quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
    return s;
  }
  function build(d: RackData) {
    st.clear(root);
    root.clear();
    st.scene.add(root);
    tubes = [];
    tkey = '';
    cols = st.aspect < 1.15 ? 4 : 8;
    const lines = Math.ceil(d.groups.length / cols);
    H = lines * 2.25;
    const dark = st.dark;
    const k = new Kit();
    const span = cols * W + 0.4;
    const steel = dark ? '#8fa0c4' : '#94a3b8';
    k.box(0, -1.5, 0.3, span + 1.4, 0.14, 3.6, dark ? '#25304d' : '#e8edf6');
    for (const x of [-1, 1]) k.cyl((x * span) / 2, -1.36, -0.35, 0.06, H + 1.5, steel).ball((x * span) / 2, H + 0.16, -0.35, 0.1, steel);
    bags = d.groups.map((b, i) => {
      const [c, l] = [i % cols, Math.floor(i / cols)];
      const x = (c - (cols - 1) / 2) * W;
      const y = (lines - 1 - l) * 2.25;
      const z = -0.35;
      const o = new T.Group();
      o.position.set(x, y, z);
      o.userData.id = b.g;
      const shell = new T.Mesh(
        new T.ExtrudeGeometry(bagShape(1.02, 1.42), { depth: 0.24, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3 }),
        new T.MeshPhongMaterial({ color: dark ? '#dbe7ff' : '#ffffff', transparent: true, opacity: 0.36, shininess: 90, specular: '#ffffff', depthWrite: false })
      );
      shell.position.z = -0.12;
      shell.renderOrder = 2;
      const liquid = new T.Mesh(new T.ExtrudeGeometry(bagShape(0.98, 1.36), { depth: 0.2, bevelEnabled: false }), new T.MeshLambertMaterial({ color: '#dc2626', emissive: '#7f1d1d', emissiveIntensity: 0.35 }));
      liquid.position.set(0, 0.02, -0.1);
      liquid.castShadow = true;
      const f = new Kit();
      f.box(0, 1.46, 0, 0.5, 0.12, 0.16, dark ? '#c4cfe6' : '#cbd5e1').ring(0, 1.68, 0, 0.09, 0.022, steel).cyl(0.22, -0.14, 0, 0.05, 0.14, '#fca5a5').cyl(-0.22, -0.14, 0, 0.05, 0.14, '#e2e8f0');
      f.box(0, 0.42, 0.2, 0.66, 0.5, 0.015, '#ffffff');
      o.add(liquid, shell, f.mesh());
      root.add(o);
      return { g: b.g, o, x, y, z, liquid, lvl: 0.02, goal: 0.02, shell };
    });
    for (let l = 0; l < lines; l++) k.cyl(0, l * 2.25 + 1.76 - span / 2, -0.35, 0.045, span, steel, [0, 0, Math.PI / 2]);
    root.add(k.mesh());
    // গ্রহীতা: ফোঁটার আকারের বেদি
    const h = new Kit();
    h.cyl(0, -1.36, 0, 0.62, 0.12, '#fecdd3', undefined, 32).cyl(0, -1.24, 0, 0.5, 0.08, '#fda4af', undefined, 32).ball(0, -0.78, 0, 0.36, '#e11d48').cone(0, -0.62, 0, 0.3, 0.6, '#e11d48', undefined, 24).ball(-0.12, -0.7, 0.29, 0.07, '#fecdd3');
    heart = h.mesh();
    heart.position.z = 1.25;
    root.add(heart);
    st.pickables = bags.map((b) => b.o);
    st.light(Math.max(6, span * 0.75));
  }
  const view = (jump: boolean) => {
    const w = cols * W + 1.2;
    st.home({ x: 0, y: H / 2 - (cols < 8 ? 0.75 : 0.35), z: 0, yaw: -0.16, pitch: 0.22, dist: Math.max(w / st.aspect, H + (cols < 8 ? 2.9 : 1.9)) * 1.74 + 0.8 }, jump);
  };
  function link(d: RackData) {
    const k = `${key}|${d.need}|${d.from.join()}`;
    if (k === tkey) return;
    tkey = k;
    for (const t of tubes) {
      st.clear(t.m);
      t.drops.forEach((x) => st.clear(x));
    }
    tubes = [];
    if (!d.need) return;
    for (const g of d.from) {
      const b = bags.find((x) => x.g === g);
      if (!b) continue;
      const c = new T.CatmullRomCurve3([
        new T.Vector3(b.x + 0.22, b.y - 0.14, b.z),
        new T.Vector3(b.x + 0.22, b.y - 0.45, b.z + 0.5),
        new T.Vector3(b.x * 0.55, -0.95 + Math.abs(b.x) * 0.02, 0.95),
        new T.Vector3(Math.sign(b.x || 1) * 0.3, -0.95, 1.25),
      ]);
      const m = new T.Mesh(new T.TubeGeometry(c, 40, 0.035, 8), new T.MeshLambertMaterial({ color: '#fb7185', transparent: true, opacity: 0.75 }));
      root.add(m);
      const drops = [0, 1, 2].map(() => {
        const q = new Kit().ball(0, 0, 0, 0.075, '#e11d48').mesh({ glow: 1 });
        root.add(q);
        return q;
      });
      tubes.push({ m, c, drops });
    }
  }
  st.tick = (t, dt) => {
    let go = false;
    for (const b of bags) {
      if (Math.abs(b.goal - b.lvl) > 0.003) {
        go = true;
        st.shadows();
      }
      b.lvl += (b.goal - b.lvl) * (st.still ? 1 : 1 - Math.exp(-dt * 4));
      b.liquid.scale.y = Math.max(0.001, b.lvl);
      b.liquid.visible = b.lvl > 0.03;
      if (!st.still && tubes.length) b.o.rotation.z = Math.sin(t * 1.1 + b.x) * 0.012;
    }
    tubes.forEach((x, i) =>
      x.drops.forEach((q, j) => {
        q.position.copy(x.c.getPoint(((st.still ? 0.2 : t * 0.35) + j / 3 + i * 0.13) % 1));
      })
    );
    if (heart && tubes.length && !st.still) heart.scale.setScalar(1 + Math.max(0, Math.sin(t * 3)) * 0.04);
    return go || tubes.length > 0;
  };
  st.onSize = () => {
    if (!cur) return;
    key = '';
    api.set(cur, true);
  };
  const api = {
    set(d: RackData, jump = false) {
      const k = `${st.dark}|${d.groups.map((x) => x.g).join()}`;
      if (k !== key) {
        key = k;
        build(d);
        view(jump || !cur);
      }
      cur = d;
      const max = Math.max(1, ...d.groups.map((x) => x.n));
      for (const b of bags) {
        const n = d.groups.find((x) => x.g === b.g)?.n ?? 0;
        b.goal = n ? 0.22 + 0.76 * (n / max) : 0.02;
        const on = !d.need || d.from.includes(b.g);
        const lm = b.liquid.material as T.MeshLambertMaterial;
        lm.color.set(on ? '#dc2626' : st.dark ? '#5b3a4e' : '#e2b8c0');
        lm.emissiveIntensity = on ? 0.35 : 0;
        (b.shell.material as T.MeshPhongMaterial).opacity = on ? 0.32 : 0.16;
      }
      link(d);
      st.shadows();
      st.draw();
    },
    anchor(id: string) {
      if (id === 'need') return cur?.need ? new T.Vector3(0, 0.02, 1.25) : null;
      if (id.startsWith('n:')) {
        const b = bags.find((x) => x.g === id.slice(2));
        return b ? new T.Vector3(b.x, b.y - 0.52, b.z + 0.1) : null;
      }
      const b = bags.find((x) => x.g === id);
      return b ? new T.Vector3(b.x, b.y + 0.44, b.z + 0.22) : null;
    },
  };
  return api;
};
export default make;
