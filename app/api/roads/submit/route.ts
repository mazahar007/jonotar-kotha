import { NextRequest, NextResponse } from 'next/server';
import { err, ok } from '@/lib/api';
import { getSessionMember } from '@/lib/member-session';
import { award } from '@/lib/points';
import { canEditRoad } from '@/lib/road-owner';
import { limitMessage, roadUpdateLimit } from '@/lib/road-limits';
import { createRoad, createRoadUpdate, getRoadDetail, getRoadRows } from '@/lib/roads-store';
import { validStatuses } from '@/lib/roads-store';
import { resolveAndNotifyRequesters } from '@/lib/status-requests';
import { ROAD_STATUS_LABEL, ROAD_STATUSES, type RoadStatus } from '@/lib/types';

function numOrNull(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

/**
 * POST /api/roads/submit — Phase 17 "অবস্থা জানান" submit page.
 * Phase 18: accepts `statuses[]` (1–3, multi-select on the submit page).
 * A logged-in member posts a condition update; optionally creates the
 * place (road/spot) first. One award (+1 road_update) per successful post.
 *
 * Body: { road_id?, name?, kind?, division_id, district_id, upazila_id,
 *         thana_id, union_id, status?, statuses?, note?, media_url?, preset_key? }
 */
export async function POST(req: NextRequest) {
  const member = await getSessionMember();
  if (!member) return err('পোস্ট করতে লগিন করুন', 401);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  // Phase 18 — multi-select (1–3). Legacy clients send a single `status`.
  const rawList = (Array.isArray(body.statuses) ? body.statuses : [body.status])
    .map((s) => String(s ?? ''))
    .filter((s) => s !== '');
  if (rawList.length === 0) return err('অবস্থা বেছে নিন');
  if (rawList.length > 3) return err('সর্বোচ্চ ৩টি অবস্থা বেছে নেওয়া যাবে');
  const statuses = validStatuses(rawList, rawList[0] as RoadStatus);
  if (!(ROAD_STATUSES as string[]).includes(statuses[0])) return err('সঠিক অবস্থা বেছে নিন');
  const status = statuses[0];

  const presetKey = body.preset_key ? String(body.preset_key).slice(0, 64) : null;
  const note = String(body.note || '').trim() || (presetKey ? presetLabelFallback(presetKey) : '');
  if (!note) return err('অবস্থা বেছে নিন অথবা নোট লিখুন');

  let roadId = numOrNull(body.road_id);
  if (roadId == null) {
    const name = String(body.name || '').trim();
    if (!name) return err('জায়গার নাম দিন');
    const kind = body.kind === 'spot' ? 'spot' : 'road';
    const road = await createRoad({
      name: name.slice(0, 120),
      kind,
      locality_name: kind === 'spot' ? name.slice(0, 120) : null,
      from_place: null,
      to_place: null,
      division_id: numOrNull(body.division_id),
      district_id: numOrNull(body.district_id),
      upazila_id: numOrNull(body.upazila_id),
      thana_id: numOrNull(body.thana_id),
      union_id: numOrNull(body.union_id),
    });
    roadId = road.id;
  } else {
    const rows = await getRoadRows();
    if (!rows.some((r) => r.id === roadId)) return err('জায়গা পাওয়া যায়নি', 404);
    const cur = await getRoadDetail(roadId);
    if (!canEditRoad(member.id, cur ? cur.latest_update : null)) return err('এই পোস্টের অবস্থা শুধু যিনি পোস্ট করেছেন তিনিই বদলাতে পারবেন', 403);
    const limit = roadUpdateLimit(cur?.updates ?? [], member.id);
    if (!limit.ok) return NextResponse.json({ error: limitMessage(limit), wait_seconds: Math.ceil(limit.waitMs / 1000), reason: limit.reason }, { status: 429 });
  }

  const update = await createRoadUpdate(roadId, {
    status,
    statuses,
    note: note.slice(0, 500),
    media_url: body.media_url ? String(body.media_url).slice(0, 500) : null,
    reporter_name: member.name || 'বেনামী',
    preset_key: presetKey,
    member_id: member.id,
  });
  if (!update) return err('পোস্ট করা যায়নি', 500);

  // Phase 15: +১ পয়েন্ট (একবারই — refId দিয়ে idempotent)।
  const bonus = await award(member.id, 'road_update', {
    refType: 'road_update',
    refId: `update:${update.id}`,
  });

  // Phase 18: pending "জানতে চাই" requests resolved + requesters notified.
  const statusLabels = statuses.map((s) => ROAD_STATUS_LABEL[s]).join(' · ');
  const notified = await resolveAndNotifyRequesters(roadId, statusLabels);

  const detail = await getRoadDetail(roadId);
  return ok({ roadId, detail, newBadges: bonus.newBadges, notified }, 201);
}

function presetLabelFallback(key: string): string {
  // Light fallback if the client sent a preset key but no note text.
  return key.replace(/_/g, ' ');
}
