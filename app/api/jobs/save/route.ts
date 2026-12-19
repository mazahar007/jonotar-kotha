import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { toggleSave } from '@/lib/jobs';
import { asJobMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Save / unsave a job. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asJobMember(async (id) => ({ saved: await toggleSave(Number(b.listing_id), id) }));
  return r instanceof Response ? r : ok(r);
}
