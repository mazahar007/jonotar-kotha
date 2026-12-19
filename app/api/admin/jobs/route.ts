import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { JobError, recentReports } from '@/lib/jobs';

export const dynamic = 'force-dynamic';

/** Admin: the latest "সন্দেহজনক" reports on job posts (a post with 3 reports is already back in the pending list). */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  if (req.nextUrl.searchParams.get('what') !== 'reports') return err('what লাগবে');
  try {
    return ok(await recentReports());
  } catch (e) {
    return err(e instanceof JobError ? e.message : 'আনা যায়নি', 500);
  }
}
