import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { deleteSocialPost, updateSocialPost } from '@/lib/social-posts';

/**
 * Phase 30 — admin moderation of a social post.
 * PATCH  { status?: 'published'|'pending', is_important?, is_viral?, category? }
 * DELETE removes it. Both admin-only (middleware also requires the session).
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = Number((await params).id);
  if (!Number.isFinite(id)) return err('ভুল আইডি');
  const body = await req.json().catch(() => ({}));
  return (await updateSocialPost(id, body)) ? ok({ ok: true }) : err('পোস্ট পাওয়া যায়নি', 404);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const id = Number((await params).id);
  if (!Number.isFinite(id)) return err('ভুল আইডি');
  return (await deleteSocialPost(id)) ? ok({ ok: true }) : err('পোস্ট পাওয়া যায়নি', 404);
}
