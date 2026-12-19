import { NextRequest } from 'next/server';
import { okCached } from '@/lib/api';
import { activeAlerts } from '@/lib/agro';
import { num } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Public: seasonal alerts on now for an area (country-wide ones included). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const rows = await activeAlerts({ division: num(sp.get('division')), district: num(sp.get('district')), upazila: num(sp.get('upazila')) }, false, sp.get('all') === '1').catch(() => []);
  return okCached(rows, 60, 600);
}
