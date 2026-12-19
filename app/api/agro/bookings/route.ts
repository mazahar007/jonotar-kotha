import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { AgroError, myBookings, requestBooking } from '@/lib/agro';
import { asMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** The member's bookings: requests they sent and requests for their machines. */
export async function GET() {
  const r = await asMember(async (w) => {
    if (!w.member_id) throw new AgroError('লগইন করুন', 401);
    return myBookings(w.member_id);
  }, false);
  return r instanceof Response ? r : ok(r);
}

/** Ask to rent a machine for some days. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asMember(async (w) => {
    if (!w.member_id) throw new AgroError('লগইন করুন', 401);
    return requestBooking(b, w.member_id);
  }, false);
  return r instanceof Response ? r : ok(r, 201);
}
