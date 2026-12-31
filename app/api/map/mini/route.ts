import type { NextRequest } from 'next/server';
import { okCached } from '@/lib/api';
import { districtBySite, healthIn, pharmacyIn, ringsOf, travelPlaces } from '@/lib/map-data';
import { DISTRICT, DISTRICTS } from '@/lib/weather/places';

/** What the home page needs to draw one district: its border, real dots inside it and how many of each. */
export interface MiniMap {
  id: number;
  name: string;
  w: number;
  h: number;
  path: string;
  town: [number, number];
  /** x, y, layer (0 hospital, 1 clinic, 2 test centre, 3 pharmacy, 4 travel) */
  dots: [number, number, number][];
  /** how many in the district; null when that list could not be read */
  counts: (number | null)[];
  districts: [number, string][];
}
const W = 320;

function inside(rings: [number, number][][], lat: number, lng: number): boolean {
  let hit = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [a, b] = r[i];
      const [c, d] = r[j];
      if (b > lng !== d > lng && lat < ((c - a) * (lng - b)) / (d - b) + a) hit = !hit;
    }
  return hit;
}

export async function GET(req: NextRequest) {
  const d = districtBySite(Number(req.nextUrl.searchParams.get('district_id'))) ?? DISTRICT.mymensingh;
  const rings = ringsOf(d);
  const all = rings.flat();
  const s = Math.min(...all.map((p) => p[0]));
  const n = Math.max(...all.map((p) => p[0]));
  const w = Math.min(...all.map((p) => p[1]));
  const e = Math.max(...all.map((p) => p[1]));
  const k = Math.cos((((s + n) / 2) * Math.PI) / 180);
  const f = Math.min((W - 12) / ((e - w) * k), 288 / (n - s));
  const width = Math.round((e - w) * k * f + 12);
  const h = Math.round((n - s) * f + 12);
  const xy = (lat: number, lng: number): [number, number] => [Math.round((lng - w) * k * f + 6), Math.round((n - lat) * f + 6)];
  const box = { s, w, n, e };
  const [health, shops] = await Promise.all([healthIn(box, 4000), pharmacyIn(box)]);
  const counts: (number | null)[] = health.length ? [0, 0, 0, 0, 0] : [null, null, null, 0, 0];
  const dots: [number, number, number][] = [];
  const used = new Set<number>();
  const add = (lat: number, lng: number, layer: number) => {
    if (!inside(rings, lat, lng)) return;
    counts[layer] = (counts[layer] ?? 0) + 1;
    const [x, y] = xy(lat, lng);
    // one dot to a small square: the shape of the towns shows, the page stays light
    const c = ((x >> 2) << 12) + ((y >> 2) << 4) + layer;
    if (used.has(c) || dots.length >= 420) return;
    used.add(c);
    dots.push([x, y, layer]);
  };
  for (const p of travelPlaces()) add(p.lat, p.lng, 4);
  for (const p of shops) add(p[4], p[5], 3);
  for (const p of health) add(p[4], p[5], 'hcdp'.indexOf(p[0]));
  const body: MiniMap = {
    id: d.sid,
    name: d.name,
    w: width,
    h,
    path: rings.map((r) => 'M' + r.map(([a, b]) => xy(a, b).join(' ')).join('L') + 'Z').join(''),
    town: xy(d.lat, d.lng),
    dots,
    counts,
    districts: DISTRICTS.map((x): [number, string] => [x.sid, x.name]).sort((a, b) => a[1].localeCompare(b[1], 'bn')),
  };
  return okCached(body, health.length ? 86400 : 300);
}
