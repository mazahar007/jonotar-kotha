import { NextRequest } from 'next/server';
import { err, okCached } from '@/lib/api';
import { getListing } from '@/lib/listings';

export const dynamic = 'force-dynamic';

/** Public: one approved listing. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isFinite(id)) return err('পাওয়া যায়নি', 404);
  const row = await getListing(id).catch(() => null);
  if (!row || row.status !== 'approved') return err('পাওয়া যায়নি', 404);
  return okCached(row, 60, 600);
}
