import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { JobError, jobMeta } from '@/lib/jobs';
import { getSessionMemberRow } from '@/lib/member-session';

export const dynamic = 'force-dynamic';

/** What the viewer already did with this job + the employer's name and badge. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const m = await getSessionMemberRow();
  try {
    return ok(await jobMeta(id, m?.id ?? null));
  } catch (e) {
    return e instanceof JobError ? err(e.message, e.status) : err('আনা যায়নি', 500);
  }
}
