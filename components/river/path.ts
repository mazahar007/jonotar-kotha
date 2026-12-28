/** The course of the river down the page. Used by the 3D drawing and by the plain picture alike. */
export interface Layout {
  w: number;
  h: number;
  /** half-way points the river passes: [y, x] in page pixels, top to bottom */
  via: [number, number][];
  width: number;
  /** from here the river opens into the sea */
  sea: number;
  stops: { key: string; x: number; y: number; k: number }[];
}
/** [x, width] of the river at height y */
export function riverAt(l: Layout, y: number): [number, number] {
  const v = l.via;
  let i = 0;
  while (i < v.length - 2 && v[i + 1][0] < y) i++;
  const [y0, x0] = v[i] ?? [0, l.w / 2];
  const [y1, x1] = v[i + 1] ?? [y0 + 1, x0];
  const t = Math.max(0, Math.min(1, (y - y0) / Math.max(1, y1 - y0)));
  const x = x0 + (x1 - x0) * (0.5 - Math.cos(t * Math.PI) / 2) + Math.sin(y / 170) * l.width * 0.12;
  const s = Math.max(0, Math.min(1, (y - l.sea) / 150));
  const wide = l.width * (1 + Math.sin(y / 260) * 0.12);
  return [x + (l.w / 2 - x) * s, wide + (l.w * 2.4 - wide) * s * s];
}
/** Read the places left for the scenes (`data-stop`) and lay the river between them. */
export function measure(root: HTMLElement): Layout {
  const r = root.getBoundingClientRect();
  const w = r.width;
  const phone = w < 640;
  const inner = Math.min(1280, w);
  const left = (w - inner) / 2;
  const via: Layout['via'] = [];
  const stops: Layout['stops'] = [];
  let sea = r.height + 999;
  for (const el of root.querySelectorAll<HTMLElement>('[data-stop]')) {
    const b = el.getBoundingClientRect();
    if (!b.height) continue;
    const key = el.dataset.stop!;
    const y = b.top - r.top;
    const at = key === 'hero' && w >= 640 && w < 1024 ? 0.86 : Number((w >= 1024 && el.dataset.atLg) || el.dataset.at || 0.5);
    const cx = b.width < w * 0.8 && !phone ? b.left - r.left + b.width / 2 : left + inner * at;
    const k = Number(el.dataset.k ?? 0) || (key === 'hero' ? Math.min(b.width / 12.6, b.height / 8.2) : Math.min(b.height / 6.6, phone ? 25 : 42));
    stops.push({ key, x: cx, y: y + b.height * (key === 'hero' && b.height < 260 ? 0.56 : 0.66), k });
    if (key === 'sea') {
      sea = y + b.height * 0.2;
      via.push([y + b.height * 0.5, w / 2]);
    } else if (key === 'roads') via.push([y + b.height * 0.1, cx], [y + b.height, cx]);
    else {
      // the river keeps to the free side of the scene
      const river = el.dataset.river ? left + inner * Number(el.dataset.river) : cx > w / 2 ? cx - k * 6.6 : cx + k * 6.6;
      via.push([y + b.height * 0.55, Math.max(w * 0.04, Math.min(w * 0.96, river))]);
    }
  }
  if (via.length) via.unshift([-60, via[0][1] + w * 0.12]);
  via.push([r.height, w / 2]);
  return { w, h: r.height, via, stops, sea, width: phone ? 66 : Math.min(150, w * 0.1) };
}
