import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { applicantsFor, myAlerts, myApplications, myJobPosts, savedJobs } from '@/lib/jobs';
import { asJobMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** The member's job desk: ?what=applied | saved | alerts | posts | applicants(&listing=&cursor=) */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const r = await asJobMember(async (id) => {
    switch (sp.get('what')) {
      case 'applied':
        return myApplications(id);
      case 'saved':
        return savedJobs(id);
      case 'alerts':
        return myAlerts(id);
      case 'posts':
        return myJobPosts(id);
      case 'applicants':
        return applicantsFor(id, Number(sp.get('listing')) || null, Number(sp.get('cursor')) || null);
      default:
        return [];
    }
  });
  return r instanceof Response ? r : ok(r);
}
