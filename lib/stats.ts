import { getLikeState } from './points';
import { getVerifyCount, hasVoted } from './report-comments';
import { getSupabase } from './supabase';

/** Likes and "আমিও দেখেছি" for many cards at once. Keys look like "report:5". */
export type Target = { kind: 'report' | 'comment'; id: string };
const MAX = 20;

export function parseTargets(sp: URLSearchParams): Target[] {
  return (['report', 'comment'] as const)
    .flatMap((kind) => (sp.get(kind) ?? '').split(',').filter((x) => /^\d{1,15}$/.test(x)).map((id) => ({ kind, id })))
    .slice(0, MAX);
}
const idsOf = (t: Target[], kind: Target['kind']) => t.filter((x) => x.kind === kind).map((x) => x.id);

/** [likes, verifies] per target: the same answer for everyone. */
export async function countStats(targets: Target[]): Promise<Record<string, [number, number]>> {
  const out: Record<string, [number, number]> = Object.fromEntries(targets.map((t) => [`${t.kind}:${t.id}`, [0, 0]]));
  const supa = getSupabase();
  const FULL = 1000; // one answer from the database never holds more rows than this
  if (supa) {
    const rows = await Promise.all([
      ...(['report', 'comment'] as const).map((k) =>
        idsOf(targets, k).length ? supa.from('likes').select('target_id').eq('target_type', k).in('target_id', idsOf(targets, k)).limit(FULL) : null,
      ),
      idsOf(targets, 'report').length ? supa.from('report_verifications').select('report_id').in('report_id', idsOf(targets, 'report')).limit(FULL) : null,
    ]);
    if (rows.every((r) => !r || (!r.error && r.data && r.data.length < FULL))) {
      (['report', 'comment'] as const).forEach((k, i) => {
        for (const r of (rows[i]?.data ?? []) as { target_id: string | number }[]) out[`${k}:${r.target_id}`][0]++;
      });
      for (const r of (rows[2]?.data ?? []) as { report_id: number }[]) out[`report:${r.report_id}`][1]++;
      return out;
    }
  }
  // very popular ones (or no database): count each by itself
  await Promise.all(
    targets.map(async (t) => {
      const [like, verifies] = await Promise.all([getLikeState(null, t.kind, t.id), t.kind === 'report' ? getVerifyCount(Number(t.id)) : 0]);
      out[`${t.kind}:${t.id}`] = [like.count, verifies];
    }),
  );
  return out;
}

/** What this one visitor pressed. Never cached. */
export async function myStats(targets: Target[], memberId: number | null, voterKey: string | null) {
  const liked: string[] = [];
  const voted: string[] = [];
  const supa = getSupabase();
  const reports = idsOf(targets, 'report');
  if (supa) {
    const [l, v] = await Promise.all([
      memberId != null ? supa.from('likes').select('target_type,target_id').eq('member_id', memberId).in('target_id', targets.map((t) => t.id)) : null,
      voterKey && reports.length ? supa.from('report_verifications').select('report_id').eq('voter_key', voterKey).in('report_id', reports) : null,
    ]);
    const asked = new Set(targets.map((t) => `${t.kind}:${t.id}`));
    for (const r of (l?.data ?? []) as { target_type: string; target_id: string | number }[]) if (asked.has(`${r.target_type}:${r.target_id}`)) liked.push(`${r.target_type}:${r.target_id}`);
    for (const r of (v?.data ?? []) as { report_id: number }[]) voted.push(`report:${r.report_id}`);
    return { liked, voted };
  }
  await Promise.all(
    targets.map(async (t) => {
      if (memberId != null && (await getLikeState(memberId, t.kind, t.id)).liked) liked.push(`${t.kind}:${t.id}`);
      if (t.kind === 'report' && voterKey && (await hasVoted(Number(t.id), voterKey))) voted.push(`report:${t.id}`);
    }),
  );
  return { liked, voted };
}
