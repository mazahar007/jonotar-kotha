import { err, ok, requireAdmin } from '@/lib/api';
import { getAllBroadcasts } from '@/lib/broadcasts';
import { listAdminLiveShares } from '@/lib/live-shares';
import { listThreads } from '@/lib/member-messages';
import { getAllMemberRows, getMemberStats, getSurveyRows, rowToMember } from '@/lib/members-store';
import { listAdminComments } from '@/lib/report-comments';
import { listSocialPosts } from '@/lib/social-posts';
import { getReports, getSosAlerts } from '@/lib/store';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/overview — every number on the admin dashboard in ONE request.
 * The dashboard used to call ten APIs and download whole lists (all members, all reports …)
 * only to count them. Here the same lookups run side by side next to the database and only
 * the counts go back. A part that fails gives null (shown as "…"), never breaks the rest.
 */
export async function GET() {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const now = Date.now();
  const safe = async <T,>(f: () => Promise<T>): Promise<T | null> => {
    try {
      return await f();
    } catch {
      return null;
    }
  };
  const [reports, social, sos, comments, stats, broadcasts, surveys, live, members, threads] = await Promise.all([
    safe(() => getReports({ all: true })),
    safe(() => listSocialPosts({ status: 'pending', limit: 100 })),
    safe(() => getSosAlerts()),
    safe(() => listAdminComments()),
    safe(() => getMemberStats()),
    safe(() => getAllBroadcasts()),
    safe(() => getSurveyRows(true)),
    safe(() => listAdminLiveShares()),
    safe(() => getAllMemberRows()),
    safe(() => listThreads()),
  ]);
  const len = (x: unknown[] | null) => (x ? x.length : null);
  return ok(
    {
      reports: reports ? reports.filter((r) => r.moderation === 'pending').length : null,
      social: len(social),
      sos: len(sos),
      comments: len(comments),
      members: stats ? Number((stats as { total?: number }).total ?? 0) : null,
      broadcasts: broadcasts ? broadcasts.filter((b) => b.expires_at && new Date(b.expires_at).getTime() > now).length : null,
      surveys: surveys ? surveys.filter((s) => s.status === 'active').length : null,
      live: len(live),
      pendingMembers: members ? members.filter((r) => rowToMember(r).access === 'pending').length : null,
      unreadMsgs: threads ? threads.reduce((n, t) => n + ((t as { unread?: number }).unread ?? 0), 0) : null,
    },
  );
}
