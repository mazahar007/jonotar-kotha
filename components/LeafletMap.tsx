'use client';

import { useEffect, useRef, type MutableRefObject } from 'react';
import 'leaflet/dist/leaflet.css';
import { LAYER, type Pt } from '@/lib/map-layers';
import { bnNum } from '@/lib/time';

/** OpenStreetMap pictures (free, no key). The dark theme darkens them with a CSS filter (.jk-map in globals.css). */
const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const CELL = 58;

export interface View { s: number; w: number; n: number; e: number; zoom: number; lat: number; lng: number }
export interface MapHandle {
  fly(lat: number, lng: number, zoom?: number): void;
  me(lat: number, lng: number): void;
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * The map: pins that gather into one number where they are close, so the phone never draws more than
 * a screenful. Places that share one spot open as a list (onStack). If the street pictures cannot be
 * fetched, district borders and town names are drawn instead.
 */
export default function LeafletMap({ points, start, selected, onSelect, onStack, onView, onPlain, handle }: {
  points: Pt[];
  start: { lat: number; lng: number; zoom: number };
  selected: Pt | null;
  onSelect(p: Pt | null): void;
  onStack(p: Pt[]): void;
  onView(v: View): void;
  /** the street pictures did not come */
  onPlain(): void;
  handle: MutableRefObject<MapHandle | null>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef({ onSelect, onStack, onView, onPlain });
  cb.current = { onSelect, onStack, onView, onPlain };
  const pts = useRef(points);
  pts.current = points;
  const sel = useRef(selected);
  sel.current = selected;
  const draw = useRef<() => void>(() => {});

  useEffect(() => {
    let gone = false;
    let undo = () => {};
    (async () => {
      const L = (await import('leaflet')).default;
      if (gone || !box.current) return;
      const map = L.map(box.current, { zoomControl: false, scrollWheelZoom: false, minZoom: 6, maxZoom: 19, maxBounds: [[19.5, 86.5], [27.8, 94.2]] }).setView([start.lat, start.lng], start.zoom);
      map.attributionControl.setPrefix(false);
      L.control.zoom({ position: 'topright', zoomInTitle: 'বড় করুন', zoomOutTitle: 'ছোট করুন' }).addTo(map);
      const tiles = L.tileLayer(TILE_URL, { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
      map.on('focus', () => map.scrollWheelZoom.enable());
      map.on('blur', () => map.scrollWheelZoom.disable());

      const shown = new Map<string, import('leaflet').Marker>();
      const icon = (html: string, w: number, h: number, ay: number) => L.divIcon({ html, className: 'jk-mk', iconSize: [w, h], iconAnchor: [w / 2, ay] });
      draw.current = () => {
        const z = map.getZoom();
        const b = map.getBounds().pad(0.15);
        const cells = new Map<string, Pt[]>();
        const keep = sel.current;
        for (const p of pts.current) {
          if (p.id === keep?.id || !b.contains([p.lat, p.lng])) continue;
          const q = map.project([p.lat, p.lng], z);
          const k = z >= 17 ? `${p.lat},${p.lng}` : `${Math.floor(q.x / CELL)},${Math.floor(q.y / CELL)}`;
          const c = cells.get(k);
          if (c) c.push(p);
          else cells.set(k, [p]);
        }
        const want = new Set<string>();
        const put = (key: string, lat: number, lng: number, name: string, ic: () => import('leaflet').DivIcon, tap: () => void, top = 0) => {
          want.add(key);
          if (shown.has(key)) return;
          const m = L.marker([lat, lng], { icon: ic(), alt: name, title: name, zIndexOffset: top, riseOnHover: true }).addTo(map);
          m.on('click', tap);
          shown.set(key, m);
        };
        const pin = (p: Pt, on: boolean) => icon(`<span class="jk-pin${on ? ' on' : ''}" style="--c:${LAYER[p.layer].color}"><i>${LAYER[p.layer].emoji}</i></span>`, 44, 50, 46);
        for (const [k, g] of cells) {
          if (g.length === 1) {
            const p = g[0];
            put(`p${p.id}`, p.lat, p.lng, p.name, () => pin(p, false), () => cb.current.onSelect(p));
            continue;
          }
          const lat = g.reduce((a, p) => a + p.lat, 0) / g.length;
          const lng = g.reduce((a, p) => a + p.lng, 0) / g.length;
          const n: Record<string, number> = {};
          for (const p of g) n[p.layer] = (n[p.layer] ?? 0) + 1;
          const top = Object.keys(n).sort((a, c) => n[c] - n[a])[0];
          const s = g.length > 99 ? 58 : g.length > 9 ? 52 : 46;
          put(`c${z}|${k}|${g.length}|${top}`, lat, lng, `${bnNum(g.length)}টি জায়গা`, () => icon(`<span class="jk-clu" style="--c:${LAYER[top].color}"><b>${bnNum(g.length)}</b></span>`, s, s, s / 2), () => {
            const bb = L.latLngBounds(g.map((p) => [p.lat, p.lng] as [number, number]));
            if (z >= 17 || bb.getNorthEast().distanceTo(bb.getSouthWest()) < 15) cb.current.onStack(g);
            else map.flyToBounds(bb, { padding: [50, 50], maxZoom: Math.max(z + 2, 15), duration: 0.5 });
          }, 500);
        }
        if (keep) put(`s${keep.id}`, keep.lat, keep.lng, keep.name, () => pin(keep, true), () => {}, 1000);
        for (const [k, m] of shown)
          if (!want.has(k)) {
            m.remove();
            shown.delete(k);
          }
      };
      const view = () => {
        const b = map.getBounds();
        const c = map.getCenter();
        cb.current.onView({ s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast(), zoom: map.getZoom(), lat: c.lat, lng: c.lng });
        draw.current();
      };
      map.on('moveend', view);
      map.on('click', () => cb.current.onSelect(null));
      const ro = new ResizeObserver(() => map.invalidateSize({ pan: false }));
      ro.observe(box.current);

      // no street pictures (offline, blocked): borders and names instead of an empty sheet
      let ok = false;
      let bad = 0;
      tiles.on('tileload', () => (ok = true));
      tiles.on('tileerror', async () => {
        if (ok || ++bad !== 2) return;
        cb.current.onPlain();
        const d = (await fetch('/api/map/base').then((r) => r.json()).catch(() => null)) as { d: [string, number, number, [number, number][][]][]; u: [string, number, number][] } | null;
        if (!d || gone || ok) return;
        for (const [, , , rings] of d.d) L.polygon(rings, { className: 'jk-border', interactive: false, weight: 2 }).addTo(map);
        const names = L.layerGroup().addTo(map);
        const label = (t: string, lat: number, lng: number, big: boolean) => L.marker([lat, lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: `jk-name${big ? ' big' : ''}`, html: esc(t), iconSize: [120, 20] }), zIndexOffset: -1000 }).addTo(names);
        const write = () => {
          names.clearLayers();
          const b = map.getBounds();
          const near = map.getZoom() > 9;
          for (const [t, lat, lng] of d.d) if (b.contains([lat, lng]) && !near) label(t, lat, lng, true);
          if (near) for (const [t, lat, lng] of d.u) if (b.contains([lat, lng])) label(t, lat, lng, false);
        };
        map.on('moveend', write);
        write();
      });

      let me: import('leaflet').Marker | null = null;
      handle.current = {
        fly: (lat, lng, zoom) => map.flyTo([lat, lng], zoom ?? Math.max(map.getZoom(), 16), { duration: 0.6 }),
        me: (lat, lng) => {
          me?.remove();
          me = L.marker([lat, lng], { interactive: false, icon: L.divIcon({ className: 'jk-mk', html: '<span class="jk-me"></span>', iconSize: [26, 26] }), zIndexOffset: 900 }).addTo(map);
        },
      };
      view();
      undo = () => {
        ro.disconnect();
        map.remove();
        handle.current = null;
        draw.current = () => {};
      };
    })();
    return () => {
      gone = true;
      undo();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => draw.current(), [points, selected]);

  return <div ref={box} className="jk-map h-full w-full" aria-label="এলাকার মানচিত্র" />;
}
