import { err, requireAdmin } from './api';
import { AgroError } from './agro';
import { getSessionMemberRow } from './member-session';

/** Run a member (or admin) action; maps AgroError to its status. */
export async function asMember<T>(fn: (who: { member_id: number | null; admin: boolean }) => Promise<T>, allowAdmin = true): Promise<T | Response> {
  const admin = allowAdmin ? await requireAdmin() : false;
  const m = admin ? null : await getSessionMemberRow();
  if (!admin && !m) return err('লগইন করুন (অ্যাকাউন্ট সক্রিয় থাকতে হবে)', 401);
  try {
    return await fn({ member_id: m?.id ?? null, admin });
  } catch (e) {
    return e instanceof AgroError ? err(e.message, e.status) : err('কাজটা হয়নি', 500);
  }
}

export const num = (v: string | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
