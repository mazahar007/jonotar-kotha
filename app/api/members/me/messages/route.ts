import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { getSessionMemberAnyStatus } from '@/lib/member-session';
import { ChatError, listThread, markRead, memberUnread, sendMessage } from '@/lib/member-messages';

export const dynamic = 'force-dynamic';

/**
 * The member's chat with the admin. Pending and held members can still talk
 * to the admin (that is how they ask about their account); banned cannot send.
 * GET ?count=1 → { unread } only.
 */
export async function GET(req: NextRequest) {
  const m = await getSessionMemberAnyStatus();
  if (!m) return err('লগইন করা নেই', 401);
  try {
    if (req.nextUrl.searchParams.get('count')) return ok({ unread: await memberUnread(m.id) });
    const list = await listThread(m.id);
    await markRead(m.id, 'member');
    return ok(list);
  } catch (e) {
    return e instanceof ChatError ? err(e.message, e.status) : err('বার্তা আনা যায়নি', 500);
  }
}

export async function POST(req: NextRequest) {
  const m = await getSessionMemberAnyStatus();
  if (!m) return err('লগইন করা নেই', 401);
  if (m.access === 'banned') return err('আপনার অ্যাকাউন্ট ব্যান করা — বার্তা পাঠানো যাবে না', 403);
  const { body } = (await req.json().catch(() => ({}))) as { body?: string };
  try {
    return ok(await sendMessage(m.id, 'member', String(body ?? '')), 201);
  } catch (e) {
    return e instanceof ChatError ? err(e.message, e.status) : err('পাঠানো যায়নি', 500);
  }
}
