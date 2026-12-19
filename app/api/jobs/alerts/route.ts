import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { addAlert, removeAlert } from '@/lib/jobs';
import { asJobMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asJobMember((id) => addAlert(id, b));
  return r instanceof Response ? r : ok(r, 201);
}
export async function DELETE(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get('id'));
  const r = await asJobMember(async (m) => (await removeAlert(id, m), { ok: true }));
  return r instanceof Response ? r : ok(r);
}
