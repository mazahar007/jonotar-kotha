import { NextRequest, NextResponse } from 'next/server';
import { err, getAdminSession } from '@/lib/api';
import { createSessionToken, SESSION_COOKIE } from '@/lib/auth';
import { AdminUsersError, changeOwnPassword } from '@/lib/admin-users';

export const runtime = 'nodejs';

/** The logged-in admin changes their own password: { current, next }. */
export async function POST(req: NextRequest) {
  const s = await getAdminSession();
  if (!s) return err('লগইন করা নেই', 401);
  if (s.uid === 0) return err('মূল অ্যাডমিনের পাসওয়ার্ড Vercel-এর ADMIN_PASSCODE থেকে বদলাতে হয়', 400);
  const { current, next } = (await req.json().catch(() => ({}))) as { current?: string; next?: string };
  try {
    await changeOwnPassword(s.uid, String(current ?? ''), String(next ?? ''));
  } catch (e) {
    if (e instanceof AdminUsersError) return err(e.message, e.status);
    return err('পাসওয়ার্ড বদলানো যায়নি', 500);
  }
  // Older sessions (other devices) end; this device gets a fresh one.
  const token = await createSessionToken({ uid: s.uid, username: s.username, name: s.name, adminRole: s.adminRole });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 });
  return res;
}
