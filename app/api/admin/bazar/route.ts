import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { adminBazarData, adminDelete, adminSaveItem, adminSaveMarket, BazarError, submitPrice } from '@/lib/bazar';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const sp = req.nextUrl.searchParams;
  const n = (k: string) => {
    const v = Number(sp.get(k));
    return Number.isInteger(v) && v > 0 ? v : null;
  };
  return ok(await adminBazarData({ division: n('division'), district: n('district'), upazila: n('upazila'), union: n('union') }));
}

/**
 *  { action: 'item' | 'market', id?, data }   create / update
 *  { action: 'price', data: { item_id, market_id, price } }   admin price entry
 *  { action: 'delete', kind: 'item' | 'market' | 'price', id }
 */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const b = await req.json().catch(() => ({}));
  const id = b.id != null && Number.isFinite(Number(b.id)) ? Number(b.id) : null;
  try {
    if (b.action === 'item') return ok(await adminSaveItem(id, b.data ?? {}));
    if (b.action === 'market') return ok(await adminSaveMarket(id, b.data ?? {}));
    if (b.action === 'price') {
      await submitPrice({ ...(b.data ?? {}), member_id: null, by_admin: true });
      return ok({ ok: true }, 201);
    }
    if (b.action === 'delete' && id && ['item', 'market', 'price'].includes(b.kind)) {
      await adminDelete(b.kind, id);
      return ok({ ok: true });
    }
    return err('ভুল অনুরোধ');
  } catch (e) {
    return e instanceof BazarError ? err(e.message, e.status) : err('কাজটি করা যায়নি', 500);
  }
}
