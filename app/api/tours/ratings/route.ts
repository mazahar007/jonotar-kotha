import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { getSessionMemberRow } from '@/lib/member-session';
import { rateTour, TourError, tourRatingInfo } from '@/lib/tours';

export const dynamic = 'force-dynamic';

/** Ratings of one ট্যুর সেবা listing: ?listing_id= → { avg, count, dist, recent, mine }. Public read. */
export async function GET(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get('listing_id'));
  if (!Number.isInteger(id) || id <= 0) return err('ভুল অনুরোধ');
  const m = await getSessionMemberRow().catch(() => null);
  return ok(await tourRatingInfo(id, m?.id ?? null));
}

/** A member gives (or changes) their rating: { listing_id, stars, comment }. */
export async function POST(req: NextRequest) {
  const m = await getSessionMemberRow();
  if (!m) return err('রেটিং দিতে লগইন করুন (অ্যাকাউন্ট সক্রিয় থাকতে হবে)', 401);
  const b = await req.json().catch(() => ({}));
  try {
    await rateTour(Number(b.listing_id), m.id, b.stars, b.comment);
    return ok({ ok: true }, 201);
  } catch (e) {
    return e instanceof TourError ? err(e.message, e.status) : err('কাজটা হয়নি', 500);
  }
}
