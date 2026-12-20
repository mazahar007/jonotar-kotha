import { NextRequest } from 'next/server';
import { err, ok, okCached, requireAdmin } from '@/lib/api';
import { adminPlaces, createPlace, MapError, publicPlaces } from '@/lib/map-places';

export const dynamic = 'force-dynamic';

/**
 * GET — the pins the public map shows (approved, not expired), CDN-cached for a minute.
 * GET ?all=1 (admin) — every pin, newest first, 20 per page: ?kind= ?status= ?q= ?cursor=
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (sp.get('all')) {
    if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
    try {
      return ok(await adminPlaces({ kind: sp.get('kind') || undefined, status: sp.get('status') || undefined, q: sp.get('q') ?? '', cursor: Number(sp.get('cursor')) || null, offset: Number(sp.get('offset')) || 0, limit: Number(sp.get('limit')) || 20 }));
    } catch (e) {
      return e instanceof MapError ? err(e.message, e.status) : err('তালিকা আনা যায়নি', 500);
    }
  }
  const rows = await publicPlaces();
  return sp.get('fresh') ? ok(rows) : okCached(rows, 60, 600);
}

/** Admin: put a new pin on the map. */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const b = await req.json().catch(() => ({}));
  try {
    return ok(await createPlace(b, { member_id: null, source: 'admin' }), 201);
  } catch (e) {
    return e instanceof MapError ? err(e.message, e.status) : err('সংরক্ষণ করা যায়নি', 500);
  }
}
