import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { ListingError, setListingDone } from '@/lib/listings';
import { getSessionMemberRow } from '@/lib/member-session';

export const dynamic = 'force-dynamic';

/** The poster, or the admin panel, marks a post found / rented / hired, or open again. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const admin = req.headers.get('x-as-admin') === '1' && (await requireAdmin());
  const member = admin ? null : await getSessionMemberRow();
  if (!admin && !member) return err('লগইন করুন', 401);
  const b = await req.json().catch(() => ({}));
  if (typeof b?.done !== 'boolean') return err('কী বদলাবেন বোঝা যায়নি');
  try {
    return ok(await setListingDone(id, b.done, { member_id: member?.id ?? null, admin }));
  } catch (e) {
    return e instanceof ListingError ? err(e.message, e.status) : err('বদলানো যায়নি', 500);
  }
}
