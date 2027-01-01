import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DISTRICT, DISTRICTS } from '@/lib/explore/data';
import { ROAD } from '@/lib/explore/plan';

/**
 * The day-trip map in 3D: the chosen district raised in the middle, an arc to every place near it,
 * and rings that mark the same estimated road distance as the numbers in the list.
 * World units are kilometres: x = east, z = south.
 */
export interface DaySpot {
  id: string;
  lat: number;
  lng: number;
  color: string;
}
export interface Mark {
  id: string;
  x: number;
  y: number;
}
export interface DayScene {
  set(home: string, spots: DaySpot[]): void;
  select(id: string | null): void;
  hot(id: string | null): void;
  turn(dx: number, dy: number): void;
  zoom(by: number): void;
  reset(): void;
  /** false while scrolled out of view: nothing is drawn */
  run(on: boolean): void;
  dispose(): void;
}
export interface DayOpts {
  dark: boolean;
  lite: boolean;
  still: boolean;
  /** screen points of the pins (by place id), 'home' and rings ('ring-20' …), whenever they move */
  onMarks(m: Mark[]): void;
  onLost(): void;
}

// km per map unit, from the two towns furthest apart north to south
const [N, S] = [...DISTRICTS].sort((a, b) => b.lat - a.lat).filter((_, i, a) => i === 0 || i === a.length - 1);
const KM = ((N.lat - S.lat) * 111.2) / (S.xy[1] - N.xy[1]);
const COS = Math.cos((23.7 * Math.PI) / 180);
const TOP = 4.6;
const LOW = 1.8;

export function createDayScene(canvas: HTMLCanvasElement, o: DayOpts): DayScene {
  const C = o.dark
    ? { bg: '#0d1a36', land: '#2c3f68', near: '#3d5790', home: '#1fa58f', edge: '#7f9ad0', ring: '#c3d3f7', arc: '#dbe6ff', on: '#fbbf24', bus: '#f97316' }
    : { bg: '#bfdcf7', land: '#f4f7fc', near: '#dfe9fa', home: '#4fc3ae', edge: '#8fa6cf', ring: '#33507e', arc: '#3355b5', on: '#ea580c', bus: '#7c3aed' };
  const gl = new THREE.WebGLRenderer({ canvas, antialias: !o.lite, powerPreference: 'low-power' });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, o.lite ? 1.5 : 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.bg);
  const fog = new THREE.Fog(C.bg, 100, 200);
  scene.fog = fog;
  const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 900);
  scene.add(new THREE.HemisphereLight('#ffffff', o.dark ? '#33456e' : '#b9c8e6', o.dark ? 2.1 : 2.3));
  const sun = new THREE.DirectionalLight('#fff3dc', o.dark ? 1.5 : 1.7);
  sun.position.set(-60, 90, 40);
  scene.add(sun);

  let trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (trash.push(x), x);
  let world = new THREE.Group();
  scene.add(world);

  interface Arc {
    id: string;
    curve: THREE.QuadraticBezierCurve3;
    line: THREE.MeshBasicMaterial;
    pin: THREE.Group;
    at: THREE.Vector3;
  }
  let arcs: Arc[] = [];
  let rings: { id: string; r: number }[] = [];
  let bus = new THREE.Group();
  let size = 1;
  let reach = 40;
  let picked: string | null = null;
  let hotId: string | null = null;

  // where the camera is and where it is going
  const now = { yaw: 0, pitch: 0.66, dist: 120, x: 0, z: 0 };
  const goal = { ...now };

  function clear() {
    scene.remove(world);
    for (const t of trash) t.dispose();
    trash = [];
    world = new THREE.Group();
    scene.add(world);
    arcs = [];
  }

  function set(homeId: string, spots: DaySpot[]) {
    clear();
    const home = DISTRICT[homeId];
    const pos = (s: { lat: number; lng: number }) => new THREE.Vector3((s.lng - home.lng) * 111.2 * COS, 0, (home.lat - s.lat) * 111.2);
    reach = Math.max(16, ...spots.map((s) => pos(s).length()));
    size = reach / 40;

    /* land */
    const land: THREE.BufferGeometry[] = [];
    const line: number[] = [];
    const tint = new THREE.Color();
    for (const d of DISTRICTS) {
      const away = Math.hypot(d.xy[0] - home.xy[0], d.xy[1] - home.xy[1]) * KM;
      if (away > reach * 2 + 90) continue;
      const h = (d.id === homeId ? TOP : LOW) * size;
      tint.set(d.id === homeId ? C.home : away < reach + 35 ? C.near : C.land);
      for (const ring of d.rings) {
        const px = (i: number) => (ring[i] - home.xy[0]) * KM;
        const pz = (i: number) => (ring[i + 1] - home.xy[1]) * KM;
        const sh = new THREE.Shape();
        for (let i = 0; i < ring.length; i += 2) sh[i ? 'lineTo' : 'moveTo'](px(i), -pz(i));
        const e = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
        e.rotateX(-Math.PI / 2);
        e.deleteAttribute('uv');
        const g = e.index ? e.toNonIndexed() : e;
        const n = g.attributes.position.count;
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) tint.toArray(col, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        land.push(g);
        for (let i = 0; i < ring.length; i += 2) {
          const j = (i + 2) % ring.length;
          line.push(px(i), h + 0.02 * size, pz(i), px(j), h + 0.02 * size, pz(j));
        }
      }
    }
    const g = keep(mergeGeometries(land)!);
    land.forEach((x) => x.dispose());
    world.add(new THREE.Mesh(g, keep(new THREE.MeshLambertMaterial({ vertexColors: true }))));
    const lg = keep(new THREE.BufferGeometry());
    lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
    world.add(new THREE.LineSegments(lg, keep(new THREE.LineBasicMaterial({ color: C.edge }))));

    /* rings of equal (estimated) road distance */
    rings = [];
    const step = reach * ROAD > 45 ? 20 : 10;
    const rm = keep(new THREE.MeshBasicMaterial({ color: C.ring, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    for (let km = step; km <= Math.min(80, reach * ROAD + step * 0.6); km += step) {
      const r = km / ROAD;
      const m = new THREE.Mesh(keep(new THREE.RingGeometry(r - 0.2 * size, r + 0.2 * size, 96).rotateX(-Math.PI / 2)), rm);
      m.position.y = (TOP + 0.12) * size;
      world.add(m);
      rings.push({ id: `ring-${km}`, r });
    }

    /* arcs and pins */
    const from = new THREE.Vector3(0, TOP * size, 0);
    const cone = keep(new THREE.ConeGeometry(0.75, 2.4, 14).rotateX(Math.PI).translate(0, 1.2, 0));
    const ball = keep(new THREE.SphereGeometry(1.05, 18, 12).translate(0, 2.9, 0));
    const eye = keep(new THREE.SphereGeometry(0.45, 12, 8).translate(0, 2.9, 0.78));
    const white = keep(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    for (const s of spots) {
      const at = pos(s);
      const far = at.length();
      at.y = TOP * size * 0.9;
      const mid = at.clone().multiplyScalar(0.5);
      mid.y = TOP * size + far * 0.62 + 3 * size;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, at);
      const lineM = keep(new THREE.MeshBasicMaterial({ color: C.arc }));
      world.add(new THREE.Mesh(keep(new THREE.TubeGeometry(curve, 32, 0.27 * size, 6)), lineM));
      const pin = new THREE.Group();
      const pm = keep(new THREE.MeshLambertMaterial({ color: s.color }));
      pin.add(new THREE.Mesh(cone, pm), new THREE.Mesh(ball, pm), new THREE.Mesh(eye, white));
      pin.position.copy(at);
      pin.scale.setScalar(size * 1.3);
      world.add(pin);
      arcs.push({ id: s.id, curve, line: lineM, pin, at });
    }
    // the home town
    const hub = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.8 * size, 2.2 * size, 1 * size, 24)), keep(new THREE.MeshLambertMaterial({ color: C.on })));
    hub.position.y = (TOP + 0.35) * size;
    world.add(hub);

    /* the little bus that drives the chosen arc */
    bus = new THREE.Group();
    const box = (w: number, h: number, d: number, y: number, c: string) => {
      const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), keep(new THREE.MeshLambertMaterial({ color: c })));
      m.position.y = y;
      bus.add(m);
    };
    box(1.5, 1.1, 3.4, 0.9, C.bus);
    box(1.54, 0.5, 2.9, 1.15, '#e8f3ff');
    box(1.4, 0.12, 3.2, 1.5, '#ffffff');
    box(1.7, 0.4, 0.7, 0.35, '#1f2937');
    bus.scale.setScalar(size * 1.15);
    bus.visible = false;
    world.add(bus);

    fog.near = reach * 3.4;
    fog.far = reach * 6.2;
    picked = hotId = null;
    paint();
    reset();
    Object.assign(now, goal);
    now.dist *= o.still ? 1 : 1.5;
    now.yaw -= o.still ? 0 : 0.7;
  }

  function paint() {
    for (const a of arcs) {
      const on = a.id === picked || a.id === hotId;
      a.line.color.set(on ? C.on : C.arc);
      a.pin.scale.setScalar(size * (on ? 1.9 : 1.3));
    }
    bus.visible = !!picked;
    wake();
  }

  const fit = () => reach * (cam.aspect < 1 ? 2.95 / Math.max(0.62, cam.aspect) : 3.15);
  function reset() {
    Object.assign(goal, { yaw: 0, pitch: 0.66, dist: fit(), x: 0, z: 0 });
    wake();
  }

  /* ---------------- drawing only when something moves ---------------- */
  let raf = 0;
  let live = true;
  let last = 0;
  let until = 0;
  let clock = 0;
  const wake = (ms = 1600) => {
    until = Math.max(until, performance.now() + ms);
    if (live && !raf) raf = requestAnimationFrame(tick);
  };
  const v = new THREE.Vector3();
  function tick(t: number) {
    raf = 0;
    if (!live) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    clock += dt;
    const k = o.still ? 1 : 1 - Math.exp(-dt * 5);
    let moving = false;
    for (const key of ['yaw', 'pitch', 'dist', 'x', 'z'] as const) {
      const d = goal[key] - now[key];
      if (Math.abs(d) > 0.0005 * (key === 'dist' ? reach : 1)) moving = true;
      now[key] += d * k;
    }
    cam.position.set(now.x + Math.sin(now.yaw) * Math.cos(now.pitch) * now.dist, Math.sin(now.pitch) * now.dist, now.z + Math.cos(now.yaw) * Math.cos(now.pitch) * now.dist);
    cam.lookAt(now.x, TOP * size, now.z);
    for (const a of arcs) a.pin.rotation.y = now.yaw;
    const a = arcs.find((x) => x.id === picked);
    if (a) {
      const p = o.still ? 0.5 : (clock * 0.28) % 1;
      a.curve.getPoint(p, bus.position);
      a.curve.getTangent(p, v);
      bus.lookAt(bus.position.clone().add(v));
      bus.position.y += 0.1 * size;
    }
    gl.render(scene, cam);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const mark = (id: string, x: number, y: number, z: number): Mark => {
      v.set(x, y, z).project(cam);
      return { id, x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
    };
    o.onMarks([
      ...arcs.map((x) => mark(x.id, x.at.x, x.at.y + (x.id === picked ? 8 : 5.6) * size, x.at.z)),
      mark('home', 0, (TOP + 1) * size, 0),
      // ring numbers sit on the side facing the visitor
      ...rings.map((r) => mark(r.id, Math.sin(now.yaw + 0.42) * r.r, TOP * size, Math.cos(now.yaw + 0.42) * r.r)),
    ]);
    // the bus keeps driving while a place is chosen; everything else stops by itself
    if (moving || t < until || (picked && !o.still)) raf = requestAnimationFrame(tick);
  }

  const size_ = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    gl.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    if (!picked) goal.dist = fit();
    wake();
  };
  const ro = new ResizeObserver(size_);
  ro.observe(canvas);
  const lost = (e: Event) => {
    e.preventDefault();
    o.onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);
  size_();

  return {
    set,
    select(id) {
      picked = id;
      const a = arcs.find((x) => x.id === id);
      if (a) {
        goal.x = a.at.x * 0.5;
        goal.z = a.at.z * 0.5;
        goal.dist = Math.max(fit() * 0.62, a.at.length() * 2.9);
        // look along the way there, by the shorter turn
        const want = Math.atan2(a.at.x, a.at.z) + 0.9;
        goal.yaw = now.yaw + Math.atan2(Math.sin(want - now.yaw), Math.cos(want - now.yaw));
      } else reset();
      paint();
    },
    hot(id) {
      if (id === hotId) return;
      hotId = id;
      paint();
    },
    turn(dx, dy) {
      goal.yaw -= dx;
      goal.pitch = Math.max(0.35, Math.min(1.35, goal.pitch + dy));
      wake();
    },
    zoom(by) {
      goal.dist = Math.max(reach * 0.9, Math.min(fit() * 1.5, goal.dist * by));
      wake();
    },
    reset,
    run(on) {
      live = on;
      if (on) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    dispose() {
      live = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      clear();
      gl.dispose();
      gl.forceContextLoss();
    },
  };
}
