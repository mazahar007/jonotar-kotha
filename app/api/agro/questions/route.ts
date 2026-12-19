import { NextRequest } from 'next/server';
import { err, ok, okCached } from '@/lib/api';
import { AgroError, askQuestion, listQuestions } from '@/lib/agro';
import { asMember, num } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Public: questions, newest first (?district= ?upazila= ?topic= ?q= ?cursor=). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  try {
    const page = await listQuestions({ division: num(sp.get('division')), union: num(sp.get('union')), district: num(sp.get('district')), upazila: num(sp.get('upazila')), topic: sp.get('topic'), q: sp.get('q'), cursor: num(sp.get('cursor')), limit: num(sp.get('limit')) ?? undefined });
    return sp.get('fresh') ? ok(page) : okCached(page, 20, 300);
  } catch (e) {
    return err(e instanceof AgroError ? e.message : 'আনা যায়নি', e instanceof AgroError ? e.status : 500);
  }
}

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  const r = await asMember(async (w) => {
    if (!w.member_id) throw new AgroError('সদস্য হিসেবে লগইন করে প্রশ্ন করুন', 401);
    return askQuestion(b, w.member_id);
  }, false);
  return r instanceof Response ? r : ok(r, 201);
}
