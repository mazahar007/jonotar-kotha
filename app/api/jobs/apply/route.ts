import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { apply, withdraw } from '@/lib/jobs';
import { asJobMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Apply to a job from the site (needs a job profile). */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asJobMember((id) => apply(Number(b.listing_id), id, b.note));
  return r instanceof Response ? r : ok(r, 201);
}
/** Withdraw my application. */
export async function DELETE(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get('id'));
  const r = await asJobMember(async (m) => (await withdraw(id, m), { ok: true }));
  return r instanceof Response ? r : ok(r);
}
