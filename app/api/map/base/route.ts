import { okCached } from '@/lib/api';
import { ringsOf } from '@/lib/map-data';
import { DISTRICTS } from '@/lib/weather/places';
import upazilas from '@/lib/weather/upazilas.json';

const r3 = (n: number) => Math.round(n * 1e3) / 1e3;
/** GET /api/map/base : district borders and town names, drawn only when the street pictures cannot be fetched. */
export async function GET() {
  return okCached(
    {
      d: DISTRICTS.map((d) => [d.name, d.lat, d.lng, ringsOf(d).map((r) => r.map(([a, b]) => [r3(a), r3(b)]))]),
      u: (upazilas as unknown as [string, string, string, number, number, number][]).map((u) => [u[0], r3(u[3]), r3(u[4])]),
    },
    86400 * 7,
  );
}
