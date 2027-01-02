import { scrollWait } from '@/lib/calm';
/**
 * ৬৪ জেলার আবহাওয়ার ৩ডি দৃশ্য, খাঁটি WebGL-এ।
 *  - ব্লকের উচ্চতা আর ওপরের রং = বাছা স্তরের মান (সমতল মানচিত্রের রঙের সঙ্গে হুবহু এক)
 *  - মেঘ, বৃষ্টি, কুয়াশা আর বিদ্যুৎ ওই জেলার ওই সময়ের পূর্বাভাস থেকে
 *  - পর্দায় না থাকলে বা কিছু না নড়লে আঁকা বন্ধ, যাতে ব্যাটারি না খায়
 */
import { blocks, hit, triangulate } from '@/lib/weather/mesh';

export interface Frame {
  /** প্রতি জেলা: উচ্চতা ০–১, রং ০–১ */
  h: number[];
  rgb: [number, number, number][];
  /** মিমি, WMO কোড; তথ্য না থাকলে code = -1 */
  rain: number[];
  code: number[];
  day: boolean;
  sel: number;
  warned: number[];
}
export interface Scene {
  set(f: Frame): void;
  turn(dx: number, dy: number): void;
  zoom(k: number): void;
  home(): void;
  pick(x: number, y: number): number;
  /** পর্দার কোথায়: [x, y] CSS পিক্সেল */
  spot(i: number): [number, number];
  show(on: boolean): void;
  stop(): void;
}

type M = Float32Array;
const mul = (a: M, b: M): M => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const x3 = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: number[]) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const rnd = (a: number, b: number) => {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const LOW = 0.035;
const TALL = 0.36;
const SKY = 0.56;
const HOME = { yaw: -0.3, pitch: 0.9, dist: 2.95 };

const VS_LAND = `attribute vec4 a;attribute vec2 n;uniform mat4 m;uniform vec4 d[64];varying vec3 c;varying float w;varying float y;
void main(){vec4 v=d[int(a.w+.5)];y=a.y;w=.62+.24*max(0.,dot(n,normalize(vec2(-.5,.8))));c=v.rgb;gl_Position=m*vec4(a.x,a.y*v.a,a.z,1.);}`;
// ওপরের তল আলো-ছায়া ছাড়া, যাতে রং তালিকার রঙের সঙ্গে ঠিক মেলে
const FS_LAND = `precision mediump float;varying vec3 c;varying float w;varying float y;uniform float side;void main(){gl_FragColor=vec4(side>.5?c*w*(.55+.45*y):c,1.);}`;
const VS_LINE = `attribute vec4 a;uniform mat4 m;uniform vec4 d[64];void main(){gl_Position=m*vec4(a.x,d[int(a.w+.5)].a+a.y,a.z,1.);}`;
const FS_FLAT = `precision mediump float;uniform vec4 k;void main(){gl_FragColor=k;}`;
// মেঘ আর কুয়াশা: নরম গোল দাগ
const VS_PUFF = `attribute vec4 a;attribute vec4 b;uniform mat4 m;uniform float t;uniform float px;varying vec4 c;
void main(){vec4 p=m*vec4(a.x+sin(t*.25+a.z*9.)*.012,a.y,a.z,1.);gl_Position=p;gl_PointSize=a.w*px/p.w;c=b;}`;
const FS_PUFF = `precision mediump float;varying vec4 c;void main(){vec2 v=(gl_PointCoord-.5)*vec2(2.,2.9);float q=smoothstep(1.,.05,length(v))*c.a;vec3 k=c.rgb*(1.1-.38*gl_PointCoord.y);gl_FragColor=vec4(min(k,1.)*q,q);}`;
const VS_RAIN = `attribute vec4 a;uniform mat4 m;uniform float t;uniform float top;varying float c;
void main(){float f=fract(a.w+t*1.15);float y=mix(top,.0,f)+a.y;c=a.y>0.?0.:1.;gl_Position=m*vec4(a.x,y,a.z,1.);}`;
const FS_RAIN = `precision mediump float;varying float c;uniform vec4 k;void main(){float q=k.a*(.25+.75*c);gl_FragColor=vec4(k.rgb*q,q);}`;

export function createScene(cv: HTMLCanvasElement, ds: { id: string; rings: number[][] }[], still: boolean, onDraw: () => void, onLost: () => void): Scene | null {
  const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl || ds.length > 64 || gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < 76) return null;
  const prog = (vs: string, fs: string) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as [number, string][]) {
      const o = gl.createShader(t)!;
      gl.shaderSource(o, s);
      gl.compileShader(o);
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const land = prog(VS_LAND, FS_LAND);
  const line = prog(VS_LINE, FS_FLAT);
  const puff = prog(VS_PUFF, FS_PUFF);
  const rainP = prog(VS_RAIN, FS_RAIN);
  if (!land || !line || !puff || !rainP) return null;
  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);

  const bs = blocks(ds);
  const top: number[] = [];
  const wall: number[] = [];
  const edge: number[] = [];
  bs.forEach((b, i) =>
    b.rings.forEach((r) => {
      for (const k of triangulate(r)) top.push(r[k][0], 1, r[k][1], i, 0, 0);
      r.forEach((p, j) => {
        const q = r[(j + 1) % r.length];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
        for (const [s, y] of [[p, 0], [q, 0], [q, 1], [p, 0], [q, 1], [p, 1]] as [number[], number][]) wall.push(s[0], y, s[1], i, n[0], n[1]);
        edge.push(p[0], 0.002, p[1], i, q[0], 0.002, q[1], i);
      });
    })
  );
  const buf = (d: number[]) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
    return { b, n: d.length };
  };
  type Buf = ReturnType<typeof buf>;
  const refill = (o: Buf, d: number[]) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.DYNAMIC_DRAW);
    o.n = d.length;
  };
  const B = { top: buf(top), wall: buf(wall), edge: buf(edge), sel: buf([]), warn: buf([]), puff: buf([]), rain: buf([]) };

  /** মোটা রেখা: WebGL-এর রেখা সব ফোনে এক পিক্সেল, তাই চ্যাপটা ফিতা */
  const ribbon = (ids: number[], w: number, y: number, dash: boolean) => {
    const o: number[] = [];
    for (const i of ids)
      for (const r of bs[i]?.rings ?? []) {
        let run = 0;
        r.forEach((p, j) => {
          const q = r[(j + 1) % r.length];
          const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          run += l;
          if (dash && Math.floor(run / 0.03) % 2) return;
          const nx = ((q[1] - p[1]) / l) * w;
          const nz = (-(q[0] - p[0]) / l) * w;
          for (const [s, k] of [[p, 1], [q, 1], [q, -1], [p, 1], [q, -1], [p, -1]] as [number[], number][]) o.push(s[0] + nx * k, y, s[1] + nz * k, i);
        });
      }
    return o;
  };

  const cam = { ...HOME };
  const now = new Float32Array(256);
  const goal = new Float32Array(256);
  let first = true;
  let bolts: number[] = [];
  let night = false;
  let moving = false;
  let vp: M = new Float32Array(16);
  let eye = [0, 0, 0];
  let right = [1, 0, 0];
  let up = [0, 1, 0];
  let fwd = [0, 0, -1];
  let raf = 0;
  let on = true;
  let dead = false;
  let last = 0;
  let t = 0;
  let W = 1;
  let H = 1;
  const F = 1 / Math.tan(0.36);

  function aim() {
    const c = Math.cos(cam.pitch);
    // সরু পর্দায় দেশটা যেন দুপাশে না কাটে
    const d = cam.dist * Math.max(1, 0.94 / (W / H));
    eye = [Math.sin(cam.yaw) * c * d, Math.sin(cam.pitch) * d, Math.cos(cam.yaw) * c * d];
    const at = [0.02, 0.05, -0.04];
    fwd = norm(sub(at, eye));
    right = norm(x3(fwd, [0, 1, 0]));
    up = x3(right, fwd);
    const view = new Float32Array([right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0, -dot(right, eye), -dot(up, eye), dot(fwd, eye), 1]);
    const [n, f] = [0.1, 20];
    vp = mul(new Float32Array([(F * H) / W, 0, 0, 0, 0, F, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]), view);
  }
  function size() {
    const r = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, cv.clientWidth);
    H = Math.max(1, cv.clientHeight);
    const [w, h] = [Math.round(W * r), Math.round(H * r)];
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    gl!.viewport(0, 0, w, h);
  }
  const attr = (p: WebGLProgram, o: Buf, parts: [string, number][]) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
    const step = parts.reduce((s, x) => s + x[1], 0);
    let off = 0;
    for (const [n, k] of parts) {
      const l = gl.getAttribLocation(p, n);
      if (l >= 0) {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, k, gl.FLOAT, false, step * 4, off * 4);
      }
      off += k;
    }
    return o.n / step;
  };

  function draw(ts: number) {
    raf = 0;
    if (dead) return;
    const wait = first ? 0 : scrollWait();
    if (wait > 0) return void setTimeout(ask, wait + 20);
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    t += dt;
    let easing = false;
    const k = first || still ? 1 : 1 - Math.exp(-dt * 6);
    for (let i = 0; i < 256; i++) {
      const d = goal[i] - now[i];
      if (Math.abs(d) > 0.0008) easing = true;
      now[i] += d * k;
    }
    first = false;
    size();
    aim();
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.disable(gl!.BLEND);
    gl!.useProgram(land);
    gl!.uniformMatrix4fv(U(land!, 'm'), false, vp);
    gl!.uniform4fv(U(land!, 'd'), now);
    for (const [o, side] of [[B.wall, 1], [B.top, 0]] as [Buf, number][]) {
      gl!.uniform1f(U(land!, 'side'), side);
      gl!.drawArrays(gl!.TRIANGLES, 0, attr(land!, o, [['a', 4], ['n', 2]]));
    }
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.useProgram(line);
    gl!.uniformMatrix4fv(U(line!, 'm'), false, vp);
    gl!.uniform4fv(U(line!, 'd'), now);
    gl!.uniform4f(U(line!, 'k'), 0.02, 0.04, 0.1, 0.42);
    gl!.drawArrays(gl!.LINES, 0, attr(line!, B.edge, [['a', 4]]));
    gl!.uniform4f(U(line!, 'k'), 0.94, 0.2, 0.2, 1);
    if (B.warn.n) gl!.drawArrays(gl!.TRIANGLES, 0, attr(line!, B.warn, [['a', 4]]));
    gl!.uniform4f(U(line!, 'k'), 1, 1, 1, 1);
    if (B.sel.n) gl!.drawArrays(gl!.TRIANGLES, 0, attr(line!, B.sel, [['a', 4]]));
    gl!.depthMask(false);
    if (B.rain.n) {
      gl!.useProgram(rainP);
      gl!.uniformMatrix4fv(U(rainP!, 'm'), false, vp);
      gl!.uniform1f(U(rainP!, 't'), t);
      gl!.uniform1f(U(rainP!, 'top'), SKY - 0.02);
      gl!.uniform4f(U(rainP!, 'k'), 0.78, 0.88, 1, 0.8);
      gl!.drawArrays(gl!.LINES, 0, attr(rainP!, B.rain, [['a', 4]]));
    }
    if (B.puff.n) {
      gl!.useProgram(puff);
      gl!.uniformMatrix4fv(U(puff!, 'm'), false, vp);
      gl!.uniform1f(U(puff!, 't'), t);
      gl!.uniform1f(U(puff!, 'px'), (F * cv.height) / 2);
      gl!.drawArrays(gl!.POINTS, 0, attr(puff!, B.puff, [['a', 4], ['b', 4]]));
    }
    gl!.depthMask(true);
    onDraw();
    if (on && ((moving && !still) || (easing && !still))) ask();
  }
  const ask = () => {
    if (!raf && !dead && on) raf = requestAnimationFrame(draw);
  };
  const ro = new ResizeObserver(ask);
  ro.observe(cv);
  const lost = (e: Event) => {
    e.preventDefault();
    dead = true;
    onLost();
  };
  cv.addEventListener('webglcontextlost', lost);

  // বিদ্যুৎ চমক: বজ্রঝড়ের জেলার মেঘ অল্প সময় সাদা হয়; আলোয় অস্বস্তি না হয় তাই ধীরে ও কম
  let puffs: number[] = [];
  let glow: number[] = [];
  const spark = setInterval(() => {
    if (!on || still || dead || !bolts.length || document.visibilityState !== 'visible') return;
    const i = bolts[Math.floor(Math.random() * bolts.length)];
    const p = puffs.slice();
    for (let k = 0; k < glow.length; k++) if (glow[k] === i) p.splice(k * 8 + 4, 3, 1, 0.97, 0.75);
    refill(B.puff, p);
    ask();
    setTimeout(() => (dead || (refill(B.puff, puffs), ask())), 180);
  }, 2600);

  return {
    set(f) {
      bs.forEach((_, i) => goal.set([...f.rgb[i], LOW + Math.max(0, Math.min(1, f.h[i] || 0)) * TALL], i * 4));
      night = !f.day;
      puffs = [];
      glow = [];
      bolts = [];
      const rain: number[] = [];
      bs.forEach((b, i) => {
        const [c, r] = [f.code[i], f.rain[i]];
        const wet = r >= 0.2;
        if (c >= 95) bolts.push(i);
        const fog = c === 45 || c === 48;
        const many = c >= 95 || (wet && r >= 4) ? 9 : wet || c >= 51 || c === 3 ? 8 : c === 2 ? 4 : fog ? 7 : 0;
        const dark = c >= 95 ? 0.5 : wet && r >= 4 ? 0.66 : wet ? 0.82 : 1;
        const dim = night ? 0.74 : 1;
        for (let k = 0; k < many; k++) {
          const an = rnd(i, k) * 6.283;
          const rr = b.size * (0.15 + 0.6 * rnd(k, i + 9));
          const y = fog ? LOW + Math.max(0, f.h[i] || 0) * TALL + 0.05 : SKY + 0.05 * rnd(i + 3, k);
          puffs.push(b.mid[0] + Math.cos(an) * rr, y, b.mid[1] + Math.sin(an) * rr, b.size * (fog ? 2.1 : 1.35 + 0.6 * rnd(k, i + 31)) + 0.05, dark * 0.9 * dim, dark * 0.97 * dim, Math.min(1, dark * 1.14) * dim, fog ? 0.26 : c === 2 ? 0.3 : 0.32);
          glow.push(i);
        }
        if (wet) {
          const n = Math.min(26, 5 + Math.round(r * 1.6));
          for (let k = 0; k < n; k++) {
            const an = rnd(i + 1, k + 50) * 6.283;
            const rr = b.size * 0.85 * Math.sqrt(rnd(k + 7, i));
            const [x, z, s] = [b.mid[0] + Math.cos(an) * rr, b.mid[1] + Math.sin(an) * rr, rnd(k, i + 77)];
            rain.push(x, 0, z, s, x, 0.045, z, s);
          }
        }
      });
      refill(B.puff, puffs);
      refill(B.rain, rain);
      refill(B.warn, ribbon(f.warned, 0.008, 0.004, true));
      refill(B.sel, f.sel >= 0 ? ribbon([f.sel], 0.008, 0.008, false) : []);
      moving = rain.length > 0 || puffs.length > 0;
      ask();
    },
    turn(dx, dy) {
      cam.yaw -= dx;
      cam.pitch = Math.max(0.35, Math.min(1.45, cam.pitch + dy));
      ask();
    },
    zoom(k) {
      cam.dist = Math.max(1.5, Math.min(4.2, cam.dist * k));
      ask();
    },
    home() {
      Object.assign(cam, HOME);
      ask();
    },
    pick(x, y) {
      const [nx, ny] = [((x / W) * 2 - 1) * (W / H), 1 - (y / H) * 2];
      const dir = norm([0, 1, 2].map((i) => fwd[i] * F + right[i] * nx + up[i] * ny));
      return hit(bs, bs.map((_, i) => now[i * 4 + 3]), eye, dir);
    },
    spot(i) {
      const [x, y, z] = [bs[i].mid[0], now[i * 4 + 3] + 0.02, bs[i].mid[1]];
      const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w / 2 + 0.5) * W, (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w / 2) * H];
    },
    show(v) {
      on = v;
      if (v) ask();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    stop() {
      dead = true;
      cancelAnimationFrame(raf);
      clearInterval(spark);
      ro.disconnect();
      cv.removeEventListener('webglcontextlost', lost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
