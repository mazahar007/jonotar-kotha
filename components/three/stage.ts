/**
 * থ্রিডি দৃশ্যের সাধারণ মঞ্চ (three.js): ক্যামেরা, আলো, ছায়া, চাপ ধরা আর লেবেলের জায়গা।
 * পর্দার বাইরে থাকলে বা কিছু না নড়লে আঁকা বন্ধ থাকে, যাতে ফোনের ব্যাটারি না খায়।
 */
import * as T from 'three';
import { scrollWait } from '@/lib/calm';

export interface View {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  dist: number;
}

export interface StageOptions {
  /** prefers-reduced-motion: কিছুই নিজে থেকে নড়বে না */
  still: boolean;
  dark: boolean;
  onFrame: () => void;
  onLost: () => void;
}

export class Stage {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(32, 1, 0.1, 200);
  readonly still: boolean;
  dark: boolean;
  W = 1;
  H = 1;
  /** চাপ দেওয়া যায় এমন জিনিস; নিজের বা কোনো ঊর্ধ্বতন বস্তুর userData.id-ই তার পরিচয় */
  pickables: T.Object3D[] = [];
  /** প্রতি ফ্রেমে; true ফেরত দিলে নড়াচড়া চলছে */
  tick: ((t: number, dt: number) => boolean) | null = null;
  onSize: (() => void) | null = null;

  private readonly gl: T.WebGLRenderer;
  private readonly sun = new T.DirectionalLight(0xffffff, 2.1);
  private readonly sky = new T.HemisphereLight(0xffffff, 0x8899bb, 1.5);
  private now: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.6, dist: 10 };
  private goal: View = { ...this.now };
  private base: View = { ...this.now };
  private raf = 0;
  private last = 0;
  private time = 0;
  private on = true;
  private dead = false;
  private readonly ro: ResizeObserver;
  private readonly ray = new T.Raycaster();
  private readonly v = new T.Vector3();
  private readonly lost: (e: Event) => void;

  constructor(
    private readonly cv: HTMLCanvasElement,
    private readonly o: StageOptions
  ) {
    this.still = o.still;
    this.dark = o.dark;
    this.gl = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'low-power' });
    this.gl.setPixelRatio(Math.min(matchMedia('(pointer: coarse)').matches ? 1.5 : 2, window.devicePixelRatio || 1));
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = T.PCFSoftShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target, this.sky);
    this.setDark(o.dark);
    this.lost = (e) => {
      e.preventDefault();
      this.dead = true;
      o.onLost();
    };
    cv.addEventListener('webglcontextlost', this.lost);
    this.size();
    this.ro = new ResizeObserver(() => {
      if (this.size()) this.onSize?.();
      this.draw();
    });
    this.ro.observe(cv);
  }

  setDark(d: boolean) {
    this.dark = d;
    this.sky.color.set(d ? 0xc7d6ff : 0xffffff);
    this.sky.groundColor.set(d ? 0x46527f : 0xb9c4de);
    this.sky.intensity = d ? 2 : 1.75;
    this.sun.color.set(d ? 0xe6e9ff : 0xfff3df);
    this.sun.intensity = d ? 2.5 : 2.2;
  }

  /** আলোর ছায়া যতটা জায়গা জুড়ে পড়বে */
  light(radius: number) {
    this.sun.position.set(-radius * 0.7, radius * 1.5, radius * 0.9);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -radius;
    c.right = c.top = radius;
    c.near = 0.1;
    c.far = radius * 4;
    c.updateProjectionMatrix();
  }
  shadows() {
    this.gl.shadowMap.needsUpdate = true;
  }

  private size(): boolean {
    const w = Math.max(1, this.cv.clientWidth);
    const h = Math.max(1, this.cv.clientHeight);
    if (w === this.W && h === this.H) return false;
    this.W = w;
    this.H = h;
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    return true;
  }
  get aspect() {
    return this.W / this.H;
  }

  /** শুরুর ভিউ: ⟲ বোতামে এখানেই ফেরে */
  home(v: View, jump = false) {
    this.base = { ...v };
    this.goal = { ...v };
    if (jump || this.still) this.now = { ...v };
    this.draw();
  }
  /** কোনো কিছুর কাছে যাওয়া; ঘোরানো কোণ যেমন ছিল তেমনই থাকে */
  look(v: Partial<View>) {
    Object.assign(this.goal, v);
    if (this.still) this.now = { ...this.goal };
    this.draw();
  }
  reset() {
    this.look(this.base);
  }
  turn(dx: number, dy: number) {
    this.goal.yaw -= dx;
    this.goal.pitch = Math.max(0.18, Math.min(1.4, this.goal.pitch + dy));
    // আঙুলের সঙ্গে সঙ্গেই ঘোরে
    this.now.yaw = this.goal.yaw;
    this.now.pitch = this.goal.pitch;
    this.draw();
  }
  zoom(k: number) {
    this.goal.dist = Math.max(this.base.dist * 0.3, Math.min(this.base.dist * 1.5, this.goal.dist * k));
    if (this.still) this.now.dist = this.goal.dist;
    this.draw();
  }

  draw() {
    if (!this.raf && !this.dead && this.on) this.raf = requestAnimationFrame(this.frame);
  }
  private drawn = 0;
  private nap = 0;
  private idle = false;
  private readonly frame = (ts: number) => {
    this.raf = 0;
    if (this.dead) return;
    // পাতা স্ক্রল হওয়ার সময় ছবিটা স্থির থাকে, থামলে আবার চলে
    const wait = this.drawn > 2 ? scrollWait() : 0;
    if (wait > 0) {
      clearTimeout(this.nap);
      this.nap = window.setTimeout(() => this.draw(), wait + 20);
      return;
    }
    // নিজে নিজে নড়া জিনিসের জন্য সেকেন্ডে ৩০ ছবিই যথেষ্ট
    if (this.idle && ts - this.last < 30) return this.draw();
    this.drawn++;
    const dt = Math.min(0.05, (ts - this.last) / 1000 || 0.016);
    this.last = ts;
    this.time += dt;
    let easing = false;
    const k = 1 - Math.exp(-dt * 5);
    for (const a of ['x', 'y', 'z', 'yaw', 'pitch', 'dist'] as const) {
      const d = this.goal[a] - this.now[a];
      if (Math.abs(d) > 0.002) easing = true;
      this.now[a] += d * k;
    }
    const n = this.now;
    const c = Math.cos(n.pitch) * n.dist;
    this.camera.position.set(n.x + Math.sin(n.yaw) * c, n.y + Math.sin(n.pitch) * n.dist, n.z + Math.cos(n.yaw) * c);
    this.camera.lookAt(n.x, n.y, n.z);
    const moving = this.tick?.(this.time, this.still ? 1 : dt) ?? false;
    this.gl.render(this.scene, this.camera);
    this.o.onFrame();
    this.idle = !easing;
    if (easing || (moving && !this.still)) this.draw();
  };

  pick(x: number, y: number): string | null {
    this.ray.setFromCamera(new T.Vector2((x / this.W) * 2 - 1, 1 - (y / this.H) * 2), this.camera);
    for (const h of this.ray.intersectObjects(this.pickables, true)) {
      let p: T.Object3D | null = h.object;
      while (p) {
        if (p.userData.id != null) return String(p.userData.id);
        p = p.parent;
      }
    }
    return null;
  }
  /** দৃশ্যের বিন্দু পর্দার কোথায় */
  spot(p: T.Vector3): [number, number] | null {
    this.v.copy(p).project(this.camera);
    if (this.v.z > 1) return null;
    return [((this.v.x + 1) / 2) * this.W, ((1 - this.v.y) / 2) * this.H];
  }

  show(on: boolean) {
    this.on = on;
    if (on) this.draw();
    else if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }
  /** গ্রুপের সব আকার আর রং মুছে মেমরি খালি করা */
  clear(g: T.Object3D) {
    g.traverse((x) => {
      const m = x as T.Mesh;
      if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const q of mats) if (!q.userData.shared) q.dispose();
    });
    g.removeFromParent();
  }
  stop() {
    this.dead = true;
    clearTimeout(this.nap);
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.cv.removeEventListener('webglcontextlost', this.lost);
    this.clear(this.scene);
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

/** একেকটা দৃশ্য যা যা জানে */
export interface SceneApi<D> {
  set(data: D): void;
  /** লেবেল বসানোর জায়গা; null মানে এখন দেখানোর দরকার নেই */
  anchor(id: string): T.Vector3 | null;
}
export type SceneMaker<D> = (stage: Stage) => SceneApi<D>;
