import { NextRequest } from 'next/server';
import { okCached } from '@/lib/api';
import { getTestPricePage } from '@/lib/test-prices';

export const dynamic = 'force-dynamic';

const id = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

/**
 * Public, read-only: a slice of the published test prices (hospitals' own price
 * pages, sasthyaseba.com listings, a government fee chart) — not checked by us.
 *   ?division=&district=&category=&facility=&q=&offset=&limit=
 */
export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams;
  const cat = s.get('category') ?? '';
  return okCached(
    await getTestPricePage({
      division: id(s.get('division')),
      district: id(s.get('district')),
      category: /^\d{2}$/.test(cat) ? cat : '',
      facility: id(s.get('facility')),
      q: s.get('q') ?? '',
      offset: id(s.get('offset')) ?? 0,
      limit: id(s.get('limit')) ?? undefined,
    }),
    300,
  );
}
