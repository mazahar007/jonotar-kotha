import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { deleteReport } from '@/lib/crop-prices';

export const dynamic = 'force-dynamic';

/** Admin: remove a wrong or spam price report. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  try {
    await deleteReport(Number((await params).id));
    return ok({ ok: true });
  } catch {
    return err('মোছা যায়নি', 500);
  }
}
