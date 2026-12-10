import { NextRequest } from 'next/server';
import { err, ok } from '@/lib/api';
import { getSessionMemberAnyStatus, memberSelfPayload } from '@/lib/member-session';
import { ProfileColumnsMissing, rowToMember, setMemberUsername, updateMemberRow } from '@/lib/members-store';
import { normalizeUsername, usernameError } from '@/lib/profile-url';
import { touchActivity } from '@/lib/points';
import type { LocationIds, MemberProfile } from '@/lib/types';

export async function GET() {
  const member = await getSessionMemberAnyStatus();
  if (!member) return err('লগইন করা নেই', 401);
  // Opening the site while logged in counts as being active (inactivity rule).
  const t = await touchActivity(member.id);
  if (t.deducted > 0) member.points = t.points;
  return ok(await memberSelfPayload(member));
}

export async function PATCH(req: NextRequest) {
  const member = await getSessionMemberAnyStatus();
  if (!member) return err('লগইন করা নেই', 401);
  const body = await req.json().catch(() => ({}));

  // Phase 35 — custom profile link (/m/<username>); '' or null clears it.
  if ('username' in body) {
    const u = typeof body.username === 'string' ? normalizeUsername(body.username) : '';
    if (u) {
      const e = usernameError(u);
      if (e) return err(e, 400);
    }
    const r = await setMemberUsername(member.id, u || null);
    if (!r.ok) {
      if (r.reason === 'taken') return err('এই লিংকটি অন্য কেউ নিয়ে নিয়েছেন — অন্য নাম দিন', 409);
      if (r.reason === 'missing_column')
        return err('ডাটাবেসে লিংকের ঘর নেই — অ্যাডমিনকে Supabase-এ schema-v24-profile-link.sql চালাতে বলুন', 503);
      return err('সদস্য পাওয়া যায়নি', 404);
    }
    member.username = r.row.username ?? null;
  }

  const patch: {
    name?: string;
    is_visible?: boolean;
    show_on_leaderboard?: boolean;
    current?: LocationIds;
    home?: LocationIds;
    profile?: Partial<MemberProfile>;
  } = {};
  if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim().slice(0, 80);
  if (typeof body.is_visible === 'boolean') patch.is_visible = body.is_visible;
  // Phase 15: লিডারবোর্ড opt-in টগল।
  if (typeof body.show_on_leaderboard === 'boolean') patch.show_on_leaderboard = body.show_on_leaderboard;
  const n = (x: unknown) => {
    const num = Number(x);
    return x != null && x !== '' && !Number.isNaN(num) ? num : null;
  };
  const loc = (v: unknown): LocationIds | undefined => {
    if (!v || typeof v !== 'object') return undefined;
    const o = v as Record<string, unknown>;
    return {
      division_id: n(o.division_id),
      district_id: n(o.district_id),
      upazila_id: n(o.upazila_id),
      thana_id: n(o.thana_id),
      union_id: n(o.union_id),
    };
  };
  patch.current = loc(body.current);
  patch.home = loc(body.home);

  // Phase 33 — dashboard profile fields (text trimmed + length-capped).
  if (body.profile && typeof body.profile === 'object') {
    const p = body.profile as Record<string, unknown>;
    const out: Partial<MemberProfile> = {};
    const txt = (k: 'bio' | 'occupation' | 'blood_group' | 'gender', max: number) => {
      if (typeof p[k] === 'string') out[k] = (p[k] as string).trim().slice(0, max);
    };
    txt('bio', 600);
    txt('occupation', 80);
    txt('blood_group', 4);
    txt('gender', 20);
    const img = (k: 'avatar_url' | 'cover_url') => {
      if (p[k] === null || p[k] === '') out[k] = null;
      // An uploaded file URL, or a compressed data-URL when storage is off.
      else if (typeof p[k] === 'string' && /^(https:\/\/|data:image\/)/.test(p[k] as string) && (p[k] as string).length < 1_200_000) out[k] = p[k] as string;
    };
    img('avatar_url');
    img('cover_url');
    if (p.birth_date === null || p.birth_date === '') out.birth_date = null;
    else if (typeof p.birth_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.birth_date)) out.birth_date = p.birth_date;
    patch.profile = out;
  }

  let row;
  try {
    row = await updateMemberRow(member.id, patch);
  } catch (e) {
    if (e instanceof ProfileColumnsMissing) {
      return err('প্রোফাইলের নতুন ঘরগুলো ডাটাবেসে নেই — অ্যাডমিনকে Supabase-এ schema-v22-moderation-profile.sql চালাতে বলুন', 503);
    }
    throw e;
  }
  if (!row) return err('সদস্য পাওয়া যায়নি', 404);
  return ok(await memberSelfPayload(rowToMember(row)));
}
