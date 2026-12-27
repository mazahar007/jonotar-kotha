import type { DivisionId } from '@/lib/explore/data';

/**
 * The view through the window at the end of each hall: three see-through layers
 * (sky, far, near) painted in code, hung at different depths so they shift as you walk.
 * All original drawing, no image files.
 */
type Ctx = CanvasRenderingContext2D;
const S = 512;

function canvas(): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  return [c, c.getContext('2d')!];
}
export function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function ridge(g: Ctx, base: number, amp: number, color: string, seed: number, rough = 1) {
  const r = rng(seed);
  const a = r() * 6;
  const b = r() * 6;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, S);
  for (let x = 0; x <= S; x += 4) {
    const t = x / S;
    g.lineTo(x, base - amp * (0.55 + 0.45 * Math.sin(t * 5 * rough + a)) - amp * 0.3 * Math.sin(t * 13 * rough + b) - amp * 0.08 * Math.sin(t * 41 + a));
  }
  g.lineTo(S, S);
  g.fill();
}
function water(g: Ctx, y: number, top: string, bottom: string, glint: string) {
  const f = g.createLinearGradient(0, y, 0, S);
  f.addColorStop(0, top);
  f.addColorStop(1, bottom);
  g.fillStyle = f;
  g.fillRect(0, y, S, S - y);
  const r = rng(77);
  g.fillStyle = glint;
  for (let i = 0; i < 90; i++) {
    const yy = y + r() * (S - y);
    g.globalAlpha = 0.15 + r() * 0.35;
    g.fillRect(r() * S, yy, 8 + ((yy - y) / (S - y)) * 50, 1.6);
  }
  g.globalAlpha = 1;
}
function tree(g: Ctx, x: number, y: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(x - h * 0.03, y - h * 0.5, h * 0.06, h * 0.5);
  for (const [dx, dy, r] of [[0, 0.72, 0.24], [-0.17, 0.58, 0.18], [0.18, 0.56, 0.19], [0.05, 0.9, 0.14]]) {
    g.beginPath();
    g.arc(x + dx * h, y - dy * h, r * h, 0, 7);
    g.fill();
  }
}
function palm(g: Ctx, x: number, y: number, h: number, color: string) {
  g.strokeStyle = color;
  g.lineWidth = h * 0.045;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + h * 0.1, y - h * 0.5, x + h * 0.02, y - h);
  g.stroke();
  g.lineWidth = h * 0.035;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.02 + (i / 6) * 0.96);
    g.beginPath();
    g.moveTo(x + h * 0.02, y - h);
    g.quadraticCurveTo(x + Math.cos(a) * h * 0.28, y - h + Math.sin(a) * h * 0.34, x + Math.cos(a) * h * 0.46, y - h + Math.sin(a) * h * 0.12 + h * 0.12);
    g.stroke();
  }
}
function boat(g: Ctx, x: number, y: number, w: number, color: string, sail?: string) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - w * 0.55, y - w * 0.16);
  g.quadraticCurveTo(x, y + w * 0.2, x + w * 0.6, y - w * 0.2);
  g.quadraticCurveTo(x, y + w * 0.03, x - w * 0.55, y - w * 0.16);
  g.fill();
  g.beginPath();
  g.arc(x, y - w * 0.02, w * 0.17, Math.PI, 0);
  g.fill();
  if (sail) {
    g.fillRect(x + w * 0.05, y - w * 0.75, w * 0.02, w * 0.7);
    g.fillStyle = sail;
    g.beginPath();
    g.moveTo(x + w * 0.06, y - w * 0.74);
    g.quadraticCurveTo(x + w * 0.5, y - w * 0.5, x + w * 0.06, y - w * 0.2);
    g.fill();
  }
}
/** domed roof with a slim tower each side */
function dome(g: Ctx, x: number, y: number, w: number, color: string) {
  g.fillStyle = color;
  g.fillRect(x - w / 2, y - w * 0.45, w, w * 0.45);
  for (const d of [-0.3, 0, 0.3]) {
    const r = d ? 0.13 : 0.19;
    g.beginPath();
    g.arc(x + d * w, y - w * 0.45, r * w, Math.PI, 0);
    g.fill();
    g.fillRect(x + d * w - w * 0.01, y - w * (0.55 + r), w * 0.02, w * 0.14);
  }
  for (const d of [-0.56, 0.56]) {
    g.fillRect(x + d * w - w * 0.035, y - w * 0.85, w * 0.07, w * 0.85);
    g.beginPath();
    g.arc(x + d * w, y - w * 0.85, w * 0.05, Math.PI, 0);
    g.fill();
  }
}

/** [sky top, sky low, sun, far, near, water] for the night library and the day one */
const MOOD: Record<DivisionId, { night: string[]; day: string[] }> = {
  chattogram: { night: ['#1e1b4b', '#f97316', '#fde68a', '#312e81', '#111827', '#7c2d12'], day: ['#38bdf8', '#fef3c7', '#fff7ed', '#0f766e', '#134e4a', '#0891b2'] },
  sylhet: { night: ['#0f2a43', '#5eead4', '#ecfeff', '#115e59', '#052e2b', '#0e7490'], day: ['#7dd3fc', '#ecfccb', '#ffffff', '#4d7c0f', '#166534', '#22d3ee'] },
  khulna: { night: ['#06281f', '#84cc16', '#fef9c3', '#14532d', '#04140d', '#134e4a'], day: ['#a7f3d0', '#fefce8', '#fffbeb', '#15803d', '#14532d', '#0d9488'] },
  barishal: { night: ['#172554', '#22d3ee', '#e0f2fe', '#1e3a8a', '#0b1120', '#155e75'], day: ['#60a5fa', '#e0f2fe', '#ffffff', '#16a34a', '#14532d', '#0284c7'] },
  dhaka: { night: ['#1e1b4b', '#f59e0b', '#fef3c7', '#4c1d95', '#1e1033', '#78350f'], day: ['#93c5fd', '#fed7aa', '#fff7ed', '#c2410c', '#7c2d12', '#0369a1'] },
  rajshahi: { night: ['#3b0764', '#fb7185', '#ffe4e6', '#701a3b', '#1f0a1a', '#881337'], day: ['#7dd3fc', '#fecdd3', '#fff1f2', '#b45309', '#365314', '#0ea5e9'] },
  rangpur: { night: ['#0b1f44', '#93c5fd', '#ffffff', '#1e40af', '#0a1428', '#1d4ed8'], day: ['#3b82f6', '#dbeafe', '#ffffff', '#64748b', '#3f6212', '#38bdf8'] },
  mymensingh: { night: ['#1c1540', '#c4b5fd', '#ede9fe', '#4338ca', '#120d2a', '#3730a3'], day: ['#818cf8', '#ede9fe', '#ffffff', '#0f766e', '#3f6212', '#38bdf8'] },
};

export function paintScene(div: DivisionId, dark: boolean): HTMLCanvasElement[] {
  const [top, low, sun, far, near, sea] = MOOD[div][dark ? 'night' : 'day'];
  const [skyC, sky] = canvas();
  const f = sky.createLinearGradient(0, 0, 0, S * 0.78);
  f.addColorStop(0, top);
  f.addColorStop(1, low);
  sky.fillStyle = f;
  sky.fillRect(0, 0, S, S);
  const sx = div === 'chattogram' || div === 'barishal' ? S * 0.5 : S * 0.68;
  const sy = S * (div === 'chattogram' ? 0.5 : 0.36);
  const halo = sky.createRadialGradient(sx, sy, 8, sx, sy, 170);
  halo.addColorStop(0, sun);
  halo.addColorStop(0.18, sun + 'cc');
  halo.addColorStop(1, sun + '00');
  sky.fillStyle = halo;
  sky.fillRect(0, 0, S, S);
  const r = rng(div.length * 991 + 7);
  sky.fillStyle = '#fff';
  for (let i = 0; i < (dark ? 70 : 0); i++) {
    sky.globalAlpha = r() * 0.8;
    sky.fillRect(r() * S, r() * S * 0.35, 1.8, 1.8);
  }
  for (let i = 0; i < 7; i++) {
    sky.globalAlpha = dark ? 0.08 : 0.4;
    sky.beginPath();
    sky.ellipse(r() * S, S * (0.12 + r() * 0.3), 50 + r() * 70, 6 + r() * 9, 0, 0, 7);
    sky.fill();
  }
  sky.globalAlpha = 1;

  const [midC, mid] = canvas();
  const [nearC, nr] = canvas();
  const Y = S * 0.62;
  switch (div) {
    case 'chattogram':
      water(mid, Y, low, sea, sun);
      ridge(mid, Y + 4, 34, far, 5);
      mid.clearRect(S * 0.36, Y - 60, S * 0.3, 62);
      water(mid, Y, low, sea, sun);
      boat(mid, S * 0.44, Y + 40, 60, near, sun);
      ridge(nr, S * 0.93, 16, near, 11);
      palm(nr, 60, S * 0.92, 230, near);
      palm(nr, 118, S * 0.93, 170, near);
      palm(nr, S - 60, S * 0.93, 200, near);
      break;
    case 'sylhet':
      ridge(mid, Y - 10, 70, far + 'aa', 21, 1.2);
      ridge(mid, Y + 40, 44, far, 22, 1.4);
      for (let k = 0; k < 9; k++) {
        nr.strokeStyle = k % 2 ? near : far;
        nr.lineWidth = 15;
        nr.beginPath();
        for (let x = -10; x <= S + 10; x += 8) nr.lineTo(x, S * 0.76 + k * 15 + Math.sin(x / 85 + k * 0.12) * 20);
        nr.stroke();
      }
      tree(nr, 86, S * 0.79, 150, near);
      tree(nr, S - 70, S * 0.76, 120, near);
      break;
    case 'khulna':
      water(mid, Y + 20, low, sea, sun);
      for (let i = 0; i < 17; i++) tree(mid, i * 33 + r() * 10, Y + 26, 70 + r() * 60, far);
      boat(mid, S * 0.55, Y + 70, 70, near);
      ridge(nr, S * 0.92, 18, near, 31);
      for (let i = 0; i < 60; i++) {
        const x = r() * S;
        nr.fillStyle = near;
        nr.beginPath();
        nr.moveTo(x - 3, S);
        nr.lineTo(x, S * 0.86 - r() * 34);
        nr.lineTo(x + 3, S);
        nr.fill();
      }
      tree(nr, 50, S * 0.92, 250, near);
      tree(nr, S - 40, S * 0.92, 280, near);
      break;
    case 'barishal':
      ridge(mid, Y + 6, 20, far, 41);
      for (const x of [40, 95, 330, 400, 470]) palm(mid, x, Y, 80 + (x % 40), far);
      water(mid, Y, low, sea, sun);
      boat(mid, S * 0.3, Y + 34, 56, near, sun);
      boat(mid, S * 0.66, Y + 66, 84, near, low);
      boat(nr, S * 0.44, S * 0.9, 190, near);
      palm(nr, S - 46, S, 330, near);
      break;
    case 'dhaka':
      for (let i = 0; i < 15; i++) {
        mid.fillStyle = far + '99';
        mid.fillRect(i * 36, Y - 30 - r() * 100, 30, 200);
      }
      dome(mid, S * 0.5, Y + 34, 190, far);
      water(mid, Y + 34, low, sea, sun);
      boat(nr, S * 0.3, S * 0.88, 130, near);
      boat(nr, S * 0.74, S * 0.8, 84, near);
      break;
    case 'rajshahi':
      // terraced brick vihara and mango trees
      for (let i = 0; i < 6; i++) {
        mid.fillStyle = i % 2 ? far : near;
        const w = 360 - i * 58;
        mid.fillRect(S / 2 - w / 2, Y + 20 - i * 24, w, 26);
      }
      ridge(mid, Y + 60, 14, far, 51);
      ridge(nr, S * 0.9, 16, near, 52);
      tree(nr, 70, S * 0.9, 240, near);
      tree(nr, S - 66, S * 0.9, 210, near);
      break;
    case 'rangpur':
      // far snow peaks over flat fields
      mid.fillStyle = far + 'cc';
      mid.beginPath();
      mid.moveTo(0, Y);
      for (const [x, y] of [[0, 0.5], [0.12, 0.4], [0.2, 0.45], [0.34, 0.28], [0.42, 0.34], [0.52, 0.2], [0.63, 0.36], [0.72, 0.3], [0.86, 0.44], [1, 0.4]]) mid.lineTo(x * S, y * S + 40);
      mid.lineTo(S, Y);
      mid.fill();
      mid.fillStyle = '#ffffffd0';
      for (const [x, y, w] of [[0.34, 0.28, 0.05], [0.52, 0.2, 0.07], [0.72, 0.3, 0.045]]) {
        mid.beginPath();
        mid.moveTo(x * S, y * S + 40);
        mid.lineTo((x + w) * S, (y + w * 1.4) * S + 40);
        mid.lineTo((x + w * 0.3) * S, (y + w) * S + 40);
        mid.lineTo((x - w * 0.2) * S, (y + w * 1.5) * S + 40);
        mid.lineTo((x - w) * S, (y + w * 1.2) * S + 40);
        mid.fill();
      }
      ridge(mid, Y + 14, 12, far, 61);
      ridge(nr, S * 0.8, 10, near, 62);
      for (let i = 0; i < 6; i++) tree(nr, 30 + i * 92, S * 0.8, 60 + r() * 40, near);
      break;
    case 'mymensingh':
      ridge(mid, Y - 6, 80, far + '99', 71);
      ridge(mid, Y + 26, 40, far, 72);
      water(mid, Y + 28, low, sea, sun);
      boat(mid, S * 0.6, Y + 70, 70, near);
      ridge(nr, S * 0.92, 24, near, 73);
      tree(nr, 60, S * 0.9, 200, near);
      palm(nr, S - 74, S * 0.92, 220, near);
      break;
  }
  return [skyC, midC, nearC];
}
