import { headers } from 'next/headers';
import { err, requireAdmin } from './api';
import { AgroError } from './agro';
import { getSessionMemberRow } from './member-session';

/** Run a member (or admin) action; maps AgroError to its status. */
export async function asMember<T>(fn: (who: { member_id: number | null; admin: boolean }) => Promise<T>, allowAdmin = true): Promise<T | Response> {
  // a logged-in member always acts as themselves, even if this browser also holds the admin login;
  // the admin acts as admin only from the admin panel (or with no member login at all)
  const fromAdmin = (await headers()).get('x-as-admin') === '1';
  if (allowAdmin && fromAdmin && (await requireAdmin())) {
    try {
      return await fn({ member_id: null, admin: true });
    } catch (e) {
      return e instanceof AgroError ? err(e.message, e.status) : err('কাজটা হয়নি', 500);
    }
  }
  const m = await getSessionMemberRow();
  const admin = !m && allowAdmin ? await requireAdmin() : false;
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

/** Same idea for the jobs routes: a logged-in active member only (admin has its own routes). */
export async function asJobMember<T>(fn: (memberId: number) => Promise<T>): Promise<T | Response> {
  const { JobError } = await import('./jobs');
  const m = await getSessionMemberRow();
  if (!m) return err('লগইন করুন (অ্যাকাউন্ট সক্রিয় থাকতে হবে)', 401);
  try {
    return await fn(m.id);
  } catch (e) {
    return e instanceof JobError ? err(e.message, e.status) : err('কাজটা হয়নি', 500);
  }
}
