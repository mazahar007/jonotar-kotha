import { ok, okCached } from '@/lib/api';
import { getHealthData } from '@/lib/health';

export const dynamic = 'force-dynamic';

/** Public: all hospitals / clinics / diagnostics / pharmacies / ambulances, doctors and test prices. */
export async function GET() {
  return okCached(await getHealthData(), 300);
}
