import { NextRequest } from 'next/server';
import { okCached } from '@/lib/api';
import { getPharmacyPage } from '@/lib/pharmacy-list';

export const dynamic = 'force-dynamic';

const id = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);
const TYPES = new Set(['retail', 'homeo_herbal', 'model', 'chain']);

/**
 * Public, read-only: a slice of the pharmacies from OpenStreetMap (not checked by us).
 *   ?division=&district=&upazila=&type=&q=&offset=&limit=
 */
export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams;
  const type = s.get('type') ?? '';
  return okCached(
    await getPharmacyPage({
      division: id(s.get('division')),
      district: id(s.get('district')),
      upazila: (s.get('upazila') ?? '').slice(0, 80),
      type: TYPES.has(type) ? type : '',
      q: s.get('q') ?? '',
      offset: id(s.get('offset')) ?? 0,
      limit: id(s.get('limit')) ?? undefined,
    }),
    300,
  );
}
