import { okCached } from '@/lib/api';
import { travelPlaces } from '@/lib/map-data';
import { KINDS, whereOf } from '@/lib/explore/data';
import type { Pt } from '@/lib/map-layers';

/** GET /api/map/travel : every place of the travel library as a pin. */
export async function GET() {
  return okCached(travelPlaces().map((p): Pt => ({ id: `t${p.id}`, layer: 'travel', name: p.name, lat: p.lat, lng: p.lng, sub: `${KINDS[p.kind].name}, ${whereOf(p)}`, ...(p.approx ? { approx: true } : {}) })), 86400);
}
