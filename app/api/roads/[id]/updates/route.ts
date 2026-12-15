import { NextRequest, NextResponse } from 'next/server';
import { err, ok } from '@/lib/api';
import { createRoadUpdate, getRoadDetail } from '@/lib/roads-store';
import { canEditRoad } from '@/lib/road-owner';
import { limitMessage, roadUpdateLimit } from '@/lib/road-limits';
import { getSessionMember } from '@/lib/member-session';
import { award } from '@/lib/points';
import { resolveAndNotifyRequesters } from '@/lib/status-requests';
import { ROAD_STATUS_LABEL, ROAD_STATUSES, type RoadStatus } from '@/lib/types';

/**
 * POST /api/roads/[id]/updates — "লাইভ আপডেট দিন".
 * Phase 14: REQUIRES a logged-in member session (401 otherwise). Demo-mode
 * sessions count as logged in. Gating choice: ANY logged-in member, NOT
 * verified-only — the demo member row is `unverified`, so verified-only
 * would break demo posting. Phase 5: one-tap presets post here too,
 * carrying `preset_key`.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await getSessionMember();
  if (!member) return err('পোস্ট করতে লগিন করুন', 401);
  const { id } = await params;
  const roadId = Number(id);
  const existing = await getRoadDetail(roadId);
  if (!existing) return err('রোড পাওয়া যায়নি', 404);
  if (!canEditRoad(member.id, existing.latest_update)) return err('এই পোস্টের অবস্থা শুধু যিনি পোস্ট করেছেন তিনিই বদলাতে পারবেন', 403);
  const limit = roadUpdateLimit(existing.updates, member.id);
  if (!limit.ok) return NextResponse.json({ error: limitMessage(limit), wait_seconds: Math.ceil(limit.waitMs / 1000), reason: limit.reason }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const status = String(body.status || '') as RoadStatus;
  if (!ROAD_STATUSES.includes(status)) return err('সঠিক অবস্থা বেছে নিন');
  const note = String(body.note || '').trim();
  if (!note) return err('আপডেটের বিবরণ লিখুন');
  const reporter = String(body.reporter_name || '').trim();
  const presetKey = body.preset_key ? String(body.preset_key).slice(0, 64) : null;
  const update = await createRoadUpdate(roadId, {
    status,
    note,
    media_url: body.media_url ? String(body.media_url) : null,
    reporter_name: reporter || member.name || 'বেনামী',
    preset_key: presetKey,
    member_id: member.id,
  });
  if (!update) return err('রোড পাওয়া যায়নি', 404);
  // Phase 15: রোড আপডেটে +১ পয়েন্ট।
  const bonus = await award(member.id, 'road_update', {
    refType: 'road_update',
    refId: `update:${update.id}`,
  });
  // Phase 18: pending "জানতে চাই" requests resolved + requesters notified.
  const notified = await resolveAndNotifyRequesters(roadId, ROAD_STATUS_LABEL[status]);
  // Return the refreshed detail so the client updates status + timeline at once.
  const detail = await getRoadDetail(roadId);
  return ok({ ...detail, newBadges: bonus.newBadges, notified }, 201);
}
