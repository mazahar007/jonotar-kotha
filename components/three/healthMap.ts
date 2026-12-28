/** ৬৪ জেলার থ্রিডি মানচিত্র: যেখানে সংখ্যা বেশি, জেলাটা তত উঁচু আর গাঢ়। */
import * as T from 'three';
import districts from '@/lib/three/districts.json';
import { Kit } from './kit';
import type { SceneMaker } from './stage';

export type MapProp = 'hospital' | 'doctor' | 'pharmacy';
export interface HealthMapData {
  /** সাইটের জেলা id → সংখ্যা */
  values: Record<number, number>;
  prop: MapProp;
  /** বাছাই করা জেলা / বিভাগের জেলাগুলো (null = সারা দেশ) */
  sel: number | null;
  inside: number[] | null;
}
type D = { sid: number; rings: number[][] };
const DS = districts as unknown as D[];
const S = 0.0118;
const at = (x: number, y: number): [number, number] => [(x - 362) * S, (y - 500) * S];

const RAMP: Record<MapProp, [string, string, string]> = {
  hospital: ['#bfdbfe', '#6366f1', '#7c3aed'],
  doctor: ['#99f6e4', '#0ea5e9', '#2563eb'],
  pharmacy: ['#bbf7d0', '#34d399', '#059669'],
};

/** বাছাই করা জেলার মাথায় বসা ছোট মডেল */
function prop(kind: MapProp): T.Mesh {
  const k = new Kit();
  if (kind === 'hospital') {
    k.box(0, 0, 0, 0.62, 0.5, 0.42, '#ffffff').box(0, 0.5, 0, 0.3, 0.26, 0.42, '#f1f5f9').box(0, 0, 0.215, 0.14, 0.2, 0.02, '#3b82f6');
    for (const x of [-0.22, 0.22]) for (const y of [0.12, 0.3]) k.box(x, y, 0.215, 0.11, 0.1, 0.02, '#93c5fd');
    k.box(0, 0.54, 0.22, 0.05, 0.17, 0.02, '#ef4444').box(0, 0.6, 0.22, 0.17, 0.05, 0.02, '#ef4444');
  } else if (kind === 'pharmacy') {
    k.cyl(0, 0.2, 0, 0.15, 0.32, '#ffffff', [0, 0, 0.7]).ball(-0.21, 0.485, 0, 0.15, '#ffffff').ball(0.21, 0.235, 0, 0.15, '#10b981').cyl(0.1, 0.17, 0, 0.152, 0.2, '#10b981', [0, 0, 0.7]);
  } else {
    k.cyl(0, 0, 0, 0.19, 0.42, '#ffffff').ball(0, 0.56, 0, 0.15, '#d8a07a').heap(0, 0.6, -0.01, 0.16, 0.12, '#1e293b').ring(0, 0.4, 0.05, 0.12, 0.018, '#2563eb', [1.2, 0, 0]).cyl(0, 0.2, 0.2, 0.035, 0.02, '#2563eb', [Math.PI / 2, 0, 0]);
  }
  return k.mesh();
}

const make: SceneMaker<HealthMapData> = (st) => {
  const land = new T.Group();
  st.scene.add(land);
  st.light(8);
  const tiles = DS.map((d) => {
    const shapes = d.rings.map((r) => {
      const pts: T.Vector2[] = [];
      for (let i = 0; i < r.length; i += 2) {
        const [x, z] = at(r[i], r[i + 1]);
        pts.push(new T.Vector2(x, -z));
      }
      return new T.Shape(pts);
    });
    const g = new T.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.computeBoundingBox();
    const mesh = new T.Mesh(g, [new T.MeshLambertMaterial(), new T.MeshLambertMaterial()]);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.id = d.sid;
    const line = new T.LineSegments(new T.EdgesGeometry(g, 40), new T.LineBasicMaterial({ transparent: true, opacity: 0.55 }));
    mesh.add(line);
    land.add(mesh);
    // নাম আর মডেল বসানোর জায়গা: সবচেয়ে বড় টুকরোর ভরকেন্দ্র
    const big = d.rings.reduce((a, b) => (b.length > a.length ? b : a));
    let [A, X, Z] = [0, 0, 0];
    for (let i = 0, n = big.length / 2; i < n; i++) {
      const j = (i + 1) % n;
      const w = big[i * 2] * big[j * 2 + 1] - big[j * 2] * big[i * 2 + 1];
      A += w;
      X += (big[i * 2] + big[j * 2]) * w;
      Z += (big[i * 2 + 1] + big[j * 2 + 1]) * w;
    }
    const mid = at(X / (3 * A), Z / (3 * A));
    return { sid: d.sid, mesh, line, mid, h: 0.05, goal: 0.05, top: new T.Color(), topGoal: new T.Color() };
  });
  st.pickables = [land];
  // নিচের পানি
  const sea = new T.Mesh(new T.CircleGeometry(7.4, 72), new T.MeshLambertMaterial({ transparent: true, opacity: 0.5 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.02;
  sea.receiveShadow = true;
  st.scene.add(sea);

  let model: T.Object3D | null = null;
  let modelKind: MapProp | null = null;
  let sel: number | null = null;
  let first = true;
  const by = new Map(tiles.map((t) => [t.sid, t]));
  const dist = () => 14 * Math.max(1, 1.28 / st.aspect);
  const frame = (jump: boolean) => st.home({ x: 0.1, y: 0.2, z: 0.55, yaw: -0.22, pitch: 0.86, dist: dist() }, jump);
  st.onSize = () => frame(true);

  st.tick = (t, dt) => {
    let go = false;
    const k = 1 - Math.exp(-dt * 6);
    for (const x of tiles) {
      if (Math.abs(x.goal - x.h) > 0.002) go = true;
      x.h = st.still ? x.goal : x.h + (x.goal - x.h) * k;
      x.mesh.scale.y = x.h;
      const [a, b] = x.mesh.material as T.MeshLambertMaterial[];
      x.top.lerp(x.topGoal, st.still ? 1 : k);
      a.color.copy(x.top);
      b.color.copy(x.top).multiplyScalar(0.72);
    }
    if (go) st.shadows();
    const s = sel != null ? by.get(sel) : null;
    if (model && s) {
      model.position.set(s.mid[0], s.h + 0.12 + (st.still ? 0 : Math.sin(t * 2) * 0.04), s.mid[1]);
      if (!st.still) model.rotation.y = Math.sin(t * 0.7) * 0.5;
      return true;
    }
    return go;
  };

  return {
    set(d) {
      const max = Math.max(1, ...tiles.map((t) => d.values[t.sid] ?? 0));
      const ramp = RAMP[d.prop].map((c) => new T.Color(c));
      const off = new T.Color(st.dark ? '#33415f' : '#dbe2ee');
      const lineC = new T.Color(st.dark ? '#0b1224' : '#ffffff');
      (sea.material as T.MeshLambertMaterial).color.set(st.dark ? '#24345f' : '#dcebfb');
      for (const t of tiles) {
        const n = d.values[t.sid] ?? 0;
        const f = Math.sqrt(n / max);
        const isIn = !d.inside || d.inside.includes(t.sid);
        const picked = d.sel === t.sid;
        const dim = !isIn || (d.sel != null && !picked);
        t.goal = isIn ? 0.12 + f * 2.1 : 0.07;
        if (f < 0.5) t.topGoal.lerpColors(ramp[0], ramp[1], f * 2);
        else t.topGoal.lerpColors(ramp[1], ramp[2], f * 2 - 1);
        if (!n) t.topGoal.copy(off);
        if (dim) t.topGoal.lerp(off, isIn ? 0.45 : 0.85);
        const lm = t.line.material as T.LineBasicMaterial;
        lm.color.copy(lineC);
      }
      sel = d.sel;
      if (modelKind !== d.prop && model) {
        st.clear(model);
        model = null;
      }
      if (sel != null && !model) {
        model = prop(d.prop);
        modelKind = d.prop;
        st.scene.add(model);
      }
      if (model) model.visible = sel != null && by.has(sel);
      if (first) {
        frame(true);
        first = false;
      }
      const s = sel != null ? by.get(sel) : null;
      const group = !s && d.inside?.length ? tiles.filter((t) => d.inside!.includes(t.sid)) : null;
      if (s) st.look({ x: s.mid[0], y: 0.4, z: s.mid[1], dist: dist() * 0.5 });
      else if (group) st.look({ x: group.reduce((a, t) => a + t.mid[0], 0) / group.length, y: 0.3, z: group.reduce((a, t) => a + t.mid[1], 0) / group.length, dist: dist() * 0.62 });
      else st.reset();
      st.shadows();
      st.draw();
    },
    anchor(id) {
      const t = by.get(Number(id));
      if (!t) return null;
      return new T.Vector3(t.mid[0], t.h + (sel === t.sid ? 1.05 : 0.08), t.mid[1]);
    },
  };
};
export default make;
