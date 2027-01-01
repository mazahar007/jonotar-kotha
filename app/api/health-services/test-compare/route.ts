import { NextRequest } from 'next/server';
import { err, okCached } from '@/lib/api';
import { COMPARE_TESTS } from '@/lib/health-types';
import { getTestCompare } from '@/lib/test-prices';

export const dynamic = 'force-dynamic';

const id = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

/** Public, read-only: one common test's price at every centre, cheapest first.  ?name=&division=&district= */
export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams;
  const name = s.get('name') ?? '';
  if (!COMPARE_TESTS.some((t) => t.name === name)) return err('টেস্ট পাওয়া যায়নি', 404);
  return okCached(await getTestCompare(name, { division: id(s.get('division')), district: id(s.get('district')) }), 300);
}
