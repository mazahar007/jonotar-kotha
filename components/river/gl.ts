/**
 * A very small WebGL drawing engine made for one job: the land and river behind the home page.
 *
 * The ground is the page itself: one pixel of page is one pixel of land, so the scenes stay glued
 * to the text while the page scrolls. Only height is seen in perspective: roofs and trees lean away
 * from the middle of the screen, which is what makes the page look deep as you move over it.
 * No library: this file, build.ts and stops.ts are all the 3D code the home page loads.
 */
import { STRIDE, type Mesh } from './build';
import { makeStop, PARTS, type Stop } from './stops';
import { riverAt, type Layout } from './path';

const VS = `attribute vec3 p;attribute vec4 n;attribute vec4 c;
uniform vec4 V;uniform vec2 C;uniform vec4 O;uniform vec4 M;uniform float G,N,D,R;varying vec4 K;
void main(){
 float k=clamp((G*1.75-n.w)/.75,0.,1.);float q=k-1.;float g=k<=0.?0.:1.+2.2*q*q*q+1.2*q*q;
 vec3 v=p;vec3 m=n.xyz;
 float r=cos(R),t=sin(R);v.xy=vec2(v.x*r-v.y*t,v.x*t+v.y*r);
 float a=cos(M.w),b=sin(M.w);v=vec3(v.x*a+v.z*b,v.y,-v.x*b+v.z*a);m=vec3(m.x*a+m.z*b,m.y,-m.x*b+m.z*a);
 v+=M.xyz;v.y*=g;
 bool under=v.y<-.001;
 if(D>0.){v.x+=v.y*.62;v.z+=v.y*.2;v.y=.012;}
 vec2 s=O.xy+vec2(v.x,v.z*.62)*O.z;float h=v.y*O.z;
 vec2 e=vec2(s.x+h*(s.x-C.x)/V.x*.62,s.y-h*(.84-(s.y-C.y)/V.w*.42));
 float d=(s.y-V.z+h*.45+300.)/(V.y+900.);
 if(D>0.&&under){gl_Position=vec4(2.,2.,2.,1.);return;}
 gl_Position=vec4(e.x/V.x*2.-1.,1.-(e.y-V.z)/V.y*2.,1.-d*2.,1.);
 float l=.6+.4*max(0.,dot(m,vec3(-.42,.72,.55)))+.14*m.y;
 vec3 day=c.rgb*l;vec3 nit=c.rgb*l*vec3(.5,.6,.86);
 vec3 o=mix(day,nit,N);o=mix(o,mix(c.rgb*.92,c.rgb*1.12,N),c.a);
 K=D>0.?vec4(.02,.05,.12,mix(.2,.34,N)):vec4(o,1.);
}`;
const FS = `precision mediump float;varying vec4 K;void main(){gl_FragColor=vec4(K.rgb*K.a,K.a);}`;
const RV = `attribute vec4 p;uniform vec4 V;varying vec2 U;void main(){U=p.zw;gl_Position=vec4(p.x/V.x*2.-1.,1.-(p.y-V.z)/V.y*2.,.999,1.);}`;
const RF = `precision mediump float;varying vec2 U;uniform float T,N;
void main(){float a=abs(U.x);float w=1.-smoothstep(.80,.84,a);
 vec3 s=mix(vec3(.93,.85,.66),vec3(.24,.29,.36),N);
 vec3 q=mix(mix(vec3(.62,.85,.95),vec3(.45,.76,.93),1.-a),mix(vec3(.13,.31,.47),vec3(.10,.25,.44),1.-a),N);
 float y=U.y*.055-T*.55;float x=U.x*3.;
 float r=sin(y+sin(x*1.7+T*.4)*1.3)+sin(y*.53+x*1.9-T*.3);
 q+=smoothstep(1.55,1.85,r)*mix(.17,.12,N);
 q=mix(q,vec3(1.),smoothstep(.74,.80,a)*w*(.45+.2*sin(U.y*.09+T))*mix(1.,.35,N));
 float e=1.-smoothstep(.93,1.,a);gl_FragColor=vec4(mix(s,q,w)*e,e);}`;

type Buf = { b: WebGLBuffer; n: number };
type Placed = { key: string; stop: Stop; buf: Buf; x: number; y: number; k: number; born: number };

export class RiverGL {
  private g: WebGLRenderingContext;
  private solid: WebGLProgram;
  private water: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private w: Record<string, WebGLUniformLocation | null> = {};
  private parts = new Map<string, Buf>();
  private made = new Map<string, { stop: Stop; buf: Buf }>();
  private stops: Placed[] = [];
  private strip: Buf;
  private lay: Layout | null = null;
  night = 1;
  /** drawing is finished growing? */
  growing = false;

  constructor(canvas: HTMLCanvasElement, opts: { keep?: boolean } = {}) {
    const g = canvas.getContext('webgl', { alpha: true, antialias: true, stencil: true, depth: true, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.keep, failIfMajorPerformanceCaveat: false });
    if (!g) throw new Error('no webgl');
    this.g = g;
    this.solid = this.link(VS, FS);
    this.water = this.link(RV, RF);
    for (const k of ['V', 'C', 'O', 'M', 'G', 'N', 'D', 'R']) this.u[k] = g.getUniformLocation(this.solid, k);
    for (const k of ['V', 'T', 'N']) this.w[k] = g.getUniformLocation(this.water, k);
    this.strip = { b: g.createBuffer()!, n: 0 };
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  }
  private link(v: string, f: string) {
    const g = this.g;
    const p = g.createProgram()!;
    for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]] as const) {
      const h = g.createShader(t)!;
      g.shaderSource(h, s);
      g.compileShader(h);
      g.attachShader(p, h);
    }
    ['p', 'n', 'c'].forEach((a, i) => g.bindAttribLocation(p, i, a));
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('shader: ' + g.getProgramInfoLog(p));
    return p;
  }
  private up(m: Mesh): Buf {
    const g = this.g;
    const b = g.createBuffer()!;
    g.bindBuffer(g.ARRAY_BUFFER, b);
    g.bufferData(g.ARRAY_BUFFER, m.data, g.STATIC_DRAW);
    return { b, n: m.count };
  }
  private part(k: string) {
    let p = this.parts.get(k);
    if (!p) this.parts.set(k, (p = this.up(PARTS[k]())));
    return p;
  }

  /** Where everything is on the page now. Scenes are built the first time they come near. */
  layout(l: Layout) {
    this.lay = l;
    const old = new Map(this.stops.map((s) => [s.key, s.born]));
    this.stops = l.stops.map((s) => ({ ...s, born: old.get(s.key) ?? 0, stop: null as unknown as Stop, buf: null as unknown as Buf }));
    const g = this.g;
    const step = 12;
    const v: number[] = [];
    for (let y = -40; y <= l.h + step; y += step) {
      const [x, w] = riverAt(l, y);
      const [x2] = riverAt(l, y + 4);
      // keep the width even where the river turns
      const tilt = Math.min(1.5, Math.hypot(1, (x2 - x) / 4));
      const r = (w / 2) * tilt;
      v.push(x - r, y, -1, y, x + r, y, 1, y);
    }
    g.bindBuffer(g.ARRAY_BUFFER, this.strip.b);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.DYNAMIC_DRAW);
    this.strip.n = v.length / 4;
  }

  private bind(b: Buf) {
    const g = this.g;
    g.bindBuffer(g.ARRAY_BUFFER, b.b);
    g.vertexAttribPointer(0, 3, g.FLOAT, false, STRIDE, 0);
    g.vertexAttribPointer(1, 4, g.BYTE, true, STRIDE, 12);
    g.vertexAttribPointer(2, 4, g.UNSIGNED_BYTE, true, STRIDE, 16);
  }

  /** Draw the part of the page from `top` (css px) into the canvas. `mid` is the middle of the screen. */
  draw(o: { top: number; h: number; mid: number; vh: number; now: number; boat?: { x: number; y: number; yaw: number; k: number }; all?: boolean }) {
    const { g, lay } = this;
    if (!lay) return;
    const t = o.now / 1000;
    const { width: W, height: H } = g.canvas;
    g.viewport(0, 0, W, H);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT);
    g.disable(g.DEPTH_TEST);
    g.disable(g.STENCIL_TEST);
    g.disable(g.CULL_FACE);
    // water: only the rows on screen
    g.useProgram(this.water);
    g.uniform4f(this.w.V, lay.w, o.h, o.top, o.vh);
    g.uniform1f(this.w.T, t % 1000);
    g.uniform1f(this.w.N, this.night);
    g.bindBuffer(g.ARRAY_BUFFER, this.strip.b);
    g.enableVertexAttribArray(0);
    g.disableVertexAttribArray(1);
    g.disableVertexAttribArray(2);
    g.vertexAttribPointer(0, 4, g.FLOAT, false, 16, 0);
    const a = Math.max(0, Math.floor((o.top + 40) / 12) - 1) * 2;
    const n = Math.min(this.strip.n - a, (Math.ceil(o.h / 12) + 4) * 2);
    if (n > 2) g.drawArrays(g.TRIANGLE_STRIP, a, n);

    g.useProgram(this.solid);
    g.enableVertexAttribArray(1);
    g.enableVertexAttribArray(2);
    g.uniform4f(this.u.V, lay.w, o.h, o.top, o.vh);
    g.uniform2f(this.u.C, lay.w / 2, o.mid);
    g.uniform1f(this.u.N, this.night);
    this.growing = false;
    const on = this.stops.filter((s) => s.y + s.k * 4 > o.top && s.y - s.k * 6 < o.top + o.h);
    for (const s of on) {
      if (!s.buf) {
        let m = this.made.get(s.key);
        if (!m) {
          const stop = makeStop(s.key);
          this.made.set(s.key, (m = { stop, buf: this.up(stop.mesh) }));
        }
        s.stop = m.stop;
        s.buf = m.buf;
      }
      if (!s.born && s.y < o.mid + o.vh * 0.42) s.born = o.now;
      if (s.born && o.now - s.born < 1100) this.growing = true;
    }
    const grow = (s: Placed) => (o.all ? 1 : s.born ? Math.min(1, (o.now - s.born) / 1050) : 0);
    const scene = () => {
      for (const s of on) {
        const G = grow(s);
        g.uniform4f(this.u.O, s.x, s.y, s.k, 1);
        g.uniform1f(this.u.G, G);
        g.uniform4f(this.u.M, 0, 0, 0, 0);
        this.bind(s.buf);
        g.drawArrays(g.TRIANGLES, 0, s.buf.n);
        if (G < 0.55) continue;
        g.uniform1f(this.u.G, 1);
        for (const m of s.stop.movers) {
          const p = m.path(t);
          const b = this.part(m.mesh);
          this.bind(b);
          g.uniform4f(this.u.M, p[0], p[1], p[2], p[3]);
          if (m.mesh === 'blades') g.uniform1f(this.u.R, t * 1.3);
          g.drawArrays(g.TRIANGLES, 0, b.n);
          if (m.mesh === 'blades') g.uniform1f(this.u.R, 0);
        }
      }
      if (o.boat) {
        const b = this.part('boat');
        this.bind(b);
        g.uniform4f(this.u.O, o.boat.x, o.boat.y, o.boat.k, 1);
        g.uniform1f(this.u.G, 1);
        g.uniform4f(this.u.M, 0, 0.06 + Math.sin(t * 1.7) * 0.05, 0, o.boat.yaw);
        g.drawArrays(g.TRIANGLES, 0, b.n);
      }
    };
    g.uniform1f(this.u.R, 0);
    // flat ground first, then one even shadow (the stencil keeps overlaps from getting darker), then the things
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LEQUAL);
    g.enable(g.CULL_FACE);
    g.cullFace(g.BACK);
    g.frontFace(g.CCW);
    g.uniform1f(this.u.D, 0);
    scene();
    g.disable(g.CULL_FACE);
    g.enable(g.STENCIL_TEST);
    g.stencilFunc(g.EQUAL, 0, 255);
    g.stencilOp(g.KEEP, g.KEEP, g.INCR);
    g.depthMask(false);
    g.uniform1f(this.u.D, 1);
    scene();
    g.depthMask(true);
  }
  resize(w: number, h: number, dpr: number) {
    const c = this.g.canvas as HTMLCanvasElement;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  /** is a scene on screen that has something moving? */
  lively(top: number, h: number) {
    return this.stops.some((s) => s.y > top - 40 && s.y - s.k * 4 < top + h);
  }
  stop() {
    this.g.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
