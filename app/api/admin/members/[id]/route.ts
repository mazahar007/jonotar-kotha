import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { deleteMemberRow, ProfileColumnsMissing, setMemberStatus, type MemberAction } from '@/lib/members-store';

const ACTIONS: MemberAction[] = ['approve', 'hold', 'unhold', 'ban', 'unban'];
const HOLD_DAYS = [1, 2, 3, 7, 30];

/** Admin: approve / hold (1, 2, 3, 7 days or 1 month) / unhold / ban / unban a member. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = Number((await params).id);
  const b = (await req.json().catch(() => ({}))) as { action?: MemberAction; days?: number; note?: string };
  if (!b.action || !ACTIONS.includes(b.action)) return err('ভুল কাজ');
  const days = Number(b.days);
  if (b.action === 'hold' && !HOLD_DAYS.includes(days)) return err('স্থগিতের মেয়াদ বেছে নিন');
  try {
    const row = await setMemberStatus(id, b.action, days, String(b.note ?? ''));
    return row ? ok({ ok: true }) : err('সদস্য পাওয়া যায়নি', 404);
  } catch (e) {
    if (e instanceof ProfileColumnsMissing) {
      return err('সদস্যের অবস্থার ঘর ডাটাবেসে নেই — Supabase-এ schema-v23-member-status-chat.sql চালান', 503);
    }
    return err('পরিবর্তন করা যায়নি', 500);
  }
}

/** Admin: delete a member permanently. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = Number((await params).id);
  if (!id) return err('ভুল আইডি');
  return (await deleteMemberRow(id)) ? ok({ ok: true }) : err('মোছা যায়নি', 500);
}
