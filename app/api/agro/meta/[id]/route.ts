import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { agroMeta, AgroError } from '@/lib/agro';
import { getSessionMemberRow } from '@/lib/member-session';

export const dynamic = 'force-dynamic';

/** Seller rating/badge, booked dates, group-sale progress — and the viewer's own bits. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const m = await getSessionMemberRow();
  try {
    return ok(await agroMeta(id, m?.id ?? null));
  } catch (e) {
    return err(e instanceof AgroError ? e.message : 'আনা যায়নি', e instanceof AgroError ? e.status : 500);
  }
}
