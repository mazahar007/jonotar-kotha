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
  /** `${district_id}:${skel(upazila)}:${skel(union)}` → union; null when two unions share the key */
  union: Map<string, { id: number; bn: string } | null>;
  /** `${district_id}:${skel(union)}` → union (district-wide fallback) */
  unionInDistrict: Map<string, { id: number; bn: string } | null>;
}

/** Spelling-tolerant key for English place names (Gulisakhali = Gulishakhali,
 *  Bhaitkandi = Vaitkandi): consonants only, aspirates folded. Same rule as the
 *  SQL that filled union_bn for the first import (schema v31). */
export function skel(t: string): string {
  return (t ?? '')
    .replace(/\s*\(.*\)|\s+(sadar|union|pourashava|paurashava|municipality)$/gi, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/x/g, 'ks')
    .replace(/([kgcjtdbpsr])h/g, '$1')
    .replace(/z/g, 'j')
    .replace(/v/g, 'b')
    .replace(/(.)[aeiouwy]+/g, '$1')
    .replace(/(.)\1+/g, '$1');
}
let cache: { at: number; v: Lookup } | null = null;

async function lookup(): Promise<Lookup> {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.v;
  const sb = getSupabase();
  const district = new Map<string, number>();
  const upazila = new Map<string, string>();
  const union = new Map<string, { id: number; bn: string } | null>();
  const unionInDistrict = new Map<string, { id: number; bn: string } | null>();
  const put = (m: Map<string, { id: number; bn: string } | null>, k: string, v: { id: number; bn: string }) =>
    m.set(k, m.has(k) && m.get(k)?.id !== v.id ? null : v);
  if (sb) {
    const [d, u, n] = await Promise.all([
      sb.from('districts').select('id,name_en'),
      sb.from('upazilas').select('id,district_id,name_en,name_bn').limit(2000),
      sb.from('unions').select('id,upazila_id,name_en,name_bn').limit(10000),
    ]);
    for (const x of (d.data ?? []) as { id: number; name_en: string }[]) district.set(norm(x.name_en), x.id);
    const upz = new Map<number, { district_id: number; name_en: string }>();
    for (const x of (u.data ?? []) as { id: number; district_id: number; name_en: string; name_bn: string }[]) {
      upazila.set(`${x.district_id}:${norm(x.name_en)}`, x.name_bn.trim());
      upz.set(x.id, x);
    }
    for (const x of (n.data ?? []) as { id: number; upazila_id: number; name_en: string; name_bn: string }[]) {
      const z = upz.get(x.upazila_id);
      if (!z) continue;
      const v = { id: x.id, bn: x.name_bn.trim() };
      put(union, `${z.district_id}:${skel(z.name_en)}:${skel(x.name_en)}`, v);
      put(unionInDistrict, `${z.district_id}:${skel(x.name_en)}`, v);
    }
  }
  cache = { at: Date.now(), v: { district, upazila, union, unionInDistrict } };
  return cache.v;
}

/** ইউনিয়ন for a registry row: the Bangla name and id where the English
 *  spelling matches one union in that upazila (or, failing that, one in the
 *  district); otherwise the registry's own spelling. */
function unionOf(
  en: string,
  districtId: number | null,
  upz: string,
  inUpz: Lookup['union'],
  inDistrict: Lookup['unionInDistrict']
): { union_bn: string; union_id: number | null } {
  const name = en.replace(/\s+/g, ' ').trim().replace(/\s+union$/i, '');
  if (!name) return { union_bn: '', union_id: null };
  const hit = districtId ? (inUpz.get(`${districtId}:${skel(upz)}:${skel(name)}`) ?? inDistrict.get(`${districtId}:${skel(name)}`)) : null;
  return hit ? { union_bn: hit.bn, union_id: hit.id } : { union_bn: name.slice(0, 80), union_id: null };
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
  const { district, upazila, union, unionInDistrict } = await lookup();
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
    const unionEn = cut(r['Union'], 80);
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
      union_name: unionEn,
      ...unionOf(unionEn, districtId, upz, union, unionInDistrict),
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
