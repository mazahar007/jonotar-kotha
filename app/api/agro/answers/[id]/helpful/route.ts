import { NextRequest } from 'next/server';
import { ok } from '@/lib/api';
import { AgroError, voteHelpful } from '@/lib/agro';
import { asMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** "এই উত্তর কাজে লেগেছে 👍" — once per member. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const r = await asMember(async (w) => {
    if (!w.member_id) throw new AgroError('লগইন করুন', 401);
    return { helpful: await voteHelpful(id, w.member_id) };
  }, false);
  return r instanceof Response ? r : ok(r);
}
