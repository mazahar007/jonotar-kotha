import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { listMessages, sendDm } from '@/lib/dm';
import { asDmMember } from '@/lib/dm-route';

export const dynamic = 'force-dynamic';

const n = (v: string | null) => {
  const x = Number(v);
  return Number.isInteger(x) && x > 0 ? x : undefined;
};

/** Messages of one conversation. ?after=<id> polls for new ones, ?before=<id> loads older. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const sp = req.nextUrl.searchParams;
  const r = await asDmMember((me) => listMessages(me, id, { after: n(sp.get('after')), before: n(sp.get('before')) }));
  return r instanceof Response ? r : ok(r);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const b = await req.json().catch(() => ({}));
  const r = await asDmMember((me) => sendDm(me, id, b.body));
  return r instanceof Response ? r : ok(r, 201);
}
