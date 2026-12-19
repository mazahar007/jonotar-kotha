import { err } from './api';
import { DmError } from './dm';
import { getSessionMemberRow } from './member-session';

/** Chat is member-only: a logged-in, active member acts as themselves. */
export async function asDmMember<T>(fn: (memberId: number) => Promise<T>): Promise<T | Response> {
  const m = await getSessionMemberRow();
  if (!m) return err('বার্তা পাঠাতে লগইন করুন (অ্যাকাউন্ট সক্রিয় থাকতে হবে)', 401);
  try {
    return await fn(m.id);
  } catch (e) {
    return e instanceof DmError ? err(e.message, e.status) : err('কাজটা হয়নি', 500);
  }
}
