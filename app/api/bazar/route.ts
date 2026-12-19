import { ok, okCached } from '@/lib/api';
import { getBazarData } from '@/lib/bazar';

export const dynamic = 'force-dynamic';

/** Public: items, markets and today's / yesterday's prices (medians). */
export async function GET() {
  return okCached(await getBazarData(), 60);
}
