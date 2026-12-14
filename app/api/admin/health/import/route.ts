import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { importRegistryRows, type RegistryCsvRow } from '@/lib/health-import';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Admin: add a batch (≤1000) of DGHS registry rows, parsed from the CSV in the
 * browser. A registry id already in the table is replaced with the newer data.
 */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const b = await req.json().catch(() => ({}));
  const rows = Array.isArray(b.rows) ? (b.rows as RegistryCsvRow[]) : null;
  if (!rows || rows.length === 0) return err('কোনো সারি নেই');
  if (rows.length > 1000) return err('একবারে সর্বোচ্চ ১০০০ সারি');
  try {
    return ok(await importRegistryRows(rows.filter((r) => r && typeof r === 'object')));
  } catch (e) {
    return err(e instanceof Error ? e.message : 'ইমপোর্ট করা যায়নি', 500);
  }
}
