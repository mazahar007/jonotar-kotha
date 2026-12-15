import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { getDoctorFacilities, getDoctorListPage, getDoctorSpecialtyCounts } from '@/lib/health';
import { FACILITY_TYPES, type FacilityType } from '@/lib/health-types';

export const dynamic = 'force-dynamic';

const id = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

/**
 * Public, read-only: a slice of the doctors taken from published lists
 * (DGHS facility heads, hospitals' own doctor pages) — not checked by the admin.
 *   ?division=&district=&area=&specialty=&q=&offset=&limit=
 */
export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams;
  const t = s.get('type');
  const type = FACILITY_TYPES.some((x) => x.key === t) ? (t as FacilityType) : null;
  // ?facilities=1 → the places those doctors sit at (with counts), for the picker
  if (s.get('facilities')) {
    return ok({
      facilities: await getDoctorFacilities({ division: id(s.get('division')), district: id(s.get('district')), area: (s.get('area') ?? '').slice(0, 80), type }),
    });
  }
  // ?specialties=1 → doctors per বিশেষজ্ঞতা for the same filters, for the chips
  if (s.get('specialties')) {
    return ok({
      specialties: await getDoctorSpecialtyCounts({
        division: id(s.get('division')),
        district: id(s.get('district')),
        area: (s.get('area') ?? '').slice(0, 80),
        q: s.get('q') ?? '',
        facility: id(s.get('facility')),
        type,
      }),
    });
  }
  return ok(
    await getDoctorListPage({
      division: id(s.get('division')),
      district: id(s.get('district')),
      area: (s.get('area') ?? '').slice(0, 80),
      specialty: (s.get('specialty') ?? '').slice(0, 80),
      q: s.get('q') ?? '',
      offset: id(s.get('offset')) ?? 0,
      limit: id(s.get('limit')) ?? undefined,
      facility: id(s.get('facility')),
      type,
    })
  );
}
