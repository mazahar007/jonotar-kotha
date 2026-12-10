/**
 * Public profile links: /m/<username> when the member chose one, otherwise
 * /m/<code> — a 6+ digit serial that follows registration order
 * (100001, 100002, …). Usernames must start with a letter, so they can
 * never clash with a code. Safe to import on the client.
 */
export const CODE_BASE = 100000;

export function memberCode(id: number): string {
  return String(CODE_BASE + id);
}

export function profileSlug(m: { id: number; username?: string | null }): string {
  return m.username || memberCode(m.id);
}

export function profilePath(m: { id: number; username?: string | null }): string {
  return `/m/${profileSlug(m)}`;
}

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;

const RESERVED = new Set([
  'admin', 'administrator', 'root', 'support', 'help', 'login', 'logout', 'register', 'signup',
  'dashboard', 'profile', 'settings', 'api', 'sos', 'map', 'report', 'reports', 'live', 'm',
  'jonotarkotha', 'jonotar', 'kotha', 'official', 'police', 'rab', 'govt', 'null', 'undefined',
]);

/** Lowercases and trims what the member typed. */
export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@/, '').toLowerCase();
}

/** null = valid; otherwise a Bengali error message. */
export function usernameError(u: string): string | null {
  if (u.length < USERNAME_MIN) return `কমপক্ষে ${USERNAME_MIN} অক্ষর দিন`;
  if (u.length > USERNAME_MAX) return `সর্বোচ্চ ${USERNAME_MAX} অক্ষর`;
  if (!/^[a-z]/.test(u)) return 'ইংরেজি অক্ষর (a-z) দিয়ে শুরু করুন';
  if (!/^[a-z][a-z0-9._-]*$/.test(u)) return 'শুধু ইংরেজি ছোট অক্ষর, সংখ্যা, . _ - ব্যবহার করুন';
  if (/[._-]{2}/.test(u) || /[._-]$/.test(u)) return 'চিহ্ন পরপর বা শেষে দেওয়া যাবে না';
  if (RESERVED.has(u)) return 'এই নামটি সংরক্ষিত — অন্য নাম দিন';
  return null;
}
