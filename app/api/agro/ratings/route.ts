import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { AgroError, rateSeller } from '@/lib/agro';
import { asMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Rate the seller of an agro ad or the organiser of a group sale (one rating per ad, can be changed). */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asMember(async (w) => {
    if (!w.member_id) throw new AgroError('লগইন করুন', 401);
    await rateSeller(Number(b.listing_id), w.member_id, b.stars, b.comment);
    return { ok: true };
  }, false);
  return r instanceof Response ? r : ok(r);
}
