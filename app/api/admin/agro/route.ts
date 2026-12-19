import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import {
  activeAlerts, AgroError, answerQuestion, createAlert, deleteAlert, deleteRating, listExperts, listQuestions, listVerified, moderate,
  listSellers, listAnswers, questionUsers, recentAnswers, recentRatings, searchMembers, setExpert, setVerified,
} from '@/lib/agro';

export const dynamic = 'force-dynamic';

/** Admin lists: ?what=questions|answers|experts|alerts|verified|ratings */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const sp = req.nextUrl.searchParams;
  const cursor = Number(sp.get('cursor')) || null;
  try {
    switch (sp.get('what')) {
      case 'questions':
        return ok(await listQuestions({ status: 'all', cursor, limit: 30 }));
      case 'qa_users':
        return ok(await questionUsers(cursor));
      case 'qa_user_questions':
        return ok(await listQuestions({ status: 'all', member_id: Number(sp.get('member_id')) || -1, cursor, limit: 20 }));
      case 'qa_answers':
        return ok(await listAnswers(Number(sp.get('question_id')), cursor, Number(sp.get('limit')) || 3));
      case 'answers':
        return ok(await recentAnswers());
      case 'experts':
        return ok(await listExperts());
      case 'alerts':
        return ok(await activeAlerts({}, true));
      case 'verified':
        return ok(await listVerified());
      case 'ratings':
        return ok(await recentRatings());
      case 'sellers':
        return ok(await listSellers({ q: sp.get('q') ?? '', cursor }));
      case 'members':
        return ok(await searchMembers(sp.get('q') ?? ''));
      default:
        return err('what লাগবে');
    }
  } catch (e) {
    return err(e instanceof AgroError ? e.message : 'আনা যায়নি', e instanceof AgroError ? e.status : 500);
  }
}

/** Admin actions: { action: 'moderate' | 'expert' | 'alert' | 'alert_delete' | 'verify' | 'rating_delete', ... } */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const b = await req.json().catch(() => ({}));
  try {
    switch (b.action) {
      case 'moderate':
        await moderate(b.kind === 'answer' ? 'answer' : 'question', Number(b.id), b.op === 'show' ? 'show' : b.op === 'delete' ? 'delete' : 'hide');
        return ok({ ok: true });
      case 'expert':
        if (!Number(b.member_id)) return err('সদস্যের আইডি দিন');
        await setExpert(Number(b.member_id), b.title ?? null);
        return ok({ ok: true });
      case 'alert':
        return ok(await createAlert(b), 201);
      case 'alert_delete':
        await deleteAlert(Number(b.id));
        return ok({ ok: true });
      case 'verify':
        if (!Number(b.member_id)) return err('সদস্যের আইডি দিন');
        await setVerified(Number(b.member_id), b.on !== false, typeof b.note === 'string' ? b.note : '');
        return ok({ ok: true });
      case 'answer':
        return ok(await answerQuestion(Number(b.question_id), b.body, { member_id: null, admin: true }), 201);
      case 'rating_delete':
        await deleteRating(Number(b.id));
        return ok({ ok: true });
      default:
        return err('ভুল action');
    }
  } catch (e) {
    return err(e instanceof AgroError ? e.message : 'হয়নি', e instanceof AgroError ? e.status : 500);
  }
}
