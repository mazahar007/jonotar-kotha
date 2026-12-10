import { err, ok } from '@/lib/api';
import { getSessionMemberAnyStatus } from '@/lib/member-session';
import { getMemberResponseRows, getSurveyRow, locationNameMaps, surveyWithState } from '@/lib/members-store';

export const dynamic = 'force-dynamic';

/** Only the surveys this member has answered (with their vote + results). */
export async function GET() {
  const member = await getSessionMemberAnyStatus();
  if (!member) return err('লগইন করা নেই', 401);
  const [responses, maps] = await Promise.all([getMemberResponseRows(member.id), locationNameMaps()]);
  const out = [];
  for (const r of responses) {
    const s = await getSurveyRow(r.survey_id);
    if (!s) continue;
    out.push({ ...(await surveyWithState(s, member, maps)), voted_at: r.created_at });
  }
  return ok(out);
}
