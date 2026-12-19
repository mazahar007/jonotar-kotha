import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { CropError, recentReports } from '@/lib/crop-prices';

export const dynamic = 'force-dynamic';

/** Admin: newest price reports, keyset-paged (?cursor=<last id>). */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const c = Number(req.nextUrl.searchParams.get('cursor'));
  try {
    return ok(await recentReports(Number.isInteger(c) && c > 0 ? c : null));
  } catch (e) {
    return err(e instanceof CropError ? e.message : 'আনা যায়নি', 500);
  }
}
