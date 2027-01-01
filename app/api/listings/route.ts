import { NextRequest } from 'next/server';
import { err, ok, okCached, requireAdmin } from '@/lib/api';
import { createListing, listListings, ListingError, parseQuery } from '@/lib/listings';
import { KINDS, type ListingKind } from '@/lib/listings-types';
import { getSessionMemberRow } from '@/lib/member-session';

export const dynamic = 'force-dynamic';

/** Public: approved listings of one kind, newest first, keyset-paged (CDN-cached 30 s). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const kind = sp.get('kind') as ListingKind;
  if (!KINDS[kind]) return err('kind লাগবে (job, agro, travel)');
  try {
    const page = await listListings({ ...parseQuery(sp, kind), status: 'approved', hideExpired: kind !== 'travel' && kind !== 'lost' && sp.get('state') !== 'done' });
    return sp.get('fresh') ? ok(page) : okCached(page, 30, 300);
  } catch (e) {
    return err(e instanceof ListingError ? e.message : 'তালিকা আনা যায়নি', 500);
  }
}

/** Members post (goes to admin for approval); an admin's post is published at once. */
export async function POST(req: NextRequest) {
  // the member login wins: a member posting from the site is never turned into an admin post
  // the admin panel says so explicitly; on the site the member login wins
  const asAdmin = req.headers.get('x-as-admin') === '1' && (await requireAdmin());
  const member = asAdmin ? null : await getSessionMemberRow();
  const admin = asAdmin || (!member && (await requireAdmin()));
  if (!admin && !member) return err('পোস্ট করতে লগইন করুন (অ্যাকাউন্ট সক্রিয় থাকতে হবে)', 401);
  const b = await req.json().catch(() => ({}));
  try {
    const row = await createListing(b, { member_id: member?.id ?? null, by_admin: admin });
    return ok(row, 201);
  } catch (e) {
    return e instanceof ListingError ? err(e.message, e.status) : err('পাঠানো যায়নি', 500);
  }
}
