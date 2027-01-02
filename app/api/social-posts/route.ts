import { NextRequest } from 'next/server';
import { err, ok, requireAdmin, okPrivate, okShared } from '@/lib/api';
import { getSessionMemberRow } from '@/lib/member-session';
import { createSocialPost, listSocialPosts, validateSocialInput, type SocialInput } from '@/lib/social-posts';
import type { SocialCategory } from '@/lib/social';

/**
 * Phase 30 — সোশ্যাল মিডিয়া লাইভ পোস্ট.
 * GET  /api/social-posts?hours=12&category=train&division_id=8&district_id=1&status=pending
 *      Public feed of published posts; status=pending|all is admin-only.
 * POST /api/social-posts — admin → published at once; logged-in member →
 *      'pending' (shown after admin approval); guests → 401.
 */
function num(v: string | null): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const status = q.get('status');
  const wantsHidden = status === 'pending' || status === 'all';
  if (wantsHidden && !(await requireAdmin())) return err('অনুমতি নেই', 401);
  const hours = num(q.get('hours'));
  // Admins page through a whole week (paginated in the panel); the public feed stays capped.
  const admin = await requireAdmin();
  const maxLimit = admin ? 2000 : 100;
  const posts = await listSocialPosts({
    hours: hours && hours > 0 ? Math.min(hours, 24 * 30) : undefined,
    category: (q.get('category') || null) as SocialCategory | null,
    division_id: num(q.get('division_id')),
    district_id: num(q.get('district_id')),
    status: wantsHidden ? (status as 'pending' | 'all') : 'published',
    limit: Math.min(num(q.get('limit')) ?? 60, maxLimit),
  });
  return admin ? okPrivate(posts) : okShared(posts, 30);
}

export async function POST(req: NextRequest) {
  const isAdmin = await requireAdmin();
  const member = isAdmin ? null : await getSessionMemberRow();
  if (!isAdmin && !member) return err('পোস্ট পাঠাতে প্রথমে লগইন করুন', 401);

  const body = (await req.json().catch(() => ({}))) as SocialInput;
  const v = validateSocialInput(body);
  if ('error' in v) return err(v.error);
  // Members cannot self-flag their submission as important/viral.
  if (!isAdmin) {
    v.fields.is_important = false;
    v.fields.is_viral = false;
  }
  const post = await createSocialPost(v.fields, {
    status: isAdmin ? 'published' : 'pending',
    submitted_by: member ? member.id : null,
  });
  return ok(post, 201);
}
