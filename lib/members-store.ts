import { CODE_BASE, memberCode } from './profile-url';
import { getSupabase } from './supabase';
import { getDistricts, getDivisions, getThanas, getUnions, getUpazilas } from './store';
import { demoDb, type MemberRow, type SurveyResponseRow, type SurveyRow } from './members-fallback';
import type {
  AmarElakaData,
  LocationIds,
  Member,
  Survey,
  SurveyBreakdown,
  SurveyResults,
  SurveyTargetLevel,
  SurveyWithState,
} from './types';

/**
 * Phase 3 data layer: members, surveys, responses.
 * Supabase first (service role); any failure falls back to the in-memory
 * demo store so the app never 500s before schema-v3 has been run.
 */

/* ---------- row <-> domain ---------- */

function ids(r: MemberRow, p: 'home' | 'current'): LocationIds {
  return {
    division_id: r[`${p}_division_id`],
    district_id: r[`${p}_district_id`],
    upazila_id: r[`${p}_upazila_id`],
    thana_id: r[`${p}_thana_id`],
    union_id: r[`${p}_union_id`],
  };
}

/** What a member account may do right now (pending / held / banned block member features). */
export function accessOf(r: Pick<MemberRow, 'status' | 'hold_until'>): import('./types').MemberAccess {
  if (r.status === 'banned') return 'banned';
  if (r.status === 'pending') return 'pending';
  if (r.hold_until && new Date(r.hold_until).getTime() > Date.now()) return 'held';
  return 'active';
}

export function rowToMember(r: MemberRow): Member {
  return {
    access: accessOf(r),
    status: r.status ?? 'active',
    hold_until: r.hold_until ?? null,
    status_note: r.status_note ?? '',
    id: r.id,
    username: r.username ?? null,
    code: memberCode(r.id),
    name: r.name,
    phone: r.phone ?? null,
    email: r.email ?? null,
    phone_verified: r.phone_verified ?? false,
    email_verified: r.email_verified ?? false,
    account_status: r.account_status ?? 'unverified',
    points: r.points ?? 0,
    badges: r.badges ?? [],
    show_on_leaderboard: r.show_on_leaderboard !== false,
    home: ids(r, 'home'),
    current: ids(r, 'current'),
    is_visible: r.is_visible,
    created_at: r.created_at,
    updated_at: r.updated_at,
    profile: {
      avatar_url: r.avatar_url ?? null,
      cover_url: r.cover_url ?? null,
      bio: r.bio ?? '',
      occupation: r.occupation ?? '',
      blood_group: r.blood_group ?? '',
      gender: r.gender ?? '',
      birth_date: r.birth_date ?? null,
    },
  };
}

function flat(prefix: 'home' | 'current', v: LocationIds) {
  return {
    [`${prefix}_division_id`]: v.division_id,
    [`${prefix}_district_id`]: v.district_id,
    [`${prefix}_upazila_id`]: v.upazila_id,
    [`${prefix}_thana_id`]: v.thana_id,
    [`${prefix}_union_id`]: v.union_id,
  };
}

/* ---------- location name resolution ---------- */

interface NameMaps {
  division: Map<number, string>;
  district: Map<number, string>;
  upazila: Map<number, string>;
  thana: Map<number, string>;
  union: Map<number, string>;
}

export async function locationNameMaps(): Promise<NameMaps> {
  const [divs, dists, ups, ths, uns] = await Promise.all([
    getDivisions(),
    getDistricts(),
    getUpazilas(),
    getThanas(),
    getUnions(),
  ]);
  const m = <T extends { id: number; name_bn: string }>(rows: T[]) =>
    new Map(rows.map((r) => [r.id, r.name_bn]));
  return { division: m(divs), district: m(dists), upazila: m(ups), thana: m(ths), union: m(uns) };
}

/** "(ইউনিয়ন/থানা,) উপজেলা, জেলা" — the breadcrumb used across the app. */
export function breadcrumb(v: LocationIds, maps: NameMaps): string {
  const parts: string[] = [];
  const local = v.union_id ? maps.union.get(v.union_id) : v.thana_id ? maps.thana.get(v.thana_id) : null;
  if (local) parts.push(local);
  if (v.upazila_id && maps.upazila.get(v.upazila_id)) parts.push(maps.upazila.get(v.upazila_id)!);
  if (v.district_id && maps.district.get(v.district_id)) parts.push(maps.district.get(v.district_id)!);
  if (parts.length === 0 && v.division_id && maps.division.get(v.division_id)) {
    parts.push(maps.division.get(v.division_id)!);
  }
  return parts.join(', ');
}

/** What the header shows for an area: the উপজেলা when it is filled in, else the জেলা, else ''. */
export function placeName(v: LocationIds, maps: NameMaps): string {
  if (v.upazila_id && maps.upazila.get(v.upazila_id)) return maps.upazila.get(v.upazila_id)!;
  if (v.district_id && maps.district.get(v.district_id)) return maps.district.get(v.district_id)!;
  return '';
}

/* ---------- members ---------- */

export async function getAllMemberRows(): Promise<MemberRow[]> {
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('members').select('*').order('created_at', { ascending: false });
      if (!error && data) return data as MemberRow[];
    } catch {
      /* fall through to demo */
    }
  }
  return [...demoDb().members];
}

export async function getMemberRowById(id: number): Promise<MemberRow | null> {
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('members').select('*').eq('id', id).maybeSingle();
      if (!error) return (data as MemberRow) ?? null;
    } catch {
      /* fall through */
    }
  }
  const all = await getAllMemberRows();
  return all.find((m) => m.id === id) ?? null;
}

/**
 * /m/<slug>: a username (starts with a letter) or a code (100000 + id).
 * Small legacy numbers (/m/1) are old id links — `legacy` tells the page to
 * redirect them to the canonical link.
 */
export async function getMemberRowBySlug(slug: string): Promise<{ row: MemberRow; legacy: boolean } | null> {
  const s = decodeURIComponent(slug).trim().toLowerCase();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    const legacy = n < CODE_BASE;
    const id = legacy ? n : n - CODE_BASE;
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    const row = await getMemberRowById(id);
    return row ? { row, legacy } : null;
  }
  if (!/^[a-z][a-z0-9._-]{1,29}$/.test(s)) return null;
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('members').select('*').ilike('username', s).maybeSingle();
      if (!error) return data ? { row: data as MemberRow, legacy: false } : null;
    } catch {
      /* fall through */
    }
  }
  const all = await getAllMemberRows();
  const row = all.find((m) => (m.username ?? '').toLowerCase() === s);
  return row ? { row, legacy: false } : null;
}

/** Set (or clear with null) a member's custom profile link. */
export async function setMemberUsername(
  id: number,
  username: string | null
): Promise<{ ok: true; row: MemberRow } | { ok: false; reason: 'taken' | 'missing_column' | 'not_found' }> {
  const supa = getSupabase();
  if (supa) {
    try {
      if (username) {
        const { data: other, error: e1 } = await supa.from('members').select('id').ilike('username', username).maybeSingle();
        if (e1 && (e1.code === '42703' || e1.code === 'PGRST204')) return { ok: false, reason: 'missing_column' };
        if (other && other.id !== id) return { ok: false, reason: 'taken' };
      }
      const { data, error } = await supa
        .from('members')
        .update({ username, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (!error && data) return { ok: true, row: data as MemberRow };
      if (error?.code === '23505') return { ok: false, reason: 'taken' };
      if (error && (error.code === '42703' || error.code === 'PGRST204')) return { ok: false, reason: 'missing_column' };
    } catch {
      /* fall through to demo */
    }
  }
  const db = demoDb();
  if (username && db.members.some((m) => m.id !== id && (m.username ?? '').toLowerCase() === username)) {
    return { ok: false, reason: 'taken' };
  }
  const m = db.members.find((x) => x.id === id);
  if (!m) return { ok: false, reason: 'not_found' };
  m.username = username;
  return { ok: true, row: m };
}

export async function getMemberRowByPhone(phone: string): Promise<MemberRow | null> {
  const all = await getAllMemberRows();
  return all.find((m) => m.phone === phone) ?? null;
}

export async function getMemberRowByEmail(email: string): Promise<MemberRow | null> {
  const all = await getAllMemberRows();
  const e = email.toLowerCase();
  return all.find((m) => (m.email ?? '').toLowerCase() === e) ?? null;
}

export async function createMemberRow(input: {
  name: string;
  phone: string;
  home: LocationIds;
  current: LocationIds;
  is_visible: boolean;
}): Promise<MemberRow> {
  const now = new Date().toISOString();
  const row = {
    name: input.name,
    phone: input.phone,
    ...(flat('home', input.home) as object),
    ...(flat('current', input.current) as object),
    is_visible: input.is_visible,
    created_at: now,
    updated_at: now,
  };
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('members').insert(row).select().single();
      if (!error && data) return data as MemberRow;
    } catch {
      /* fall through to demo */
    }
  }
  const db = demoDb();
  const demoRow: MemberRow = { id: db.nextMemberId++, ...(row as object) } as MemberRow;
  db.members.unshift(demoRow);
  return demoRow;
}

/* ---------- Phase 13 auth members (OTP-based, phone and/or email) ---------- */

/** Create a member via the OTP register flow (phone optional, email optional). */
export async function createAuthMemberRow(input: {
  name: string;
  phone: string | null;
  email: string | null;
}): Promise<MemberRow> {
  const now = new Date().toISOString();
  const { getMemberApprovalRequired } = await import('./settings');
  const status: 'pending' | 'active' = (await getMemberApprovalRequired()) ? 'pending' : 'active';
  const row = {
    status,
    name: input.name,
    phone: input.phone,
    email: input.email,
    phone_verified: false,
    email_verified: false,
    account_status: 'unverified' as const,
    points: 0,
    badges: [] as string[],
    home_division_id: null,
    home_district_id: null,
    home_upazila_id: null,
    home_thana_id: null,
    home_union_id: null,
    current_division_id: null,
    current_district_id: null,
    current_upazila_id: null,
    current_thana_id: null,
    current_union_id: null,
    is_visible: true,
    // Phase 15: leaderboard opt-in defaults to true.
    show_on_leaderboard: true,
    created_at: now,
    updated_at: now,
  };
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('members').insert(row).select().single();
      if (!error && data) return data as MemberRow;
      // schema-v23 not run yet → no status column: register without it.
      if (error && (error.code === 'PGRST204' || error.code === '42703')) {
        const { status: _s, ...noStatus } = row;
        void _s;
        const retry = await supa.from('members').insert(noStatus).select().single();
        if (!retry.error && retry.data) return retry.data as MemberRow;
      }
      /* fall through to demo (e.g. schema-v13 columns not run yet) */
    } catch {
      /* fall through */
    }
  }
  const db = demoDb();
  const demoRow: MemberRow = { id: db.nextMemberId++, ...row };
  db.members.unshift(demoRow);
  return demoRow;
}

/**
 * Apply OTP verification results to a member.
 * The user's exact rule: phone verified → account_status='verified';
 * email-only verified → stays 'unverified' until a phone is verified.
 */
export async function markChannelVerified(
  id: number,
  channel: 'sms' | 'email',
  /** The verified address: saved as the phone (sms) or the email (email). */
  destination?: string | null
): Promise<MemberRow | null> {
  const row = await getMemberRowById(id);
  if (!row) return null;
  const phoneVerified = channel === 'sms' ? true : (row.phone_verified ?? false);
  const emailVerified = channel === 'email' ? true : (row.email_verified ?? false);
  const dbPatch: Record<string, unknown> = {
    phone_verified: phoneVerified,
    email_verified: emailVerified,
    // user's exact rule: verified status requires a verified phone
    account_status: phoneVerified ? 'verified' : 'unverified',
    updated_at: new Date().toISOString(),
  };
  if (destination) {
    if (channel === 'sms') dbPatch.phone = destination;
    else dbPatch.email = destination.toLowerCase();
  }

  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('members').update(dbPatch).eq('id', id).select().single();
      if (!error && data) return data as MemberRow;
    } catch {
      /* fall through to demo */
    }
  }
  const db = demoDb();
  const m = db.members.find((x) => x.id === id);
  if (!m) return null;
  Object.assign(m, dbPatch);
  return m;
}

/** Thrown when the dashboard profile columns are missing (schema-v22 not run). */
export class ProfileColumnsMissing extends Error {}

export async function updateMemberRow(
  id: number,
  patch: Partial<{
    name: string;
    is_visible: boolean;
    show_on_leaderboard: boolean;
    current: LocationIds;
    home: LocationIds;
    profile: Partial<import('./types').MemberProfile>;
  }>
): Promise<MemberRow | null> {
  const dbRow: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) dbRow.name = patch.name;
  if (patch.is_visible !== undefined) dbRow.is_visible = patch.is_visible;
  if (patch.show_on_leaderboard !== undefined) dbRow.show_on_leaderboard = patch.show_on_leaderboard;
  if (patch.current) Object.assign(dbRow, flat('current', patch.current));
  if (patch.home) Object.assign(dbRow, flat('home', patch.home));
  if (patch.profile) Object.assign(dbRow, patch.profile);

  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('members').update(dbRow).eq('id', id).select().single();
      if (!error && data) return data as MemberRow;
      // A profile column that does not exist yet → tell the owner to run the SQL
      // (never silently "save" into the in-memory demo store on a live site).
      if (error && (error.code === 'PGRST204' || error.code === '42703')) throw new ProfileColumnsMissing(error.message);
    } catch (e) {
      if (e instanceof ProfileColumnsMissing) throw e;
      /* fall through to demo */
    }
  }
  const db = demoDb();
  const m = db.members.find((x) => x.id === id);
  if (!m) return null;
  Object.assign(m, dbRow);
  return m;
}

/* ---------- surveys ---------- */

export async function getSurveyRows(onlyActive = false): Promise<SurveyRow[]> {
  const supa = getSupabase();
  if (supa) {
    try {
      let q = supa.from('surveys').select('*').order('created_at', { ascending: false });
      if (onlyActive) q = q.eq('status', 'active');
      const { data, error } = await q;
      if (!error && data) return data as SurveyRow[];
    } catch {
      /* fall through to demo */
    }
  }
  const all = [...demoDb().surveys].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return onlyActive ? all.filter((s) => s.status === 'active') : all;
}

export async function getSurveyRow(id: number): Promise<SurveyRow | null> {
  const all = await getSurveyRows();
  return all.find((s) => s.id === id) ?? null;
}

export async function createSurveyRow(input: {
  question: string;
  options: string[];
  target_level: SurveyTargetLevel;
  target_id: number | null;
}): Promise<SurveyRow> {
  const row = { ...input, status: 'active' as const, created_at: new Date().toISOString() };
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('surveys').insert(row).select().single();
      if (!error && data) return data as SurveyRow;
    } catch {
      /* fall through to demo */
    }
  }
  const db = demoDb();
  const demoRow: SurveyRow = { id: db.nextSurveyId++, ...row };
  db.surveys.unshift(demoRow);
  return demoRow;
}

export async function updateSurveyRow(
  id: number,
  patch: Partial<{ question: string; options: string[]; status: 'active' | 'closed'; target_level: SurveyTargetLevel; target_id: number | null }>
): Promise<SurveyRow | null> {
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('surveys').update(patch).eq('id', id).select().single();
      if (!error && data) return data as SurveyRow;
    } catch {
      /* fall through to demo */
    }
  }
  const db = demoDb();
  const s = db.surveys.find((x) => x.id === id);
  if (!s) return null;
  Object.assign(s, patch);
  return s;
}

export async function deleteSurveyRow(id: number): Promise<boolean> {
  const supa = getSupabase();
  if (supa) {
    try {
      const { error } = await supa.from('surveys').delete().eq('id', id);
      if (!error) return true;
    } catch {
      /* fall through to demo */
    }
  }
  const db = demoDb();
  const before = db.surveys.length;
  db.surveys = db.surveys.filter((s) => s.id !== id);
  db.responses = db.responses.filter((r) => r.survey_id !== id);
  return db.surveys.length < before;
}

/* ---------- responses ---------- */

export async function getResponseRows(surveyId: number, memberId?: number): Promise<SurveyResponseRow[]> {
  const supa = getSupabase();
  if (supa) {
    try {
      // The database gives at most 1,000 rows at a time; a popular survey has more answers than that.
      const PAGE = 1000;
      const rows: SurveyResponseRow[] = [];
      for (let from = 0; ; from += PAGE) {
        let q = supa.from('survey_responses').select('*').eq('survey_id', surveyId);
        if (memberId !== undefined) q = q.eq('member_id', memberId);
        const { data, error } = await q.order('id').range(from, from + PAGE - 1);
        if (error || !data) throw error;
        rows.push(...(data as SurveyResponseRow[]));
        if (data.length < PAGE) return rows;
      }
    } catch {
      /* fall through to demo */
    }
  }
  return demoDb().responses.filter((r) => r.survey_id === surveyId && (memberId === undefined || r.member_id === memberId));
}

/** All survey answers one member has given (newest first). */
export async function getMemberResponseRows(memberId: number): Promise<SurveyResponseRow[]> {
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa
        .from('survey_responses')
        .select('*')
        .eq('member_id', memberId)
        .order('created_at', { ascending: false });
      if (!error && data) return data as SurveyResponseRow[];
    } catch {
      /* fall through to demo */
    }
  }
  return demoDb()
    .responses.filter((r) => r.member_id === memberId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function addResponseRow(
  survey: SurveyRow,
  member: MemberRow,
  optionIndex: number
): Promise<{ ok: true } | { ok: false; reason: 'already' | 'invalid' }> {
  if (optionIndex < 0 || optionIndex >= survey.options.length) return { ok: false, reason: 'invalid' };
  const row = {
    survey_id: survey.id,
    member_id: member.id,
    option_index: optionIndex,
    home_thana_id: member.home_thana_id,
    home_union_id: member.home_union_id,
    created_at: new Date().toISOString(),
  };
  const supa = getSupabase();
  if (supa) {
    try {
      const { error } = await supa.from('survey_responses').insert(row);
      if (!error) return { ok: true };
      if ((error as { code?: string }).code === '23505') return { ok: false, reason: 'already' };
      // Table missing etc. — fall through to the demo store.
    } catch {
      /* fall through to demo */
    }
  }
  const db = demoDb();
  if (db.responses.some((r) => r.survey_id === survey.id && r.member_id === member.id)) {
    return { ok: false, reason: 'already' };
  }
  db.responses.push({ id: db.nextResponseId++, ...row });
  return { ok: true };
}

/* ---------- survey logic ---------- */

export function memberInScope(member: Member, s: SurveyRow): boolean {
  switch (s.target_level) {
    case 'all':
      return true;
    case 'division':
      return member.home.division_id === s.target_id;
    case 'district':
      return member.home.district_id === s.target_id;
    case 'upazila':
      return member.home.upazila_id === s.target_id;
    case 'thana':
      return member.home.thana_id === s.target_id;
    case 'union':
      return member.home.union_id === s.target_id;
  }
}

export function targetLabel(s: SurveyRow, maps: NameMaps): string {
  if (s.target_level === 'all' || s.target_id == null) return 'সারা দেশ';
  const name =
    s.target_level === 'division'
      ? maps.division.get(s.target_id)
      : s.target_level === 'district'
        ? maps.district.get(s.target_id)
        : s.target_level === 'upazila'
          ? maps.upazila.get(s.target_id)
          : s.target_level === 'thana'
            ? maps.thana.get(s.target_id)
            : maps.union.get(s.target_id);
  const suffix = {
    division: 'বিভাগ',
    district: 'জেলা',
    upazila: 'উপজেলা',
    thana: 'থানা',
    union: 'ইউনিয়ন',
  }[s.target_level];
  return name ? `${name} ${suffix}` : 'সারা দেশ';
}

export function rowToSurvey(s: SurveyRow, maps: NameMaps): Survey {
  return {
    id: s.id,
    question: s.question,
    options: s.options,
    target_level: s.target_level,
    target_id: s.target_id,
    target_label: targetLabel(s, maps),
    status: s.status,
    created_at: s.created_at,
  };
}

export function computeResults(s: SurveyRow, responses: SurveyResponseRow[]): SurveyResults {
  const counts = s.options.map(() => 0);
  for (const r of responses) if (r.option_index >= 0 && r.option_index < counts.length) counts[r.option_index]++;
  const total = responses.length;
  return {
    total,
    per_option: s.options.map((option, i) => ({
      option,
      count: counts[i],
      pct: total ? Math.round((counts[i] / total) * 100) : 0,
    })),
  };
}

export function computeBreakdown(s: SurveyRow, responses: SurveyResponseRow[], maps: NameMaps): SurveyBreakdown {
  const build = (key: 'home_thana_id' | 'home_union_id', names: Map<number, string>) => {
    const groups = new Map<string, { name: string; total: number; per_option: number[] }>();
    for (const r of responses) {
      const id = r[key];
      const name = id != null ? (names.get(id) ?? 'অন্যান্য') : 'থানা/ইউনিয়ন অনির্ধারিত';
      const g = groups.get(name) ?? { name, total: 0, per_option: s.options.map(() => 0) };
      g.total++;
      if (r.option_index >= 0 && r.option_index < g.per_option.length) g.per_option[r.option_index]++;
      groups.set(name, g);
    }
    return [...groups.values()].sort((a, b) => b.total - a.total);
  };
  return {
    by_thana: build('home_thana_id', maps.thana),
    by_union: build('home_union_id', maps.union),
  };
}

/* ---------- আমার এলাকার মানুষ ---------- */

/** True when `cur` sits inside the home area, compared at home's deepest known level. */
function isAtHome(home: LocationIds, cur: LocationIds): boolean {
  if (home.union_id != null) return cur.union_id === home.union_id;
  if (home.thana_id != null) return cur.thana_id === home.thana_id;
  if (home.upazila_id != null) return cur.upazila_id === home.upazila_id;
  if (home.district_id != null) return cur.district_id === home.district_id;
  return cur.division_id === home.division_id;
}

/** True when two current locations are the same area (compared at a's deepest level). */
function sameCurrentArea(a: LocationIds, b: LocationIds): boolean {
  if (a.union_id != null) return b.union_id === a.union_id;
  if (a.thana_id != null) return b.thana_id === a.thana_id;
  if (a.upazila_id != null) return b.upazila_id === a.upazila_id;
  if (a.district_id != null) return b.district_id === a.district_id;
  return b.division_id === a.division_id;
}

function isPeer(me: Member, other: Member): boolean {
  if (me.home.thana_id != null) return other.home.thana_id === me.home.thana_id;
  return other.home.upazila_id === me.home.upazila_id;
}

export async function computeAmarElaka(me: Member): Promise<AmarElakaData> {
  const [rows, maps] = await Promise.all([getAllMemberRows(), locationNameMaps()]);
  const members = rows.map(rowToMember);
  const areaMembers = members.filter((m) => isPeer(me, m));
  const peers = areaMembers.filter((m) => m.id !== me.id);

  const atHome = areaMembers.filter((m) => isAtHome(m.home, m.current)).length;
  const awayMembers = areaMembers.filter((m) => !isAtHome(m.home, m.current));
  const iAmAway = !isAtHome(me.home, me.current);

  const away_list = awayMembers
    .filter((m) => m.id !== me.id && m.is_visible)
    .map((m) => ({ id: m.id, name: m.name, current_breadcrumb: breadcrumb(m.current, maps) }));

  const near_me = iAmAway
    ? peers
        .filter((m) => m.is_visible && sameCurrentArea(me.current, m.current))
        .map((m) => ({ id: m.id, name: m.name, current_breadcrumb: breadcrumb(m.current, maps) }))
    : [];

  return {
    area_label: breadcrumb(me.home, maps),
    total: areaMembers.length,
    at_home: atHome,
    away: awayMembers.length,
    away_list,
    near_me,
    my_current_breadcrumb: breadcrumb(me.current, maps),
    i_am_away: iAmAway,
  };
}

export async function getMemberStats() {  const [rows, maps] = await Promise.all([getAllMemberRows(), locationNameMaps()]);
  const byDistrict = new Map<number, number>();
  for (const r of rows) {
    if (r.home_district_id != null) byDistrict.set(r.home_district_id, (byDistrict.get(r.home_district_id) ?? 0) + 1);
  }
  return {
    total: rows.length,
    by_district: [...byDistrict.entries()]
      .map(([id, count]) => ({ district_id: id, name: maps.district.get(id) ?? 'অন্যান্য', count }))
      .sort((a, b) => b.count - a.count),
  };
}

/** Full survey payload for one requester: scope, my vote, results, admin breakdown. */
export async function surveyWithState(
  s: SurveyRow,
  member: Member | null,
  maps: NameMaps,
  opts?: { admin?: boolean }
): Promise<SurveyWithState> {
  // A running survey shows its result only to those who voted, so most visitors need no answers at all
  // and a member first needs just their own.
  const open = !opts?.admin && s.status !== 'closed';
  const own = open && member ? await getResponseRows(s.id, member.id) : [];
  const responses = open && own.length === 0 ? [] : await getResponseRows(s.id);
  const myVote = member ? (responses.find((r) => r.member_id === member.id)?.option_index ?? null) : null;
  const showResults = opts?.admin || myVote !== null || s.status === 'closed';
  const base: SurveyWithState = {
    ...rowToSurvey(s, maps),
    my_vote: myVote,
    in_scope: member ? memberInScope(member, s) : null,
    results: showResults ? computeResults(s, responses) : null,
  };
  if (opts?.admin) base.breakdown = computeBreakdown(s, responses, maps);
  return base;
}

export function normalizePhone(raw: unknown): string {
  return String(raw ?? '').replace(/[\s-]/g, '');
}


/* ---------- Phase 34 — admin: approve / hold / ban ---------- */

export type MemberAction = 'approve' | 'hold' | 'unhold' | 'ban' | 'unban';

/** Apply an admin action. `days` is used by 'hold'. Throws on missing schema. */
export async function setMemberStatus(id: number, action: MemberAction, days = 1, note = ''): Promise<MemberRow | null> {
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: now };
  if (action === 'approve') Object.assign(patch, { status: 'active', approved_at: now, hold_until: null });
  if (action === 'hold') Object.assign(patch, { hold_until: new Date(Date.now() + Math.max(1, days) * 86_400_000).toISOString() });
  if (action === 'unhold') Object.assign(patch, { hold_until: null });
  if (action === 'ban') Object.assign(patch, { status: 'banned' });
  if (action === 'unban') Object.assign(patch, { status: 'active', hold_until: null });
  patch.status_note = note.slice(0, 300);
  const supa = getSupabase();
  if (supa) {
    const { data, error } = await supa.from('members').update(patch).eq('id', id).select().single();
    if (error && (error.code === 'PGRST204' || error.code === '42703')) throw new ProfileColumnsMissing(error.message);
    if (!error && data) return data as MemberRow;
    if (error) return null;
  }
  const m = demoDb().members.find((x) => x.id === id);
  if (!m) return null;
  Object.assign(m, patch);
  return m;
}

/**
 * Admin: delete a member for good. Their chat, votes, likes, contacts and
 * points go with them (database cascades); reports they sent stay on the
 * site as unattributed reports.
 */
export async function deleteMemberRow(id: number): Promise<boolean> {
  const supa = getSupabase();
  if (supa) {
    await supa.from('reports').update({ member_id: null }).eq('member_id', id).then(
      () => undefined,
      () => undefined,
    );
    const { error } = await supa.from('members').delete().eq('id', id);
    return !error;
  }
  const db = demoDb();
  const i = db.members.findIndex((m) => m.id === id);
  if (i < 0) return false;
  db.members.splice(i, 1);
  return true;
}
