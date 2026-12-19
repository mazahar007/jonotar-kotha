import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { decide } from '@/lib/jobs';
import { asJobMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** The employer shortlists / rejects / hires an applicant (with an optional short message). */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const b = await req.json().catch(() => ({}));
  const r = await asJobMember((m) => decide(id, m, b.status, b.message));
  return r instanceof Response ? r : ok(r);
}
