import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { setBookingStatus } from '@/lib/agro';
import { asMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Owner accepts / declines; requester (or owner) cancels. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const b = await req.json().catch(() => ({}));
  const r = await asMember((w) => setBookingStatus(id, b.status, w.member_id ?? -1, w.admin));
  return r instanceof Response ? r : ok(r);
}
