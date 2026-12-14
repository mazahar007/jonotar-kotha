import { getSupabase } from './supabase';
import { REGISTRY_SOURCE, type FacilityKind } from './health-types';
import { REGISTRY_MATCHES_VERIFIED } from './health-registry-skip';
import { areaBn } from './health-area-bn';

/**
 * Import of the DGHS Facility Registry export (bd-health-db CSV columns) into
 * health_facilities as source = 'dghs_registry', verified_at = null.
 * A registry id already imported is replaced with the newer data (upsert on
 * dghs_registry_id). Places the admin already added and checked
 * (REGISTRY_MATCHES_VERIFIED) are skipped, and no admin row is ever touched.
 */

export type RegistryCsvRow = Record<string, string>;

// registry spelling → districts.name_en
const DISTRICT_ALIAS: Record<string, string> = {
  chapainawabganj: 'chapainababganj',
  jhalokathi: 'jhalokati',
  khagrachari: 'khagrachhari',
  maulvibazar: 'moulvibazar',
  netrakona: 'netrokona',
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

interface Lookup {
  district: Map<string, number>;
  upazila: Map<string, string>; // `${district_id}:${norm(name_en)}` → name_bn
}
let cache: { at: number; v: Lookup } | null = null;

async function lookup(): Promise<Lookup> {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.v;
  const sb = getSupabase();
  const district = new Map<string, number>();
  const upazila = new Map<string, string>();
  if (sb) {
    const [d, u] = await Promise.all([
      sb.from('districts').select('id,name_en'),
      sb.from('upazilas').select('district_id,name_en,name_bn').limit(2000),
    ]);
    for (const x of (d.data ?? []) as { id: number; name_en: string }[]) district.set(norm(x.name_en), x.id);
    for (const x of (u.data ?? []) as { district_id: number; name_en: string; name_bn: string }[]) {
      upazila.set(`${x.district_id}:${norm(x.name_en)}`, x.name_bn.trim());
    }
  }
  cache = { at: Date.now(), v: { district, upazila } };
  return cache.v;
}

const HOSPITAL_RE = /hospital|হাসপাতাল|medical college/i;

function kindAndOrder(category: string, type: string, nameEn: string, nameBn: string): { kind: FacilityKind; sort_order: number } {
  if (category === 'Diagnostic Centre') return { kind: 'diagnostic', sort_order: 400 };
  if (category === 'Hospital (Govt/other)') {
    if (/Medical College|Medical University|Postgraduate|Specialized/.test(type)) return { kind: 'hospital', sort_order: 150 };
    if (/District|General/.test(type)) return { kind: 'hospital', sort_order: 160 };
    if (type === 'Upazila Health Complex') return { kind: 'hospital', sort_order: 180 };
    return { kind: 'hospital', sort_order: 200 };
  }
  if (category === 'Hospital / Clinic (Private/NGO)') {
    return HOSPITAL_RE.test(nameEn) || HOSPITAL_RE.test(nameBn) ? { kind: 'hospital', sort_order: 300 } : { kind: 'clinic', sort_order: 350 };
  }
  if (category === 'Blood Bank') return { kind: 'clinic', sort_order: 500 };
  // Primary care centre / Clinic (Govt)
  return { kind: 'clinic', sort_order: type === 'Community Clinic' ? 700 : 600 };
}

const cut = (v: string | undefined, max: number) => (v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const coord = (v: string | undefined, lo: number, hi: number) => {
  const n = Number((v ?? '').trim());
  return (v ?? '').trim() && Number.isFinite(n) && n >= lo && n <= hi ? n : null;
};

export async function importRegistryRows(rows: RegistryCsvRow[]) {
  const sb = getSupabase();
  if (!sb) throw new Error('ডাটাবেস সংযুক্ত নেই');
  const { district, upazila } = await lookup();
  const out: Record<string, unknown>[] = [];
  let skipped = 0;
  let matchedVerified = 0;
  for (const r of rows) {
    const regId = Number((r['Registry ID'] ?? '').trim());
    if (REGISTRY_MATCHES_VERIFIED[regId]) {
      matchedVerified++;
      continue;
    }
    const nameEn = cut(r['Name'], 150);
    const nameBn = cut(r['Name (Bangla)'], 150);
    if (!Number.isInteger(regId) || regId <= 0 || !(nameBn || nameEn)) {
      skipped++;
      continue;
    }
    const dKey = norm(r['District'] ?? '');
    const districtId = district.get(DISTRICT_ALIAS[dKey] ?? dKey) ?? null;
    const upz = cut(r['Upazila'], 80);
    const area = (districtId && upazila.get(`${districtId}:${norm(upz)}`)) || areaBn(upz) || upz;
    const category = cut(r['Category'], 80);
    const type = cut(r['Type'], 120);
    const lat = coord(r['Latitude'], 20, 27);
    const lng = coord(r['Longitude'], 88, 93);
    out.push({
      source: REGISTRY_SOURCE,
      dghs_registry_id: regId,
      dghs_code: cut(r['DGHS facility code'], 30),
      registry_type: type,
      ...kindAndOrder(category, type, nameEn, nameBn),
      name: nameBn || nameEn,
      name_en: nameEn,
      address: '',
      phone: cut(r['Contact phone (as in registry)'], 60),
      email: cut(r['Email (as in registry)'], 120),
      district_id: districtId,
      area: area.slice(0, 80),
      upazila: upz,
      union_name: cut(r['Union'], 80),
      govt: (r['Govt/Private'] ?? '').trim() === 'Government',
      lat,
      lng,
      map_url: lat != null && lng != null ? `https://www.google.com/maps?q=${lat},${lng}` : '',
      verified_at: null,
    });
  }
  if (out.length === 0) return { received: rows.length, saved: 0, skipped, matched_verified: matchedVerified };
  // the same registry id twice in one batch would make one upsert fail: keep the last
  let unique = [...new Map(out.map((o) => [o.dghs_registry_id, o])).values()];
  // a registry place the admin has since checked (source 'admin') is never overwritten
  const ids = unique.map((o) => o.dghs_registry_id as number);
  const { data: checked, error: checkErr } = await sb.from('health_facilities').select('dghs_registry_id').in('dghs_registry_id', ids).neq('source', REGISTRY_SOURCE);
  if (checkErr) throw new Error(`সংরক্ষণ করা যায়নি: ${checkErr.message}`.slice(0, 300));
  const keep = new Set((checked ?? []).map((r: { dghs_registry_id: number }) => r.dghs_registry_id));
  matchedVerified += unique.filter((o) => keep.has(o.dghs_registry_id as number)).length;
  unique = unique.filter((o) => !keep.has(o.dghs_registry_id as number));
  if (unique.length === 0) return { received: rows.length, saved: 0, skipped, matched_verified: matchedVerified };
  const { data, error } = await sb
    .from('health_facilities')
    .upsert(unique, { onConflict: 'dghs_registry_id' })
    .select('id');
  if (error) throw new Error(`সংরক্ষণ করা যায়নি: ${error.message}`.slice(0, 300));
  return { received: rows.length, saved: data?.length ?? 0, skipped, matched_verified: matchedVerified };
}
