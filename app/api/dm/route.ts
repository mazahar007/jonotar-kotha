import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { listThreads, openThread, unreadTotal } from '@/lib/dm';
import { asDmMember } from '@/lib/dm-route';

export const dynamic = 'force-dynamic';

/** My conversations (newest first) + total unread. ?count=1 → only the unread total (menu badge). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const r = await asDmMember(async (me) => {
    if (sp.get('count')) return { unread: await unreadTotal(me) };
    const [page, unread] = await Promise.all([listThreads(me, sp.get('before')), unreadTotal(me)]);
    return { ...page, unread };
  });
  return r instanceof Response ? r : ok(r);
}

/** Open (or reuse) a conversation: { listing_id } from an ad, or { member_id }. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asDmMember((me) => openThread(me, b));
  return r instanceof Response ? r : ok(r, 201);
}
