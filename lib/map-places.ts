import { getSupabase } from './supabase';
import { areaFor, cleanText } from './listings';
import { inBangladesh, MAP_KINDS } from './map-kinds';
import { mockMapIncidents } from './mock';
import type { MapIncident } from './types';

/**
 * Pins on the live map (table map_incidents, schema-v41). The map shows `approved` pins that have not expired;
 * the admin sees and edits all of them. Without a database a small in-memory list (the 5 sample pins) is used.
 */
export class MapError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const COLS = 'id,kind,label,lat,lng,description,division_id,district_id,upazila_id,union_id,area_label,status,expires_at,source,member_id,created_at';
const g = globalThis as unknown as { __jkMap?: { rows: MapIncident[]; seq: number } };
const demo = () =>
  (g.__jkMap ??= {
    rows: mockMapIncidents.map((m) => ({ ...m, description: '', area_label: '', status: 'approved' as const, source: 'seed', created_at: new Date().toISOString() })),
    seq: 100,
  });
const missing = (e: { code?: string; message?: string } | null) => !!e && (e.code === '42703' || e.code === '42P01' || /column|relation/.test(e.message ?? ''));

/** What the public map shows: approved, not expired. */
export async function publicPlaces(limit = 2000): Promise<MapIncident[]> {
  const sb = getSupabase();
  const now = new Date().toISOString();
  if (!sb) return demo().rows.filter((r) => r.status === 'approved' && (!r.expires_at || r.expires_at > now));
  const r = await sb.from('map_incidents').select(COLS).eq('status', 'approved').or(`expires_at.is.null,expires_at.gt."${now}"`).order('id', { ascending: false }).limit(limit);
  if (r.error) {
    // before schema-v41 the table only has the five basic columns
    if (missing(r.error)) {
      const old = await sb.from('map_incidents').select('id,kind,label,lat,lng').order('id');
      return (old.data ?? []) as MapIncident[];
    }
    return [];
  }
  return (r.data ?? []) as MapIncident[];
}

export interface AdminPlaceQuery {
  kind?: string;
  status?: string;
  q?: string;
  cursor?: number | null;
  /** admin pager: rows to skip (the list is small, so plain offset paging is fine here) */
  offset?: number;
  limit?: number;
}

/** Admin list: every pin (any status), newest first, keyset paged on id. */
export async function adminPlaces(o: AdminPlaceQuery): Promise<{ rows: MapIncident[]; next: string | null; total: number }> {
  const limit = Math.min(Math.max(o.limit ?? 20, 1), 100);
  const q = (o.q ?? '').trim().slice(0, 60);
  const sb = getSupabase();
  if (!sb) {
    let rows = [...demo().rows].sort((a, b) => b.id - a.id);
    if (o.kind) rows = rows.filter((r) => r.kind === o.kind);
    if (o.status) rows = rows.filter((r) => r.status === o.status);
    if (q) rows = rows.filter((r) => `${r.label} ${r.description ?? ''} ${r.area_label ?? ''}`.includes(q));
    const total = rows.length;
    if (o.cursor) rows = rows.filter((r) => r.id < o.cursor!);
    const off = Math.max(0, o.offset ?? 0);
    const page = rows.slice(off, off + limit);
    return { rows: page, next: rows.length > off + limit ? String(page[page.length - 1].id) : null, total };
  }
  let qb = sb.from('map_incidents').select(COLS, { count: 'exact' });
  if (o.kind) qb = qb.eq('kind', o.kind);
  if (o.status) qb = qb.eq('status', o.status);
  if (q) qb = qb.or(`label.ilike.%${q.replace(/[%_,()]/g, ' ')}%,description.ilike.%${q.replace(/[%_,()]/g, ' ')}%,area_label.ilike.%${q.replace(/[%_,()]/g, ' ')}%`);
  if (o.cursor) qb = qb.lt('id', o.cursor);
  const off = Math.max(0, o.offset ?? 0);
  const r = await qb.order('id', { ascending: false }).range(off, off + limit);
  if (r.error) throw new MapError(missing(r.error) ? 'ম্যাপের টেবিল হালনাগাদ হয়নি — supabase/schema-v41-map-places.sql চালান' : 'তালিকা আনা যায়নি', missing(r.error) ? 503 : 500);
  const rows = (r.data ?? []) as MapIncident[];
  const page = rows.slice(0, limit);
  return { rows: page, next: rows.length > limit ? String(page[page.length - 1].id) : null, total: r.count ?? page.length };
}

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : null);

/** Validate the form (create: all of it; update: only what is sent). */
async function clean(b: Record<string, unknown>, creating: boolean) {
  const out: Record<string, unknown> = {};
  if (creating || b.kind !== undefined) {
    if (!MAP_KINDS.some((k) => k.key === b.kind)) throw new MapError('ধরন বাছুন');
    out.kind = b.kind;
  }
  if (creating || b.label !== undefined) {
    const label = cleanText(b.label, 120);
    if (label.length < 2) throw new MapError('জায়গার নাম লিখুন');
    out.label = label;
  }
  if (b.description !== undefined) out.description = cleanText(b.description, 500);
  if (creating || b.lat !== undefined || b.lng !== undefined) {
    const lat = Number(b.lat);
    const lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !lat || !lng) throw new MapError('ম্যাপে ক্লিক করে জায়গা বাছুন');
    if (!inBangladesh(lat, lng)) throw new MapError('জায়গাটা বাংলাদেশের বাইরে দেখাচ্ছে — আবার ক্লিক করুন');
    out.lat = Math.round(lat * 1e6) / 1e6;
    out.lng = Math.round(lng * 1e6) / 1e6;
  }
  if (b.status !== undefined) {
    if (!['approved', 'pending', 'hidden'].includes(String(b.status))) throw new MapError('ভুল অবস্থা');
    out.status = b.status;
  }
  if (b.expires_at !== undefined) {
    if (!b.expires_at) out.expires_at = null;
    else {
      const t = Date.parse(String(b.expires_at).length <= 10 ? `${b.expires_at}T23:59:59+06:00` : String(b.expires_at));
      if (Number.isNaN(t)) throw new MapError('মেয়াদের তারিখ ঠিক নয়');
      out.expires_at = new Date(t).toISOString();
    }
  }
  if (b.division_id !== undefined || b.district_id !== undefined || b.upazila_id !== undefined || b.union_id !== undefined) {
    const area = await areaFor(num(b.division_id), num(b.district_id), num(b.upazila_id), num(b.union_id));
    Object.assign(out, { division_id: area.division_id, district_id: area.district_id, upazila_id: area.upazila_id, union_id: area.union_id, area_label: area.area_label });
  }
  return out;
}

export async function createPlace(b: Record<string, unknown>, who: { member_id: number | null; source: 'admin' | 'member' | 'report' }): Promise<MapIncident> {
  const data = await clean(b, true);
  const row: Record<string, unknown> = { description: '', area_label: '', status: 'approved', expires_at: null, ...data, source: who.source, member_id: who.member_id };
  // a kind that fades out by itself gets its default life unless the admin set one
  const kind = MAP_KINDS.find((k) => k.key === row.kind);
  if (kind?.days && !('expires_at' in data) && b.expires_at === undefined) row.expires_at = new Date(Date.now() + kind.days * 864e5).toISOString();
  const sb = getSupabase();
  if (!sb) {
    const d = demo();
    const m = { id: ++d.seq, created_at: new Date().toISOString(), ...row } as unknown as MapIncident;
    d.rows.push(m);
    return m;
  }
  const r = await sb.from('map_incidents').insert(row).select(COLS).single();
  if (r.error) throw new MapError(missing(r.error) ? 'ম্যাপের টেবিল হালনাগাদ হয়নি — supabase/schema-v41-map-places.sql চালান' : 'সংরক্ষণ করা যায়নি', missing(r.error) ? 503 : 500);
  return r.data as MapIncident;
}

export async function updatePlace(id: number, b: Record<string, unknown>): Promise<MapIncident> {
  const data = await clean(b, false);
  if (!Object.keys(data).length) throw new MapError('কিছু বদলানো হয়নি');
  const sb = getSupabase();
  if (!sb) {
    const m = demo().rows.find((r) => r.id === id);
    if (!m) throw new MapError('পিন পাওয়া যায়নি', 404);
    Object.assign(m, data);
    return m;
  }
  const r = await sb.from('map_incidents').update({ ...data, updated_at: new Date().toISOString() }).eq('id', id).select(COLS).maybeSingle();
  if (r.error) throw new MapError('আপডেট করা যায়নি', 500);
  if (!r.data) throw new MapError('পিন পাওয়া যায়নি', 404);
  return r.data as MapIncident;
}

export async function deletePlace(id: number): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    const d = demo();
    d.rows = d.rows.filter((r) => r.id !== id);
    return;
  }
  const r = await sb.from('map_incidents').delete().eq('id', id);
  if (r.error) throw new MapError('মোছা যায়নি', 500);
}
