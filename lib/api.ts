import { cookies } from 'next/headers';
import { readSession, SESSION_COOKIE, verifySession, type AdminSession } from './auth';
import { getSupabase } from './supabase';

export function ok(data: unknown, status = 200) {
  return Response.json(data, { status });
}

/**
 * Public data that is the same for everyone: Vercel's CDN keeps it for `seconds`, then keeps
 * serving the old copy for `stale` more seconds while it fetches a fresh one in the background.
 * So a crowd of visitors costs one database query per period, not one per visitor.
 * Never use it for anything that depends on who is asking.
 */
export function okCached(data: unknown, seconds: number, stale = seconds * 10) {
  return Response.json(data, {
    headers: { 'Cache-Control': `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${stale}` },
  });
}

/**
 * Public data whose address gives an admin or a member something else (e.g. /api/reports shows an admin
 * the waiting ones too). Vercel's CDN looks at the address alone, so it must not keep it; the Cloudflare
 * cache (cloudflare/edge-cache.ts) never answers a logged-in admin from a stored copy, so there it may.
 * Call this ONLY for the version a visitor without a login gets.
 */
export function okShared(data: unknown, seconds: number) {
  return Response.json(data, { headers: { 'X-Jk-Share': String(seconds) } });
}

/** Something about one person: no cache anywhere may keep it. */
export function okPrivate(data: unknown) {
  return Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
}

export function err(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function requireAdmin(): Promise<boolean> {
  const c = await cookies();
  return verifySession(c.get(SESSION_COOKIE)?.value);
}

/** The logged-in admin (null when not logged in). */
export async function getAdminSession(): Promise<AdminSession | null> {
  const c = await cookies();
  return readSession(c.get(SESSION_COOKIE)?.value);
}

/**
 * A failed database call as a Bangla message that says WHY (so a real database
 * problem is never mistaken for "Supabase is not connected").
 */
export function dbErr(error: { code?: string; message?: string } | null | undefined, action: string, status = 400) {
  const code = error?.code ?? '';
  let reason = '';
  if (code === '23505') reason = 'এই তথ্য আগে থেকেই আছে (একই নাম বা slug)';
  else if (code === '23503') reason = 'সংযুক্ত এলাকা/তথ্য পাওয়া যায়নি, অথবা এটি অন্য তথ্যের সাথে যুক্ত আছে';
  else if (code === '23502') reason = 'একটি আবশ্যক ঘর খালি আছে';
  else if (code === '42501') reason = 'ডাটাবেসে এই কাজের অনুমতি নেই (service_role চাবি ঠিক আছে কিনা দেখুন)';
  else if (code === '42P01' || code === 'PGRST205') reason = 'ডাটাবেসে টেবিলটি নেই — SQL চালানো হয়েছে কি?';
  else if (code === 'PGRST116') reason = 'তথ্যটি পাওয়া যায়নি';
  else if (error?.message) reason = error.message.slice(0, 120);
  return err(reason ? `${action} — ${reason}` : action, status);
}

/** Returns the service-role Supabase client, or a 503 response when not configured. */
export function needSupa() {
  const s = getSupabase();
  if (!s) return { supa: null, res: err('Supabase কনফিগার করা হয়নি', 503) };
  return { supa: s, res: null };
}
