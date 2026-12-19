import { NextRequest } from 'next/server';
import { err, ok, requireAdmin, okCached } from '@/lib/api';
import { createService, listServices, ServicesError } from '@/lib/services';

export const dynamic = 'force-dynamic';

/** GET ?district_id=… or ?division_id=… (that area + national numbers) | no param = all. Public. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const num = (k: string) => {
    const v = sp.get(k);
    return v && Number.isFinite(Number(v)) ? Number(v) : undefined;
  };
  return okCached(
    await listServices({
      district_id: num('district_id'),
      division_id: num('division_id'),
      category: sp.get('category') || undefined,
    }),
    300,
  );
}

/** Add a service — admin only. */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  try {
    return ok(await createService(await req.json().catch(() => ({}))), 201);
  } catch (e) {
    return e instanceof ServicesError ? err(e.message, e.status) : err('যোগ করা যায়নি', 500);
  }
}
