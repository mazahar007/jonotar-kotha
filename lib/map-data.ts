import { getSupabase } from './supabase';
import { areaBn } from './health-area-bn';
import { DISTRICTS, toLatLng, type District } from './weather/places';
import { PLACES } from './explore/data';
import { pharmaciesIn } from './pharmacy-list';
import type { Wire } from './map-layers';

/** Places with a position, for the map (server only). */
export interface Box { s: number; w: number; n: number; e: number }
const r5 = (n: number) => Math.round(n * 1e5) / 1e5;
const KIND: Record<string, string> = { hospital: 'h', clinic: 'c', diagnostic: 'd', pharmacy: 'p' };

/** Health facilities of the registry and the admin's own that have a position. */
export async function healthIn(b: Box, max = 3000): Promise<Wire[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const rows: { id: number; kind: string; name: string; area: string | null; lat: number; lng: number }[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await sb.from('health_facilities').select('id,kind,name,area,lat,lng').gte('lat', b.s).lt('lat', b.n).gte('lng', b.w).lt('lng', b.e).in('kind', Object.keys(KIND)).order('id').range(from, from + 999);
    if (error || !data) break;
    rows.push(...(data as typeof rows));
    if (data.length < 1000) break;
  }
  // the registry puts many places on one spot (the town or union centre): say so instead of pretending
  const at = new Map<string, number>();
  const key = (r: { lat: number; lng: number }) => `${r5(r.lat)},${r5(r.lng)}`;
  for (const r of rows) at.set(key(r), (at.get(key(r)) ?? 0) + 1);
  return rows.map((r): Wire => [KIND[r.kind], r.id, r.name, areaBn(r.area ?? '') ?? (r.area ?? '').trim(), r5(r.lat), r5(r.lng), (at.get(key(r)) ?? 0) > 3 ? 1 : 0]);
}

export async function pharmacyIn(b: Box): Promise<Wire[]> {
  return (await pharmaciesIn(b)).map((p): Wire => ['p', `o${p.i}`, p.name, p.place, r5(p.lat), r5(p.lng), 0]);
}

export const travelPlaces = () => PLACES;
export const districtBySite = (sid: number | null): District | undefined => DISTRICTS.find((d) => d.sid === sid);
/** border rings of a district as [lat, lng] pairs */
export const ringsOf = (d: District): [number, number][][] => d.rings.map((r) => Array.from({ length: r.length / 2 }, (_, i) => toLatLng(r[i * 2], r[i * 2 + 1])));
