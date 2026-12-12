import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import {
  deleteHealthFeedback,
  deleteHealthRow,
  getHealthData,
  HealthError,
  listHealthFeedback,
  saveHealthRow,
  setHealthFeedbackResolved,
  type HealthEntity,
} from '@/lib/health';

export const dynamic = 'force-dynamic';

const ENTITIES: HealthEntity[] = ['facility', 'doctor', 'test'];

/** Admin: everything + the "তথ্য ভুল?" reports. */
export async function GET() {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const [data, feedback] = await Promise.all([getHealthData(), listHealthFeedback()]);
  return ok({ ...data, feedback });
}

/**
 * Admin actions, one endpoint:
 *  { action: 'save', entity, id?, data, verify? }   create / update (marks it checked today)
 *  { action: 'verify', entity, id }                 "আজ যাচাই করেছি"
 *  { action: 'delete', entity, id }
 *  { action: 'feedback', id, resolved } | { action: 'feedback_delete', id }
 */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const b = await req.json().catch(() => ({}));
  const id = b.id != null && Number.isFinite(Number(b.id)) ? Number(b.id) : null;
  try {
    if (b.action === 'feedback') {
      if (!id) return err('id দিন');
      await setHealthFeedbackResolved(id, b.resolved !== false);
      return ok({ ok: true });
    }
    if (b.action === 'feedback_delete') {
      if (!id) return err('id দিন');
      await deleteHealthFeedback(id);
      return ok({ ok: true });
    }
    const entity = b.entity as HealthEntity;
    if (!ENTITIES.includes(entity)) return err('ভুল অনুরোধ');
    if (b.action === 'save') return ok(await saveHealthRow(entity, id, b.data ?? {}, b.verify !== false), id ? 200 : 201);
    if (!id) return err('id দিন');
    if (b.action === 'verify') return ok(await saveHealthRow(entity, id, {}, true));
    if (b.action === 'delete') {
      await deleteHealthRow(entity, id);
      return ok({ ok: true });
    }
    return err('ভুল অনুরোধ');
  } catch (e) {
    return e instanceof HealthError ? err(e.message, e.status) : err('কাজটি করা যায়নি', 500);
  }
}
