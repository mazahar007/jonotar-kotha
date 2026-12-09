import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
import { getSupabase } from './supabase';
import { forgetAdminCache, getExpectedPasscode, MASTER_USERNAME, type AdminSession } from './auth';

/**
 * Admin accounts (Node only — uses crypto.scrypt). Stored in Supabase table
 * admin_users (supabase/schema-v21-admin-users.sql); kept in memory in demo
 * mode. Passwords are saved only as scrypt hashes.
 */

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export interface AdminUser {
  id: number;
  username: string;
  name: string;
  role: 'owner' | 'admin';
  active: boolean;
  last_login_at: string | null;
  created_at: string;
}
interface AdminRow extends AdminUser {
  password_hash: string;
  pw_changed_at: string;
}

const PUBLIC_COLS = 'id,username,name,role,active,last_login_at,created_at';

export const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
export const MIN_PASSWORD = 8;

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function checkPassword(pw: string, stored: string): Promise<boolean> {
  const [kind, s, h] = stored.split('$');
  if (kind !== 'scrypt' || !s || !h) return false;
  const want = Buffer.from(h, 'base64');
  const got = await scrypt(pw, Buffer.from(s, 'base64'), want.length);
  return got.length === want.length && timingSafeEqual(got, want);
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Problems a username/password would have, as a Bangla message (null = fine). */
export function validateUsername(u: string): string | null {
  if (!USERNAME_RE.test(u)) return 'ইউজারনেম ৩–৩২ অক্ষরের হবে: ছোট হাতের ইংরেজি অক্ষর, সংখ্যা, . _ -';
  if (u === MASTER_USERNAME) return `"${MASTER_USERNAME}" নামটি মূল অ্যাডমিনের জন্য সংরক্ষিত`;
  return null;
}
export function validatePassword(p: string): string | null {
  if (p.length < MIN_PASSWORD) return 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে';
  if (p.length > 200) return 'পাসওয়ার্ড অনেক লম্বা';
  return null;
}

// ---------------------------------------------------------------------------
// Demo store (no Supabase): lives only in this server process.
// ---------------------------------------------------------------------------
const demo: AdminRow[] = [];
let demoId = 0;

/** True when the admin_users table is missing (SQL not run yet). */
function isMissingTable(e: { code?: string; message?: string } | null): boolean {
  return !!e && (e.code === '42P01' || e.code === 'PGRST205' || /admin_users/.test(e.message ?? '') && /does not exist|not find/i.test(e.message ?? ''));
}

export class AdminUsersError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new AdminUsersError(
  'অ্যাডমিন ইউজারের টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v21-admin-users.sql চালান',
  503,
);

function strip(r: AdminRow): AdminUser {
  return { id: r.id, username: r.username, name: r.name, role: r.role, active: r.active, last_login_at: r.last_login_at, created_at: r.created_at };
}

export async function listAdmins(): Promise<AdminUser[]> {
  const sb = getSupabase();
  if (!sb) return demo.map(strip);
  const { data, error } = await sb.from('admin_users').select(PUBLIC_COLS).order('id');
  if (isMissingTable(error)) throw NEED_SQL;
  if (error) throw new AdminUsersError('অ্যাডমিন তালিকা আনা যায়নি', 500);
  return ((data ?? []) as AdminRow[]).map(strip);
}

async function findByUsername(username: string): Promise<AdminRow | null> {
  const sb = getSupabase();
  if (!sb) return demo.find((r) => r.username === username) ?? null;
  const { data, error } = await sb.from('admin_users').select('*').eq('username', username).maybeSingle();
  if (isMissingTable(error)) return null; // table not created yet → only the owner login works
  if (error) throw new AdminUsersError('লগইন যাচাই করা যায়নি', 500);
  return (data as AdminRow) ?? null;
}

async function findById(id: number): Promise<AdminRow | null> {
  const sb = getSupabase();
  if (!sb) return demo.find((r) => r.id === id) ?? null;
  const { data, error } = await sb.from('admin_users').select('*').eq('id', id).maybeSingle();
  if (isMissingTable(error)) throw NEED_SQL;
  if (error) throw new AdminUsersError('অ্যাডমিন খুঁজে পাওয়া যায়নি', 500);
  return (data as AdminRow) ?? null;
}

/**
 * Check a username + password. Returns the session to issue, or null.
 * "admin" + ADMIN_PASSCODE is always the owner login.
 */
export async function authenticate(usernameRaw: string, password: string): Promise<Omit<AdminSession, 'iatMs'> | null> {
  const username = usernameRaw.trim().toLowerCase();
  if (!username || !password) return null;

  if (username === MASTER_USERNAME) {
    const expected = getExpectedPasscode();
    if (!expected) throw new AdminUsersError('ADMIN_PASSCODE সেট করুন (Vercel Environment Variables)', 503);
    return sameText(password, expected) ? { uid: 0, username: MASTER_USERNAME, name: 'মূল অ্যাডমিন', adminRole: 'owner' } : null;
  }

  const row = await findByUsername(username);
  if (!row) {
    // Same work as a real check so timing does not reveal which usernames exist.
    await checkPassword(password, 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==');
    return null;
  }
  if (!(await checkPassword(password, row.password_hash))) return null;
  if (!row.active) throw new AdminUsersError('এই অ্যাকাউন্টটি বন্ধ করা আছে — মূল অ্যাডমিনের সাথে যোগাযোগ করুন', 403);

  const now = new Date().toISOString();
  const sb = getSupabase();
  if (sb) await sb.from('admin_users').update({ last_login_at: now }).eq('id', row.id);
  else row.last_login_at = now;
  return { uid: row.id, username: row.username, name: row.name || row.username, adminRole: row.role };
}

export async function createAdmin(input: { username: string; name: string; password: string; role: 'owner' | 'admin' }): Promise<AdminUser> {
  const username = input.username.trim().toLowerCase();
  const problem = validateUsername(username) ?? validatePassword(input.password);
  if (problem) throw new AdminUsersError(problem);
  const row = {
    username,
    name: input.name.trim().slice(0, 80) || username,
    role: input.role === 'owner' ? 'owner' : 'admin',
    active: true,
    password_hash: await hashPassword(input.password),
    // App clock (same clock that stamps sessions), not the database's.
    pw_changed_at: new Date(Date.now() - 1000).toISOString(),
  } as const;
  const sb = getSupabase();
  if (!sb) {
    if (demo.some((r) => r.username === username)) throw new AdminUsersError('এই ইউজারনেম আগে থেকেই আছে');
    const now = new Date().toISOString();
    const full: AdminRow = { ...row, id: ++demoId, last_login_at: null, created_at: now };
    demo.push(full);
    return strip(full);
  }
  const { data, error } = await sb.from('admin_users').insert(row).select(PUBLIC_COLS).single();
  if (isMissingTable(error)) throw NEED_SQL;
  if (error?.code === '23505') throw new AdminUsersError('এই ইউজারনেম আগে থেকেই আছে');
  if (error) throw new AdminUsersError('অ্যাডমিন যোগ করা যায়নি', 500);
  return strip(data as AdminRow);
}

export async function updateAdmin(
  id: number,
  patch: { name?: string; role?: 'owner' | 'admin'; active?: boolean; password?: string },
): Promise<AdminUser> {
  const existing = await findById(id);
  if (!existing) throw new AdminUsersError('অ্যাডমিন খুঁজে পাওয়া যায়নি', 404);
  const upd: Partial<AdminRow> = {};
  if (patch.name !== undefined) upd.name = patch.name.trim().slice(0, 80) || existing.username;
  if (patch.role !== undefined) upd.role = patch.role === 'owner' ? 'owner' : 'admin';
  if (patch.active !== undefined) upd.active = !!patch.active;
  if (patch.password !== undefined && patch.password !== '') {
    const p = validatePassword(patch.password);
    if (p) throw new AdminUsersError(p);
    upd.password_hash = await hashPassword(patch.password);
    upd.pw_changed_at = new Date().toISOString();
  }
  forgetAdminCache(id);
  const sb = getSupabase();
  if (!sb) {
    Object.assign(existing, upd);
    return strip(existing);
  }
  const { data, error } = await sb.from('admin_users').update(upd).eq('id', id).select(PUBLIC_COLS).single();
  if (error) throw new AdminUsersError('সংরক্ষণ করা যায়নি', 500);
  return strip(data as AdminRow);
}

export async function deleteAdmin(id: number): Promise<void> {
  forgetAdminCache(id);
  const sb = getSupabase();
  if (!sb) {
    const i = demo.findIndex((r) => r.id === id);
    if (i >= 0) demo.splice(i, 1);
    return;
  }
  const { error } = await sb.from('admin_users').delete().eq('id', id);
  if (isMissingTable(error)) throw NEED_SQL;
  if (error) throw new AdminUsersError('মোছা যায়নি', 500);
}

/** An admin changes their own password (needs the current one). */
export async function changeOwnPassword(id: number, current: string, next: string): Promise<void> {
  const row = await findById(id);
  if (!row) throw new AdminUsersError('অ্যাকাউন্ট খুঁজে পাওয়া যায়নি', 404);
  if (!(await checkPassword(current, row.password_hash))) throw new AdminUsersError('বর্তমান পাসওয়ার্ড ভুল', 401);
  await updateAdmin(id, { password: next });
}

// ---------------------------------------------------------------------------
// Login throttle: 5 wrong tries → locked for 15 minutes (per IP + username).
// Per server instance (best effort) — scrypt also makes guessing slow.
// ---------------------------------------------------------------------------
const attempts = new Map<string, { fails: number; until: number }>();
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;

export function lockedFor(key: string): number {
  const a = attempts.get(key);
  if (!a || a.until <= Date.now()) return 0;
  return Math.ceil((a.until - Date.now()) / 60_000);
}
export function noteFailure(key: string): number {
  const a = attempts.get(key) ?? { fails: 0, until: 0 };
  if (a.until && a.until <= Date.now()) a.fails = 0;
  a.fails += 1;
  a.until = a.fails >= MAX_FAILS ? Date.now() + LOCK_MS : 0;
  attempts.set(key, a);
  if (attempts.size > 5000) attempts.clear();
  return MAX_FAILS - a.fails;
}
export function clearFailures(key: string) {
  attempts.delete(key);
}
