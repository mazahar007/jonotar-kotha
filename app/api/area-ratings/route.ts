import { NextRequest, NextResponse } from 'next/server';
import { err, ok, okCached } from '@/lib/api';
import { getAreaRatings, voteAreaRating } from '@/lib/store';

export const dynamic = 'force-dynamic';

const COOKIE = 'jk_rated_areas';

function ratedIds(req: NextRequest): number[] {
  return (req.cookies.get(COOKIE)?.value ?? '')
    .split('.')
    .map(Number)
    .filter((n) => n > 0);
}

export async function GET() {
  return okCached(await getAreaRatings(), 60);
}

/** One 1–5 star rating per area per device (cookie). */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  const stars = Number(body.stars ?? 5);
  if (!id) return err('id আবশ্যক');
  if (!(stars >= 1 && stars <= 5)) return err('১ থেকে ৫ এর মধ্যে রেটিং দিন');
  const done = ratedIds(req);
  if (done.includes(id)) return err('এই এলাকায় আপনি আগেই রেটিং দিয়েছেন', 409);
  const updated = await voteAreaRating(id, stars);
  if (!updated) return err('এলাকা পাওয়া যায়নি', 404);
  const res = NextResponse.json({ ok: true, rating: updated });
  res.cookies.set(COOKIE, [...done, id].join('.'), {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    httpOnly: true,
  });
  return res;
}
