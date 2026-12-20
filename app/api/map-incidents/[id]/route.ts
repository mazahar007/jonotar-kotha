import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { deletePlace, MapError, updatePlace } from '@/lib/map-places';

export const dynamic = 'force-dynamic';

const idOf = async (p: Promise<{ id: string }>) => {
  const n = Number((await p).id);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** Admin: change a pin (move it, rename, hide / show, new expiry …). */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = await idOf(params);
  if (!id) return err('ভুল আইডি');
  const b = await req.json().catch(() => ({}));
  try {
    return ok(await updatePlace(id, b));
  } catch (e) {
    return e instanceof MapError ? err(e.message, e.status) : err('আপডেট করা যায়নি', 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = await idOf(params);
  if (!id) return err('ভুল আইডি');
  try {
    await deletePlace(id);
    return ok({ ok: true });
  } catch (e) {
    return e instanceof MapError ? err(e.message, e.status) : err('মোছা যায়নি', 500);
  }
}
