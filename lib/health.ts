import { getSupabase } from './supabase';
import { getDistricts, getDivisions } from './store';
import {
  FACILITY_KINDS,
  type FacilityKind,
  type HealthData,
  type HealthDoctor,
  type HealthFacility,
  type HealthFeedback,
  type HealthTarget,
  type HealthTest,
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
  const [f, d, t] = await Promise.all([
    sb.from('health_facilities').select('*').order('sort_order').order('id'),
    sb.from('health_doctors').select('*').order('id'),
    sb.from('health_tests').select('*').order('test_name').order('price_min'),
  ]);
  if (missingTable(f.error) || missingTable(d.error) || missingTable(t.error)) {
    return { facilities: [], doctors: [], tests: [], needs_sql: true };
  }
  const rows = (f.data ?? []) as HealthFacility[];
  const out = decorate(rows, (d.data ?? []) as HealthDoctor[], (t.data ?? []) as HealthTest[], names);
  if (rows.length > 0 && !('area' in rows[0])) out.needs_area_sql = true;
  const docs = (d.data ?? []) as HealthDoctor[];
  if ((rows.length > 0 && !('map_url' in rows[0])) || (docs.length > 0 && !('photo_url' in docs[0]))) out.needs_v28_sql = true;
  return out;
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
  const optional = ['area', 'map_url', 'photo_url'].filter((c) => c in row && new RegExp(c).test(error?.message ?? ''));
  if (error && optional.length) {
    const rest = { ...row };
    for (const c of ['area', 'map_url', 'photo_url']) delete rest[c];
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
  const label = (r: HealthFeedback) => {
    if (r.target_type === 'facility') return data.facilities.find((x) => x.id === r.target_id)?.name;
    if (r.target_type === 'doctor') return data.doctors.find((x) => x.id === r.target_id)?.name;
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
