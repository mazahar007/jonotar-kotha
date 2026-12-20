import { NextRequest } from 'next/server';
import { okCached } from '@/lib/api';
import { getPharmacyPage } from '@/lib/pharmacy-list';
import { cleanOffset, cleanQuery } from '@/lib/list-query';

export const dynamic = 'force-dynamic';

const id = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);
const TYPES = new Set(['retail', 'homeo_herbal', 'model', 'chain']);

/**
 * Public, read-only (a search needs ≥৩ অক্ষর, offset ≤ ২০০০ — see lib/list-query.ts): a slice of the pharmacies from OpenStreetMap (not checked by us).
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
      q: cleanQuery(s.get('q')),
      offset: cleanOffset(s.get('offset')),
      limit: id(s.get('limit')) ?? undefined,
    }),
    300,
  );
}
