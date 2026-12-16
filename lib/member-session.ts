import { cookies, headers } from 'next/headers';
import { MEMBER_COOKIE, verifyMemberToken } from './member-auth';
import { accessOf, areaParts, breadcrumb, getMemberRowById, locationNameMaps, rowToMember } from './members-store';
import type { MemberRow } from './members-fallback';
import type { Member } from './types';

/**
 * The logged-in member (cookie `jk_member` or header `x-member-token`)
 * whatever their account state — for their own profile, phone check,
 * emergency contacts and the chat with the admin.
 */
export async function getSessionMemberRowAnyStatus(): Promise<MemberRow | null> {
  const h = await headers();
  const c = await cookies();
  const token = h.get('x-member-token') || c.get(MEMBER_COOKIE)?.value;
  const mid = await verifyMemberToken(token ?? undefined);
  if (mid == null) return null;
  return getMemberRowById(mid);
}

export async function getSessionMemberAnyStatus(): Promise<Member | null> {
  const row = await getSessionMemberRowAnyStatus();
  return row ? rowToMember(row) : null;
}

/**
 * The logged-in member only when their account may be used: approved, not
 * on hold, not banned. Every member feature (votes, posts, likes …) goes
 * through this, so a pending / held / banned account is treated as logged out.
 */
export async function getSessionMemberRow(): Promise<MemberRow | null> {
  const row = await getSessionMemberRowAnyStatus();
  return row && accessOf(row) === 'active' ? row : null;
}

export async function getSessionMember(): Promise<Member | null> {
  const row = await getSessionMemberRow();
  return row ? rowToMember(row) : null;
}

/** Payload for the member themselves (includes their own phone + breadcrumbs). */
export async function memberSelfPayload(m: Member) {
  const maps = await locationNameMaps();
  return {
    id: m.id,
    name: m.name,
    phone: m.phone,
    email: m.email,
    account_status: m.account_status,
    phone_verified: m.phone_verified,
    email_verified: m.email_verified,
    points: m.points,
    badges: m.badges,
    show_on_leaderboard: m.show_on_leaderboard,
    home: m.home,
    current: m.current,
    is_visible: m.is_visible,
    created_at: m.created_at,
    username: m.username,
    code: m.code,
    profile: m.profile,
    avatar_url: m.profile.avatar_url,
    /** active | pending | held | banned */
    access: m.access,
    hold_until: m.hold_until,
    status_note: m.status_note,
    home_breadcrumb: breadcrumb(m.home, maps),
    current_breadcrumb: breadcrumb(m.current, maps),
    /** বিভাগ, জেলা, উপজেলা, ইউনিয়ন — for the header's area line */
    home_area: areaParts(m.home, maps),
    current_area: areaParts(m.current, maps),
  };
}

export type MemberSelfPayload = Awaited<ReturnType<typeof memberSelfPayload>>;
