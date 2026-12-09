import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { deleteService, ServicesError, updateService } from '@/lib/services';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  try {
    return ok(await updateService(Number((await params).id), await req.json().catch(() => ({}))));
  } catch (e) {
    return e instanceof ServicesError ? err(e.message, e.status) : err('সংরক্ষণ করা যায়নি', 500);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  try {
    await deleteService(Number((await params).id));
    return ok({ ok: true });
  } catch (e) {
    return e instanceof ServicesError ? err(e.message, e.status) : err('মোছা যায়নি', 500);
  }
}
