import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import {
  deleteHealthFeedback,
  deleteHealthRow,
  getHealthData,
  getRegistryPage,
  HealthError,
  listHealthFeedback,
  saveHealthRow,
  setHealthFeedbackResolved,
  type HealthEntity,
} from '@/lib/health';

import { FACILITY_TYPES, type FacilityType } from '@/lib/health-types';
import { patchHealthOverride } from '@/lib/settings';

export const dynamic = 'force-dynamic';

const numId = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

const ENTITIES: HealthEntity[] = ['facility', 'doctor', 'test'];

/** Admin: everything + the "তথ্য ভুল?" reports. */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const sp = req.nextUrl.searchParams;
  // ?registry=1&division=&district=&area=&union=&type=&q=&page= → one page of DGHS registry places
  if (sp.get('registry')) {
    const type = sp.get('type');
    return ok(
      await getRegistryPage({
        division: numId(sp.get('division')),
        district: numId(sp.get('district')),
        area: (sp.get('area') ?? '').slice(0, 80),
        union: (sp.get('union') ?? '').slice(0, 80),
        type: FACILITY_TYPES.some((t) => t.key === type) ? (type as FacilityType) : null,
        q: sp.get('q') ?? '',
        page: numId(sp.get('page')) ?? 1,
        offset: sp.get('offset') != null ? (numId(sp.get('offset')) ?? 0) : undefined,
        limit: numId(sp.get('limit')) ?? undefined,
        raw: true,
      })
    );
  }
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
    // টেস্টের খরচ / ফার্মেসি (data-file lists): hide, verify or correct one row
    if (b.action === 'override' || b.action === 'override_clear') {
      const kind = b.kind === 'test' ? 'test' : b.kind === 'pharmacy' ? 'pharmacy' : null;
      // row numbers of the data files start at 0
      if (!kind || id === null || id < 0) return err('ভুল অনুরোধ');
      if (b.action === 'override_clear') await patchHealthOverride(kind, id, null);
      else await patchHealthOverride(kind, id, b.patch ?? {});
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
