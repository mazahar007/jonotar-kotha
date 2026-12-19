import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { answerQuestion, getQuestion } from '@/lib/agro';
import { asMember } from '@/lib/agro-route';
import { getSessionMemberRow } from '@/lib/member-session';

export const dynamic = 'force-dynamic';

/** A question with its answers (experts first, then most helpful). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [admin, m] = await Promise.all([requireAdmin(), getSessionMemberRow()]);
  const d = await getQuestion(id, m?.id ?? null, admin).catch(() => null);
  return d ? ok(d) : err('পাওয়া যায়নি', 404);
}

/** Answer it — always as the logged-in member (the admin answers from the admin panel). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const b = await req.json().catch(() => ({}));
  const r = await asMember((w) => answerQuestion(id, b.body, w), false);
  return r instanceof Response ? r : ok(r, 201);
}
