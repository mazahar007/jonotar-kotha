import { getSupabase } from './supabase';
import { getDistricts } from './store';

/**
 * সেবা ডিরেক্টরি: hospitals, police stations, fire service, ambulance and
 * other help numbers, per district (district_id null = shown everywhere).
 * Table `services` (supabase/schema-v22-moderation-profile.sql); an
 * in-memory demo list with the national hotlines is used without a database.
 */

import { SERVICE_CATEGORIES, type Service, type ServiceCategory } from './service-types';
export { SERVICE_CATEGORIES, type Service, type ServiceCategory };

const NATIONAL: Omit<Service, 'id' | 'created_at'>[] = [
  { category: 'police', name: 'জাতীয় জরুরি সেবা (পুলিশ, ফায়ার, অ্যাম্বুলেন্স)', phone: '999', address: 'সারা দেশ', division_id: null, district_id: null, is_24h: true, sort_order: 1 },
  { category: 'fire', name: 'ফায়ার সার্ভিস ও সিভিল ডিফেন্স হটলাইন', phone: '16163', address: 'সারা দেশ', division_id: null, district_id: null, is_24h: true, sort_order: 2 },
  { category: 'hospital', name: 'স্বাস্থ্য বাতায়ন (ডাক্তারের পরামর্শ)', phone: '16263', address: 'সারা দেশ', division_id: null, district_id: null, is_24h: true, sort_order: 3 },
  { category: 'other', name: 'নারী ও শিশু নির্যাতন প্রতিরোধ', phone: '109', address: 'সারা দেশ', division_id: null, district_id: null, is_24h: true, sort_order: 4 },
  { category: 'other', name: 'সরকারি তথ্য ও সেবা', phone: '333', address: 'সারা দেশ', division_id: null, district_id: null, is_24h: true, sort_order: 5 },
];

const g = globalThis as unknown as { __jkServices?: Service[] };
function demo(): Service[] {
  if (!g.__jkServices) {
    const now = new Date().toISOString();
    g.__jkServices = NATIONAL.map((s, i) => ({ ...s, id: i + 1, created_at: now }));
  }
  return g.__jkServices;
}

export class ServicesError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new ServicesError('সেবা ডিরেক্টরির টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v22-moderation-profile.sql চালান', 503);
const missingTable = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205');

async function withNames(rows: Service[]): Promise<Service[]> {
  const ds = await getDistricts().catch(() => []);
  const m = new Map(ds.map((d) => [d.id, d.name_bn]));
  return rows.map((r) => ({ ...r, district_name: r.district_id ? (m.get(r.district_id) ?? null) : null }));
}

const order = (a: Service, b: Service) =>
  // district-specific first, then national; then admin order
  Number(a.district_id == null) - Number(b.district_id == null) || a.sort_order - b.sort_order || a.id - b.id;

/**
 * Services for a district (plus the national ones), or everything (admin).
 * `district_id` undefined → all rows.
 */
export async function listServices(q: { district_id?: number | null; division_id?: number | null; category?: string } = {}): Promise<Service[]> {
  const sb = getSupabase();
  let rows: Service[];
  if (!sb) rows = [...demo()];
  else {
    const { data, error } = await sb.from('services').select('*').order('sort_order').order('id');
    // Table not created yet → show the national hotlines so the section is never empty.
    rows = error ? (missingTable(error) ? NATIONAL.map((s, i) => ({ ...s, id: -(i + 1), created_at: '' })) : []) : ((data ?? []) as Service[]);
  }
  if (q.district_id != null) rows = rows.filter((r) => r.district_id == null || r.district_id === q.district_id);
  else if (q.division_id != null) rows = rows.filter((r) => r.district_id == null || r.division_id === q.division_id);
  if (q.category) rows = rows.filter((r) => r.category === q.category);
  return withNames(rows.sort(order));
}

function clean(body: Record<string, unknown>, partial: boolean) {
  const out: Partial<Service> = {};
  const str = (k: 'name' | 'phone' | 'address', max: number) => {
    if (typeof body[k] === 'string') out[k] = (body[k] as string).trim().slice(0, max);
  };
  str('name', 120);
  str('phone', 40);
  str('address', 200);
  if (typeof body.category === 'string') {
    if (!SERVICE_CATEGORIES.some((c) => c.key === body.category)) throw new ServicesError('ভুল ধরন');
    out.category = body.category as ServiceCategory;
  }
  const num = (v: unknown) => (v === null || v === '' || v === undefined ? null : Number.isFinite(Number(v)) ? Number(v) : null);
  if ('division_id' in body) out.division_id = num(body.division_id);
  if ('district_id' in body) out.district_id = num(body.district_id);
  if (typeof body.is_24h === 'boolean') out.is_24h = body.is_24h;
  if (body.sort_order !== undefined && Number.isFinite(Number(body.sort_order))) out.sort_order = Math.round(Number(body.sort_order));
  if (out.phone !== undefined && out.phone && !/^[0-9০-৯+\-\s()]{3,40}$/.test(out.phone)) throw new ServicesError('ফোন নম্বরে শুধু সংখ্যা, +, - থাকতে পারে');
  if (!partial) {
    if (!out.name) throw new ServicesError('নাম দিন');
    if (!out.phone) throw new ServicesError('ফোন নম্বর দিন');
  } else if (out.name === '') throw new ServicesError('নাম খালি রাখা যাবে না');
  return out;
}

export async function createService(body: Record<string, unknown>): Promise<Service> {
  const row = { category: 'other' as ServiceCategory, address: '', is_24h: false, sort_order: 100, division_id: null, district_id: null, ...clean(body, false) };
  const sb = getSupabase();
  if (!sb) {
    const s: Service = { ...(row as Service), id: Math.max(0, ...demo().map((x) => x.id)) + 1, created_at: new Date().toISOString() };
    demo().push(s);
    return s;
  }
  const { data, error } = await sb.from('services').insert(row).select().single();
  if (missingTable(error)) throw NEED_SQL;
  if (error) throw new ServicesError('যোগ করা যায়নি', 500);
  return data as Service;
}

export async function updateService(id: number, body: Record<string, unknown>): Promise<Service> {
  const patch = clean(body, true);
  const sb = getSupabase();
  if (!sb) {
    const s = demo().find((x) => x.id === id);
    if (!s) throw new ServicesError('পাওয়া যায়নি', 404);
    Object.assign(s, patch);
    return s;
  }
  const { data, error } = await sb.from('services').update(patch).eq('id', id).select().single();
  if (missingTable(error)) throw NEED_SQL;
  if (error || !data) throw new ServicesError('সংরক্ষণ করা যায়নি', 500);
  return data as Service;
}

export async function deleteService(id: number): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    const i = demo().findIndex((x) => x.id === id);
    if (i >= 0) demo().splice(i, 1);
    return;
  }
  const { error } = await sb.from('services').delete().eq('id', id);
  if (missingTable(error)) throw NEED_SQL;
  if (error) throw new ServicesError('মোছা যায়নি', 500);
}
