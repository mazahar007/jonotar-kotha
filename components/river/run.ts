/** Keeps the land in step with the page: draws while something moves, rests when nothing does, and gets lighter on slow phones. */
import { RiverGL } from './gl';
import { riverAt, type Layout } from './path';

const REST = 14_000;

export function run(root: HTMLElement, canvas: HTMLCanvasElement, cb: { onReady: () => void; onFail: () => void }) {
  const gl = new RiverGL(canvas);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDark = () => document.documentElement.classList.contains('dark');
  gl.night = isDark() ? 1 : 0;
  let lay: Layout | null = null;
  let dpr = Math.min(1.5, devicePixelRatio || 1);
  let vh = innerHeight;
  let vw = innerWidth;
  let H = 0;
  let top = -1e9;
  let raf = 0;
  let last = 0;
  let touched = performance.now();
  let lastScroll = scrollY;
  let dirty = true;
  let seen = true;
  let slow = 0;
  let calm = false;
  let first = true;
  const boat = { y: 0, yaw: 0, dir: 1, set: false };

  function size() {
    H = Math.ceil(vh * 1.5);
    canvas.style.height = H + 'px';
    gl.resize(lay?.w ?? root.clientWidth, H, dpr);
    top = -1e9;
  }
  const wake = () => {
    if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame);
  };
  function frame(now: number) {
    raf = 0;
    if (!lay) return;
    const s = -root.getBoundingClientRect().top;
    const moved = Math.abs(s - lastScroll) > 0.5;
    if (moved) touched = now;
    const mid = s + vh / 2;
    const busy = moved || dirty || gl.growing;
    const alive = !still && !calm && now - touched < REST && gl.lively(s, vh);
    // half the frames are plenty for water and boats while the page stands still
    if (!busy && alive && now - last < 31) return wake();
    const dt = Math.min(100, now - last || 16);
    // boat: sails along with the reader
    let goal = Math.max(150, Math.min(lay.sea + 60, mid));
    // it ties up at the landing place nearest the middle of the screen
    let near = vh * 0.5;
    for (const p of lay.stops) {
      const q = Math.abs(p.y - 10 - mid);
      if (q < near) {
        near = q;
        goal = p.key === 'roads' ? p.y + p.k * 2.6 : p.key === 'sea' ? p.y + 10 : p.y - 10;
      }
    }
    if (!boat.set) Object.assign(boat, { y: goal, set: true });
    const gap = goal - boat.y;
    boat.y += gap * (1 - Math.exp(-dt / 420));
    const sailing = Math.abs(gap) > 2;
    if (Math.abs(gap) > 8) boat.dir = Math.sign(gap);
    const [bx, bw] = riverAt(lay, boat.y);
    const [ax] = riverAt(lay, boat.y + 6 * boat.dir);
    const want = Math.atan2((-6 * boat.dir) / 0.62, ax - bx);
    const turn = Math.atan2(Math.sin(want - boat.yaw), Math.cos(want - boat.yaw));
    boat.yaw += turn * (first ? 1 : 1 - Math.exp(-dt / 260));
    if (busy || alive || sailing) {
      const need = s - vh * 0.25;
      if (Math.abs(need - top) > vh * 0.12) {
        top = Math.round(need);
        canvas.style.transform = `translate3d(0,${top}px,0)`;
      }
      const a = performance.now();
      gl.draw({ top, h: H, mid, vh, now: still ? 4000 : now, all: still, boat: { x: bx, y: boat.y, yaw: boat.yaw, k: Math.min(34, Math.max(17, bw / 4)) } });
      const cost = performance.now() - a;
      dirty = false;
      if (first) {
        first = false;
        cb.onReady();
      }
      // a slow phone gets fewer pixels, then no idle movement
      if (now - last < 400 && last) {
        const late = busy ? dt > 30 || cost > 12 : cost > 14;
        slow = Math.max(0, slow + (late ? 1 : -0.5));
        if (slow > 14) {
          slow = 0;
          if (dpr > 0.8) {
            dpr = dpr > 1 ? 1 : 0.75;
            size();
            dirty = true;
          } else calm = true;
        }
      }
    }
    lastScroll = s;
    last = now;
    if (busy || alive || sailing) wake();
  }
  const poke = () => {
    touched = performance.now();
    wake();
  };
  const onSize = () => {
    // the address bar sliding away is not a new screen
    if (innerWidth === vw && Math.abs(innerHeight - vh) < 160) return poke();
    vw = innerWidth;
    vh = innerHeight;
    size();
    dirty = true;
    poke();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    cb.onFail();
  };
  const theme = new MutationObserver(() => {
    gl.night = isDark() ? 1 : 0;
    dirty = true;
    wake();
  });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  const io = new IntersectionObserver((e) => {
    seen = e[e.length - 1].isIntersecting;
    wake();
  });
  io.observe(root);
  addEventListener('scroll', poke, { passive: true });
  addEventListener('pointerdown', poke, { passive: true });
  addEventListener('resize', onSize);
  document.addEventListener('visibilitychange', poke);
  canvas.addEventListener('webglcontextlost', onLost);
  size();
  return {
    layout(l: Layout) {
      const w = lay?.w;
      lay = l;
      if (w !== l.w) size();
      gl.layout(l);
      dirty = true;
      wake();
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = -1;
      theme.disconnect();
      io.disconnect();
      removeEventListener('scroll', poke);
      removeEventListener('pointerdown', poke);
      removeEventListener('resize', onSize);
      document.removeEventListener('visibilitychange', poke);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.stop();
    },
  };
}
