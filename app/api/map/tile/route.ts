import type { NextRequest } from 'next/server';
import { err, okCached } from '@/lib/api';
import { healthIn, pharmacyIn } from '@/lib/map-data';
import { tileBox, tileOf } from '@/lib/map-layers';
import { BD_BOUNDS } from '@/lib/map-kinds';

const [X0, Y0] = tileOf(BD_BOUNDS.north, BD_BOUNDS.west);
const [X1, Y1] = tileOf(BD_BOUNDS.south, BD_BOUNDS.east);

/** GET /api/map/tile?x=1538&y=884 : hospitals, clinics, test centres and pharmacies of one square. Kept a day. */
export async function GET(req: NextRequest) {
  const x = Number(req.nextUrl.searchParams.get('x'));
  const y = Number(req.nextUrl.searchParams.get('y'));
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < X0 || x > X1 || y < Y0 || y > Y1) return err('ভুল ঠিকানা');
  const box = tileBox(x, y);
  const [a, b] = await Promise.all([healthIn(box), pharmacyIn(box)]);
  return okCached([...a, ...b], a.length ? 86400 : 300);
}
