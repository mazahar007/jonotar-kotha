import { SignJWT, jwtVerify } from 'jose';

/**
 * Admin login for the /admin panel. Edge-safe (used by middleware).
 *
 * - Every admin has a username + password (table admin_users, scrypt hashes;
 *   see lib/admin-users.ts — Node only).
 * - The main owner login is always username "admin" with the ADMIN_PASSCODE
 *   env var as the password, so the owner can never be locked out.
 * - Demo mode (no Supabase, not production): password "1234".
 * Session = signed JWT in an httpOnly cookie. A database admin's session ends
 * as soon as they are deleted, switched off or their password changes.
 */

export const SESSION_COOKIE = 'jk_session';
export const DEMO_PASSCODE = '1234';
/** Username of the env-var owner login. */
export const MASTER_USERNAME = 'admin';

export interface AdminSession {
  /** admin_users.id; 0 = the env-var owner login. */
  uid: number;
  username: string;
  name: string;
  /** owner can manage other admins; admin cannot. */
  adminRole: 'owner' | 'admin';
  /** Issued-at, milliseconds. */
  iatMs: number;
}

function getSecret(): Uint8Array {
  const s =
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'demo-secret-not-for-production';
  return new TextEncoder().encode(s);
}

const env = (k: string) => (process.env[k] ?? '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();

export function isDemoMode(): boolean {
  // Same URL lookup as lib/supabase.ts (either variable name works).
  return !(env('SUPABASE_URL') || env('NEXT_PUBLIC_SUPABASE_URL')) || !env('SUPABASE_SERVICE_ROLE_KEY');
}

/** The owner password (ADMIN_PASSCODE), or null when that login must be refused. */
export function getExpectedPasscode(): string | null {
  if (process.env.ADMIN_PASSCODE) return process.env.ADMIN_PASSCODE;
  // The well-known demo passcode is for local development only — on a
  // deployed (production) site it stays refused until ADMIN_PASSCODE is set.
  if (isDemoMode() && process.env.NODE_ENV !== 'production') return DEMO_PASSCODE;
  return null;
}

export async function createSessionToken(s: Omit<AdminSession, 'iatMs'>): Promise<string> {
  return new SignJWT({ role: 'admin', uid: s.uid, username: s.username, name: s.name, adminRole: s.adminRole, iatMs: Date.now() })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecret());
}

// ---------------------------------------------------------------------------
// Revocation: is a database admin still allowed in? Checked with a plain
// fetch to Supabase REST so it also works in the edge middleware. Results are
// cached briefly so a burst of admin API calls costs one lookup.
// ---------------------------------------------------------------------------
const stillValidCache = new Map<number, { at: number; active: boolean; pwChanged: number }>();
const CACHE_MS = 20_000;

/** Drop the cached state for an admin (after an edit) so it applies at once. */
export function forgetAdminCache(uid?: number) {
  if (uid === undefined) stillValidCache.clear();
  else stillValidCache.delete(uid);
}

async function lookupAdmin(uid: number): Promise<{ active: boolean; pwChanged: number } | 'unknown'> {
  const hit = stillValidCache.get(uid);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;
  let url = env('SUPABASE_URL') || env('NEXT_PUBLIC_SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return 'unknown';
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  url = url.replace(/\/(rest|auth|storage|realtime)\/v1\/?$/i, '').replace(/\/+$/, '');
  try {
    const res = await fetch(`${url}/rest/v1/admin_users?id=eq.${uid}&select=active,pw_changed_at`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: 'no-store',
    });
    // A database hiccup must not lock every admin out: treat as unknown.
    if (!res.ok) return 'unknown';
    const rows = (await res.json()) as { active: boolean; pw_changed_at: string }[];
    const row = rows[0];
    const v = row
      ? { active: !!row.active, pwChanged: new Date(row.pw_changed_at).getTime() }
      : { active: false, pwChanged: 0 }; // deleted
    stillValidCache.set(uid, { at: Date.now(), ...v });
    return v;
  } catch {
    return 'unknown';
  }
}

/** Decode + check the session cookie. Returns the admin, or null when not logged in. */
export async function readSession(token: string | undefined): Promise<AdminSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const s: AdminSession = {
      uid: Number(payload.uid ?? 0),
      username: String(payload.username ?? MASTER_USERNAME),
      name: String(payload.name ?? 'মূল অ্যাডমিন'),
      adminRole: payload.adminRole === 'admin' ? 'admin' : 'owner',
      iatMs: Number(payload.iatMs ?? (Number(payload.iat ?? 0) * 1000)),
    };
    if (s.uid > 0) {
      const v = await lookupAdmin(s.uid);
      // pw_changed_at is set when the password changes; older sessions end.
      if (v !== 'unknown' && (!v.active || s.iatMs < v.pwChanged)) return null;
    }
    return s;
  } catch {
    return null;
  }
}

export async function verifySession(token: string | undefined): Promise<boolean> {
  return (await readSession(token)) !== null;
}
