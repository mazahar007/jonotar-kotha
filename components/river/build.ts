/**
 * Low-poly shapes for the river journey on the home page. Everything is written into one
 * small vertex list per scene: position, face normal, a pop-up order and a colour.
 * x = right, y = up, z = towards the reader. One unit is about a person's height.
 */
export type Mesh = { data: ArrayBuffer; count: number };
export const STRIDE = 20;

export class Shape {
  private p: number[] = [];
  private stack: [number, number, number, number][] = [];
  private t: [number, number, number, number] = [0, 0, 0, 0];
  /** pop-up order 0..1 of what is drawn next */
  order = 0;
  /** 0..1: how much the colour shines by itself at night */
  glow = 0;

  /** draw `f` moved to (x, z) and turned by `yaw` */
  at(x: number, z: number, yaw: number, f: () => void, y = 0) {
    const [tx, ty, tz, a] = this.t;
    const c = Math.cos(a);
    const s = Math.sin(a);
    this.stack.push(this.t);
    this.t = [tx + x * c + z * s, ty + y, tz - x * s + z * c, a + yaw];
    f();
    this.t = this.stack.pop()!;
    return this;
  }
  lit(f: () => void) {
    this.glow = 1;
    f();
    this.glow = 0;
    return this;
  }
  private poly(pts: number[][], col: number, up = false) {
    const [tx, ty, tz, a] = this.t;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = pts.map(([x, y, z]) => [tx + x * c + z * s, ty + y, tz - x * s + z * c]);
    const [A, B, C] = w;
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    n = up ? [0, 1, 0] : n.map((q) => q / l);
    for (let i = 1; i < w.length - 1; i++) for (const q of [w[0], w[i], w[i + 1]]) this.p.push(q[0], q[1], q[2], n[0], n[1], n[2], this.order, col, this.glow);
  }
  /** (x, z) is the middle, y the bottom */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, top = col) {
    const [a, b, e, f, g, k] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, y + h];
    this.poly([[a, g, f], [b, g, f], [b, k, f], [a, k, f]], col);
    this.poly([[b, g, f], [b, g, e], [b, k, e], [b, k, f]], col);
    this.poly([[b, g, e], [a, g, e], [a, k, e], [b, k, e]], col);
    this.poly([[a, g, e], [a, g, f], [a, k, f], [a, k, e]], col);
    this.poly([[a, k, f], [b, k, f], [b, k, e], [a, k, e]], top);
    return this;
  }
  /** a tube, cone or low-poly tree trunk: r0 at the bottom, r1 at the top */
  tube(x: number, y: number, z: number, r0: number, r1: number, h: number, col: number, n = 7) {
    const at = (i: number, r: number, q: number) => [x + Math.cos((i / n) * 6.2832) * r, q, z + Math.sin((i / n) * 6.2832) * r];
    for (let i = 0; i < n; i++) {
      if (r1 > 0) this.poly([at(i + 1, r0, y), at(i, r0, y), at(i, r1, y + h), at(i + 1, r1, y + h)], col);
      else this.poly([at(i + 1, r0, y), at(i, r0, y), [x, y + h, z]], col);
    }
    if (r1 > 0) this.poly(Array.from({ length: n }, (_, i) => at(n - i, r1, y + h)), col);
    return this;
  }
  ball(x: number, y: number, z: number, r: number, col: number, sy = 1, n = 6, m = 4) {
    const q = (i: number, j: number) => {
      const f = (j / m) * Math.PI;
      const g = ((i + (j % 2) * 0.5) / n) * 6.2832;
      return [x + Math.sin(f) * Math.cos(g) * r, y - Math.cos(f) * r * sy, z + Math.sin(f) * Math.sin(g) * r];
    };
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const o = j % 2;
        if (j) this.poly([q(i + 1, j), q(i, j), q(i + o, j + 1)], col);
        if (j < m - 1) this.poly([q(i + 1, j), q(i + o, j + 1), q(i + 1 + o, j + 1)].reverse(), col);
      }
    return this;
  }
  /** two-sided pitched roof, ridge along x */
  roof(x: number, y: number, z: number, w: number, h: number, d: number, col: number, end = col) {
    const [a, b, e, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
    this.poly([[a, y, f], [b, y, f], [b, y + h, z], [a, y + h, z]], col);
    this.poly([[b, y, e], [a, y, e], [a, y + h, z], [b, y + h, z]], col);
    this.poly([[b, y, f], [b, y, e], [b, y + h, z]], end);
    this.poly([[a, y, e], [a, y, f], [a, y + h, z]], end);
    return this;
  }
  /** a flat patch on the ground */
  flat(x: number, z: number, w: number, d: number, col: number, y = -0.02) {
    this.poly([[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]], col, true);
    return this;
  }
  /** a patch of land with a soft, uneven edge */
  isle(x: number, z: number, rx: number, rz: number, col: number, y = -0.03) {
    const n = 18;
    const at = (i: number) => {
      const a = (i / n) * 6.2832;
      const r = 1 + 0.07 * Math.sin(a * 3 + x) + 0.05 * Math.sin(a * 5 + z * 2);
      // rounder than a box, fuller than a circle
      const f = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 2.6) + Math.pow(Math.abs(Math.sin(a)), 2.6), 1 / 2.6);
      return [x + Math.cos(a) * rx * r * f, y, z + Math.sin(a) * rz * r * f];
    };
    this.poly(Array.from({ length: n }, (_, i) => at(n - i)), col, true);
    return this;
  }
  /** a palm leaf from (0, y, 0) towards +x: up, then hanging down */
  frond(y: number, l: number, col: number) {
    this.poly([[0, y, 0.07], [l * 0.5, y + 0.2, 0.2], [l * 0.5, y + 0.2, -0.2], [0, y, -0.07]], col);
    this.poly([[l * 0.5, y + 0.2, 0.2], [l, y - 0.22, 0.03], [l, y - 0.22, -0.03], [l * 0.5, y + 0.2, -0.2]], col);
    return this;
  }
  mesh(): Mesh {
    const n = this.p.length / 9;
    const data = new ArrayBuffer(n * STRIDE);
    const f = new Float32Array(data);
    const b = new Int8Array(data);
    const u = new Uint8Array(data);
    for (let i = 0; i < n; i++) {
      const s = i * 9;
      const o = i * STRIDE;
      f.set(this.p.slice(s, s + 3), o / 4);
      for (let k = 0; k < 4; k++) b[o + 12 + k] = Math.round(this.p[s + 3 + k] * 127);
      const c = this.p[s + 7];
      u[o + 16] = c >> 16;
      u[o + 17] = (c >> 8) & 255;
      u[o + 18] = c & 255;
      u[o + 19] = this.p[s + 8] * 255;
    }
    return { data, count: n };
  }
}
