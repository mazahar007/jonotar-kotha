/** ছোট ছোট রঙিন আকার জুড়ে একটাই জিনিস বানানো: পুরো দোকান বা রাস্তা এক দফায় আঁকা হয়, তাই ফোনেও হালকা। */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Rot = [number, number, number];
const cache = new Map<string, T.BufferGeometry>();
const shape = (key: string, make: () => T.BufferGeometry) => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    cache.set(key, g);
  }
  return g;
};
const m = new T.Matrix4();
const q = new T.Quaternion();
const e = new T.Euler();
const p = new T.Vector3();
const s = new T.Vector3();
const c = new T.Color();

export class Kit {
  private parts: T.BufferGeometry[] = [];

  add(g: T.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: T.ColorRepresentation, rot?: Rot) {
    const o = g.clone();
    m.compose(p.set(x, y, z), q.setFromEuler(e.set(...(rot ?? [0, 0, 0]))), s.set(sx, sy, sz));
    o.applyMatrix4(m);
    const n = o.getAttribute('position').count;
    const a = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    o.setAttribute('color', new T.BufferAttribute(a, 3));
    this.parts.push(o);
    return this;
  }
  /** y = নিচের তল */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: T.ColorRepresentation, rot?: Rot) {
    return this.add(shape('box', () => new T.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, color, rot);
  }
  cyl(x: number, y: number, z: number, r: number, h: number, color: T.ColorRepresentation, rot?: Rot, seg = 14) {
    return this.add(shape(`cyl${seg}`, () => new T.CylinderGeometry(1, 1, 1, seg)), x, y + h / 2, z, r, h, r, color, rot);
  }
  cone(x: number, y: number, z: number, r: number, h: number, color: T.ColorRepresentation, rot?: Rot, seg = 14) {
    return this.add(shape(`cone${seg}`, () => new T.ConeGeometry(1, 1, seg)), x, y + h / 2, z, r, h, r, color, rot);
  }
  /** x, y, z = মাঝখান */
  ball(x: number, y: number, z: number, r: number, color: T.ColorRepresentation, sy = 1, sz = 1, rot?: Rot) {
    return this.add(shape('ball', () => new T.SphereGeometry(1, 12, 9)), x, y, z, r, r * sy, r * sz, color, rot);
  }
  /** ঢিবি: চাল, ডাল, মসলা */
  heap(x: number, y: number, z: number, r: number, h: number, color: T.ColorRepresentation) {
    return this.add(shape('heap', () => new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), x, y, z, r, h, r, color);
  }
  ring(x: number, y: number, z: number, r: number, t: number, color: T.ColorRepresentation, rot?: Rot) {
    return this.add(shape(`ring${Math.round((t / r) * 50)}`, () => new T.TorusGeometry(1, t / r, 8, 28)), x, y, z, r, r, r, color, rot);
  }
  get empty() {
    return this.parts.length === 0;
  }
  geometry(): T.BufferGeometry {
    const g = mergeGeometries(this.parts, false) ?? new T.BufferGeometry();
    this.parts.forEach((x) => x.dispose());
    this.parts = [];
    return g;
  }
  mesh(o: { glow?: number; opacity?: number; shadow?: boolean } = {}): T.Mesh {
    const mat = new T.MeshLambertMaterial({ vertexColors: true });
    if (o.opacity != null) {
      mat.transparent = true;
      mat.opacity = o.opacity;
      mat.depthWrite = false;
    }
    const x = o.glow ? new T.Mesh(this.geometry(), new T.MeshBasicMaterial({ vertexColors: true })) : new T.Mesh(this.geometry(), mat);
    x.castShadow = o.shadow ?? (!o.glow && o.opacity == null);
    x.receiveShadow = !o.glow;
    return x;
  }
}

/** একই দৃশ্য বারবার একই রকম হয়, এমন এলোমেলো সংখ্যা */
export const rnd = (a: number, b = 0) => {
  const x = Math.sin(a * 12.9898 + b * 78.233 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
