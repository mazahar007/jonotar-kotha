import { NextRequest } from 'next/server';
import { ok, okCached } from '@/lib/api';
import { getFacilityAreas, getFacilityUnions, getRegistryPage } from '@/lib/health';
import { FACILITY_TYPES, type FacilityType } from '@/lib/health-types';

export const dynamic = 'force-dynamic';

const id = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

/**
 * Public, read-only: one page of the DGHS registry facilities (not checked by
 * the admin), filtered by বিভাগ / জেলা / এরিয়া / ধরন / search.
 *   ?division=&district=&area=&type=govt|private|clinic|diagnostic&q=&page=
 *   ?areas=1&district=   → the এরিয়া names of that district
 *   ?unions=1&district=&area= → the ইউনিয়ন names inside that এরিয়া
 *   (&union= filters the list to one ইউনিয়ন)
 */
export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams;
  if (s.get('unions')) {
    const district = id(s.get('district'));
    return okCached({ unions: district ? await getFacilityUnions(district, (s.get('area') ?? '').slice(0, 80)) : [] }, 300);
  }
  if (s.get('areas')) {
    const district = id(s.get('district'));
    return okCached({ areas: district ? await getFacilityAreas(district) : [] }, 300);
  }
  const type = s.get('type');
  return okCached(
    await getRegistryPage({
      division: id(s.get('division')),
      district: id(s.get('district')),
      area: (s.get('area') ?? '').slice(0, 80),
      union: (s.get('union') ?? '').slice(0, 80),
      type: FACILITY_TYPES.some((t) => t.key === type) ? (type as FacilityType) : null,
      q: s.get('q') ?? '',
      page: id(s.get('page')) ?? 1,
      offset: s.get('offset') != null ? (id(s.get('offset')) ?? 0) : undefined,
      limit: id(s.get('limit')) ?? undefined,
    }),
    300,
  );
}
