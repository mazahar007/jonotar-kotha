import { NextRequest, NextResponse } from 'next/server';
import { err } from '@/lib/api';
import { bnNum } from '@/lib/time';
import { createSessionToken, SESSION_COOKIE } from '@/lib/auth';
import { AdminUsersError, authenticate, clearFailures, lockedFor, noteFailure } from '@/lib/admin-users';

export const runtime = 'nodejs';

/** Admin login: { username, password }. (Old clients sending { passcode } log in as "admin".) */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { username?: string; password?: string; passcode?: string };
  const username = String(body.username ?? (body.passcode !== undefined ? 'admin' : '')).trim().toLowerCase();
  const password = String(body.password ?? body.passcode ?? '');
  if (!username || !password) return err('ইউজারনেম ও পাসওয়ার্ড দিন', 400);

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'local';
  const key = `${ip}|${username}`;
  const wait = lockedFor(key);
  if (wait) return err(`অনেকবার ভুল হয়েছে — ${bnNum(wait)} মিনিট পরে আবার চেষ্টা করুন`, 429);

  let session;
  try {
    session = await authenticate(username, password);
  } catch (e) {
    if (e instanceof AdminUsersError) return err(e.message, e.status);
    return err('লগইন করা যায়নি', 500);
  }
  if (!session) {
    const left = noteFailure(key);
    return err(left > 0 ? `ইউজারনেম বা পাসওয়ার্ড ভুল (আর ${bnNum(left)} বার চেষ্টা করা যাবে)` : 'অনেকবার ভুল হয়েছে — ১৫ মিনিট পরে আবার চেষ্টা করুন', 401);
  }
  clearFailures(key);

  const token = await createSessionToken(session);
  const res = NextResponse.json({ ok: true, name: session.name });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}
