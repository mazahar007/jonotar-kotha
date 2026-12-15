import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { getSessionMember } from '@/lib/member-session';
import { getRoadDetail } from '@/lib/roads-store';
import {
  createStatusRequest,
  getRequestState,
  notifyContributorsOfRequest,
} from '@/lib/status-requests';

/**
 * Phase 18 — "🔔 বর্তমান অবস্থা জানতে চাই".
 *
 * GET  /api/roads/[id]/request → { requested, pendingCount }
 *      (member optional; `requested` is per-member)
 * POST /api/roads/[id]/request → login required. Creates the request
 *      (idempotent — one active request per member per road) and notifies
 *      recent contributors via the in-app center. NO points for requesting.
 */

async function roadIdOf(params: Promise<{ id: string }>): Promise<number | null> {
  const { id } = await params;
  const n = Number(id);
  return Number.isNaN(n) ? null : n;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const roadId = await roadIdOf(params);
  if (roadId == null) return err('সঠিক আইডি দিন');
  const member = await getSessionMember().catch(() => null);
  const state = await getRequestState(roadId, member?.id ?? null);
  return ok(state);
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const roadId = await roadIdOf(params);
  if (roadId == null) return err('সঠিক আইডি দিন');
  const member = await getSessionMember();
  if (!member) return err('অনুরোধ করতে লগিন করুন', 401);

  // the one who posted the latest update doesn't need to ask about it
  const detail = await getRoadDetail(roadId);
  if (!detail) return err('পোস্টটি পাওয়া যায়নি', 404);
  if (detail.latest_update?.member_id === member.id) return err('এটা আপনার নিজের পোস্ট — অবস্থা বদলাতে নিচে আপডেট দিন', 400);
  let result: { created: boolean; pendingCount: number };
  try {
    result = await createStatusRequest(roadId, member.id);
  } catch (e) {
    console.error('status request failed', e);
    return err('অনুরোধ পাঠানো যায়নি — একটু পরে আবার চেষ্টা করুন', 500);
  }
  const { created, pendingCount } = result;
  let notified = 0;
  if (created) {
    // the request is saved even if a notification can't be sent
    try {
      notified = await notifyContributorsOfRequest(roadId, member.id);
    } catch (e) {
      console.error('status request notify failed', e);
    }
  }
  return ok({ requested: true, created, pendingCount, notified }, created ? 201 : 200);
}
