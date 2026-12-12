import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { BazarError, submitPrice } from '@/lib/bazar';
import { getSessionMemberRow } from '@/lib/member-session';

export const dynamic = 'force-dynamic';

/** A logged-in, active member reports what an item costs at a market today. */
export async function POST(req: NextRequest) {
  const member = await getSessionMemberRow();
  if (!member) return err('দাম জানাতে লগইন করুন (অ্যাকাউন্ট সক্রিয় থাকতে হবে)', 401);
  const b = await req.json().catch(() => ({}));
  try {
    await submitPrice({ item_id: b.item_id, market_id: b.market_id, price: b.price, member_id: member.id, by_admin: false });
    return ok({ ok: true }, 201);
  } catch (e) {
    return e instanceof BazarError ? err(e.message, e.status) : err('পাঠানো যায়নি', 500);
  }
}
