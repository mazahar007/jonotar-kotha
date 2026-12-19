import { NextRequest } from 'next/server';
import { ok, okCached } from '@/lib/api';
import { getBazarData } from '@/lib/bazar';

export const dynamic = 'force-dynamic';

const CDN = { union: 30, upazila: 30, district: 60, division: 120, all: 180 } as const;

/**
 * Public: prices for an area (?union= / ?upazila= / ?district= / ?division=, none = whole country),
 * with the markets in it; add ?market=<id> to also get that one market's prices.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const n = (k: string) => {
    const v = Number(sp.get(k));
    return Number.isInteger(v) && v > 0 ? v : null;
  };
  const area = { division: n('division'), district: n('district'), upazila: n('upazila'), union: n('union') };
  const market = n('market');
  const fresh = sp.has('fresh');
  const data = await getBazarData(area, market, fresh);
  if (fresh) return ok(data);
  const lv = area.union ? 'union' : area.upazila ? 'upazila' : area.district ? 'district' : area.division ? 'division' : 'all';
  return okCached(data, CDN[lv], 1800);
}
