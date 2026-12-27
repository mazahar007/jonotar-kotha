import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DISTRICT, DISTRICTS, DIVISIONS, KINDS, MAP_H, MAP_W, PLACES, type DivisionId, type Kind } from '@/lib/explore/data';
import { districtSeason, seasonOf, type Season } from '@/lib/explore/plan';
import { bnNum } from '@/lib/time';
import { paintScene, rng } from './scenery';

/**
 * থ্রিডি পাঠাগার: a round hall with a relief map of Bangladesh in the middle and eight
 * halls around it, one per division. Every district is a bookcase, every place a book.
 * Plain three.js, no model or image files: all geometry and textures are made here.
 */

/** A member-posted place from ভ্রমণ গাইড, shown as an extra book on its district's shelf. */
export interface MemberBook {
  id: string;
  name: string;
  district: string;
}
export interface LibraryOptions {
  dark: boolean;
  /** phones: fewer pixels, simpler floor */
  lite: boolean;
  /** visitor prefers reduced motion: no walking animation, no flying book */
  still: boolean;
  month: number;
  extra: MemberBook[];
  onBook(id: string): void;
  onHover(label: string | null, x: number, y: number): void;
  onWhere(label: string): void;
  onTiger(): void;
  onLost(): void;
}
export interface Library {
  goToBook(id: string, open?: boolean): void;
  goToDistrict(id: string): void;
  goToDivision(id: DivisionId): void;
  goHome(): void;
  setMonth(m: number): void;
  /** joystick: −1…1 each */
  setMove(x: number, y: number): void;
  /** put the open book back on its shelf and carry on */
  closeBook(): void;
  dispose(): void;
}

const APO = 9; // centre to wall of the round hall
const HALL_W = 6;
const WALL_H = 4.5;
const SIDE = 2 * APO * Math.tan(Math.PI / 8);
const DRUM_H = 8.4;
const BAY = 2.6;
const EYE = 1.68;
const DEPTH = 0.46;
const TABLE_R = 2.35;
const FONT = '"Noto Sans Bengali", "Noto Sans Bengali UI", "Nirmala UI", Vrinda, sans-serif';
const SEASON_COLOR: Record<Season, string> = { best: '#0d9488', ok: '#4a5f96', avoid: '#d97706' };

interface BookAt {
  id: string;
  name: string;
  hall: number;
  /** hall-local centre, and the side of the hall (−1 left, 1 right) */
  x: number;
  y: number;
  z: number;
  side: number;
  color: string;
}
interface Hall {
  id: DivisionId;
  color: THREE.Color;
  angle: number;
  group: THREE.Group;
  len: number;
  districts: string[];
  /** hall-local z of each district's bookcase and its side */
  bay: Record<string, { z: number; side: number }>;
}

export async function createLibrary(canvas: HTMLCanvasElement, o: LibraryOptions): Promise<Library> {
  // Bangla letters must be ready before they are painted on the spines
  await Promise.race([
    Promise.all([document.fonts?.load(`700 40px "Noto Sans Bengali"`, 'বই'), document.fonts?.load(`600 40px "Noto Sans Bengali"`, 'বই')]).catch(() => null),
    new Promise((r) => setTimeout(r, 2500)),
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !o.lite, powerPreference: 'high-performance' });
  renderer.toneMapping = o.dark ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
  renderer.toneMappingExposure = o.dark ? 1.15 : 0.9;
  let ratio = Math.min(window.devicePixelRatio || 1, o.lite ? 1.5 : 2);
  renderer.setPixelRatio(ratio);

  const P = o.dark
    ? { bg: '#111a2e', wall: '#24304f', wall2: '#1a2440', wood: '#3a3358', wood2: '#2a2546', floor: '#1a2440', floor2: '#26325a', trim: '#8b5cf6', text: '#f1f5f9', table: '#2b2550', land: '#1f2942' }
    : { bg: '#e4ebf8', wall: '#c9d6f0', wall2: '#b9c9ea', wood: '#9a7b5f', wood2: '#7d6149', floor: '#b7c6e6', floor2: '#9db2dd', trim: '#3b82f6', text: '#0f172a', table: '#8a6d52', land: '#eef2fb' };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(P.bg);
  scene.fog = new THREE.Fog(P.bg, 16, 52);
  const camera = new THREE.PerspectiveCamera(66, 1, 0.08, 120);
  camera.rotation.order = 'YXZ';

  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => (trash.push(x), x);
  const tex = (c: HTMLCanvasElement) => {
    const t = keep(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = o.lite ? 2 : 8;
    return t;
  };

  /* ---------------- light ---------------- */
  scene.add(new THREE.HemisphereLight(o.dark ? '#a9bdf5' : '#ffffff', o.dark ? '#33254f' : '#c9d3ea', o.dark ? 3.6 : 3.1));
  const lamp = new THREE.PointLight(o.dark ? '#ffd9a3' : '#fff6e6', o.dark ? 85 : 32, 30, 1.6);
  lamp.position.set(0, 7.4, 0);
  scene.add(lamp);
  const follow = new THREE.PointLight(o.dark ? '#ffcf96' : '#ffffff', o.dark ? 30 : 12, 14, 1.5);
  scene.add(follow);

  /* ---------------- helpers: boxes merged into one mesh ---------------- */
  const tmpM = new THREE.Matrix4();
  const tmpC = new THREE.Color();
  function box(list: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number, color: string) {
    const b = new THREE.BoxGeometry(w, h, d);
    b.deleteAttribute('uv');
    const n = b.attributes.position.count;
    const col = new Float32Array(n * 3);
    tmpC.set(color);
    for (let i = 0; i < n; i++) col.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    b.setAttribute('color', new THREE.BufferAttribute(col, 3));
    b.applyMatrix4(tmpM.makeTranslation(x, y, z));
    list.push(b);
  }
  const merge = (list: THREE.BufferGeometry[]) => {
    const g = keep(mergeGeometries(list)!);
    list.forEach((x) => x.dispose());
    return g;
  };
  const vcol = keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const glow = (color: string | THREE.Color, k = 1) => {
    const c = new THREE.Color(color).multiplyScalar(k);
    return keep(new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  };

  function sign(lines: { t: string; px: number; color: string; weight?: number }[], w: number, h: number, bg?: string) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    if (bg) {
      g.fillStyle = bg;
      g.beginPath();
      g.roundRect(4, 4, w - 8, h - 8, 26);
      g.fill();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const total = lines.reduce((s, l) => s + l.px * 1.3, 0);
    let y = (h - total) / 2;
    for (const l of lines) {
      let px = l.px;
      do g.font = `${l.weight ?? 700} ${px}px ${FONT}`;
      while (g.measureText(l.t).width > w - 30 && (px -= 2) > 14);
      g.fillStyle = l.color;
      g.fillText(l.t, w / 2, y + l.px * 0.7);
      y += l.px * 1.3;
    }
    return tex(c);
  }

  /* ---------------- floor of the round hall ---------------- */
  const R8 = APO / Math.cos(Math.PI / 8);
  const clickable: THREE.Object3D[] = [];
  {
    const c = document.createElement('canvas');
    c.width = c.height = o.lite ? 1024 : 2048;
    const g = c.getContext('2d')!;
    const M = c.width / 2;
    const f = g.createRadialGradient(M, M, 0, M, M, M);
    f.addColorStop(0, P.floor2);
    f.addColorStop(1, P.floor);
    g.fillStyle = f;
    g.fillRect(0, 0, c.width, c.width);
    g.translate(M, M);
    // eight-petal inlay that points at the halls
    DIVISIONS.forEach((dv, i) => {
      g.save();
      g.rotate((i * Math.PI) / 4);
      const grd = g.createLinearGradient(0, -M * 0.3, 0, -M);
      grd.addColorStop(0, dv.color + '00');
      grd.addColorStop(1, dv.color + (o.dark ? '66' : 'bb'));
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(0, -M * 0.3);
      g.quadraticCurveTo(M * 0.26, -M * 0.62, 0, -M * 0.97);
      g.quadraticCurveTo(-M * 0.26, -M * 0.62, 0, -M * 0.3);
      g.fill();
      g.restore();
    });
    g.strokeStyle = P.trim + '88';
    g.lineWidth = M * 0.006;
    for (const k of [0.31, 0.33, 0.9]) {
      g.beginPath();
      g.arc(0, 0, M * k, 0, 7);
      g.stroke();
    }
    const m = o.lite
      ? new THREE.MeshLambertMaterial({ map: tex(c) })
      : new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.32, metalness: 0.1 });
    const floor = new THREE.Mesh(keep(new THREE.CircleGeometry(R8, 8, Math.PI / 8)), keep(m));
    floor.rotation.x = -Math.PI / 2;
    floor.userData.floor = true;
    // CircleGeometry's flat sides must line up with the halls
    scene.add(floor);
    clickable.push(floor);
  }

  /* ---------------- dome with sky ---------------- */
  {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d')!;
    const f = g.createLinearGradient(0, 0, 0, 512);
    if (o.dark) {
      f.addColorStop(0, '#0b1230');
      f.addColorStop(0.7, '#2a1f5c');
      f.addColorStop(1, '#4b2f86');
    } else {
      f.addColorStop(0, '#5fa8ff');
      f.addColorStop(1, '#eaf3ff');
    }
    g.fillStyle = f;
    g.fillRect(0, 0, 1024, 512);
    const r = rng(42);
    if (o.dark) {
      for (let i = 0; i < 420; i++) {
        g.globalAlpha = 0.25 + r() * 0.75;
        g.fillStyle = ['#fff', '#bfdbfe', '#ddd6fe', '#99f6e4'][i % 4];
        const s = r() < 0.08 ? 3 : 1.4;
        g.fillRect(r() * 1024, r() * 480, s, s);
      }
    } else {
      g.fillStyle = '#fff';
      for (let i = 0; i < 26; i++) {
        g.globalAlpha = 0.18 + r() * 0.3;
        const x = r() * 1024;
        const y = 130 + r() * 300;
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.ellipse(x + k * 22, y + r() * 8, 26, 11, 0, 0, 7);
          g.fill();
        }
      }
    }
    const dome = new THREE.Mesh(
      keep(new THREE.SphereGeometry(R8 + 0.05, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
      keep(new THREE.MeshBasicMaterial({ map: tex(c), side: THREE.BackSide, fog: false }))
    );
    dome.scale.y = 0.62;
    dome.position.y = DRUM_H;
    scene.add(dome);
    // ribs
    const ribs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const t = new THREE.TorusGeometry(R8 - 0.04, 0.07, 6, 20, Math.PI / 2);
      t.deleteAttribute('uv');
      t.applyMatrix4(new THREE.Matrix4().makeScale(1, 0.62, 1));
      t.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 8 + (i * Math.PI) / 4));
      ribs.push(t);
    }
    const rm = new THREE.Mesh(merge(ribs), keep(new THREE.MeshLambertMaterial({ color: P.wood })));
    rm.position.y = DRUM_H;
    scene.add(rm);
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(R8 - 0.1, 0.12, 8, 8)), glow(P.trim, o.dark ? 1.2 : 0.9));
    ring.rotation.set(-Math.PI / 2, 0, Math.PI / 8);
    ring.position.y = DRUM_H;
    scene.add(ring);
  }

  /* ---------------- halls ---------------- */
  const books: BookAt[] = [];
  const bookOf: Record<string, BookAt> = {};
  const halls: Hall[] = [];
  const spineMeshes: THREE.Mesh[] = [];
  const windows: THREE.Object3D[] = [];
  const wallMat = keep(new THREE.MeshLambertMaterial({ color: P.wall, side: THREE.DoubleSide }));
  const wall2Mat = keep(new THREE.MeshLambertMaterial({ color: P.wall2, side: THREE.DoubleSide }));
  const fillerGeo = keep(new THREE.BoxGeometry(1, 1, 1));
  const fillerMat = keep(new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  const FILL = o.dark ? ['#3b4a7a', '#4c3f86', '#2f5d7c', '#5b3a6e', '#2b6f6a', '#6b4a3a', '#334155', '#7a5a2e'] : ['#5b74b8', '#7a68c4', '#4a8fb5', '#a06aa8', '#3f9a90', '#b0805f', '#64748b', '#c29a55'];

  DIVISIONS.forEach((dv, hi) => {
    const districts = DISTRICTS.filter((d) => d.div === dv.id)
      .sort((a, b) => PLACES.filter((p) => p.d === b.id).length - PLACES.filter((p) => p.d === a.id).length)
      .map((d) => d.id);
    const perSide = Math.ceil(districts.length / 2);
    const len = 1.2 + perSide * BAY + 1.6;
    const angle = (hi * Math.PI) / 4;
    const group = new THREE.Group();
    group.rotation.y = -angle;
    scene.add(group);
    const hall: Hall = { id: dv.id, color: new THREE.Color(dv.color), angle, group, len, districts, bay: {} };
    halls.push(hall);

    // wall of the round hall with an arched doorway
    const s = new THREE.Shape();
    s.moveTo(-SIDE / 2, 0);
    s.lineTo(SIDE / 2, 0);
    s.lineTo(SIDE / 2, DRUM_H);
    s.lineTo(-SIDE / 2, DRUM_H);
    const arch = (w: number, spring: number) => {
      const h = new THREE.Path();
      h.moveTo(-w / 2, 0.001);
      h.lineTo(-w / 2, spring);
      h.absarc(0, spring, w / 2, Math.PI, 0, true);
      h.lineTo(w / 2, 0.001);
      return h;
    };
    s.holes.push(arch(4.8, 3.3));
    const front = new THREE.Mesh(keep(new THREE.ShapeGeometry(s, 24)), wallMat);
    front.position.z = -APO;
    group.add(front);
    clickable.push(front);
    // glowing arch trim
    const trim: THREE.BufferGeometry[] = [];
    const t = new THREE.TorusGeometry(2.46, 0.07, 6, 28, Math.PI);
    t.translate(0, 3.3, 0);
    trim.push(t.toNonIndexed());
    for (const x of [-2.46, 2.46]) trim.push(new THREE.CylinderGeometry(0.07, 0.07, 3.3, 8).translate(x, 1.65, 0).toNonIndexed());
    const tm = new THREE.Mesh(merge(trim), glow(dv.color, o.dark ? 1.25 : 0.95));
    tm.position.z = -APO + 0.06;
    group.add(tm);
    const n = PLACES.filter((p) => DISTRICT[p.d].div === dv.id).length;
    const head = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(3.7, 1.02)),
      keep(new THREE.MeshBasicMaterial({ map: sign([{ t: dv.name, px: 92, color: P.text }, { t: `${bnNum(districts.length)} জেলা · ${bnNum(n)}টি বই`, px: 40, color: o.dark ? dv.color : '#475569', weight: 600 }], 740, 204), transparent: true, toneMapped: false }))
    );
    head.position.set(0, 6.5, -APO + 0.08);
    head.userData.division = dv.id;
    group.add(head);
    clickable.push(head);

    // hall shell
    const zMid = -(APO + len / 2);
    const floorC = document.createElement('canvas');
    floorC.width = 256;
    floorC.height = 512;
    const g = floorC.getContext('2d')!;
    g.fillStyle = P.floor;
    g.fillRect(0, 0, 256, 512);
    const carpet = g.createLinearGradient(70, 0, 186, 0);
    carpet.addColorStop(0, dv.color + '30');
    carpet.addColorStop(0.5, dv.color + (o.dark ? '60' : 'a0'));
    carpet.addColorStop(1, dv.color + '30');
    g.fillStyle = carpet;
    g.fillRect(70, 0, 116, 512);
    g.fillStyle = dv.color + 'aa';
    g.fillRect(76, 0, 3, 512);
    g.fillRect(177, 0, 3, 512);
    for (let y = 0; y < 512; y += 64) {
      g.save();
      g.translate(128, y + 32);
      g.rotate(Math.PI / 4);
      g.strokeStyle = dv.color + '99';
      g.lineWidth = 3;
      g.strokeRect(-12, -12, 24, 24);
      g.restore();
    }
    const ft = tex(floorC);
    ft.wrapT = THREE.RepeatWrapping;
    ft.repeat.y = Math.round(len / 8) || 1;
    const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(HALL_W, len)), keep(new THREE.MeshLambertMaterial({ map: ft })));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.002, zMid);
    floor.userData.floor = true;
    group.add(floor);
    clickable.push(floor);
    for (const sd of [-1, 1]) {
      const w = new THREE.Mesh(keep(new THREE.PlaneGeometry(len, WALL_H)), wall2Mat);
      w.rotation.y = (-sd * Math.PI) / 2;
      w.position.set((sd * HALL_W) / 2, WALL_H / 2, zMid);
      group.add(w);
    }
    const vault = new THREE.Mesh(keep(new THREE.CylinderGeometry(HALL_W / 2, HALL_W / 2, len, 20, 1, true, Math.PI / 2, Math.PI)), wall2Mat);
    vault.rotation.x = Math.PI / 2;
    vault.scale.y = 1;
    vault.position.set(0, WALL_H, zMid);
    group.add(vault);
    const ribG: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= perSide; i++) {
      const rb = new THREE.TorusGeometry(HALL_W / 2 - 0.05, 0.05, 5, 20, Math.PI);
      rb.translate(0, WALL_H, -(APO + 1.2 + i * BAY));
      ribG.push(rb);
    }
    group.add(new THREE.Mesh(merge(ribG), keep(new THREE.MeshLambertMaterial({ color: P.wood }))));

    // end wall with the window
    const es = new THREE.Shape();
    es.moveTo(-HALL_W / 2, 0);
    es.lineTo(HALL_W / 2, 0);
    es.lineTo(HALL_W / 2, WALL_H);
    es.absarc(0, WALL_H, HALL_W / 2, 0, Math.PI, false);
    es.lineTo(-HALL_W / 2, 0);
    const wh = new THREE.Path();
    wh.moveTo(-1.9, 0.75);
    wh.lineTo(-1.9, 3.5);
    wh.absarc(0, 3.5, 1.9, Math.PI, 0, true);
    wh.lineTo(1.9, 0.75);
    wh.lineTo(-1.9, 0.75);
    es.holes.push(wh);
    const end = new THREE.Mesh(keep(new THREE.ShapeGeometry(es, 24)), wallMat);
    end.position.z = -(APO + len);
    group.add(end);
    clickable.push(end);
    const view = new THREE.Group();
    paintScene(dv.id, o.dark).forEach((c, i) => {
      const size = [15, 10.5, 7.2][i];
      const m = new THREE.Mesh(
        keep(new THREE.PlaneGeometry(size, size)),
        keep(new THREE.MeshBasicMaterial({ map: tex(c), transparent: i > 0, fog: false, toneMapped: false }))
      );
      m.position.set(0, [3.4, 3.1, 2.9][i], -(APO + len + [6, 3, 0.9][i]));
      m.renderOrder = i - 3;
      view.add(m);
    });
    group.add(view);
    windows.push(view);
    const bars: THREE.BufferGeometry[] = [];
    const zb = -(APO + len) + 0.03;
    box(bars, 0.07, 4.65, 0.08, 0, 3.05, zb, P.wood2);
    box(bars, 3.8, 0.07, 0.08, 0, 2.2, zb, P.wood2);
    box(bars, 3.8, 0.07, 0.08, 0, 3.5, zb, P.wood2);
    box(bars, 4.3, 0.12, 0.5, 0, 0.72, zb + 0.18, P.wood);
    // window seat
    box(bars, 3.4, 0.42, 0.6, 0, 0.21, zb + 0.5, P.wood2);
    box(bars, 3.2, 0.1, 0.56, 0, 0.47, zb + 0.5, dv.color);
    group.add(new THREE.Mesh(merge(bars), vcol));

    /* bookcases */
    const wood: THREE.BufferGeometry[] = [];
    const inHall: BookAt[] = [];
    const fill: { m: THREE.Matrix4; c: string }[] = [];
    const rand = rng(hi * 7919 + 13);
    const bayC = document.createElement('canvas');
    bayC.width = 1024;
    bayC.height = Math.ceil(districts.length / 2) * 128;
    const bg = bayC.getContext('2d')!;
    const signG: THREE.BufferGeometry[] = [];
    districts.forEach((id, i) => {
      const side = i % 2 ? 1 : -1;
      const z = -(APO + 1.2 + (Math.floor(i / 2) + 0.5) * BAY);
      hall.bay[id] = { z, side };
      const x = side * (HALL_W / 2 - DEPTH / 2);
      // back, sides, boards
      box(wood, 0.04, 3.7, BAY, side * (HALL_W / 2 - 0.03), 1.85, z, P.wood2);
      for (const e of [-1, 1]) box(wood, DEPTH, 3.7, 0.08, x, 1.85, z + e * (BAY / 2 - 0.04), P.wood);
      for (const y of [0.06, 0.82, 1.86, 2.9, 3.62]) box(wood, DEPTH + (y > 3 ? 0.1 : 0), 0.07, BAY, x, y, z, P.wood);
      // district name above the case
      const cx = (i % 2) * 512;
      const cy = Math.floor(i / 2) * 128;
      bg.fillStyle = o.dark ? '#111a2ecc' : '#ffffffdd';
      bg.beginPath();
      bg.roundRect(cx + 8, cy + 8, 496, 112, 30);
      bg.fill();
      bg.strokeStyle = dv.color;
      bg.lineWidth = 4;
      bg.stroke();
      bg.fillStyle = P.text;
      bg.font = `700 58px ${FONT}`;
      bg.textAlign = 'center';
      bg.textBaseline = 'middle';
      bg.fillText(DISTRICT[id].name, cx + 256, cy + 70);
      const pl = new THREE.PlaneGeometry(1.7, 0.425);
      const uv = pl.attributes.uv;
      for (let k = 0; k < 4; k++) uv.setXY(k, (cx + uv.getX(k) * 512) / 1024, 1 - (cy + (1 - uv.getY(k)) * 128) / bayC.height);
      pl.rotateY((-side * Math.PI) / 2);
      pl.translate(side * (HALL_W / 2 - DEPTH - 0.06), 3.98, z);
      signG.push(pl);
      // place books: five on the eye-level shelf, the rest below; member books after them
      const own = [
        ...PLACES.filter((p) => p.d === id).map((p) => ({ id: p.id, name: p.name, color: KINDS[p.kind].color })),
        ...o.extra.filter((x2) => x2.district === id).slice(0, 6).map((x2) => ({ id: x2.id, name: x2.name, color: '#0f766e' })),
      ];
      const rows = [own.slice(0, 5), own.slice(5, 10)];
      const W = 0.37;
      rows.forEach((row, ri) => {
        const y = (ri ? 0.82 : 1.86) + 0.035 + 0.45;
        let at = -(BAY / 2) + 0.12;
        const gap = 0.04;
        for (const b of row) {
          const zz = z + at + W / 2;
          const rec: BookAt = { id: b.id, name: b.name, hall: hi, x: side * (HALL_W / 2 - DEPTH + 0.2), y, z: zz, side, color: b.color };
          inHall.push(rec);
          books.push(rec);
          bookOf[b.id] = rec;
          at += W + gap;
        }
        shelfFill(at, y - 0.45, 0.88, z, side);
      });
      shelfFill(-(BAY / 2) + 0.12, 0.1, 0.62, z, side);
      shelfFill(-(BAY / 2) + 0.12, 2.94, 0.58, z, side);
    });
    function shelfFill(from: number, y: number, max: number, z: number, side: number) {
      let at = from;
      while (at < BAY / 2 - 0.16) {
        if (rand() < 0.07) {
          at += 0.12;
          continue;
        }
        const w = 0.05 + rand() * 0.07;
        const h = max * (0.68 + rand() * 0.28);
        const d = 0.24 + rand() * 0.08;
        if (at + w > BAY / 2 - 0.08) break;
        fill.push({
          m: new THREE.Matrix4().compose(new THREE.Vector3(side * (HALL_W / 2 - 0.08 - d / 2), y + h / 2, z + at + w / 2), new THREE.Quaternion(), new THREE.Vector3(d, h, w)),
          c: FILL[Math.floor(rand() * FILL.length)],
        });
        at += w + 0.006;
      }
    }
    const cases = new THREE.Mesh(merge(wood), vcol);
    group.add(cases);
    clickable.push(cases);
    const im = new THREE.InstancedMesh(fillerGeo, fillerMat, fill.length);
    fill.forEach((f2, i) => {
      im.setMatrixAt(i, f2.m);
      im.setColorAt(i, tmpC.set(f2.c));
    });
    group.add(im);
    trash.push(im);
    group.add(new THREE.Mesh(merge(signG), keep(new THREE.MeshBasicMaterial({ map: tex(bayC), transparent: true, toneMapped: false }))));

    // readable spines: one texture per hall
    const CW = o.lite ? 128 : 170;
    const CH = Math.round(CW * 2.43);
    const cols = 12;
    const at = document.createElement('canvas');
    at.width = CW * cols;
    at.height = CH * Math.ceil(inHall.length / cols);
    const ag = at.getContext('2d')!;
    const geos = inHall.map((b, i) => {
      const cx = (i % cols) * CW;
      const cy = Math.floor(i / cols) * CH;
      spine(ag, cx, cy, CW, CH, b);
      const bx = new THREE.BoxGeometry(0.37, 0.9, 0.4);
      const uv = bx.attributes.uv;
      for (let k = 0; k < 24; k++) {
        const face = Math.floor(k / 4);
        // front (+z) shows the spine, every other face the plain cover colour at the cell's edge
        const u = face === 4 ? uv.getX(k) : 0.012;
        const v = face === 4 ? uv.getY(k) : 0.5;
        uv.setXY(k, (cx + u * CW) / at.width, 1 - (cy + (1 - v) * CH) / at.height);
      }
      bx.rotateY((-b.side * Math.PI) / 2);
      bx.translate(b.x, b.y, b.z);
      return bx;
    });
    const sm = new THREE.Mesh(merge(geos), keep(new THREE.MeshLambertMaterial({ map: tex(at), emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0.05 })));
    sm.userData.books = inHall;
    group.add(sm);
    spineMeshes.push(sm);
    clickable.push(sm);

    // hanging lanterns
    const lan: THREE.BufferGeometry[] = [];
    for (let i = 0; i < Math.max(2, Math.round(len / 5)); i++) {
      const z = -(APO + 2.4 + i * 4.6);
      if (z < -(APO + len - 1.5)) break;
      lan.push(new THREE.OctahedronGeometry(0.2, 1).scale(1, 1.35, 1).translate(0, 5.1, z));
      lan.push(new THREE.CylinderGeometry(0.012, 0.012, 2.2, 5).translate(0, 6.45, z).toNonIndexed());
    }
    group.add(new THREE.Mesh(merge(lan), glow(o.dark ? '#ffd9a0' : '#fff3d6', o.dark ? 1.4 : 1)));
  });

  function spine(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, b: BookAt) {
    const kind = PLACES.find((p) => p.id === b.id)?.kind as Kind | undefined;
    const f = g.createLinearGradient(x, 0, x + w, 0);
    const c = new THREE.Color(b.color);
    const dark = '#' + c.clone().multiplyScalar(0.55).getHexString();
    const light = '#' + c.clone().lerp(new THREE.Color('#ffffff'), 0.14).getHexString();
    f.addColorStop(0, dark);
    f.addColorStop(0.5, light);
    f.addColorStop(1, dark);
    g.fillStyle = b.color;
    g.fillRect(x, y, w, h);
    g.fillStyle = f;
    g.fillRect(x + w * 0.03, y, w * 0.94, h);
    g.fillStyle = '#fcd34d';
    for (const k of [0.035, 0.05, 0.2, 0.95, 0.965]) g.fillRect(x + w * 0.03, y + h * k, w * 0.94, Math.max(1.5, h * 0.006));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = `${Math.round(w * 0.4)}px ${FONT}, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"`;
    g.fillText(kind ? KINDS[kind].emoji : '⭐', x + w / 2, y + h * 0.128);
    // title: read top to bottom, on one or two lines
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x + w / 2, y + h * 0.575);
    g.rotate(Math.PI / 2);
    const room = h * 0.7;
    let px = Math.round(w * 0.3);
    let lines = [b.name];
    const set = () => (g.font = `700 ${px}px ${FONT}`);
    set();
    if (g.measureText(b.name).width > room) {
      const ws = b.name.split(' ');
      let best = Infinity;
      for (let i = 1; i < ws.length; i++) {
        const two = [ws.slice(0, i).join(' '), ws.slice(i).join(' ')];
        const m = Math.max(...two.map((t) => g.measureText(t).width));
        if (m < best) [best, lines] = [m, two];
      }
      while (Math.max(...lines.map((t) => g.measureText(t).width)) > room && px > 12) {
        px -= 1;
        set();
      }
    }
    g.shadowColor = 'rgba(0,0,0,.55)';
    g.shadowBlur = 4;
    lines.forEach((t, i) => g.fillText(t, 0, (i - (lines.length - 1) / 2) * px * 1.25 + px * 0.08));
    g.restore();
  }

  /* ribbons on the books that suit the month */
  const ribbonG = keep(new THREE.PlaneGeometry(0.055, 0.3));
  const ribbon = new THREE.InstancedMesh(ribbonG, glow('#2dd4bf', o.dark ? 1.25 : 1), books.length);
  (ribbon.material as THREE.Material).side = THREE.DoubleSide;
  ribbon.frustumCulled = false;
  scene.add(ribbon);
  trash.push(ribbon);

  /* ---------------- map table ---------------- */
  const table = new THREE.Group();
  scene.add(table);
  {
    const base: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(TABLE_R, TABLE_R * 1.04, 0.14, 40).translate(0, 0.86, 0), new THREE.CylinderGeometry(0.5, 1.0, 0.8, 24).translate(0, 0.4, 0)];
    const b = new THREE.Mesh(merge(base), keep(new THREE.MeshLambertMaterial({ color: P.table })));
    table.add(b);
    clickable.push(b);
    const rim = new THREE.Mesh(keep(new THREE.TorusGeometry(TABLE_R, 0.035, 6, 60)), glow(P.trim, 1.1));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.93;
    table.add(rim);
  }
  const K = 3.15 / MAP_H;
  const mapGeos: THREE.BufferGeometry[] = [];
  const edgeGeos: THREE.BufferGeometry[] = [];
  const mapOwner: string[] = []; // district of each triangle
  const mapRange: Record<string, [number, number]> = {};
  let vAt = 0;
  for (const d of DISTRICTS) {
    const h = 0.05 + Math.min(8, PLACES.filter((p) => p.d === d.id).length) * 0.022;
    const from = vAt;
    for (const ring of d.rings) {
      const sh = new THREE.Shape();
      for (let i = 0; i < ring.length; i += 2) sh[i ? 'lineTo' : 'moveTo']((ring[i] - MAP_W / 2) * K, (MAP_H / 2 - ring[i + 1]) * K);
      const e = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelSize: -0.008, bevelThickness: 0.008, bevelOffset: 0, bevelSegments: 1 });
      e.deleteAttribute('uv');
      const pts: number[] = [];
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i + 2) % ring.length;
        for (const q of [i, j]) pts.push((ring[q] - MAP_W / 2) * K, (MAP_H / 2 - ring[q + 1]) * K, h + 0.012);
      }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      edgeGeos.push(lg);
      const g = e.index ? e.toNonIndexed() : e;
      const cnt = g.attributes.position.count;
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cnt * 3), 3));
      for (let i = 0; i < cnt / 3; i++) mapOwner.push(d.id);
      vAt += cnt;
      mapGeos.push(g);
    }
    mapRange[d.id] = [from, vAt];
  }
  const mapMesh = new THREE.Mesh(merge(mapGeos), keep(new THREE.MeshLambertMaterial({ vertexColors: true })));
  // stands like an open page on the table and turns to face the visitor
  mapMesh.rotation.x = -0.24;
  mapMesh.userData.map = true;
  const easel = new THREE.Group();
  easel.position.y = 2.46;
  easel.add(mapMesh);
  const edges = new THREE.LineSegments(merge(edgeGeos), keep(new THREE.LineBasicMaterial({ color: o.dark ? '#0b1430' : '#33507e' })));
  edges.raycast = () => {}; // lines have a 1 m hit radius by default and would swallow every map click
  mapMesh.add(edges);
  table.add(easel);
  clickable.push(mapMesh);

  let month = o.month;
  let hoverDistrict = '';
  function paintMap() {
    const col = mapMesh.geometry.attributes.color as THREE.BufferAttribute;
    for (const d of DISTRICTS) {
      tmpC.set(SEASON_COLOR[districtSeason(d.id, month)]);
      if (d.id === hoverDistrict) tmpC.lerp(new THREE.Color('#ffffff'), 0.55);
      const [a, b] = mapRange[d.id];
      for (let i = a; i < b; i++) col.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
    }
    col.needsUpdate = true;
  }
  function paintRibbons() {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    books.forEach((b, i) => {
      const p = PLACES.find((x) => x.id === b.id);
      const on = p && seasonOf(p, month) === 'best';
      const h = halls[b.hall];
      const w = world(b.hall, b.x - b.side * 0.215, b.y + 0.33, b.z + 0.145);
      q.setFromEuler(new THREE.Euler(0, -h.angle - (b.side * Math.PI) / 2, 0));
      m.compose(w, q, new THREE.Vector3(on ? 1 : 0.0001, on ? 1 : 0.0001, 1));
      ribbon.setMatrixAt(i, m);
    });
    ribbon.instanceMatrix.needsUpdate = true;
  }
  function world(hall: number, x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -halls[hall].angle);
  }

  /* ---------------- dust in the light ---------------- */
  const dustN = o.still ? 0 : o.lite ? 90 : 220;
  const dustP = new Float32Array(dustN * 3);
  const dr = rng(5);
  for (let i = 0; i < dustN; i++) dustP.set([(dr() - 0.5) * 17, dr() * 7.5, (dr() - 0.5) * 17], i * 3);
  const dustG = keep(new THREE.BufferGeometry());
  dustG.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const dg = dot.getContext('2d')!;
  const df = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  df.addColorStop(0, '#ffffffff');
  df.addColorStop(1, '#ffffff00');
  dg.fillStyle = df;
  dg.fillRect(0, 0, 32, 32);
  const dust = new THREE.Points(dustG, keep(new THREE.PointsMaterial({ map: tex(dot), color: o.dark ? '#ffe3b8' : '#ffffff', size: 0.035, transparent: true, opacity: 0.55, depthWrite: false })));
  scene.add(dust);

  /* ---------------- the tiger cub ---------------- */
  const tiger = new THREE.Group();
  tiger.scale.setScalar(0.78);
  const legs: THREE.Mesh[] = [];
  let tail: THREE.Mesh;
  {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f59e0b';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#1f2937';
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(0, 10 + i * 18);
      g.quadraticCurveTo(26, 14 + i * 18, 40, 8 + i * 18);
      g.moveTo(128, 10 + i * 18);
      g.quadraticCurveTo(100, 14 + i * 18, 84, 8 + i * 18);
      g.stroke();
    }
    const fur = keep(new THREE.MeshLambertMaterial({ map: tex(c) }));
    const plain = keep(new THREE.MeshLambertMaterial({ color: '#f59e0b' }));
    const cream = keep(new THREE.MeshLambertMaterial({ color: '#fef3c7' }));
    const ink = keep(new THREE.MeshLambertMaterial({ color: '#111827' }));
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = tiger) => {
      const me = new THREE.Mesh(keep(geo), m);
      me.position.set(x, y, z);
      to.add(me);
      return me;
    };
    const body = add(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), fur, 0, 0.36, 0);
    body.rotation.x = Math.PI / 2;
    const head = new THREE.Group();
    head.position.set(0, 0.55, 0.38);
    tiger.add(head);
    add(new THREE.SphereGeometry(0.19, 18, 14), fur, 0, 0, 0, head);
    add(new THREE.SphereGeometry(0.09, 12, 10), cream, 0, -0.05, 0.14, head).scale.set(1.2, 0.8, 0.8);
    add(new THREE.SphereGeometry(0.028, 8, 8), ink, 0, -0.015, 0.215, head);
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.03, 8, 8), ink, s * 0.075, 0.045, 0.163, head);
      add(new THREE.SphereGeometry(0.065, 10, 8), plain, s * 0.13, 0.16, 0, head);
      add(new THREE.SphereGeometry(0.035, 8, 8), cream, s * 0.13, 0.16, 0.045, head);
      for (const f of [-1, 1]) legs.push(add(new THREE.CapsuleGeometry(0.05, 0.18, 4, 8).translate(0, -0.12, 0), plain, s * 0.1, 0.29, f * 0.2));
    }
    tail = add(new THREE.CapsuleGeometry(0.03, 0.42, 4, 8).translate(0, 0.22, 0), fur, 0, 0.42, -0.34);
    tail.rotation.x = -0.9;
    tiger.traverse((x) => (x.userData.tiger = true));
    scene.add(tiger);
    clickable.push(tiger);
  }

  /* ---------------- hover frame and the flying book ---------------- */
  const frame = new THREE.LineSegments(keep(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.4, 0.93, 0.43))), keep(new THREE.LineBasicMaterial({ color: '#fde68a', toneMapped: false })));
  frame.visible = false;
  scene.add(frame);

  const hero = new THREE.Group();
  hero.visible = false;
  scene.add(hero);
  const cover = keep(new THREE.MeshLambertMaterial({ color: '#fff' }));
  const paper = keep(new THREE.MeshLambertMaterial({ color: '#fffbeb' }));
  const hinge = new THREE.Group();
  hinge.position.x = -0.31;
  hero.add(hinge);
  const front = new THREE.Mesh(keep(new THREE.BoxGeometry(0.62, 0.9, 0.025).translate(0.31, 0, 0)), cover);
  front.position.z = 0.075;
  hinge.add(front);
  const back = new THREE.Mesh(keep(new THREE.BoxGeometry(0.62, 0.9, 0.025)), cover);
  back.position.z = -0.075;
  hero.add(back);
  const block = new THREE.Mesh(keep(new THREE.BoxGeometry(0.58, 0.85, 0.12)), paper);
  hero.add(block);
  let coverTex: THREE.Texture | null = null;
  let flight: { t: number; from: THREE.Vector3; fromQ: THREE.Quaternion; b: BookAt; told: boolean } | null = null;

  function openBook(b: BookAt) {
    if (flight) return;
    o.onHover(null, 0, 0);
    frame.visible = false;
    if (o.still) return pauseFor(b);
    coverTex?.dispose();
    const c = document.createElement('canvas');
    c.width = 372;
    c.height = 540;
    const g = c.getContext('2d')!;
    const f = g.createLinearGradient(0, 0, 372, 540);
    f.addColorStop(0, b.color);
    f.addColorStop(1, '#' + new THREE.Color(b.color).multiplyScalar(0.4).getHexString());
    g.fillStyle = f;
    g.fillRect(0, 0, 372, 540);
    g.strokeStyle = '#fcd34d';
    g.lineWidth = 5;
    g.strokeRect(20, 20, 332, 500);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const ws = b.name.split(' ');
    const lines: string[] = [];
    g.font = `700 44px ${FONT}`;
    for (const w of ws) {
      const last = lines[lines.length - 1];
      if (last && g.measureText(`${last} ${w}`).width < 296) lines[lines.length - 1] = `${last} ${w}`;
      else lines.push(w);
    }
    lines.forEach((t, i) => g.fillText(t, 186, 270 + (i - (lines.length - 1) / 2) * 60));
    coverTex = new THREE.CanvasTexture(c);
    coverTex.colorSpace = THREE.SRGBColorSpace;
    cover.map = coverTex;
    cover.needsUpdate = true;
    flight = { t: 0, b, told: false, from: world(b.hall, b.x, b.y, b.z), fromQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -halls[b.hall].angle - (b.side * Math.PI) / 2 + Math.PI / 2, 0)) };
    hero.visible = true;
  }
  function pauseFor(b: BookAt) {
    asleep = true;
    o.onBook(b.id);
  }

  /* ---------------- walking ---------------- */
  const pos = new THREE.Vector3(0, EYE, 6.6);
  let yaw = 0;
  let pitch = -0.1;
  let yawTo = 0;
  let pitchTo = -0.1;
  const vel = new THREE.Vector2();
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };
  let path: THREE.Vector2[] = [];
  let arrive: { look?: THREE.Vector3; then?: () => void } | null = null;
  let bob = 0;

  /** which hall a point is in (−1 = the round hall) and its hall-local x/z */
  function hallAt(x: number, z: number) {
    for (let i = 0; i < 8; i++) {
      const a = halls[i].angle;
      const lx = x * Math.cos(a) + z * Math.sin(a);
      const lz = -x * Math.sin(a) + z * Math.cos(a);
      if (-lz > APO - 0.4 && Math.abs(lx) < HALL_W / 2) return { i, lx, lz };
    }
    return { i: -1, lx: x, lz: z };
  }
  function free(x: number, z: number) {
    const h = hallAt(x, z);
    if (h.i >= 0) {
      const door = -h.lz < APO + 0.6;
      return Math.abs(h.lx) < (door ? 2.05 : HALL_W / 2 - DEPTH - 0.45) && -h.lz < APO + halls[h.i].len - 1.25;
    }
    if (Math.hypot(x, z) < TABLE_R + 0.75) return false;
    for (let i = 0; i < 8; i++) {
      const a = halls[i].angle;
      if (x * Math.sin(a) - z * Math.cos(a) > APO - 0.45) return false;
    }
    return true;
  }
  const hallPoint = (i: number, lx: number, lz: number) => {
    const w = world(i, lx, 0, lz);
    return new THREE.Vector2(w.x, w.z);
  };
  /** way from here to a point, round the table and through the doorways */
  function route(to: THREE.Vector2): THREE.Vector2[] {
    const a = hallAt(pos.x, pos.z).i;
    const b = hallAt(to.x, to.y).i;
    if (a >= 0 && a === b) return [to];
    const out: THREE.Vector2[] = [];
    const RING = 5.6;
    let ang: number;
    if (a >= 0) {
      out.push(hallPoint(a, 0, -(APO + 0.2)), hallPoint(a, 0, -RING));
      ang = halls[a].angle;
    } else ang = Math.atan2(pos.x, -pos.z);
    const toAng = b >= 0 ? halls[b].angle : Math.atan2(to.x, -to.y);
    let d = toAng - ang;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const r0 = a >= 0 ? RING : Math.hypot(pos.x, pos.z);
    const steps = Math.floor(Math.abs(d) / 0.35);
    for (let k = 1; k <= steps; k++) {
      const t = ang + (d * k) / (steps + 1);
      const r = Math.max(TABLE_R + 0.95, r0 + ((RING - r0) * k) / (steps + 1));
      out.push(new THREE.Vector2(Math.sin(t) * r, -Math.cos(t) * r));
    }
    if (b >= 0) out.push(hallPoint(b, 0, -RING), hallPoint(b, 0, -(APO + 0.4)));
    out.push(to);
    return out;
  }
  function walk(to: THREE.Vector2, look?: THREE.Vector3, then?: () => void) {
    if (flight) return;
    if (o.still) {
      pos.set(to.x, EYE, to.y);
      path = [];
      if (look) face(look, true);
      then?.();
      return;
    }
    path = route(to);
    arrive = { look, then };
  }
  function face(p: THREE.Vector3, now = false) {
    const dx = p.x - pos.x;
    const dz = p.z - pos.z;
    const y = Math.atan2(-dx, -dz);
    yawTo = yaw + Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw));
    pitchTo = Math.atan2(p.y - EYE, Math.hypot(dx, dz));
    if (now) [yaw, pitch] = [yawTo, pitchTo];
  }

  /* ---------------- pointer and keys ---------------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let drag: { x: number; y: number; at: number; moved: number; id: number } | null = null;
  let hoverXY: { x: number; y: number } | null = null;
  let hoverBook: BookAt | null = null;

  function pick(cx: number, cy: number) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.far = 30;
    return ray.intersectObjects(clickable, true)[0];
  }
  const bookHit = (h?: THREE.Intersection): BookAt | null => (h?.object.userData.books ? (h.object.userData.books as BookAt[])[Math.floor((h.faceIndex ?? 0) / 12)] ?? null : null);

  const down = (e: PointerEvent) => {
    if (drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, at: performance.now(), moved: 0, id: e.pointerId };
  };
  const move = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (drag.moved > 7) {
        const k = e.pointerType === 'touch' ? 0.0052 : 0.0036;
        yawTo += dx * k;
        pitchTo = Math.max(-0.95, Math.min(0.95, pitchTo + dy * k));
        if (arrive) arrive.look = undefined;
      }
    } else if (e.pointerType === 'mouse') hoverXY = { x: e.clientX, y: e.clientY };
  };
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = drag.moved <= 7 && performance.now() - drag.at < 500;
    drag = null;
    if (!tap || flight || asleep) return;
    const h = pick(e.clientX, e.clientY);
    if (!h) return;
    const b = bookHit(h);
    if (b) {
      if (h.distance < 4.2) openBook(b);
      else api.goToBook(b.id, true);
    } else if (h.object.userData.map) api.goToDistrict(mapOwner[h.faceIndex ?? 0]);
    else if (h.object.userData.division) api.goToDivision(h.object.userData.division);
    else if (h.object.userData.tiger) {
      purr = 2.2;
      o.onTiger();
    } else if (h.object.userData.floor && free(h.point.x, h.point.z)) walk(new THREE.Vector2(h.point.x, h.point.z));
  };
  const leave = () => {
    hoverXY = null;
    o.onHover(null, 0, 0);
  };
  const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
  const kd = (e: KeyboardEvent) => {
    if (asleep || typing() || !MOVE_KEYS.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    keys.add(e.code);
  };
  const ku = (e: KeyboardEvent) => keys.delete(e.code);
  const blur = () => keys.clear();
  const lost = (e: Event) => {
    e.preventDefault();
    o.onLost();
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('webglcontextlost', lost);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  window.addEventListener('blur', blur);

  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // a tall phone screen needs a wider lens to see both shelves
    camera.fov = w < h ? 78 : 64;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const ro = new ResizeObserver(resize);

  /* ---------------- frame loop ---------------- */
  let asleep = false;
  let dirty = true;
  let dead = false;
  let last = performance.now();
  let time = 0;
  let where = '';
  let purr = 0;
  let slow = 0;
  let frames = 0;
  let hoverTick = 0;
  const fwd = new THREE.Vector3();
  const v3 = new THREE.Vector3();
  const q1 = new THREE.Quaternion();
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  function tick(now: number) {
    if (dead) return;
    requestAnimationFrame(tick);
    const raw = (now - last) / 1000;
    last = now;
    if (document.hidden) return;
    if (asleep && !dirty) return;
    dirty = false;
    const dt = Math.min(0.05, raw);
    time += dt;

    // fewer pixels when the device can't keep up
    if (raw < 0.5 && !asleep) {
      slow += raw;
      if (++frames === 45) {
        if (slow / 45 > 0.03 && ratio > 0.75) {
          ratio = Math.max(0.75, ratio * 0.8);
          renderer.setPixelRatio(ratio);
          resize();
        }
        slow = frames = 0;
      }
    }

    // where to
    let mx = stick.x + (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    let mz = -stick.y + (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    if (keys.has('ArrowLeft')) yawTo += dt * 1.9;
    if (keys.has('ArrowRight')) yawTo -= dt * 1.9;
    const l = Math.hypot(mx, mz);
    if (l > 1) [mx, mz] = [mx / l, mz / l];
    if (l > 0.05 && !flight) {
      path = [];
      arrive = null;
    }
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 7 : 4;
    if (path.length) {
      const t = path[0];
      const dx = t.x - pos.x;
      const dz = t.y - pos.z;
      const d = Math.hypot(dx, dz);
      const rest = path.reduce((s, p, i) => s + (i ? p.distanceTo(path[i - 1]) : d), 0);
      const sp = Math.min(9, 1.6 + rest * 2.1);
      if (d < Math.max(0.12, sp * dt)) {
        pos.x = t.x;
        pos.z = t.y;
        path.shift();
        if (!path.length) {
          const a = arrive;
          arrive = null;
          if (a?.look) face(a.look);
          a?.then?.();
        }
      } else {
        pos.x += (dx / d) * sp * dt;
        pos.z += (dz / d) * sp * dt;
        if (path.length > 1 && !drag) {
          const ahead = path[Math.min(1, path.length - 1)];
          face(v3.set(ahead.x, EYE, ahead.y));
        } else if (arrive?.look && rest < 3) face(arrive.look);
      }
      bob += sp * dt;
      vel.set(0, 0);
    } else {
      vel.x += (mx * speed - vel.x) * Math.min(1, dt * 9);
      vel.y += (mz * speed - vel.y) * Math.min(1, dt * 9);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const dx = (vel.x * c + vel.y * s) * dt;
      const dz = (-vel.x * s + vel.y * c) * dt;
      if (free(pos.x + dx, pos.z + dz)) {
        pos.x += dx;
        pos.z += dz;
      } else if (free(pos.x + dx, pos.z)) pos.x += dx;
      else if (free(pos.x, pos.z + dz)) pos.z += dz;
      bob += Math.hypot(dx, dz);
    }
    const k = Math.min(1, dt * (path.length ? 5 : 14));
    yaw += (yawTo - yaw) * k;
    pitch += (pitchTo - pitch) * k;
    camera.position.set(pos.x, EYE + (o.still ? 0 : Math.sin(bob * 3.6) * 0.022), pos.z);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
    follow.position.set(pos.x, 3, pos.z);

    // where am I
    const h = hallAt(pos.x, pos.z);
    let label = 'মূল কক্ষ · বাংলাদেশের মানচিত্র';
    if (h.i >= 0 && -h.lz > APO + 0.5) {
      const hl = halls[h.i];
      const near = hl.districts.filter((d) => Math.abs(hl.bay[d].z - h.lz) < BAY / 2 + 0.1).map((d) => DISTRICT[d].name);
      label = `${DIVISIONS[h.i].name} বিভাগ${near.length ? ` · ${near.join(', ')}` : ''}`;
    }
    if (label !== where) o.onWhere((where = label));

    // hover
    if (hoverXY && !drag && !flight && ++hoverTick % 4 === 0) {
      const hit = pick(hoverXY.x, hoverXY.y);
      hoverBook = bookHit(hit);
      const d = hit?.object.userData.map ? mapOwner[hit.faceIndex ?? 0] : '';
      if (d !== hoverDistrict) {
        hoverDistrict = d;
        paintMap();
      }
      frame.visible = !!hoverBook;
      if (hoverBook) {
        frame.position.copy(world(hoverBook.hall, hoverBook.x, hoverBook.y, hoverBook.z));
        frame.rotation.y = -halls[hoverBook.hall].angle - (hoverBook.side * Math.PI) / 2;
      }
      o.onHover(hoverBook?.name ?? (d ? `${DISTRICT[d].name} · ${bnNum(PLACES.filter((p) => p.d === d).length)}টি বই` : null), hoverXY.x, hoverXY.y);
      canvas.style.cursor = hoverBook || d || hit?.object.userData.division || hit?.object.userData.tiger ? 'pointer' : 'grab';
    }

    // things that move by themselves
    const turn = Math.atan2(pos.x, pos.z) - easel.rotation.y;
    easel.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (o.still ? 1 : Math.min(1, dt * 3));
    if (!o.still) {
      easel.position.y = 2.46 + Math.sin(time * 0.9) * 0.03;
      dust.rotation.y = time * 0.012;
      dust.position.y = Math.sin(time * 0.2) * 0.3;
    }
    const lap = o.still ? 0.9 : time * 0.11 + Math.sin(time * 0.23) * 0.5;
    const pace = o.still ? 0 : 0.11 + Math.cos(time * 0.23) * 0.115;
    purr = Math.max(0, purr - dt);
    tiger.position.set(Math.sin(lap) * 4.2, purr ? Math.abs(Math.sin(purr * 9)) * 0.12 : 0, Math.cos(lap) * 4.2);
    tiger.rotation.y = purr ? Math.atan2(pos.x - tiger.position.x, pos.z - tiger.position.z) : lap + Math.PI / 2;
    legs.forEach((g, i) => (g.rotation.x = Math.sin(time * 9 + (i % 3 ? Math.PI : 0)) * Math.min(0.55, pace * 3.2)));
    tail.rotation.z = Math.sin(time * 2.2) * 0.4;

    // the book flies to the reader and opens
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 1.05);
      const t = ease(Math.min(1, flight.t / 0.72));
      camera.getWorldDirection(fwd);
      v3.copy(camera.position).addScaledVector(fwd, camera.aspect < 1 ? 1.75 : 1.35);
      hero.position.lerpVectors(flight.from, v3, t);
      hero.position.y += Math.sin(t * Math.PI) * 0.12;
      hero.quaternion.copy(flight.fromQ).slerp(q1.copy(camera.quaternion), t);
      const open = Math.max(0, (flight.t - 0.6) / 0.4);
      hinge.rotation.y = -ease(open) * 2.5;
      if (flight.t >= 1 && !flight.told) {
        flight.told = true;
        renderer.render(scene, camera);
        return pauseFor(flight.b);
      }
    }
    renderer.render(scene, camera);
  }

  const api: Library = {
    goToBook(id, open = false) {
      const b = bookOf[id];
      if (!b) return;
      const at = hallPoint(b.hall, b.side * 0.35, b.z);
      walk(at, world(b.hall, b.x, b.y, b.z), open ? () => setTimeout(() => !dead && openBook(b), o.still ? 0 : 260) : undefined);
    },
    goToDistrict(id) {
      const hi = halls.findIndex((x) => x.bay[id]);
      const b = halls[hi].bay[id];
      walk(hallPoint(hi, -b.side * 0.9, b.z), world(hi, b.side * 2.6, 1.9, b.z));
    },
    goToDivision(id) {
      const hi = halls.findIndex((x) => x.id === id);
      walk(hallPoint(hi, 0, -(APO + 0.7)), world(hi, 0, 2, -(APO + halls[hi].len)));
    },
    goHome() {
      walk(new THREE.Vector2(0, 6.6), new THREE.Vector3(0, 1.1, 0));
    },
    setMonth(m) {
      month = m;
      paintMap();
      paintRibbons();
      dirty = true;
    },
    setMove(x, y) {
      stick.x = x;
      stick.y = y;
    },
    closeBook() {
      flight = null;
      hero.visible = false;
      hinge.rotation.y = 0;
      asleep = false;
      last = performance.now();
    },
    dispose() {
      dead = true;
      ro.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('webglcontextlost', lost);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
      coverTex?.dispose();
      trash.forEach((x) => x.dispose());
      renderer.dispose();
    },
  };

  paintMap();
  paintRibbons();
  resize();
  ro.observe(canvas);
  renderer.compile(scene, camera);
  requestAnimationFrame(tick);
  return api;
}
