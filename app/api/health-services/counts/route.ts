import { okCached } from '@/lib/api';
import { getHealthCounts } from '@/lib/health';

export const dynamic = 'force-dynamic';

/** Public: total hospitals / doctors / test prices / pharmacies (for the home page tiles). */
export async function GET() {
  return okCached(await getHealthCounts().catch(() => ({ hospitals: 0, doctors: 0, tests: 0, pharmacies: 0 })), 300, 3600);
}
