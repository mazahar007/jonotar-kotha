import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { adminCrops, CropError, saveCrop } from '@/lib/crop-prices';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  try {
    return ok(await adminCrops());
  } catch (e) {
    return err(e instanceof CropError ? e.message : 'আনা যায়নি', 500);
  }
}

/** Add a crop, or edit one when `id` is given (name, unit, category, order, show/hide). */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const b = await req.json().catch(() => ({}));
  try {
    return ok(await saveCrop(b), b.id ? 200 : 201);
  } catch (e) {
    return e instanceof CropError ? err(e.message, e.status) : err('সংরক্ষণ করা যায়নি', 500);
  }
}
