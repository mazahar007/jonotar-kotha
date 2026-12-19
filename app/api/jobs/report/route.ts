import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { reportListing } from '@/lib/jobs';
import { asJobMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Report a suspicious post (three members' reports send it back to the admin for review). */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asJobMember((id) => reportListing(Number(b.listing_id), id, b.reason));
  return r instanceof Response ? r : ok(r, 201);
}
