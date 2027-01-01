import { NextRequest } from 'next/server';
import { err, okCached } from '@/lib/api';
import { countStats, parseTargets } from '@/lib/stats';

export const dynamic = 'force-dynamic';

/** GET /api/stats?report=1,2&comment=5 → { "report:1": [likes, verifies], … }. Public numbers only. */
export async function GET(req: NextRequest) {
  const targets = parseTargets(req.nextUrl.searchParams);
  if (!targets.length) return err('ভুল টার্গেট');
  return okCached(await countStats(targets), 20, 60);
}
