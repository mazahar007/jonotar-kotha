import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { AgroError, joinCoop } from '@/lib/agro';
import { asMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Join a group sale with a quantity (0 = leave). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const b = await req.json().catch(() => ({}));
  const r = await asMember(async (w) => {
    if (!w.member_id) throw new AgroError('লগইন করুন', 401);
    await joinCoop(id, w.member_id, b.quantity);
    return { ok: true };
  }, false);
  return r instanceof Response ? r : ok(r);
}
