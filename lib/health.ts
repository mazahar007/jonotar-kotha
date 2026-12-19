import { getSupabase } from './supabase';
import { specialtyFilter, specialtyGroup } from './specialty';
import { getDistricts, getDivisions } from './store';
import testPriceMeta from '@/data/test-prices-meta.json';
import pharmacyMeta from '@/data/pharmacies-meta.json';
import { getHealthOverrides } from './settings';
import { hiddenCount } from './health-overrides';
import { listedPharmacyTotal } from './pharmacy-list';
import {
  FACILITY_KINDS,
  type FacilityKind,
  type HealthData,
  type HealthDoctor,
  type HealthFacility,
  type HealthFeedback,
  type HealthTarget,
  type HealthTest,
  type FacilityType,
  facilityType,
  type RegistryPage,
  REGISTRY_SOURCE,
  cleanRegistryPhone,
  DOCTOR_LIST_SOURCE,
  type DoctorListPage,
  type DoctorFacility,
} from './health-types';

/**
 * স্বাস্থ্য সেবা store (schema-v25-health.sql).
 *
 * Health contact details must never be made up on the live site: without a
 * database (local demo) a few clearly-labelled "নমুনা" rows are shown; on a
 * database where the tables are missing the lists are simply empty and the
 * response says `needs_sql`, so the admin knows to run the SQL.
 */

export class HealthError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new HealthError('স্বাস্থ্য সেবার টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v25-health.sql চালান', 503);
const missingTable = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205');

export type HealthEntity = 'facility' | 'doctor' | 'test';
const TABLE: Record<HealthEntity, string> = { facility: 'health_facilities', doctor: 'health_doctors', test: 'health_tests' };

/* ---------- demo (no database only) ---------- */

const g = globalThis as unknown as {
  __jkHealth?: { facilities: HealthFacility[]; doctors: HealthDoctor[]; tests: HealthTest[]; feedback: HealthFeedback[]; seq: number };
};

function demo() {
  if (!g.__jkHealth) {
    const now = new Date().toISOString();
    const days = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
    const F = (id: number, kind: FacilityKind, name: string, extra: Partial<HealthFacility> = {}): HealthFacility => ({
      id, kind, name, address: 'নমুনা ঠিকানা, ময়মনসিংহ', phone: '', district_id: null, is_24h: false, open_night: false,
      govt: false, departments: '', notes: '', verified_at: days(3), sort_order: 100, created_at: now, is_demo: true, ...extra,
    });
    const facilities = [
      F(1, 'hospital', 'নমুনা সরকারি হাসপাতাল', { govt: true, is_24h: true, departments: 'জরুরি বিভাগ, মেডিসিন, শিশু, গাইনি, সার্জারি' }),
      F(2, 'clinic', 'নমুনা জেনারেল ক্লিনিক', { departments: 'গাইনি, শিশু, মেডিসিন', verified_at: days(12) }),
      F(3, 'diagnostic', 'নমুনা ডায়াগনস্টিক সেন্টার ক', { is_24h: true }),
      F(4, 'diagnostic', 'নমুনা ডায়াগনস্টিক সেন্টার খ', { verified_at: days(40) }),
      F(5, 'pharmacy', 'নমুনা ফার্মেসি (রাতে খোলা)', { open_night: true, is_24h: true }),
      F(6, 'ambulance', 'নমুনা অ্যাম্বুলেন্স সেবা', { is_24h: true, notes: 'এসি / নন-এসি' }),
    ];
    const doctors: HealthDoctor[] = [
      { id: 1, name: 'ডা. নমুনা চিকিৎসক', specialty: 'মেডিসিন', degrees: 'এমবিবিএস, এফসিপিএস', facility_id: 2, chamber: '', days: 'শনি–বৃহস্পতি', time_text: 'বিকাল ৪টা–রাত ৯টা', fee_min: 500, fee_max: 700, serial_phone: '', district_id: null, verified_at: days(5), created_at: now, is_demo: true },
      { id: 2, name: 'ডা. নমুনা শিশু বিশেষজ্ঞ', specialty: 'শিশু রোগ', degrees: 'এমবিবিএস, ডিসিএইচ', facility_id: 3, chamber: '', days: 'রবি, মঙ্গল, বৃহস্পতি', time_text: 'সন্ধ্যা ৬টা–রাত ১০টা', fee_min: 600, fee_max: null, serial_phone: '', district_id: null, verified_at: days(20), created_at: now, is_demo: true },
    ];
    const T = (id: number, facility_id: number, test_name: string, price_min: number, price_max: number | null): HealthTest => ({
      id, facility_id, test_name, price_min, price_max, verified_at: days(4), created_at: now, is_demo: true,
    });
    const tests = [
      T(1, 1, 'CBC', 150, null), T(2, 3, 'CBC', 350, 400), T(3, 4, 'CBC', 300, null),
      T(4, 1, 'এক্স-রে (বুক)', 200, null), T(5, 3, 'এক্স-রে (বুক)', 500, 600),
      T(6, 3, 'আল্ট্রাসনোগ্রাম (পেট)', 1200, 1500), T(7, 4, 'আল্ট্রাসনোগ্রাম (পেট)', 1000, 1200),
      T(8, 4, 'MRI', 6000, 8000),
    ];
    g.__jkHealth = { facilities, doctors, tests, feedback: [], seq: 100 };
  }
  return g.__jkHealth;
}

/* ---------- read ---------- */

interface Geo {
  district: Map<number, { name: string; division_id: number }>;
  division: Map<number, string>;
}
async function districtNames(): Promise<Geo> {
  const [ds, dv] = await Promise.all([getDistricts().catch(() => []), getDivisions().catch(() => [])]);
  return {
    district: new Map(ds.map((d) => [d.id, { name: d.name_bn, division_id: d.division_id }])),
    division: new Map(dv.map((d) => [d.id, d.name_bn])),
  };
}

function decorate(f: HealthFacility[], d: HealthDoctor[], t: HealthTest[], geo: Geo): HealthData {
  const byId = new Map(f.map((x) => [x.id, x]));
  const where = (districtId: number | null | undefined) => {
    const di = districtId ? geo.district.get(districtId) : undefined;
    return {
      district_name: di?.name ?? null,
      division_id: di?.division_id ?? null,
      division_name: di ? (geo.division.get(di.division_id) ?? null) : null,
    };
  };
  return {
    facilities: f
      .map((x) => ({ ...x, area: (x.area ?? '').trim(), ...where(x.district_id) }))
      .sort((a, b) => a.sort_order - b.sort_order || Number(b.is_24h) - Number(a.is_24h) || a.id - b.id),
    doctors: d.map((x) => {
      const fac = x.facility_id ? byId.get(x.facility_id) : undefined;
      const did = x.district_id ?? fac?.district_id ?? null;
      return { ...x, facility_name: fac?.name ?? null, effective_district_id: did, area: x.district_id && x.district_id !== fac?.district_id ? '' : (fac?.area ?? '').trim(), ...where(did) };
    }),
    tests: t
      .filter((x) => byId.has(x.facility_id))
      .map((x) => {
        const fac = byId.get(x.facility_id)!;
        return { ...x, facility_name: fac.name, facility_phone: fac.phone, facility_address: fac.address, district_id: fac.district_id, division_id: where(fac.district_id).division_id, area: (fac.area ?? '').trim() };
      }),
  };
}

export async function getHealthData(): Promise<HealthData> {
  const sb = getSupabase();
  const names = await districtNames();
  if (!sb) {
    const db = demo();
    return decorate(db.facilities, db.doctors, db.tests, names);
  }
  // The ~38k DGHS registry rows are paged separately (getRegistryPage); this
  // list is only what the admin added. Before schema-v29 there is no `source`
  // column, so fall back to every row.
  const curated = async () => {
    const r = await sb.from('health_facilities').select('*').neq('source', REGISTRY_SOURCE).order('sort_order').order('id');
    if (r.error && /source/.test(r.error.message ?? '')) return sb.from('health_facilities').select('*').order('sort_order').order('id');
    return r;
  };
  // Doctors from published lists (schema-v31, ~৩ হাজার) are paged separately
  // (getDoctorListPage); before v31 there is no `source` column.
  const curatedDoctors = async () => {
    const r = await sb.from('health_doctors').select('*').neq('source', DOCTOR_LIST_SOURCE).order('id');
    if (r.error && /source/.test(r.error.message ?? '')) return sb.from('health_doctors').select('*').order('id');
    return r;
  };
  const [f, d, t, reg, dl] = await Promise.all([
    curated(),
    curatedDoctors(),
    sb.from('health_tests').select('*').order('test_name').order('price_min'),
    sb.from('health_facilities').select('id', { count: 'exact', head: true }).eq('source', REGISTRY_SOURCE),
    sb.from('health_doctors').select('id', { count: 'exact', head: true }).eq('source', DOCTOR_LIST_SOURCE),
  ]);
  if (missingTable(f.error) || missingTable(d.error) || missingTable(t.error)) {
    return { facilities: [], doctors: [], tests: [], needs_sql: true };
  }
  const rows = (f.data ?? []) as HealthFacility[];
  const out = decorate(rows, (d.data ?? []) as HealthDoctor[], (t.data ?? []) as HealthTest[], names);
  if (rows.length > 0 && !('area' in rows[0])) out.needs_area_sql = true;
  const docs = (d.data ?? []) as HealthDoctor[];
  if ((rows.length > 0 && !('map_url' in rows[0])) || (docs.length > 0 && !('photo_url' in docs[0]))) out.needs_v28_sql = true;
  const registryTotal = reg.error ? 0 : (reg.count ?? 0);
  const doctorListTotal = dl.error ? 0 : (dl.count ?? 0);
  if (doctorListTotal > 0) out.doctor_list_total = doctorListTotal;
  const ov = await getHealthOverrides().catch(() => null);
  const testListTotal = Math.max(0, (testPriceMeta.total ?? 0) - (ov ? hiddenCount(ov.test) : 0));
  if (testListTotal > 0) out.test_list_total = testListTotal;
  const pharmacyListTotal = await listedPharmacyTotal().catch(() => Math.max(0, (pharmacyMeta.total ?? 0) - (ov ? hiddenCount(ov.pharmacy) : 0)));
  if (pharmacyListTotal > 0) out.pharmacy_list_total = pharmacyListTotal;
  if (registryTotal > 0 || doctorListTotal > 0 || testListTotal > 0 || pharmacyListTotal > 0) {
    out.registry_total = registryTotal;
    out.geo = {
      divisions: [...names.division.entries()].map(([id, name]) => ({ id, name })),
      districts: [...names.district.entries()].map(([id, v]) => ({ id, name: v.name, division_id: v.division_id })),
    };
  }
  return out;
}

/* ---------- listed doctors (server-side paging) ---------- */

export interface DoctorListQuery {
  division?: number | null;
  district?: number | null;
  area?: string;
  specialty?: string;
  q?: string;
  offset?: number;
  /** 1–50 */
  limit?: number;
  /** only doctors who sit at this place */
  facility?: number | null;
  /** only doctors whose place is of this kind (সরকারি / বেসরকারি / ক্লিনিক / ডায়াগনস্টিক) */
  type?: FacilityType | null;
}

/**
 * The places (with doctor counts) of the listed doctors in a বিভাগ / জেলা /
 * এরিয়া, optionally only one kind. Reads just facility ids of the doctors
 * (a few thousand rows, paged), then those places' names and kinds.
 */
export async function getDoctorFacilities(p: { division?: number | null; district?: number | null; area?: string; type?: FacilityType | null }): Promise<DoctorFacility[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const geo = await districtNames();
  let districtIds: number[] | null = null;
  if (p.district) districtIds = [p.district];
  else if (p.division) districtIds = [...geo.district.entries()].filter(([, v]) => v.division_id === p.division).map(([id]) => id);
  const counts = new Map<number, number>();
  for (let from = 0; from < 20000; from += 1000) {
    let qb = sb.from('health_doctors').select('facility_id').eq('source', DOCTOR_LIST_SOURCE).not('facility_id', 'is', null);
    if (districtIds) qb = qb.in('district_id', districtIds.length ? districtIds : [-1]);
    if (p.area) qb = qb.eq('area', p.area);
    const r = await qb.order('id').range(from, from + 999);
    if (r.error) break;
    const rows = (r.data ?? []) as { facility_id: number }[];
    for (const x of rows) counts.set(x.facility_id, (counts.get(x.facility_id) ?? 0) + 1);
    if (rows.length < 1000) break;
  }
  const ids = [...counts.keys()];
  const out: DoctorFacility[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const r = await sb.from('health_facilities').select('id,name,kind,govt,area,district_id').in('id', ids.slice(i, i + 200));
    if (r.error) continue;
    for (const f of (r.data ?? []) as { id: number; name: string; kind: string; govt: boolean; area: string | null; district_id: number | null }[]) {
      if (p.type && facilityType(f) !== p.type) continue;
      out.push({ id: f.id, name: f.name, kind: f.kind, govt: f.govt, area: (f.area ?? '').trim(), district_name: f.district_id ? (geo.district.get(f.district_id)?.name ?? null) : null, n: counts.get(f.id) ?? 0 });
    }
  }
  return out.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'bn'));
}

const DOCTOR_LIST_COLS =
  'id,name,specialty,degrees,facility_id,chamber,days,time_text,fee_min,fee_max,serial_phone,district_id,verified_at,created_at,photo_url,source,designation,organization,workplace,branch_name,area,source_url';

/** Doctors from published lists (not checked), filtered by place + search, a slice at a time. */
/**
 * How many listed doctors per বিশেষজ্ঞতা for the same place / kind / search
 * (the specialty itself is not filtered). Reads only the specialty column.
 */
export async function getDoctorSpecialtyCounts(p: DoctorListQuery): Promise<{ specialty: string; n: number }[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const geo = await districtNames();
  let districtIds: number[] | null = null;
  if (p.district) districtIds = [p.district];
  else if (p.division) districtIds = [...geo.district.entries()].filter(([, v]) => v.division_id === p.division).map(([id]) => id);
  let facIds: number[] | null = null;
  if (!p.facility && p.type) facIds = (await getDoctorFacilities({ division: p.division, district: p.district, area: p.area, type: p.type })).map((f) => f.id).slice(0, 800);
  const term = cleanSearch(p.q);
  const counts = new Map<string, number>();
  for (let from = 0; from < 20000; from += 1000) {
    let qb = sb.from('health_doctors').select('specialty').eq('source', DOCTOR_LIST_SOURCE);
    if (districtIds) qb = qb.in('district_id', districtIds.length ? districtIds : [-1]);
    if (p.area) qb = qb.eq('area', p.area);
    if (p.facility) qb = qb.eq('facility_id', p.facility);
    else if (facIds) qb = qb.in('facility_id', facIds.length ? facIds : [-1]);
    if (term) {
      const like = `%${term}%`;
      qb = qb.or(['name', 'specialty', 'degrees', 'designation', 'branch_name', 'organization', 'workplace', 'area'].map((c) => `${c}.ilike.${like}`).join(','));
    }
    const r = await qb.order('id').range(from, from + 999);
    if (r.error) break;
    const rows = (r.data ?? []) as { specialty: string | null }[];
    for (const x of rows) {
      const k = specialtyGroup(x.specialty);
      if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    if (rows.length < 1000) break;
  }
  return [...counts.entries()].map(([specialty, n]) => ({ specialty, n }));
}

export async function getDoctorListPage(p: DoctorListQuery): Promise<DoctorListPage> {
  const sb = getSupabase();
  if (!sb) return { rows: [], total: 0 };
  const geo = await districtNames();
  let districtIds: number[] | null = null;
  if (p.district) districtIds = [p.district];
  else if (p.division) districtIds = [...geo.district.entries()].filter(([, v]) => v.division_id === p.division).map(([id]) => id);
  const term = cleanSearch(p.q);
  const offset = Math.max(0, Math.floor(p.offset ?? 0));
  const limit = Math.min(50, Math.max(1, Math.floor(p.limit ?? REGISTRY_PER_PAGE)));
  let qb = sb.from('health_doctors').select(DOCTOR_LIST_COLS, { count: 'exact' }).eq('source', DOCTOR_LIST_SOURCE);
  if (districtIds) qb = qb.in('district_id', districtIds.length ? districtIds : [-1]);
  if (p.area) qb = qb.eq('area', p.area);
  if (p.specialty) {
    // a Bangla group (মেডিসিন, হৃদরোগ …): its patterns, minus every earlier group's
    const f = specialtyFilter(p.specialty);
    if (!f) qb = qb.eq('specialty', p.specialty);
    else {
      if (f.any.length) qb = qb.or(f.any.map((x) => `specialty.ilike."${x}"`).join(','));
      for (const x of f.none) qb = qb.not('specialty', 'ilike', x);
      qb = qb.neq('specialty', '');
    }
  }
  if (p.facility) qb = qb.eq('facility_id', p.facility);
  else if (p.type) {
    const ids = (await getDoctorFacilities({ division: p.division, district: p.district, area: p.area, type: p.type })).map((f) => f.id).slice(0, 800);
    qb = qb.in('facility_id', ids.length ? ids : [-1]);
  }
  if (term) {
    const like = `%${term}%`;
    qb = qb.or(['name', 'specialty', 'degrees', 'designation', 'branch_name', 'organization', 'workplace', 'area'].map((c) => `${c}.ilike.${like}`).join(','));
  }
  const r = await qb.order('id').range(offset, offset + limit - 1);
  if (r.error) return { rows: [], total: 0 };
  const rows = ((r.data ?? []) as unknown as HealthDoctor[]).map((x) => {
    const di = x.district_id ? geo.district.get(x.district_id) : undefined;
    return {
      ...x,
      facility_name: x.branch_name || null,
      effective_district_id: x.district_id,
      district_name: di?.name ?? null,
      division_id: di?.division_id ?? null,
      division_name: di ? (geo.division.get(di.division_id) ?? null) : null,
    };
  });
  return { rows, total: r.count ?? rows.length };
}

/* ---------- DGHS registry (server-side paging) ---------- */

export const REGISTRY_PER_PAGE = 15;
const REGISTRY_COLS =
  'id,kind,name,name_en,address,phone,district_id,area,upazila,map_url,is_24h,open_night,govt,departments,notes,verified_at,sort_order,created_at,source,registry_type,approx_area,union_bn';

export interface RegistryQuery {
  division?: number | null;
  district?: number | null;
  area?: string;
  /** ইউনিয়ন (Bangla name, or the registry's spelling when no match). */
  union?: string;
  type?: FacilityType | null;
  q?: string;
  page?: number;
  /** Admin: the registry's own phone text, not the cleaned one. */
  raw?: boolean;
  /** Admin merged list: rows from this offset (instead of `page`). */
  offset?: number;
  /** with `offset`: how many rows (1–50). */
  limit?: number;
}

/** Characters that would break a PostgREST or() filter are dropped from the search text. */
const cleanSearch = (q?: string) => (q ?? '').replace(/[,()"'\\%*:.]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

export async function getRegistryPage(p: RegistryQuery): Promise<RegistryPage> {
  const sb = getSupabase();
  const page = Math.max(1, Math.floor(p.page ?? 1));
  if (!sb) return { rows: [], total: 0, page: 1, pages: 0 };
  const geo = await districtNames();
  let districtIds: number[] | null = null;
  if (p.district) districtIds = [p.district];
  else if (p.division) districtIds = [...geo.district.entries()].filter(([, v]) => v.division_id === p.division).map(([id]) => id);
  const term = cleanSearch(p.q);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filtered = (qb: any, type: FacilityType | null | undefined) => {
    qb = qb.eq('source', REGISTRY_SOURCE);
    if (districtIds) qb = qb.in('district_id', districtIds.length ? districtIds : [-1]);
    if (p.area) qb = qb.eq('area', p.area);
    if (p.union) qb = qb.eq('union_bn', p.union);
    if (term) qb = qb.or(['name', 'name_en', 'area', 'upazila', 'union_bn', 'union_name', 'approx_area', 'address'].map((c) => `${c}.ilike.%${term}%`).join(','));
    if (type === 'govt') qb = qb.eq('govt', true);
    else if (type === 'private') qb = qb.eq('govt', false).eq('kind', 'hospital');
    else if (type === 'clinic') qb = qb.eq('govt', false).eq('kind', 'clinic');
    else if (type === 'diagnostic') qb = qb.eq('govt', false).eq('kind', 'diagnostic');
    return qb;
  };

  const size = p.offset != null ? Math.min(50, Math.max(1, Math.floor(p.limit ?? REGISTRY_PER_PAGE))) : REGISTRY_PER_PAGE;
  const from = p.offset != null ? Math.max(0, Math.floor(p.offset)) : (page - 1) * REGISTRY_PER_PAGE;
  const types: FacilityType[] = ['govt', 'private', 'clinic', 'diagnostic'];
  const [list, ...counts] = await Promise.all([
    filtered(sb.from('health_facilities').select(REGISTRY_COLS, { count: 'exact' }), p.type)
      .order('sort_order')
      .order('name')
      .order('id')
      .range(from, from + size - 1),
    ...types.map((t) => filtered(sb.from('health_facilities').select('id', { count: 'exact', head: true }), t)),
  ]);
  if (list.error) return { rows: [], total: 0, page: 1, pages: 0 };
  const total = list.count ?? 0;
  const rows = ((list.data ?? []) as HealthFacility[]).map((x) => {
    const di = x.district_id ? geo.district.get(x.district_id) : undefined;
    return {
      ...x,
      phone: p.raw ? x.phone : cleanRegistryPhone(x.phone),
      area: (x.area ?? '').trim(),
      district_name: di?.name ?? null,
      division_id: di?.division_id ?? null,
      division_name: di ? (geo.division.get(di.division_id) ?? null) : null,
    };
  });
  const type_counts: Partial<Record<FacilityType, number>> = {};
  types.forEach((t, i) => (type_counts[t] = counts[i].error ? 0 : (counts[i].count ?? 0)));
  return { rows, total, page, pages: Math.ceil(total / REGISTRY_PER_PAGE), type_counts };
}

/** এরিয়া names (উপজেলা / থানা) of one district, from every facility there. */
export async function getFacilityAreas(districtId: number): Promise<string[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.from('health_facility_areas').select('area').eq('district_id', districtId).limit(1000);
  if (error) return [];
  return [...new Set((data ?? []).map((r: { area: string }) => r.area.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'bn'));
}

/** ইউনিয়ন names inside one এরিয়া (উপজেলা) of a district. */
export async function getFacilityUnions(districtId: number, area: string): Promise<string[]> {
  const sb = getSupabase();
  if (!sb || !area) return [];
  const { data, error } = await sb.from('health_facility_unions').select('union_bn').eq('district_id', districtId).eq('area', area).limit(1000);
  if (error) return [];
  return [...new Set((data ?? []).map((r: { union_bn: string }) => r.union_bn.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'bn'));
}

/* ---------- admin write ---------- */

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => (v === null || v === '' || v === undefined ? null : Number.isFinite(Number(v)) ? Math.round(Number(v)) : null);
const PHONE_RE = /^[0-9০-৯+\-\s(),/]{3,60}$/;

function cleanFacility(b: Record<string, unknown>, partial: boolean) {
  const o: Record<string, unknown> = {};
  if (b.kind !== undefined) {
    if (!FACILITY_KINDS.some((k) => k.key === b.kind)) throw new HealthError('ভুল ধরন');
    o.kind = b.kind;
  }
  for (const [k, max] of [['name', 150], ['address', 250], ['phone', 60], ['departments', 400], ['notes', 400], ['area', 80], ['map_url', 500]] as const) {
    const v = str(b[k], max);
    if (v !== undefined) o[k] = v;
  }
  if (o.phone && !PHONE_RE.test(o.phone as string)) throw new HealthError('ফোন নম্বরে শুধু সংখ্যা, +, -, কমা থাকতে পারে');
  if (o.map_url && !/^https:\/\/[^\s]+$/.test(o.map_url as string)) throw new HealthError('ম্যাপের লিংক https:// দিয়ে শুরু হতে হবে');
  if ('district_id' in b) o.district_id = num(b.district_id);
  for (const k of ['is_24h', 'open_night', 'govt'] as const) if (typeof b[k] === 'boolean') o[k] = b[k];
  if (b.sort_order !== undefined && num(b.sort_order) != null) o.sort_order = num(b.sort_order);
  if (!partial) {
    if (!o.name) throw new HealthError('নাম দিন');
    if (!o.kind) throw new HealthError('ধরন বেছে নিন');
  } else if (o.name === '') throw new HealthError('নাম খালি রাখা যাবে না');
  return o;
}

function cleanDoctor(b: Record<string, unknown>, partial: boolean) {
  const o: Record<string, unknown> = {};
  for (const [k, max] of [['name', 120], ['specialty', 80], ['degrees', 200], ['chamber', 250], ['days', 120], ['time_text', 120], ['serial_phone', 60]] as const) {
    const v = str(b[k], max);
    if (v !== undefined) o[k] = v;
  }
  if (o.serial_phone && !PHONE_RE.test(o.serial_phone as string)) throw new HealthError('সিরিয়ালের নম্বরে শুধু সংখ্যা, +, - থাকতে পারে');
  if ('facility_id' in b) o.facility_id = num(b.facility_id);
  if ('district_id' in b) o.district_id = num(b.district_id);
  if ('fee_min' in b) o.fee_min = num(b.fee_min);
  if ('fee_max' in b) o.fee_max = num(b.fee_max);
  if (typeof b.photo_url === 'string') {
    const u = b.photo_url.trim();
    if (u && !/^https:\/\/\S+$/.test(u) && !/^data:image\/(jpeg|png|webp);base64,/.test(u)) throw new HealthError('ছবির লিংক ঠিক নেই');
    if (u.length > 400_000) throw new HealthError('ছবিটি অনেক বড় — ছোট ছবি দিন');
    o.photo_url = u;
  }
  if (!partial && !o.name) throw new HealthError('ডাক্তারের নাম দিন');
  if (partial && o.name === '') throw new HealthError('নাম খালি রাখা যাবে না');
  return o;
}

function cleanTest(b: Record<string, unknown>, partial: boolean) {
  const o: Record<string, unknown> = {};
  const name = str(b.test_name, 120);
  if (name !== undefined) o.test_name = name;
  if ('facility_id' in b) o.facility_id = num(b.facility_id);
  if ('price_min' in b) o.price_min = num(b.price_min);
  if ('price_max' in b) o.price_max = num(b.price_max);
  if (!partial) {
    if (!o.test_name) throw new HealthError('টেস্টের নাম দিন');
    if (!o.facility_id) throw new HealthError('কোন সেন্টারের দাম তা বেছে নিন');
    if (o.price_min == null && o.price_max == null) throw new HealthError('দাম দিন');
  }
  return o;
}

const CLEAN: Record<HealthEntity, (b: Record<string, unknown>, partial: boolean) => Record<string, unknown>> = {
  facility: cleanFacility,
  doctor: cleanDoctor,
  test: cleanTest,
};

function demoList(entity: HealthEntity): { id: number }[] {
  const db = demo();
  return entity === 'facility' ? db.facilities : entity === 'doctor' ? db.doctors : db.tests;
}

/**
 * Create (id null) or update a row. Saving from the admin form counts as
 * checking it, so `verified_at` is set to now unless `verify` is false.
 */
export async function saveHealthRow(entity: HealthEntity, id: number | null, body: Record<string, unknown>, verify = true) {
  const row = CLEAN[entity](body, id != null);
  if (verify) row.verified_at = new Date().toISOString();
  // A DGHS registry place that the admin saves or marks checked becomes part of
  // the checked list (a later registry import leaves it alone).
  if (verify && entity === 'facility' && id != null) row.source = 'admin';
  const sb = getSupabase();
  if (!sb) {
    const list = demoList(entity) as Record<string, unknown>[];
    if (id == null) {
      const db = demo();
      // same defaults the database columns have
      const defaults: Record<HealthEntity, Record<string, unknown>> = {
        facility: { address: '', phone: '', area: '', map_url: '', departments: '', notes: '', is_24h: false, open_night: false, govt: false, sort_order: 100, district_id: null },
        doctor: { photo_url: '', specialty: '', degrees: '', chamber: '', days: '', time_text: '', serial_phone: '', facility_id: null, district_id: null, fee_min: null, fee_max: null },
        test: { price_min: null, price_max: null },
      };
      const created = { ...defaults[entity], ...row, id: ++db.seq, created_at: new Date().toISOString() };
      list.push(created);
      return created;
    }
    const cur = list.find((x) => x.id === id);
    if (!cur) throw new HealthError('পাওয়া যায়নি', 404);
    Object.assign(cur, row);
    return cur;
  }
  const write = (r: Record<string, unknown>) =>
    (id == null ? sb.from(TABLE[entity]).insert(r) : sb.from(TABLE[entity]).update(r).eq('id', id)).select().single();
  let { data, error } = await write(row);
  // Newer columns (area: v27, map_url / photo_url: v28) may not exist yet:
  // save the rest instead of failing.
  const optional = ['area', 'map_url', 'photo_url', 'source'].filter((c) => c in row && new RegExp(c).test(error?.message ?? ''));
  if (error && optional.length) {
    const rest = { ...row };
    for (const c of ['area', 'map_url', 'photo_url', 'source']) delete rest[c];
    ({ data, error } = await write(rest));
  }
  if (missingTable(error)) throw NEED_SQL;
  if (error || !data) throw new HealthError('সংরক্ষণ করা যায়নি', 500);
  return data;
}

export async function deleteHealthRow(entity: HealthEntity, id: number): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    const db = demo();
    const list = demoList(entity);
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list.splice(i, 1);
    if (entity === 'facility') db.tests = db.tests.filter((t) => t.facility_id !== id);
    return;
  }
  const { error } = await sb.from(TABLE[entity]).delete().eq('id', id);
  if (missingTable(error)) throw NEED_SQL;
  if (error) throw new HealthError('মোছা যায়নি', 500);
}

/* ---------- "তথ্য ভুল? জানান" ---------- */

export async function addHealthFeedback(b: Record<string, unknown>): Promise<void> {
  const target_type = b.target_type as HealthTarget;
  if (!['facility', 'doctor', 'test'].includes(target_type)) throw new HealthError('ভুল অনুরোধ');
  const target_id = num(b.target_id);
  if (!target_id) throw new HealthError('ভুল অনুরোধ');
  const message = str(b.message, 600) ?? '';
  if (message.length < 3) throw new HealthError('কী ভুল আছে লিখুন');
  const contact = str(b.contact, 100) ?? '';
  const row = { target_type, target_id, message, contact, resolved: false };
  const sb = getSupabase();
  if (!sb) {
    const db = demo();
    db.feedback.unshift({ ...row, id: ++db.seq, created_at: new Date().toISOString() });
    return;
  }
  const { error } = await sb.from('health_feedback').insert(row);
  if (missingTable(error)) throw NEED_SQL;
  if (error) throw new HealthError('পাঠানো যায়নি', 500);
}

export async function listHealthFeedback(): Promise<HealthFeedback[]> {
  const sb = getSupabase();
  let rows: HealthFeedback[];
  if (!sb) rows = [...demo().feedback];
  else {
    const { data, error } = await sb.from('health_feedback').select('*').order('resolved').order('created_at', { ascending: false }).limit(300);
    if (missingTable(error)) return [];
    rows = (data ?? []) as HealthFeedback[];
  }
  const data = await getHealthData();
  // registry facilities are not in that list: look their names up by id
  const known = new Set(data.facilities.map((x) => x.id));
  const missing = [...new Set(rows.filter((r) => r.target_type === 'facility' && !known.has(r.target_id)).map((r) => r.target_id))];
  const extra = new Map<number, string>();
  if (sb && missing.length) {
    const { data: found } = await sb.from('health_facilities').select('id,name').in('id', missing.slice(0, 300));
    for (const x of (found ?? []) as { id: number; name: string }[]) extra.set(x.id, `${x.name} (DGHS রেজিস্ট্রি)`);
  }
  // listed doctors (schema-v31) are not in that list either
  const knownDoc = new Set(data.doctors.map((x) => x.id));
  const missingDoc = [...new Set(rows.filter((r) => r.target_type === 'doctor' && !knownDoc.has(r.target_id)).map((r) => r.target_id))];
  const extraDoc = new Map<number, string>();
  if (sb && missingDoc.length) {
    const { data: found } = await sb.from('health_doctors').select('id,name,branch_name').in('id', missingDoc.slice(0, 300));
    for (const x of (found ?? []) as { id: number; name: string; branch_name?: string }[]) extraDoc.set(x.id, `${x.name}${x.branch_name ? ` — ${x.branch_name}` : ''} (প্রকাশিত তালিকা)`);
  }
  const label = (r: HealthFeedback) => {
    if (r.target_type === 'facility') return data.facilities.find((x) => x.id === r.target_id)?.name ?? extra.get(r.target_id);
    if (r.target_type === 'doctor') return data.doctors.find((x) => x.id === r.target_id)?.name ?? extraDoc.get(r.target_id);
    const t = data.tests.find((x) => x.id === r.target_id);
    return t ? `${t.test_name} — ${t.facility_name}` : undefined;
  };
  return rows.map((r) => ({ ...r, target_label: label(r) ?? '(মুছে ফেলা হয়েছে)' }));
}

export async function setHealthFeedbackResolved(id: number, resolved: boolean): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    const f = demo().feedback.find((x) => x.id === id);
    if (f) f.resolved = resolved;
    return;
  }
  const { error } = await sb.from('health_feedback').update({ resolved }).eq('id', id);
  if (missingTable(error)) throw NEED_SQL;
  if (error) throw new HealthError('সংরক্ষণ করা যায়নি', 500);
}

export async function deleteHealthFeedback(id: number): Promise<void> {
  const sb = getSupabase();
  if (!sb) {
    const db = demo();
    db.feedback = db.feedback.filter((x) => x.id !== id);
    return;
  }
  const { error } = await sb.from('health_feedback').delete().eq('id', id);
  if (error && !missingTable(error)) throw new HealthError('মোছা যায়নি', 500);
}

/* ---------- totals for the home page tiles ---------- */

export interface HealthCounts {
  hospitals: number;
  doctors: number;
  tests: number;
  pharmacies: number;
}
let countsCache: { at: number; v: HealthCounts } | null = null;

/** The same totals the /health tabs show (checked + published lists), four cheap head-counts, cached 5 minutes. */
export async function getHealthCounts(): Promise<HealthCounts> {
  if (countsCache && Date.now() - countsCache.at < 5 * 60_000) return countsCache.v;
  const sb = getSupabase();
  const ov = await getHealthOverrides().catch(() => null);
  const listedTests = Math.max(0, (testPriceMeta.total ?? 0) - (ov ? hiddenCount(ov.test) : 0));
  const listedPharm = await listedPharmacyTotal().catch(() => Math.max(0, (pharmacyMeta.total ?? 0) - (ov ? hiddenCount(ov.pharmacy) : 0)));
  let v: HealthCounts = { hospitals: 0, doctors: 0, tests: listedTests, pharmacies: listedPharm };
  if (sb) {
    const head = (t: string) => sb.from(t).select('id', { count: 'exact', head: true });
    const [h, d, t, p] = await Promise.all([head('health_facilities').in('kind', ['hospital', 'clinic', 'diagnostic']), head('health_doctors'), head('health_tests'), head('health_facilities').eq('kind', 'pharmacy')]);
    v = { hospitals: h.count ?? 0, doctors: d.count ?? 0, tests: listedTests + (t.count ?? 0), pharmacies: listedPharm + (p.count ?? 0) };
  } else {
    const db = demo();
    v = { hospitals: db.facilities.filter((f) => ['hospital', 'clinic', 'diagnostic'].includes(f.kind)).length, doctors: db.doctors.length, tests: listedTests + db.tests.length, pharmacies: listedPharm + db.facilities.filter((f) => f.kind === 'pharmacy').length };
  }
  countsCache = { at: Date.now(), v };
  return v;
}
