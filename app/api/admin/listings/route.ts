import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { listListings, ListingError, parseQuery, pendingCounts } from '@/lib/listings';
import { KINDS, type ListingKind, type ListingStatus } from '@/lib/listings-types';

export const dynamic = 'force-dynamic';

/** Admin: any status (default: pending first view), plus pending counts per section. */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const sp = req.nextUrl.searchParams;
  const kind = sp.get('kind') as ListingKind;
  if (!KINDS[kind]) return err('kind লাগবে');
  const st = sp.get('status');
  const status: ListingStatus | 'all' = st === 'pending' || st === 'approved' || st === 'rejected' ? st : 'all';
  try {
    const [page, pending] = await Promise.all([listListings({ ...parseQuery(sp, kind), status }), pendingCounts()]);
    return ok({ ...page, pending });
  } catch (e) {
    return err(e instanceof ListingError ? e.message : 'তালিকা আনা যায়নি', 500);
  }
}
