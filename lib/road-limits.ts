/**
 * How often one member may update one road / spot: once every 10 minutes and
 * at most 5 times in 24 hours. Pure — the server enforces it, the page uses
 * the same rule for its countdown.
 */
export const ROAD_COOLDOWN_MS = 10 * 60_000;
export const ROAD_DAILY_MAX = 5;
const DAY = 24 * 3_600_000;

export interface RoadLimit {
  ok: boolean;
  /** ms until the next update is allowed (0 when ok) */
  waitMs: number;
  /** updates this member made here in the last 24 hours */
  usedToday: number;
  /** updates still allowed in this 24-hour window */
  left: number;
  reason: 'cooldown' | 'daily' | null;
}

export function roadUpdateLimit(
  updates: { member_id?: number | null; created_at: string }[],
  memberId: number | null | undefined,
  now = Date.now()
): RoadLimit {
  if (memberId == null) return { ok: true, waitMs: 0, usedToday: 0, left: ROAD_DAILY_MAX, reason: null };
  const mine = updates
    .filter((u) => u.member_id === memberId)
    .map((u) => new Date(u.created_at).getTime())
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => b - a);
  const today = mine.filter((t) => now - t < DAY);
  const left = Math.max(0, ROAD_DAILY_MAX - today.length);
  if (today.length >= ROAD_DAILY_MAX) {
    const oldest = today[today.length - 1];
    return { ok: false, waitMs: Math.max(0, oldest + DAY - now), usedToday: today.length, left: 0, reason: 'daily' };
  }
  const last = mine[0];
  const wait = last != null ? last + ROAD_COOLDOWN_MS - now : 0;
  if (wait > 0) return { ok: false, waitMs: wait, usedToday: today.length, left, reason: 'cooldown' };
  return { ok: true, waitMs: 0, usedToday: today.length, left, reason: null };
}

const bn = (n: number) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

/** "৯:০৫" / "২ ঘণ্টা ১০ মিনিট" */
export function waitText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.ceil((s % 3600) / 60);
    return `${bn(h)} ঘণ্টা${m ? ` ${bn(m)} মিনিট` : ''}`;
  }
  return `${bn(Math.floor(s / 60))}:${bn(s % 60).padStart(2, '০')}`;
}

export function limitMessage(l: RoadLimit): string {
  return l.reason === 'daily'
    ? `২৪ ঘণ্টায় একটি পোস্টে সর্বোচ্চ ${bn(ROAD_DAILY_MAX)} বার আপডেট দেওয়া যায় — ${waitText(l.waitMs)} পর আবার পারবেন।`
    : `একবার আপডেটের পর ১০ মিনিট অপেক্ষা করতে হয় — ${waitText(l.waitMs)} পর আবার পারবেন।`;
}
