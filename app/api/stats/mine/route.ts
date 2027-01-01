import { NextRequest } from 'next/server';
import { okPrivate } from '@/lib/api';
import { getSessionMember } from '@/lib/member-session';
import { myStats, parseTargets } from '@/lib/stats';

export const dynamic = 'force-dynamic';

/** GET /api/stats/mine?report=1,2&voter_key=a:… → what this visitor liked and verified. Never cached. */
export async function GET(req: NextRequest) {
  const member = await getSessionMember();
  // a member's votes belong to the session, not to a key anyone can type
  const typed = req.nextUrl.searchParams.get('voter_key')?.trim() ?? '';
  const key = member ? `m:${member.id}` : /^a:.{1,62}$/.test(typed) ? typed : null;
  return okPrivate(await myStats(parseTargets(req.nextUrl.searchParams), member?.id ?? null, key));
}
