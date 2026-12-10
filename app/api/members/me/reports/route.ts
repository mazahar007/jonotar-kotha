import { err, ok } from '@/lib/api';
import { getSessionMemberAnyStatus } from '@/lib/member-session';
import { getMemberReports } from '@/lib/store';

export const dynamic = 'force-dynamic';

/** The logged-in member's own reports, including ones still waiting for approval. */
export async function GET() {
  const member = await getSessionMemberAnyStatus();
  if (!member) return err('লগইন করা নেই', 401);
  return ok(await getMemberReports(member.id));
}
