import { NextRequest } from 'next/server';
import { okCached } from '@/lib/api';
import { getMarkets } from '@/lib/bazar';

export const dynamic = 'force-dynamic';

/** Public: the markets in an area (for the "দাম জানান" form). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const n = (k: string) => {
    const v = Number(sp.get(k));
    return Number.isInteger(v) && v > 0 ? v : null;
  };
  return okCached(await getMarkets({ division: n('division'), district: n('district'), upazila: n('upazila'), union: n('union') }), 60, 600);
}
