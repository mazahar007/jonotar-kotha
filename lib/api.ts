import { cookies } from 'next/headers';
import { readSession, SESSION_COOKIE, verifySession, type AdminSession } from './auth';
import { getSupabase } from './supabase';

export function ok(data: unknown, status = 200) {
  return Response.json(data, { status });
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
