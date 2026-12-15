import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { getDoctorListPage } from '@/lib/health';

export const dynamic = 'force-dynamic';

const id = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

/**
 * Public, read-only: a slice of the doctors taken from published lists
 * (DGHS facility heads, hospitals' own doctor pages) — not checked by the admin.
 *   ?division=&district=&area=&specialty=&q=&offset=&limit=
 */
export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams;
  return ok(
    await getDoctorListPage({
      division: id(s.get('division')),
      district: id(s.get('district')),
      area: (s.get('area') ?? '').slice(0, 80),
      specialty: (s.get('specialty') ?? '').slice(0, 80),
      q: s.get('q') ?? '',
      offset: id(s.get('offset')) ?? 0,
      limit: id(s.get('limit')) ?? undefined,
    })
  );
}
