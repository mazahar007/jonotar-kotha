import { scrollWait } from '@/lib/calm';
/**
 * আবহাওয়া পাতার ছোট ৩ডি দৃশ্যগুলোর সাধারণ অংশ, খাঁটি WebGL-এ, বাড়তি লাইব্রেরি ছাড়া।
 * মানচিত্রের দৃশ্য (scene.ts) আলাদা, কারণ ওখানে ৬৪ জেলার উচ্চতা GPU-তে বদলায়।
 */
export type V3 = [number, number, number];
export type RGB = V3;
type M = Float32Array;

const F = 1 / Math.tan(0.36);
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: number[], b: number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: number[]): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const hex = (n: number): RGB => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
/** একই জায়গায় প্রতিবার একই "এলোমেলো" মান */
export const rnd = (a: number, b = 0) => {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
export const mul = (a: M, b: M): M => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
/** সরানো, মাপ বদলানো, y ঘিরে ঘোরানো, তারপর হেলানো (z ঘিরে) */
export function model(x = 0, y = 0, z = 0, s: number | V3 = 1, yaw = 0, lean = 0): M {
  const [a, b, c] = typeof s === 'number' ? [s, s, s] : s;
  const [cy, sy, cl, sl] = [Math.cos(yaw), Math.sin(yaw), Math.cos(lean), Math.sin(lean)];
  return new Float32Array([cy * cl * a, sl * a, -sy * cl * a, 0, -cy * sl * b, cl * b, sy * sl * b, 0, sy * c, 0, cy * c, 0, x, y, z, 1]);
}

/** ত্রিভুজ জমা করার খাতা: প্রতি কোণে অবস্থান ৩, তলের দিক ৩, রং ৩ */
export class Shape {
  d: number[] = [];
  tri(a: V3, b: V3, c: V3, k: RGB, n?: V3[]) {
    const f = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    [a, b, c].forEach((p, i) => this.d.push(...p, ...(n?.[i] ?? f), ...k));
    return this;
  }
  quad(a: V3, b: V3, c: V3, e: V3, k: RGB) {
    return this.tri(a, b, c, k).tri(a, c, e, k);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, k: RGB, top: RGB = k) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], k);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], k);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], k);
    return this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
  }
  /** a থেকে b পর্যন্ত নল; দুই মাথার ব্যাসার্ধ আলাদা হতে পারে (০ দিলে চোখা) */
  tube(a: V3, b: V3, ra: number, rb: number, k: RGB, n = 8) {
    const w = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const u = norm(cross(w, Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross(w, u);
    const at = (i: number): V3 => {
      const q = (i / n) * 2 * Math.PI;
      return [0, 1, 2].map((j) => u[j] * Math.cos(q) + v[j] * Math.sin(q)) as V3;
    };
    const on = (c: V3, r: number, d: V3): V3 => [c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r];
    for (let i = 0; i < n; i++) {
      const [p, q] = [at(i), at(i + 1)];
      this.tri(on(a, ra, p), on(a, ra, q), on(b, rb, q), k, [p, q, q]);
      if (rb) this.tri(on(a, ra, p), on(b, rb, q), on(b, rb, p), k, [p, q, p]);
    }
    return this;
  }
  ball(c: V3, r: number | V3, k: RGB, n = 10) {
    const [a, b, e] = typeof r === 'number' ? [r, r, r] : r;
    const at = (i: number, j: number): V3 => {
      const [p, q] = [(i / n) * Math.PI, (j / (n * 2)) * 2 * Math.PI];
      return [Math.sin(p) * Math.cos(q), Math.cos(p), Math.sin(p) * Math.sin(q)];
    };
    const on = (d: V3): V3 => [c[0] + d[0] * a, c[1] + d[1] * b, c[2] + d[2] * e];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n * 2; j++) {
        const [p, q, s, t] = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
        if (i) this.tri(on(p), on(q), on(s), k, [p, q, s]);
        if (i < n - 1) this.tri(on(p), on(s), on(t), k, [p, s, t]);
      }
    return this;
  }
}

const VS = `attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 vp;uniform mat4 m;uniform vec3 eye;varying vec3 vn;varying vec3 vc;varying float d;
void main(){vec4 w=m*vec4(p,1.);vn=mat3(m)*n;vc=c;d=distance(w.xyz,eye);gl_Position=vp*w;}`;
const FS = `precision mediump float;varying vec3 vn;varying vec3 vc;varying float d;uniform vec3 sun;uniform vec3 key;uniform vec3 amb;uniform vec4 fog;uniform vec4 tint;uniform float flat_;
void main(){vec3 k=vc*tint.rgb;float l=max(0.,dot(normalize(vn),sun));vec3 o=mix(k*(amb*(.8+.2*normalize(vn).y)+key*l),k,flat_);o=mix(o,fog.rgb,clamp(1.-exp(-d*fog.a),0.,1.));gl_FragColor=vec4(o*tint.a,tint.a);}`;
const VS_DOT = `attribute vec4 p;attribute vec4 c;uniform mat4 vp;uniform mat4 m;uniform float px;varying vec4 k;void main(){gl_Position=vp*m*vec4(p.xyz,1.);gl_PointSize=clamp(p.w*px/gl_Position.w,1.,120.);k=c;}`;
const FS_DOT = `precision mediump float;varying vec4 k;uniform float soft;void main(){float r=length(gl_PointCoord-.5)*2.;float a=k.a*(1.-smoothstep(soft,1.,r));if(a<.004)discard;gl_FragColor=vec4(k.rgb*a,a);}`;
const VS_LINE = `attribute vec4 p;uniform mat4 vp;uniform mat4 m;varying float a;void main(){a=p.w;gl_Position=vp*m*vec4(p.xyz,1.);}`;
const FS_LINE = `precision mediump float;varying float a;uniform vec4 k;void main(){float q=a*k.a;gl_FragColor=vec4(k.rgb*q,q);}`;
const VS_SKY = `attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,.9999,1.);}`;
const FS_SKY = `precision mediump float;varying vec2 v;uniform vec3 a;uniform vec3 b;uniform float hz;uniform vec4 g;uniform vec3 gc;uniform float asp;
void main(){float h=clamp((v.y-hz)/(1.-hz),0.,1.);vec3 o=mix(b,a,pow(h,.7));float r=length((v-g.xy)*vec2(asp,1.));o+=gc*g.w*exp(-r*g.z);gl_FragColor=vec4(min(o,1.),1.);}`;

export interface Buf {
  b: WebGLBuffer;
  n: number;
}
export interface Light {
  sun: V3;
  key: RGB;
  amb: RGB;
  fog: RGB;
  thick: number;
}
export interface G {
  gl: WebGLRenderingContext;
  W: number;
  H: number;
  still: boolean;
  /** ক্যামেরা: কোথায় তাকিয়ে, কত দূর থেকে; drag করলে yaw/pitch বদলায় */
  cam: { yaw: number; pitch: number; dist: number; at: V3; wide: number };
  light: Light;
  buf(d: number[] | Float32Array, old?: Buf): Buf;
  sky(top: RGB, low: RGB, horizon: number, glow?: { at: [number, number]; rgb: RGB; k: number; tight: number }): void;
  mesh(b: Buf, m?: M, o?: { tint?: RGB; a?: number; flat?: number }): void;
  dots(b: Buf, m?: M, soft?: number): void;
  lines(b: Buf, rgb: RGB, a: number, m?: M): void;
  /** জগতের বিন্দু → পর্দার CSS পিক্সেল; পেছনে থাকলে null */
  spot(p: V3): [number, number] | null;
}
/** এক ছবি আঁকে; নড়াচড়া চলতে থাকলে true */
export type Paint = (g: G, t: number, dt: number) => boolean;
export interface Stage {
  ask(): void;
  turn(dx: number, dy: number): void;
  g: G;
  stop(): void;
}

export function openStage(cv: HTMLCanvasElement, still: boolean, cam: G['cam'], setup: (g: G) => Paint, lost: () => void): Stage | null {
  const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const prog = (vs: string, fs: string) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as [number, string][]) {
      const o = gl.createShader(t)!;
      gl.shaderSource(o, s);
      gl.compileShader(o);
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u: Record<string, WebGLUniformLocation | null> = {};
    const a: Record<string, number> = {};
    return {
      p,
      u: (n: string) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))),
      a: (n: string) => (n in a ? a[n] : (a[n] = gl.getAttribLocation(p, n))),
    };
  };
  type Prog = NonNullable<ReturnType<typeof prog>>;
  const all = [prog(VS, FS), prog(VS_DOT, FS_DOT), prog(VS_LINE, FS_LINE), prog(VS_SKY, FS_SKY)];
  if (all.some((x) => !x)) return null;
  const [lit, dotP, lineP, skyP] = all as Prog[];
  const ONE = model();
  let vp: M = ONE;
  let eye: V3 = [0, 0, 0];

  const use = (p: Prog, b: Buf, parts: [string, number][]) => {
    gl.useProgram(p.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.b);
    const step = parts.reduce((s, x) => s + x[1], 0);
    let off = 0;
    for (const [n, k] of parts) {
      const l = p.a(n);
      if (l >= 0) {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, k, gl.FLOAT, false, step * 4, off * 4);
      }
      off += k;
    }
    return b.n / step;
  };
  const solid = (on: boolean) => {
    if (on) gl.disable(gl.BLEND);
    else {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.depthMask(on);
  };
  const g: G = {
    gl,
    W: 1,
    H: 1,
    still,
    cam,
    light: { sun: norm([0.4, 0.8, 0.5]), key: [0.6, 0.6, 0.55], amb: [0.6, 0.62, 0.68], fog: [1, 1, 1], thick: 0 },
    buf(d, old) {
      const b = old?.b ?? gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, d instanceof Float32Array ? d : new Float32Array(d), old ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      if (!old) return { b, n: d.length };
      old.n = d.length;
      return old;
    },
    sky(top, low, horizon, glow) {
      solid(true);
      gl.depthMask(false);
      const n = use(skyP, quad, [['p', 2]]);
      gl.uniform3fv(skyP.u('a'), top);
      gl.uniform3fv(skyP.u('b'), low);
      gl.uniform1f(skyP.u('hz'), horizon);
      gl.uniform4f(skyP.u('g'), glow?.at[0] ?? 0, glow?.at[1] ?? 0, glow?.tight ?? 1, glow?.k ?? 0);
      gl.uniform3fv(skyP.u('gc'), glow?.rgb ?? [0, 0, 0]);
      gl.uniform1f(skyP.u('asp'), g.W / g.H);
      gl.drawArrays(gl.TRIANGLES, 0, n);
      gl.depthMask(true);
    },
    mesh(b, m = ONE, o = {}) {
      if (!b.n) return;
      solid((o.a ?? 1) >= 1);
      const n = use(lit, b, [['p', 3], ['n', 3], ['c', 3]]);
      const [r, a, l] = o.tint ?? [1, 1, 1];
      gl.uniformMatrix4fv(lit.u('vp'), false, vp);
      gl.uniformMatrix4fv(lit.u('m'), false, m);
      gl.uniform3fv(lit.u('eye'), eye);
      gl.uniform3fv(lit.u('sun'), g.light.sun);
      gl.uniform3fv(lit.u('key'), g.light.key);
      gl.uniform3fv(lit.u('amb'), g.light.amb);
      gl.uniform4f(lit.u('fog'), ...g.light.fog, g.light.thick);
      gl.uniform4f(lit.u('tint'), r, a, l, o.a ?? 1);
      gl.uniform1f(lit.u('flat_'), o.flat ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, n);
    },
    dots(b, m = ONE, soft = 0.2) {
      if (!b.n) return;
      solid(false);
      const n = use(dotP, b, [['p', 4], ['c', 4]]);
      gl.uniformMatrix4fv(dotP.u('vp'), false, vp);
      gl.uniformMatrix4fv(dotP.u('m'), false, m);
      gl.uniform1f(dotP.u('px'), (F * cv.height) / 2);
      gl.uniform1f(dotP.u('soft'), soft);
      gl.drawArrays(gl.POINTS, 0, n);
    },
    lines(b, rgb, a, m = ONE) {
      if (!b.n) return;
      solid(false);
      const n = use(lineP, b, [['p', 4]]);
      gl.uniformMatrix4fv(lineP.u('vp'), false, vp);
      gl.uniformMatrix4fv(lineP.u('m'), false, m);
      gl.uniform4f(lineP.u('k'), ...rgb, a);
      gl.drawArrays(gl.LINES, 0, n);
    },
    spot([x, y, z]) {
      const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (w <= 0) return null;
      return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w / 2 + 0.5) * g.W, (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w / 2) * g.H];
    },
  };
  const quad = g.buf([-1, -1, 3, -1, -1, 3]);

  let raf = 0;
  let dead = false;
  let last = 0;
  let t = 0;
  function aim() {
    const c = Math.cos(cam.pitch);
    // wide = যতটুকু চওড়া জায়গা সব সময় দেখা যেতে হবে; সরু পর্দায় ক্যামেরা পেছায়
    const d = Math.max(cam.dist, (cam.wide * F) / (g.W / g.H));
    eye = [cam.at[0] + Math.sin(cam.yaw) * c * d, cam.at[1] + Math.sin(cam.pitch) * d, cam.at[2] + Math.cos(cam.yaw) * c * d];
    const f = norm([cam.at[0] - eye[0], cam.at[1] - eye[1], cam.at[2] - eye[2]]);
    const r = norm(cross(f, [0, 1, 0]));
    const u = cross(r, f);
    const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
    const [n, e] = [0.1, 60];
    vp = mul(new Float32Array([(F * g.H) / g.W, 0, 0, 0, 0, F, 0, 0, 0, 0, (e + n) / (n - e), -1, 0, 0, (2 * e * n) / (n - e), 0]), view);
  }
  const paint = setup(g);
  function draw(ts: number) {
    raf = 0;
    if (dead) return;
    // ধীর নড়াচড়ার জন্য সেকেন্ডে ৩০ ছবিই যথেষ্ট, ব্যাটারি বাঁচে
    const wait = last ? scrollWait() : 0;
    if (wait > 0) return void setTimeout(ask, wait + 20);
    if (ts - last < 30) return void (raf = requestAnimationFrame(draw));
    const dt = Math.min(0.06, (ts - last) / 1000);
    last = ts;
    t += dt;
    const q = Math.min(matchMedia('(pointer: coarse)').matches ? 1.5 : 2, window.devicePixelRatio || 1);
    g.W = Math.max(1, cv.clientWidth);
    g.H = Math.max(1, cv.clientHeight);
    const [w, h] = [Math.round(g.W * q), Math.round(g.H * q)];
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    gl!.viewport(0, 0, w, h);
    aim();
    gl!.depthMask(true);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    if (paint(g, t, dt)) ask();
  }
  function ask() {
    if (!raf && !dead && document.visibilityState === 'visible') raf = requestAnimationFrame(draw);
  }
  const ro = new ResizeObserver(ask);
  ro.observe(cv);
  document.addEventListener('visibilitychange', ask);
  const gone = (e: Event) => {
    e.preventDefault();
    if (dead) return;
    dead = true;
    lost();
  };
  cv.addEventListener('webglcontextlost', gone);
  ask();
  return {
    g,
    ask,
    turn(dx, dy) {
      cam.yaw -= dx;
      cam.pitch = clamp(cam.pitch + dy, 0.05, 1.3);
      ask();
    },
    stop() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', ask);
      cv.removeEventListener('webglcontextlost', gone);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
