import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { getProfile, saveProfile } from '@/lib/jobs';
import { asJobMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** The member's own job profile (CV): GET to read, PUT to save. */
export async function GET() {
  const r = await asJobMember((id) => getProfile(id));
  return r instanceof Response ? r : ok(r);
}
export async function PUT(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asJobMember((id) => saveProfile(id, b));
  return r instanceof Response ? r : ok(r);
}
