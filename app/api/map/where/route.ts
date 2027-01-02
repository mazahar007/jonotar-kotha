import type { NextRequest } from 'next/server';
import { okCached } from '@/lib/api';
import { placeOfArea } from '@/lib/weather/places';

/** GET /api/map/where?upazila_id=&district_id= : where an area lies. null when unknown. */
export async function GET(req: NextRequest) {
  const n = (k: string) => Number(req.nextUrl.searchParams.get(k)) || null;
  const u = n('upazila_id');
  const p = placeOfArea(u, n('district_id'));
  return okCached(p && { lat: p.lat, lng: p.lng, name: p.name, zoom: p.id.startsWith('u:') ? 14 : 13 }, 86400);
}
