import { sharedData } from './shared-data';
import { forgetAreaLists, getSupabase } from './supabase';
import {
  mockAreaRatings,
  mockBloodDonors,
  mockCategories,
  mockEvidence,
  mockFamily,
  mockGuides,
  mockMapIncidents,
  mockMunicipalityUpdates,
  mockReports,
  mockShelters,
  mockSosAlerts,
  mockVolunteers,
} from './mock';
import {
  fallbackDistricts,
  fallbackDivisions,
  fallbackThanas,
  fallbackUnions,
  fallbackUpazilas,
} from './locations';
import type { AreaRating, District, Division, Report, ReportStatus, Thana, UnionParishad, Upazila } from './types';

/** Data-access layer: tries Supabase, falls back to hardcoded mock data. */

/* Location tables (divisions … unions — 4,500+ rows) hardly ever change, but
   loading them on every request made pages slow. Keep them in memory for a few
   minutes per server instance; admin edits clear it (invalidateLocationCache). */
const LOCATION_TABLES = new Set(['divisions', 'districts', 'upazilas', 'thanas', 'unions']);
const LOCATION_TTL_MS = 5 * 60_000;
const locationCache = new Map<string, { at: number; rows: unknown[] }>();
const locationInflight = new Map<string, Promise<unknown[]>>();
const ON_CLOUDFLARE = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

export function invalidateLocationCache() {
  locationCache.clear();
  locationInflight.clear();
  forgetAreaLists();
}

async function fetchTable<T>(table: string, fallback: T[], orderBy?: { col: string; asc?: boolean }): Promise<T[]> {
  if (LOCATION_TABLES.has(table) && getSupabase()) {
    const hit = locationCache.get(table);
    if (hit && Date.now() - hit.at < LOCATION_TTL_MS) return hit.rows as T[];
    // One shared load when many requests ask at once. Not on Cloudflare: there a request may not
    // wait for another one's database call, and if that visitor leaves, everyone would wait forever.
    if (ON_CLOUDFLARE) {
      const rows = await fetchTableUncached<T>(table, fallback, orderBy);
      if (rows !== fallback) locationCache.set(table, { at: Date.now(), rows });
      return rows;
    }
    let p = locationInflight.get(table) as Promise<T[]> | undefined;
    if (!p) {
      p = fetchTableUncached<T>(table, fallback, orderBy).then((rows) => {
        if (rows !== fallback) locationCache.set(table, { at: Date.now(), rows });
        locationInflight.delete(table);
        return rows;
      });
      locationInflight.set(table, p as Promise<unknown[]>);
    }
    return p;
  }
  return fetchTableUncached(table, fallback, orderBy);
}

async function fetchTableUncached<T>(table: string, fallback: T[], orderBy?: { col: string; asc?: boolean }): Promise<T[]> {
  const supa = getSupabase();
  if (!supa) return fallback;
  try {
    // PostgREST caps one select at 1,000 rows; unions now has 4,536 rows, so
    // page through with .range() (stable order: requested column, then id).
    const PAGE = 1000;
    const rows: T[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = supa.from(table).select('*');
      if (orderBy) q = q.order(orderBy.col, { ascending: orderBy.asc ?? true });
      q = q.order('id', { ascending: true });
      const { data, error } = await q.range(from, from + PAGE - 1);
      if (error || !data) return fallback;
      rows.push(...(data as T[]));
      if (data.length < PAGE) break;
    }
    return rows;
  } catch {
    return fallback;
  }
}

export function getCategories() {
  return fetchTable('categories', mockCategories, { col: 'sort_order' });
}

/** Is this report visible to the public? (Rows from before moderation count as approved.) */
export function isPublished(r: Pick<Report, 'moderation'>): boolean {
  return !r.moderation || r.moderation === 'approved';
}

/**
 * Reports, newest first. The public only sees approved reports; pass
 * { all: true } (admin) to include the ones waiting for approval or rejected.
 */
export async function getReports(opts: { all?: boolean } = {}): Promise<Report[]> {
  const load = () => fetchTable<Report>('reports', mockReports, { col: 'created_at', asc: false });
  if (opts.all) return attachLocationNames(await load());
  return sharedData('published-reports', 30, async () => attachLocationNames((await load()).filter(isPublished)));
}

/** One published report: a single row, not the whole table. */
export async function getReport(id: number): Promise<Report | null> {
  const supa = getSupabase();
  if (!supa) return (await getReports()).find((r) => r.id === id) ?? null;
  const { data, error } = await supa.from('reports').select('*').eq('id', id).maybeSingle();
  if (error) return (await getReports()).find((r) => r.id === id) ?? null;
  return data && isPublished(data as Report) ? (await attachLocationNames([data as Report]))[0] : null;
}

/** A member's own reports (any moderation state), newest first. */
export async function getMemberReports(memberId: number): Promise<Report[]> {
  const supa = getSupabase();
  if (!supa) return demoReports.filter((r) => r.member_id === memberId);
  const { data, error } = await supa
    .from('reports')
    .select('*')
    .eq('member_id', memberId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error || !data) return [];
  return attachLocationNames(data as Report[]);
}

/** Reports created in demo mode (no database), so "আমার রিপোর্ট" works locally. */
const demoReports: Report[] = [];

/* ---------- Location hierarchy (Phase 2) ---------- */

export function getDivisions(): Promise<Division[]> {
  return fetchTable('divisions', fallbackDivisions, { col: 'sort_order' });
}

export async function getDistricts(divisionId?: number): Promise<District[]> {
  const all = await fetchTable('districts', fallbackDistricts, { col: 'sort_order' });
  return divisionId ? all.filter((d) => d.division_id === divisionId) : all;
}

export async function getUpazilas(districtId?: number): Promise<Upazila[]> {
  const all = await fetchTable('upazilas', fallbackUpazilas, { col: 'sort_order' });
  return districtId ? all.filter((u) => u.district_id === districtId) : all;
}

export async function getThanas(upazilaId?: number): Promise<Thana[]> {
  const all = await fetchTable('thanas', fallbackThanas, { col: 'sort_order' });
  return upazilaId ? all.filter((t) => t.upazila_id === upazilaId) : all;
}

export async function getUnions(upazilaId?: number): Promise<UnionParishad[]> {
  const all = await fetchTable('unions', fallbackUnions, { col: 'sort_order' });
  return upazilaId ? all.filter((u) => u.upazila_id === upazilaId) : all;
}

/** Resolve union/upazila/district names for reports that carry hierarchy IDs. */
/** id → name for just the given ids (cached tables when warm, else one small query). */
async function namesFor(table: string, ids: number[], all: () => Promise<{ id: number; name_bn: string }[]>): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map();
  const supa = getSupabase();
  const hit = locationCache.get(table);
  if (!supa || (hit && Date.now() - hit.at < LOCATION_TTL_MS)) {
    return new Map((await all()).map((x) => [x.id, x.name_bn]));
  }
  const { data, error } = await supa.from(table).select('id,name_bn').in('id', ids);
  if (error || !data) return new Map((await all()).map((x) => [x.id, x.name_bn]));
  return new Map((data as { id: number; name_bn: string }[]).map((x) => [x.id, x.name_bn]));
}

async function attachLocationNames(reports: Report[]): Promise<Report[]> {
  const needs = reports.some((r) => r.union_id || r.upazila_id || r.district_id);
  if (!needs) return reports;
  const uniq = (k: 'union_id' | 'upazila_id' | 'district_id') => [...new Set(reports.map((r) => r[k]).filter((x): x is number => !!x))];
  const [unionName, upazilaName, districtName] = await Promise.all([
    namesFor('unions', uniq('union_id'), () => getUnions()),
    namesFor('upazilas', uniq('upazila_id'), () => getUpazilas()),
    namesFor('districts', uniq('district_id'), () => getDistricts()),
  ]);
  return reports.map((r) => ({
    ...r,
    union_name: r.union_id ? unionName.get(r.union_id) ?? null : null,
    upazila_name: r.upazila_id ? upazilaName.get(r.upazila_id) ?? null : null,
    district_name: r.district_id ? districtName.get(r.district_id) ?? null : null,
  }));
}

export function getVolunteers() {
  return fetchTable('volunteers', mockVolunteers, { col: 'sort_order' });
}

export function getBloodDonors() {
  return fetchTable('blood_donors', mockBloodDonors);
}

export function getSosAlerts() {
  return fetchTable('sos_alerts', mockSosAlerts, { col: 'created_at', asc: false });
}

export function getEvidence() {
  return fetchTable('evidence_items', mockEvidence, { col: 'created_at', asc: false });
}

export function getFamily() {
  return fetchTable('family_members', mockFamily, { col: 'sort_order' });
}

export function getGuides() {
  return fetchTable('guides', mockGuides);
}

export function getShelters() {
  return fetchTable('shelters', mockShelters);
}

export function getMapIncidents() {
  return fetchTable('map_incidents', mockMapIncidents);
}

export function getAreaRatings() {
  return fetchTable('area_ratings', mockAreaRatings);
}

export function getMunicipalityUpdates() {
  return fetchTable('municipality_updates', mockMunicipalityUpdates, { col: 'created_at', asc: false });
}

export async function createReport(input: {
  title: string;
  description: string;
  category: string;
  category_id: number | null;
  location_name: string;
  is_anonymous: boolean;
  evidence_url: string | null;
  division_id?: number | null;
  district_id?: number | null;
  upazila_id?: number | null;
  thana_id?: number | null;
  union_id?: number | null;
  media_urls?: string[];
  member_id?: number | null;
}): Promise<Report> {
  const supa = getSupabase();
  const row = {
    ...input,
    member_id: input.member_id ?? null,
    media_urls: input.media_urls ?? [],
    status: 'pending' as ReportStatus,
    // Waits in the admin panel until an admin approves it.
    moderation: 'pending' as const,
    distance_m: null,
    created_at: new Date().toISOString(),
    time_ago: 'এইমাত্র',
  };
  if (!supa) {
    const r = { id: Date.now(), ...row } as Report;
    demoReports.unshift(r);
    return r;
  }
  const { data, error } = await supa.from('reports').insert(row).select().single();
  if (!error && data) return data as Report;
  // Older databases miss newer columns — retry step by step so reporting
  // never breaks: first without the moderation columns (schema-v22), then
  // with only the Phase-1 fields (schema-v2).
  const base = { ...row } as Record<string, unknown>;
  delete base.moderation;
  delete base.member_id;
  console.warn('reports: moderation columns missing — run supabase/schema-v22-moderation-profile.sql');
  const noMod = await supa.from('reports').insert(base).select().single();
  if (!noMod.error && noMod.data) return noMod.data as Report;
  for (const k of ['division_id', 'district_id', 'upazila_id', 'thana_id', 'union_id', 'media_urls']) {
    delete base[k];
  }
  const retry = await supa.from('reports').insert(base).select().single();
  if (retry.error || !retry.data) throw new Error('রিপোর্ট সংরক্ষণ করা যায়নি');
  return retry.data as Report;
}

export async function createSosAlert(input: { alert_type: string; location: string }) {
  const supa = getSupabase();
  const row = { ...input, status: 'sent', created_at: new Date().toISOString() };
  if (!supa) return { id: Date.now(), ...row };
  const { data, error } = await supa.from('sos_alerts').insert(row).select().single();
  if (error || !data) throw new Error('এলার্ট সংরক্ষণ করা যায়নি');
  return data;
}

/** Add one 1–5 star rating to an area; the score is the running average. */
export async function voteAreaRating(id: number, stars: number): Promise<AreaRating | null> {
  const st = Math.min(5, Math.max(1, Math.round(stars)));
  const avg = (score: number, votes: number) =>
    Math.round(((Number(score) * votes + st) / (votes + 1)) * 10) / 10;
  const supa = getSupabase();
  if (!supa) {
    const r = mockAreaRatings.find((x) => x.id === id);
    if (!r) return null;
    r.score = avg(r.score, r.votes);
    r.votes += 1;
    return { ...r };
  }
  const { data } = await supa.from('area_ratings').select('*').eq('id', id).single();
  if (!data) return null;
  const votes = Number(data.votes ?? 0);
  const next = { score: avg(Number(data.score ?? 0), votes), votes: votes + 1 };
  const { data: upd } = await supa.from('area_ratings').update(next).eq('id', id).select().single();
  return (upd as AreaRating) ?? { ...(data as AreaRating), ...next };
}
