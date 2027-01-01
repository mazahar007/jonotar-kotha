import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { myListings } from '@/lib/listings';
import { KINDS, type ListingKind } from '@/lib/listings-types';
import { getSessionMemberRow } from '@/lib/member-session';

export const dynamic = 'force-dynamic';

/** The logged-in member's own posts in the given sections, whatever their state. */
export async function GET(req: NextRequest) {
  const member = await getSessionMemberRow();
  if (!member) return err('লগইন করুন', 401);
  const kinds = (req.nextUrl.searchParams.get('kinds') ?? '').split(',').filter((k): k is ListingKind => !!KINDS[k as ListingKind]?.done);
  return ok({ rows: kinds.length ? await myListings(member.id, kinds) : [] });
}
