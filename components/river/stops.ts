/** The landing places along the river: one small pop-up scene for each section of the home page. */
import { Shape, type Mesh } from './build';

const C = { wood: 0x9a6236, dark: 0x5f3a20, leaf: 0x3f9f63, leaf2: 0x57b86f, palm: 0x2f8f5b, wall: 0xf3ead9, white: 0xf4f7fb, tin: 0x8fa6bd, red: 0xe5484d, blue: 0x3b82f6, deep: 0x1d4ed8, violet: 0x8b5cf6, teal: 0x14b8a6, amber: 0xf5a524, road: 0x5b6577, sand: 0xe6cf9d, glass: 0xffd873, green: 0x16a34a, brick: 0xc2603f, skin: 0xc98d62 };
export type Mover = { mesh: string; path: (t: number) => [number, number, number, number]; };
export type Stop = { mesh: Mesh; movers: Mover[] };

const tree = (s: Shape, x: number, z: number, k = 1, c = C.leaf) => s.tube(x, 0, z, 0.1 * k, 0.07 * k, 0.7 * k, C.dark, 5).ball(x, 1.15 * k, z, 0.62 * k, c, 0.9).ball(x + 0.3 * k, 0.95 * k, z + 0.2 * k, 0.4 * k, C.leaf2, 0.9);
const palm = (s: Shape, x: number, z: number, h = 2.2) => {
  s.tube(x, 0, z, 0.09, 0.06, h, C.dark, 5);
  for (let i = 0; i < 7; i++) s.at(x, z, (i / 7) * 6.283, () => s.frond(h, 1.15, i % 2 ? C.palm : C.leaf));
};
const man = (s: Shape, x: number, z: number, c: number) => s.tube(x, 0, z, 0.17, 0.09, 0.52, c, 6).ball(x, 0.64, z, 0.13, C.skin, 1, 5, 3);
const hut = (s: Shape, x: number, z: number, yaw: number, roof: number, wall = C.wall, w = 1.7) =>
  s.at(x, z, yaw, () => {
    s.box(0, 0, 0, w, 0.95, 1.2, wall).roof(0, 0.95, 0, w + 0.4, 0.6, 1.6, roof, wall).box(0, 0, 0.61, 0.36, 0.65, 0.03, C.dark);
    s.lit(() => s.box(-0.5, 0.4, 0.61, 0.28, 0.28, 0.03, C.glass).box(0.5, 0.4, 0.61, 0.28, 0.28, 0.03, C.glass));
  });
const windows = (s: Shape, w: number, h: number, z: number, cols: number, rows: number, y0 = 0.4) =>
  s.lit(() => {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if ((i * 7 + j * 5) % 6) s.box(-w / 2 + ((i + 0.5) * w) / cols, y0 + (j * (h - y0)) / rows, z, (w / cols) * 0.5, ((h - y0) / rows) * 0.5, 0.03, C.glass);
  });
const block = (s: Shape, x: number, z: number, w: number, h: number, d: number, col: number, top: number, cols: number, rows: number) =>
  s.at(x, z, 0, () => {
    s.box(0, 0, 0, w, h, d, col).box(0, h, 0, w + 0.12, 0.12, d + 0.12, top);
    windows(s, w, h, d / 2, cols, rows);
    s.at(0, 0, Math.PI / 2, () => windows(s, d, h, w / 2, Math.max(1, cols - 1), rows));
  });
const lamp = (s: Shape, x: number, z: number) => {
  s.tube(x, 0, z, 0.05, 0.04, 1.7, C.road, 5).box(x + 0.2, 1.66, z, 0.5, 0.06, 0.08, C.road);
  s.lit(() => s.box(x + 0.4, 1.56, z, 0.2, 0.1, 0.12, C.glass));
};
const flag = (s: Shape, x: number, z: number, h = 2.4) => s.tube(x, 0, z, 0.04, 0.03, h, C.white, 5).box(x + 0.42, h - 0.55, z, 0.78, 0.48, 0.03, 0x0b7a4b).tube(x + 0.4, h - 0.44, z + 0.03, 0.01, 0.01, 0.01, C.red).box(x + 0.4, h - 0.42, z + 0.02, 0.22, 0.22, 0.03, C.red);
const stall = (s: Shape, x: number, z: number, yaw: number, a: number, goods: number[]) =>
  s.at(x, z, yaw, () => {
    s.box(0, 0, 0.1, 1.5, 0.5, 0.8, C.wood);
    for (const [i, g] of goods.entries()) s.box(-0.5 + i * 0.5, 0.5, 0.15, 0.42, 0.12, 0.6, C.dark).ball(-0.58 + i * 0.5, 0.68, 0.25, 0.14, g, 1, 5, 3).ball(-0.4 + i * 0.5, 0.68, 0.1, 0.14, g, 1, 5, 3).ball(-0.5 + i * 0.5, 0.7, 0.38, 0.13, g, 1, 5, 3);
    for (const q of [-0.72, 0.72]) s.box(q, 0, -0.35, 0.06, 1.6, 0.06, C.dark).box(q, 0, 0.5, 0.06, 1.35, 0.06, C.dark);
    for (let i = 0; i < 5; i++) s.roof(-0.66 + i * 0.33, 1.4, 0.05, 0.33, 0.28, 1.35, i % 2 ? C.white : a);
  });
const hill = (s: Shape, x: number, z: number, r: number, h: number, c: number, cap = 0) => {
  s.tube(x, 0, z, r, r * 0.62, h * 0.45, c, 8).tube(x, h * 0.45, z, r * 0.62, cap ? r * 0.24 : 0, h * (cap ? 0.36 : 0.55), c, 8);
  if (cap) s.tube(x, h * 0.81, z, r * 0.24, 0, h * 0.2, cap, 8);
};

/** Small things that move. Cars look towards +x. */
export const PARTS: Record<string, () => Mesh> = {
  boat: () => {
    const s = new Shape();
    s.box(0, 0.06, 0, 1.7, 0.26, 0.74, C.wood, C.dark).box(1.02, 0.14, 0, 0.5, 0.24, 0.5, C.wood, C.dark).box(1.38, 0.24, 0, 0.36, 0.2, 0.26, C.wood).box(-1.02, 0.14, 0, 0.5, 0.24, 0.5, C.wood, C.dark).box(-1.38, 0.24, 0, 0.36, 0.2, 0.26, C.wood);
    for (let i = 0; i < 5; i++) s.roof(-0.72 + i * 0.2, 0.32, 0, 0.19, 0.5, 0.72, i % 2 ? C.sand : 0xcfae72);
    s.tube(0.55, 0.3, 0, 0.04, 0.03, 1.9, C.dark, 5).box(0.55, 0.75, 0.02, 0.05, 1.25, 0.95, C.red, C.amber).box(0.57, 1.05, 0.02, 0.05, 0.5, 0.97, C.amber);
    man(s, -1.05, 0, C.blue);
    s.lit(() => s.box(1.3, 0.45, 0, 0.12, 0.16, 0.12, C.glass));
    return s.mesh();
  },
  small: () => {
    const s = new Shape();
    s.box(0, 0.05, 0, 1, 0.2, 0.42, C.wood, C.dark).box(0.62, 0.12, 0, 0.3, 0.16, 0.26, C.wood).box(-0.62, 0.12, 0, 0.3, 0.16, 0.26, C.wood);
    s.ball(0, 0.32, 0, 0.17, C.green, 1, 5, 3).ball(0.26, 0.3, 0.04, 0.14, C.amber, 1, 5, 3).ball(-0.2, 0.3, 0.02, 0.15, C.red, 1, 5, 3);
    man(s, -0.5, 0, C.violet);
    return s.mesh();
  },
  bus: () => {
    const s = new Shape();
    s.box(0, 0.14, 0, 1.4, 0.62, 0.56, C.red, C.white).lit(() => s.box(0, 0.42, 0.285, 1.2, 0.2, 0.02, C.glass).box(0.7, 0.34, 0, 0.03, 0.28, 0.44, C.glass));
    for (const x of [-0.42, 0.42]) s.box(x, 0, 0, 0.24, 0.24, 0.6, 0x222b3a);
    return s.mesh();
  },
  car: () => {
    const s = new Shape();
    s.box(0, 0.12, 0, 0.8, 0.24, 0.42, C.green).box(-0.06, 0.36, 0, 0.5, 0.24, 0.38, C.amber).lit(() => s.box(0.41, 0.2, 0, 0.02, 0.1, 0.34, C.glass));
    for (const x of [-0.25, 0.25]) s.box(x, 0, 0, 0.17, 0.18, 0.45, 0x222b3a);
    return s.mesh();
  },
  ambulance: () => {
    const s = new Shape();
    s.box(-0.1, 0.12, 0, 0.9, 0.55, 0.5, C.white).box(0.45, 0.12, 0, 0.3, 0.36, 0.48, C.white).box(-0.1, 0.34, 0.255, 0.9, 0.1, 0.02, C.red).lit(() => s.box(0.05, 0.67, 0, 0.12, 0.09, 0.3, C.red));
    for (const x of [-0.3, 0.38]) s.box(x, 0, 0, 0.18, 0.2, 0.53, 0x222b3a);
    return s.mesh();
  },
  cloud: () => {
    const s = new Shape();
    s.glow = 0.75;
    s.ball(0, 0, 0, 0.6, C.white, 0.62).ball(0.6, 0.05, 0.05, 0.45, C.white, 0.62).ball(-0.55, 0, 0.05, 0.42, C.white, 0.62);
    return s.mesh();
  },
  blades: () => {
    const s = new Shape();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283;
      for (let k = 0; k < 3; k++) s.box(Math.cos(a) * (0.25 + k * 0.42), Math.sin(a) * (0.25 + k * 0.42) - 0.1, 0, 0.3 - Math.abs(Math.cos(a)) * -0.12, 0.22 + Math.abs(Math.sin(a)) * 0.18, 0.05, C.white);
    }
    return s.mesh();
  },
  tractor: () => {
    const s = new Shape();
    s.box(0.2, 0.25, 0, 0.7, 0.32, 0.36, C.red).box(-0.3, 0.25, 0, 0.4, 0.3, 0.5, C.red).box(-0.3, 1.05, 0, 0.6, 0.06, 0.56, C.red);
    for (const q of [-0.22, 0.22]) s.box(-0.52, 0.5, q, 0.05, 0.56, 0.05, C.road).box(-0.08, 0.5, q, 0.05, 0.56, 0.05, C.road).box(-0.3, 0, q * 1.5, 0.52, 0.52, 0.14, 0x222b3a).box(0.42, 0, q * 1.3, 0.3, 0.3, 0.12, 0x222b3a);
    man(s, -0.3, 0, C.blue);
    return s.mesh();
  },
  beam: () => {
    const s = new Shape();
    s.lit(() => s.box(1.5, -0.12, 0, 2.6, 0.24, 0.24, C.glass));
    return s.mesh();
  },
};
const drive = (mesh: string, z: number, from: number, len: number, v: number, off = 0): Mover => ({ mesh, path: (t) => [from + ((((t * v + off) % len) + len) % len) * 1, 0.05, z, v < 0 ? Math.PI : 0] });

const S: Record<string, (s: Shape) => Mover[] | void> = {
  hero: (s) => {
    s.isle(0.2, 0.4, 5.05, 4.1, 0x9fd38a).isle(-1.9, 2.1, 1.3, 1.9, C.sand, -0.025);
    for (let i = 0; i < 4; i++) s.box(-4 - i * 0.3, 0, 1.2, 0.3, 0.44 - i * 0.11, 2.2, 0xcdbb95);
    s.order = 0.1;
    hut(s, -2, -1, 0.35, C.brick);
    s.order = 0.25;
    hut(s, 0.4, -2, -0.15, C.tin);
    s.order = 0.4;
    s.at(2.9, -0.7, -0.25, () => {
      s.box(0, 0, 0, 2.3, 1.3, 1.5, C.white).box(0, 1.3, 0, 2.5, 0.14, 1.7, C.blue).box(0, 1.44, 0, 0.9, 0.7, 0.9, C.white).roof(0, 2.14, 0, 1.15, 0.5, 1.15, C.blue).box(0, 0, 0.76, 0.5, 0.85, 0.03, C.deep);
      windows(s, 2, 1.2, 0.76, 4, 1, 0.5);
    });
    flag(s, 4.3, 0.9, 2.8);
    s.order = 0.55;
    tree(s, -3.6, -2.2, 1.35);
    tree(s, 1.9, 1.9, 1.05, C.leaf2);
    palm(s, -0.9, -3, 2.7);
    palm(s, 4.4, -2.4, 2.4);
    tree(s, -2.4, 3.2, 0.7);
    s.order = 0.75;
    stall(s, 0.9, 1.1, -0.2, C.teal, [C.green, C.amber, C.red]);
    man(s, -0.8, 1.5, C.red);
    man(s, -1.4, 2.4, C.violet);
    man(s, 2.8, 1.2, C.teal);
    man(s, -3.2, 1.4, C.amber);
    return [{ mesh: 'cloud', path: (t) => [-3 + Math.sin(t * 0.12) * 1.4, 4.4, -2, 0] }];
  },
  survey: (s) => {
    s.isle(0, 0.2, 3.8, 2.6, 0xa9d993);
    s.order = 0.1;
    s.box(0, 0, -0.2, 1.7, 0.3, 1.3, C.wood).box(0, 0.3, -0.2, 1.2, 1.05, 0.9, C.violet, 0xa78bfa).box(0, 1.34, -0.2, 0.6, 0.03, 0.12, 0x2e1065).box(0, 1.32, -0.24, 0.42, 0.55, 0.04, C.white).box(0, 0.62, 0.26, 0.5, 0.5, 0.03, C.white);
    s.order = 0.35;
    tree(s, -2.5, -1, 1.5);
    tree(s, 2.8, -1.3, 1);
    s.order = 0.6;
    for (const [i, c] of [C.red, C.blue, C.amber, C.teal].entries()) man(s, 1.4 + i * 0.55, 0.7 + i * 0.16, c);
    man(s, -1.3, 0.8, C.green);
    lamp(s, -1.6, 1.4);
  },
  reports: (s) => {
    s.flat(0, 0.6, 9, 1.5, C.road).flat(1.6, -1.6, 1.4, 3.2, C.road);
    for (let i = -4; i < 5; i++) s.flat(i, 0.6, 0.45, 0.08, C.white, -0.01);
    s.order = 0.1;
    s.tube(-1.3, 0.02, 0.7, 0.55, 0.5, 0.04, 0x39414f, 8);
    for (const [x, z] of [[-2, 0.2], [-0.7, 0.2], [-1.3, 1.25]]) s.tube(x, 0, z, 0.17, 0.03, 0.5, C.amber, 6).tube(x, 0.2, z, 0.13, 0.1, 0.1, C.white, 6);
    s.order = 0.3;
    s.at(-2.8, -1.1, 0.3, () => s.box(0, 0, 0, 0.08, 1.2, 0.08, C.dark).box(0, 0.9, 0.04, 1.5, 0.9, 0.08, C.blue).box(0, 1.5, 0.09, 1.1, 0.1, 0.02, C.white).box(-0.15, 1.28, 0.09, 0.8, 0.1, 0.02, C.white));
    s.order = 0.45;
    hut(s, 3.4, -1.4, -0.3, C.brick);
    block(s, -0.6, -2, 1.6, 2, 1.2, 0xdbe4f3, C.deep, 3, 3);
    s.order = 0.65;
    lamp(s, 0.5, -0.4);
    tree(s, 2.5, 1.9, 0.8);
    man(s, -2.1, 1.7, C.red);
    man(s, -0.4, 1.8, C.teal);
    return [drive('car', 0.95, -4.3, 8.6, 0.8), drive('bus', 0.28, -4.3, 8.6, -0.6, 3)];
  },
  safety: (s) => {
    s.isle(0, 0.3, 3.6, 2.3, 0xa9d993);
    s.order = 0.1;
    s.tube(0, 0, 0, 0.95, 0.85, 0.3, C.tin, 8);
    for (let i = 0; i < 4; i++) s.tube(0, 0.3 + i * 0.62, 0, 0.62 - i * 0.07, 0.55 - i * 0.07, 0.62, i % 2 ? C.red : C.white, 8);
    s.tube(0, 2.78, 0, 0.56, 0.56, 0.1, C.road, 8).lit(() => s.tube(0, 2.88, 0, 0.26, 0.26, 0.42, C.glass, 6)).tube(0, 3.3, 0, 0.42, 0, 0.42, C.red, 8);
    s.order = 0.4;
    s.at(-2.4, -0.3, 0.3, () => s.box(0, 0, 0, 1.5, 1, 1.1, 0x9db8e6).box(0, 1, 0, 1.7, 0.12, 1.3, C.deep).box(0.3, 0, 0.56, 0.36, 0.7, 0.03, C.deep).lit(() => s.box(-0.35, 0.4, 0.56, 0.4, 0.32, 0.03, C.glass)));
    hut(s, 2.5, -0.8, -0.3, C.green);
    s.order = 0.65;
    tree(s, -3.6, -1.2, 1);
    tree(s, 1.5, 1.4, 0.7);
    man(s, -1.4, 1.2, C.blue);
    man(s, 2.2, 1.1, C.red);
    return [{ mesh: 'beam', path: (t) => [0, 3.08, 0, t * 0.9] }];
  },
  // an open map on a table, with pins standing on it
  map: (s) => {
    s.isle(0, 0.3, 3.9, 2.5, 0xa9d993);
    s.order = 0.1;
    for (const [i, c] of [0xf7f1dd, 0xeadfbf, 0xf7f1dd, 0xeadfbf].entries()) s.box(-1.95 + i * 1.3, 0.12, 0.1, 1.28, 0.1, 2.5, c);
    s.box(-0.9, 0.22, 0.2, 0.34, 0.02, 2.2, 0x7cc4ee).box(0.4, 0.22, -0.35, 2.3, 0.02, 0.3, 0x7cc4ee);
    s.box(1.2, 0.22, 0.65, 2.1, 0.02, 0.14, C.road).box(-1.9, 0.22, -0.2, 0.9, 0.02, 0.14, C.road).box(-1.85, 0.22, 0.75, 0.8, 0.03, 0.6, C.leaf2);
    for (const [i, [x, z, k, c]] of ([[-1.75, -0.35, 1, C.teal], [0.2, 0.55, 1.45, C.red], [1.55, -0.1, 1.1, C.violet], [2.05, 0.9, 0.85, C.amber]] as const).entries()) {
      s.order = 0.3 + i * 0.12;
      s.tube(x, 0.2, z, 0.03, 0.34 * k, 0.95 * k, c, 8).ball(x, 0.2 + 1.15 * k, z, 0.44 * k, c, 0.95).box(x, 0.2 + 1.1 * k, z + 0.46 * k, 0.26 * k, 0.26 * k, 0.03, C.white);
    }
    s.order = 0.7;
    tree(s, -3.3, -0.9, 1.1);
    tree(s, 3.4, -1, 0.9);
    man(s, -2.9, 1.5, C.blue);
    man(s, 3, 1.5, C.red);
  },
  // a government office: pillars, a flag, people in a queue with papers
  guide: (s) => {
    s.isle(0, 0.3, 3.9, 2.4, 0xa9d993);
    s.order = 0.1;
    s.box(0, 0, -0.5, 4.3, 0.24, 1.9, 0xcdbb95).box(0, 0.24, -0.8, 3.9, 1.5, 1.2, C.wall);
    for (let i = 0; i < 6; i++) s.tube(-1.75 + i * 0.7, 0.24, 0.05, 0.12, 0.11, 1.5, C.white, 7);
    s.box(0, 1.74, -0.5, 4.3, 0.22, 1.9, C.green).box(0, 1.96, -0.5, 2.2, 0.42, 1.5, C.wall).box(0, 2.38, -0.5, 2.4, 0.12, 1.7, C.green).box(0, 0.24, -0.18, 0.7, 1.05, 0.04, C.dark);
    s.lit(() => s.box(-1.2, 0.75, -0.18, 0.5, 0.5, 0.04, C.glass).box(1.2, 0.75, -0.18, 0.5, 0.5, 0.04, C.glass));
    s.order = 0.5;
    flag(s, 2.9, 0.5, 2.6);
    tree(s, -3.1, -0.8, 1.2);
    s.order = 0.7;
    for (const [i, c] of [C.red, C.blue, C.amber, C.teal].entries()) {
      man(s, -1.5 + i * 0.6, 1.2 + i * 0.12, c);
      s.box(-1.3 + i * 0.6, 0.34, 1.34 + i * 0.12, 0.16, 0.22, 0.03, C.white);
    }
  },
  // a notice board with papers, a lost bag and an umbrella under it
  lost: (s) => {
    s.isle(0, 0.3, 3.7, 2.3, 0xa9d993);
    s.order = 0.1;
    s.box(-1.5, 0, -0.4, 0.14, 2.2, 0.14, C.dark).box(1.5, 0, -0.4, 0.14, 2.2, 0.14, C.dark).box(0, 0.75, -0.36, 3.3, 1.5, 0.12, C.wood).roof(0, 2.25, -0.36, 3.7, 0.45, 0.8, C.red);
    for (const [i, [x, y, c]] of ([[-1.05, 1.5, C.white], [-0.3, 1.55, 0xfde68a], [0.45, 1.48, C.white], [1.1, 1.55, 0xbfdbfe], [-0.95, 0.88, 0xbbf7d0], [-0.1, 0.9, C.white], [0.75, 0.86, 0xfecaca]] as const).entries()) s.box(x, y, -0.28, 0.5, 0.52 - (i % 3) * 0.05, 0.03, c);
    s.order = 0.5;
    s.box(-2.3, 0, 0.9, 0.7, 0.55, 0.36, C.amber).box(-2.3, 0.55, 0.9, 0.34, 0.12, 0.08, C.dark);
    s.tube(2.3, 0, 0.9, 0.03, 0.03, 0.8, C.dark, 5).tube(2.3, 0.6, 0.9, 0.62, 0, 0.42, C.violet, 8);
    s.order = 0.7;
    man(s, -0.6, 1.1, C.blue);
    man(s, 0.5, 1.2, C.red);
    tree(s, 3.2, -0.7, 1);
    tree(s, -3.1, -0.6, 1.1);
  },
  // a house to let with its sign, and a table with books outside
  rent: (s) => {
    s.isle(0, 0.3, 3.8, 2.4, 0xa9d993);
    s.order = 0.1;
    block(s, -1.2, -0.7, 2, 2.6, 1.4, 0xf6dfc4, C.brick, 3, 3);
    hut(s, 1.5, -1, -0.2, C.teal);
    s.order = 0.45;
    s.box(0.35, 0, 0.55, 0.09, 1.5, 0.09, C.dark).box(0.35, 0.95, 0.6, 1.25, 0.72, 0.08, C.amber).box(0.35, 1.36, 0.65, 0.95, 0.1, 0.02, C.white).box(0.35, 1.14, 0.65, 0.7, 0.1, 0.02, C.white);
    s.box(2.2, 0.42, 0.9, 1.1, 0.08, 0.7, C.wood).box(1.8, 0, 0.9, 0.08, 0.42, 0.5, C.dark).box(2.6, 0, 0.9, 0.08, 0.42, 0.5, C.dark).box(2, 0.5, 0.85, 0.36, 0.09, 0.28, C.red).box(2.02, 0.59, 0.85, 0.32, 0.08, 0.26, C.blue).box(2.45, 0.5, 0.95, 0.34, 0.03, 0.26, C.white);
    s.order = 0.7;
    man(s, 1.6, 1.4, C.violet);
    man(s, 2.9, 1.3, C.green);
    tree(s, -3, 0.3, 1);
  },
  emergency: (s) => {
    s.flat(0, 1.1, 8.5, 1.3, C.road);
    s.order = 0.1;
    s.box(-1.3, 0, -0.8, 3.2, 1.5, 1.6, C.red).box(-1.3, 1.5, -0.8, 3.4, 0.16, 1.8, C.white).box(-2.6, 0, -0.9, 0.9, 2.7, 1, C.red).box(-2.6, 2.7, -0.9, 1.1, 0.14, 1.2, C.white).lit(() => s.box(-1.6, 0, 0.02, 0.9, 1, 0.04, C.glass).box(-0.4, 0, 0.02, 0.9, 1, 0.04, C.glass).box(-2.6, 2.84, -0.9, 0.3, 0.3, 0.3, C.amber));
    s.order = 0.4;
    block(s, 2.2, -0.9, 1.9, 1.8, 1.3, C.white, C.tin, 3, 2);
    s.box(2.2, 1.95, -0.3, 0.2, 0.7, 0.12, C.red).box(2.2, 2.2, -0.3, 0.62, 0.2, 0.12, C.red);
    tree(s, 3.9, 0, 0.8);
    return [drive('ambulance', 1.35, -4, 8, 1.6), drive('bus', 0.85, -4, 8, -1.1, 2)];
  },
  services: (s) => {
    s.isle(0, 0.4, 4.3, 2.5, 0xb4dca2).flat(0.4, 1.7, 8, 0.9, C.road);
    s.order = 0.1;
    block(s, -0.6, -0.7, 2.7, 2.1, 1.6, C.white, C.red, 4, 3);
    s.box(-0.6, 2.2, -0.6, 1.1, 0.95, 0.9, C.white).box(-0.6, 2.4, -0.13, 0.2, 0.6, 0.06, C.red).box(-0.6, 2.6, -0.13, 0.6, 0.2, 0.06, C.red).box(-0.6, 0, 0.3, 1, 0.08, 0.8, C.tin).box(-0.6, 0.75, 0.4, 1.1, 0.1, 0.9, C.red);
    s.order = 0.35;
    s.at(2.3, -0.6, -0.25, () => s.box(0, 0, 0, 1.7, 1.25, 1.2, 0x9db8e6).box(0, 1.25, 0, 1.9, 0.14, 1.4, C.deep).box(0, 0, 0.61, 0.4, 0.75, 0.03, C.deep).lit(() => s.box(-0.5, 0.5, 0.61, 0.3, 0.32, 0.03, C.glass).box(0.5, 0.5, 0.61, 0.3, 0.32, 0.03, C.glass)));
    s.order = 0.6;
    tree(s, -3, 0.2, 1.1);
    palm(s, 3.8, -0.9, 2);
    man(s, 0.9, 0.7, C.teal);
    man(s, 1.3, 0.9, C.amber);
    lamp(s, -2, 1);
    return [drive('ambulance', 1.7, -3.6, 8, 1)];
  },
  // the bridge: the river runs under its middle
  roads: (s) => {
    for (const q of [-1, 1]) {
      s.box(q * 4.9, 0, 0, 3.4, 0.62, 1.7, C.sand, C.road);
      for (const x of [2.7, 0.9]) s.box(q * x, 0, 0, 0.36, 0.55, 1.5, C.tin);
      s.order = 0.3;
      s.box(q * 2.7, 0.62, -0.86, 0.2, 2.2, 0.2, C.red).box(q * 2.7, 0.62, 0.86, 0.2, 2.2, 0.2, C.red).box(q * 2.7, 2.4, 0, 0.2, 0.2, 1.8, C.red);
      s.order = 0.5;
      for (let i = 1; i < 7; i++) for (const z of [-0.86, 0.86]) s.box(q * (2.7 - i * 0.42), 0.62 + ((7 - i) * 1.75) / 7, z, 0.44, 0.09, 0.07, C.amber).box(q * (2.7 - i * 0.42), 0.62, z, 0.04, ((7 - i) * 1.75) / 7, 0.04, C.amber);
      s.order = 0;
    }
    s.box(0, 0.5, 0, 6.6, 0.14, 1.7, C.tin, C.road);
    for (let i = -6; i < 7; i++) s.flat(i, 0, 0.45, 0.08, C.white, 0.66);
    s.order = 0.6;
    tree(s, 5.2, -1.6, 1);
    tree(s, -5.4, -1.7, 1.2);
    lamp(s, -4.4, 1.2);
    const up = (m: Mover): Mover => ({ ...m, path: (t) => { const p = m.path(t); p[1] = 0.66; return p; } });
    return [up(drive('car', 0.42, -6, 12, 1)), up(drive('bus', -0.42, -6, 12, -0.8, 2)), up(drive('car', 0.42, -6, 12, 1, 5))];
  },
  social: (s) => {
    s.isle(0, 0.5, 3.5, 2.3, 0xb4dca2);
    s.order = 0.1;
    s.at(-1, -0.6, 0.2, () => {
      s.box(0, 0, 0, 2, 0.7, 0.9, C.wood).box(0, 0, -0.45, 2, 1.4, 0.08, 0xcfae72);
      for (const x of [-0.95, 0.95]) s.box(x, 0, 0.45, 0.08, 1.5, 0.08, C.dark);
      s.roof(0, 1.45, 0, 2.5, 0.45, 1.6, C.blue, C.wall).tube(-0.5, 0.7, 0.1, 0.18, 0.14, 0.26, C.tin, 6).tube(0.2, 0.7, 0.2, 0.07, 0.07, 0.14, C.white, 5).tube(0.5, 0.7, 0.2, 0.07, 0.07, 0.14, C.white, 5).lit(() => s.ball(0, 1.3, 0.3, 0.1, C.glass, 1, 5, 3));
    });
    s.box(-0.8, 0, 1.1, 1.8, 0.3, 0.32, C.wood);
    s.order = 0.4;
    for (let i = 0; i < 6; i++) s.tube(2.2, i * 0.6, -0.8, 0.34 - i * 0.045, 0.3 - i * 0.045, 0.6, i % 2 ? C.white : C.red, 4);
    s.lit(() => s.ball(2.2, 3.75, -0.8, 0.12, C.red, 1, 5, 3)).box(2.5, 2.9, -0.6, 0.34, 0.5, 0.08, C.white).box(1.9, 2.5, -0.6, 0.34, 0.5, 0.08, C.white);
    s.order = 0.6;
    for (const [x, z, c] of [[-1.4, 1.15, C.red], [-0.8, 1.15, C.teal], [-0.2, 1.15, C.amber], [0.7, 0.8, C.violet]]) man(s, x, z, c);
    tree(s, -3, -0.7, 1.1);
  },
  weather: (s) => {
    s.order = 0.1;
    hill(s, 0.4, -0.3, 2.3, 1.1, 0x74bf78);
    hill(s, -2.5, 0, 1.4, 0.7, 0x8fd08a);
    s.order = 0.3;
    s.at(0.6, -0.2, 0, () => s.tube(0, 0, 0, 0.12, 0.07, 2.4, C.white, 6).box(0, 2.35, 0.05, 0.24, 0.22, 0.4, C.tin), 1.05);
    s.at(-2.4, 0.1, 0.3, () => s.tube(0, 0, 0, 0.05, 0.05, 1.2, C.road, 5).box(0, 1.2, 0, 0.8, 0.05, 0.05, C.road).ball(0.4, 1.3, 0, 0.12, C.red, 1, 5, 3).ball(-0.4, 1.3, 0, 0.12, C.red, 1, 5, 3).box(0, 0.55, 0, 0.42, 0.42, 0.36, C.white), 0.68);
    s.order = 0.55;
    tree(s, 2.9, 0.4, 0.9);
    tree(s, -3.9, -0.3, 0.8);
    hut(s, 2.2, 1.3, -0.3, C.teal, C.wall, 1.3);
    return [
      { mesh: 'blades', path: () => [0.6, 3.55, 0.12, 0] },
      { mesh: 'cloud', path: (t) => [-1.9 + Math.sin(t * 0.2) * 0.8, 3.1, -0.4, 0] },
      { mesh: 'cloud', path: (t) => [2.9 + Math.sin(t * 0.16 + 2) * 0.7, 2.7, -0.6, 0] },
    ];
  },
  bazar: (s) => {
    s.isle(0, 0.5, 4.3, 2.5, C.sand);
    s.order = 0.1;
    stall(s, -2.6, -0.8, 0.25, C.green, [C.red, C.amber, C.green]);
    s.order = 0.25;
    stall(s, -0.5, -1.1, 0.05, C.blue, [C.amber, C.violet, C.red]);
    s.order = 0.4;
    stall(s, 1.6, -0.9, -0.15, C.amber, [C.green, C.red, C.amber]);
    s.order = 0.55;
    stall(s, 3.4, 0.3, -0.5, C.red, [C.violet, C.green, C.amber]);
    for (const [x, z, c] of [[-2.2, 1, C.red], [-1.3, 0.7, C.teal], [-0.2, 0.9, C.violet], [0.6, 1.5, C.blue], [1.5, 0.9, C.amber], [2.3, 1.7, C.green]]) man(s, x, z, c);
    s.order = 0.7;
    s.tube(-3.2, 0, 1.3, 0.34, 0.3, 0.42, C.wood, 7).ball(-3.2, 0.5, 1.3, 0.28, C.green, 0.7, 6, 3).tube(-0.9, 0, 1.9, 0.34, 0.3, 0.42, C.wood, 7).ball(-0.9, 0.5, 1.9, 0.28, C.amber, 0.7, 6, 3);
    palm(s, 4.4, -1.2, 2.3);
  },
  jobs: (s) => {
    s.flat(0, 1.5, 8.5, 0.9, C.road).isle(0, -0.3, 4.1, 1.7, 0xc5d3e4);
    s.order = 0.1;
    block(s, -2, -0.6, 1.5, 3.6, 1.3, C.violet, C.white, 3, 6);
    s.order = 0.28;
    block(s, -0.2, -0.4, 1.4, 2.4, 1.3, 0xa78bfa, C.white, 3, 4);
    s.order = 0.45;
    s.at(2.4, -0.5, 0, () => {
      s.box(0, 0, 0, 2.6, 1.15, 1.5, C.brick);
      for (const x of [-0.87, 0, 0.87]) s.roof(x, 1.15, 0, 0.87, 0.5, 1.5, C.tin, C.tin);
      windows(s, 2.4, 1, 0.76, 5, 1, 0.45);
      s.tube(0.9, 1.1, -0.5, 0.2, 0.15, 1.8, C.white, 7).tube(0.9, 2.4, -0.5, 0.19, 0.18, 0.2, C.red, 7);
    });
    s.order = 0.65;
    man(s, -1, 0.9, C.blue);
    man(s, -0.5, 1, C.red);
    man(s, 0.9, 0.9, C.teal);
    tree(s, -3.5, 0.2, 0.9);
    return [drive('car', 1.65, -4, 8, 0.9), drive('bus', 1.3, -4, 8, -0.7, 3), { mesh: 'cloud', path: (t) => [3.4 + ((t * 0.25) % 1.6), 3.4 + ((t * 0.25) % 1.6) * 0.4, -0.5, 0] }];
  },
  agro: (s) => {
    for (const [i, c] of [0x7cc35a, 0xe2c14f, 0x9ad06b].entries()) {
      s.order = i * 0.12;
      s.flat(-2.6 + i * 2.6, 0.3, 2.4, 3.6, 0x8a6a42);
      for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) s.tube(-3.5 + i * 2.6 + r * 0.45, 0, -1.2 + k * 0.6, 0.13, 0, 0.36 + ((r * 3 + k) % 3) * 0.08, c, 4);
    }
    s.order = 0.45;
    hut(s, 4.4, -0.9, -0.35, 0xcfa452);
    s.tube(4.1, 0, 1, 0.55, 0.5, 0.4, 0xe2c14f, 8).tube(4.1, 0.4, 1, 0.5, 0, 0.75, 0xe9cc62, 8);
    s.order = 0.65;
    tree(s, -4.4, -1.2, 1.1);
    palm(s, 3.2, -1.9, 2.4);
    man(s, 3.2, 1.4, C.teal);
    return [{ mesh: 'tractor', path: (t) => { const p = (t * 0.35) % 5; const back = p > 2.5; return [0, 0.04, 0.3 + (back ? 3.75 - p : p - 1.25), back ? Math.PI / 2 : -Math.PI / 2]; } }];
  },
  travel: (s) => {
    s.order = 0.05;
    hill(s, -0.6, -0.9, 2, 3, 0x4fa36c, C.white);
    s.order = 0.2;
    hill(s, 1.6, -0.6, 1.6, 2.1, 0x66b77a);
    hill(s, -2.8, -0.5, 1.4, 1.6, 0x7cc78a);
    s.order = 0.45;
    s.tube(1, 0, 1.6, 1.3, 1.25, 0.05, 0x7ec8ee, 9);
    s.at(-1.6, 1.5, 1.1, () => s.roof(0, 0, 0, 1.3, 0.95, 1.2, C.amber, C.red));
    s.lit(() => s.tube(-0.5, 0, 1.9, 0.16, 0, 0.36, C.amber, 5));
    s.order = 0.65;
    palm(s, 3.1, 0.9, 2.3);
    palm(s, 3.8, 0.1, 1.9);
    tree(s, -3.7, 0.9, 0.9);
    man(s, -0.2, 1.5, C.blue);
    man(s, -2.5, 1.8, C.red);
    return [{ mesh: 'cloud', path: (t) => [-1.6 + Math.sin(t * 0.15), 3, 0.2, 0] }, { mesh: 'small', path: (t) => [1 + Math.sin(t * 0.3) * 0.4, 0.05, 1.6, Math.sin(t * 0.1)] }];
  },
  community: (s) => {
    s.isle(0, 0.6, 4.3, 2.5, 0x9fd38a);
    s.order = 0.1;
    s.at(-0.5, -1.1, 0, () => {
      s.box(0, 0, 0, 4, 1.2, 1.2, 0xfbe3c0).roof(0, 1.2, 0, 4.4, 0.6, 1.6, C.brick, 0xfbe3c0);
      for (let i = 0; i < 5; i++) if (i !== 2) s.lit(() => s.box(-1.6 + i * 0.8, 0.45, 0.61, 0.42, 0.42, 0.03, C.glass));
      s.box(0, 0, 0.62, 0.5, 0.8, 0.04, C.deep);
    });
    flag(s, 2.6, 0, 2.9);
    s.order = 0.4;
    for (let i = 0; i < 9; i++) man(s, 0.2 + Math.cos(i * 0.7) * 1.7, 1.3 + Math.sin(i * 0.7) * 0.85, [C.red, C.blue, C.amber, C.teal, C.violet][i % 5]);
    s.order = 0.65;
    tree(s, -3.5, 0, 1.3);
    tree(s, 3.8, -0.9, 1);
  },
  people: (s) => {
    s.isle(0, 0.5, 3.8, 2.3, 0xa9d993);
    for (const [i, [x, z, y, c]] of ([[-2.3, -0.7, 0.3, C.teal], [0, -1.2, 0, C.brick], [2.3, -0.6, -0.3, C.blue]] as const).entries()) {
      s.order = i * 0.18;
      hut(s, x, z, y, c);
    }
    s.order = 0.6;
    for (const [i, c] of [C.red, C.amber, C.violet, C.green, C.blue].entries()) man(s, -1.4 + i * 0.7, 1 + (i % 2) * 0.4, c);
    tree(s, 3.7, 0.7, 0.9);
    tree(s, -3.7, 0.4, 1);
  },
  custom: (s) => {
    s.isle(0, 0.4, 3.3, 2.1, 0xa9d993);
    hut(s, -1, -0.5, 0.25, C.teal);
    s.order = 0.3;
    tree(s, 1.5, -0.6, 1.4);
    tree(s, 2.8, 0.4, 0.9);
    man(s, 0.3, 1, C.red);
  },
  // the river reaches the sea
  sea: (s) => {
    s.order = 0.1;
    for (const [x, c] of [[-4.2, C.teal], [4.6, C.amber]]) s.tube(x, 0, 0.3, 0.05, 0.05, 1.3, C.wood, 5).tube(x, 1.05, 0.3, 0.85, 0, 0.45, c, 8);
    palm(s, -5.4, -0.4, 2.4);
    palm(s, 5.8, -0.3, 2.2);
    return [{ mesh: 'small', path: (t) => [-1.6 + Math.sin(t * 0.2) * 0.5, 0.05 + Math.sin(t * 1.4) * 0.03, 0.6, 0.3] }, { mesh: 'small', path: (t) => [1.9 + Math.sin(t * 0.17 + 1) * 0.5, 0.05 + Math.sin(t * 1.2) * 0.03, -0.2, 2.8] }];
  },
};
export function makeStop(key: string): Stop {
  const s = new Shape();
  const movers = (S[key] ?? S.custom)(s) || [];
  return { mesh: s.mesh(), movers };
}
export const STOP_KEYS = Object.keys(S);
