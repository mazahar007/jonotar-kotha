import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { deleteListing, ListingError, updateListing } from '@/lib/listings';

export const dynamic = 'force-dynamic';

/** Admin: approve / reject / feature, or edit any field. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = Number((await params).id);
  const b = await req.json().catch(() => ({}));
  try {
    return ok(await updateListing(id, b));
  } catch (e) {
    return e instanceof ListingError ? err(e.message, e.status) : err('আপডেট করা যায়নি', 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = Number((await params).id);
  try {
    await deleteListing(id);
    return ok({ ok: true });
  } catch (e) {
    return err(e instanceof ListingError ? e.message : 'মোছা যায়নি', 500);
  }
}
