import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { ChatError, listThread, listThreads, markRead, sendMessage } from '@/lib/member-messages';
import { getAllMemberRows } from '@/lib/members-store';
import { getSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/**
 * Admin chat. GET → all conversations (with member names + unread);
 * GET ?member_id= → that conversation (marks it read); POST { member_id, body }.
 */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = Number(req.nextUrl.searchParams.get('member_id'));
  try {
    if (id) {
      const list = await listThread(id);
      await markRead(id, 'admin');
      return ok(list);
    }
    // names for just the members who wrote, not the whole member table
    const threads = await listThreads();
    const names = await memberNames(threads.map((t) => t.member_id));
    return ok(
      threads.map((t) => {
        const m = names.get(t.member_id);
        return { ...t, name: m?.name ?? `সদস্য #${t.member_id}`, phone: m?.phone ?? null, avatar_url: m?.avatar_url ?? null };
      }),
    );
  } catch (e) {
    return e instanceof ChatError ? err(e.message, e.status) : err('বার্তা আনা যায়নি', 500);
  }
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const { member_id, body } = (await req.json().catch(() => ({}))) as { member_id?: number; body?: string };
  if (!Number(member_id)) return err('সদস্য বেছে নিন');
  try {
    return ok(await sendMessage(Number(member_id), 'admin', String(body ?? '')), 201);
  } catch (e) {
    return e instanceof ChatError ? err(e.message, e.status) : err('পাঠানো যায়নি', 500);
  }
}

type NameRow = { id: number; name: string; phone: string | null; avatar_url: string | null };
async function memberNames(ids: number[]): Promise<Map<number, NameRow>> {
  const want = [...new Set(ids)];
  const sb = getSupabase();
  if (sb && want.length) {
    const { data, error } = await sb.from('members').select('id,name,phone,avatar_url').in('id', want.slice(0, 1000));
    if (!error && data) return new Map((data as NameRow[]).map((m) => [m.id, m]));
  }
  const rows = await getAllMemberRows(); // demo mode, or the narrow query failed
  return new Map(rows.map((m) => [m.id, m as unknown as NameRow]));
}
