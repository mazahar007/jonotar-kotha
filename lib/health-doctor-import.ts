import { getSupabase } from './supabase';
import { DOCTOR_LIST_SOURCE, REGISTRY_SOURCE } from './health-types';
import { REGISTRY_MATCHES_VERIFIED } from './health-registry-skip';

/**
 * Import of the published doctor lists (bd-health-db/doctors, CSV built from
 * DGHS facility heads and hospitals' own doctor pages) into health_doctors as
 * source = 'public_list', verified_at = null. A row with the same ext_key is
 * replaced with the newer data; a doctor the admin added is never touched.
 * The chamber links to the DGHS facility when its registry id is known.
 */

export type DoctorCsvRow = Record<string, string>;

const cut = (v: string | undefined, max: number) => (v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const int = (v: string | undefined) => {
  const n = Number((v ?? '').trim());
  return (v ?? '').trim() && Number.isInteger(n) && n > 0 ? n : null;
};

export async function importDoctorRows(rows: DoctorCsvRow[]) {
  const sb = getSupabase();
  if (!sb) throw new Error('ডাটাবেস সংযুক্ত নেই');
  let skipped = 0;
  const out: Record<string, unknown>[] = [];
  for (const r of rows) {
    const ext_key = cut(r.ext_key, 200);
    const name = cut(r.name, 150);
    if (!ext_key || !name) {
      skipped++;
      continue;
    }
    out.push({
      source: DOCTOR_LIST_SOURCE,
      ext_key,
      name,
      specialty: cut(r.specialty, 150),
      degrees: cut(r.degrees, 300),
      designation: cut(r.designation, 200),
      organization: cut(r.organization, 120),
      workplace: cut(r.workplace, 200),
      branch_name: cut(r.branch_name, 200),
      chamber: cut(r.chamber, 120),
      days: cut(r.days, 120),
      time_text: cut(r.time_text, 120),
      serial_phone: cut(r.serial_phone, 120),
      dghs_registry_id: int(r.dghs_registry_id),
      district_id: int(r.district_id),
      source_url: cut(r.source_url, 300),
      facility_id: null as number | null,
      area: '',
      verified_at: null,
    });
  }
  if (out.length === 0) return { received: rows.length, saved: 0, skipped, linked: 0 };

  // link the chamber to its place: a registry place the admin already checked
  // goes to that checked row, any other to the imported registry row
  const regIds = [...new Set(out.map((o) => o.dghs_registry_id as number | null).filter((x): x is number => !!x))];
  const viaChecked = new Map<number, number>();
  for (const id of regIds) if (REGISTRY_MATCHES_VERIFIED[id]) viaChecked.set(id, REGISTRY_MATCHES_VERIFIED[id]);
  const facIds = [...new Set(viaChecked.values())];
  const fac = new Map<number, { id: number; district_id: number | null; area: string | null }>();
  const byReg = new Map<number, number>();
  if (regIds.length) {
    const { data, error } = await sb.from('health_facilities').select('id,dghs_registry_id,district_id,area').in('dghs_registry_id', regIds).eq('source', REGISTRY_SOURCE);
    if (error) throw new Error(`সংরক্ষণ করা যায়নি: ${error.message}`.slice(0, 300));
    for (const x of (data ?? []) as { id: number; dghs_registry_id: number; district_id: number | null; area: string | null }[]) {
      fac.set(x.id, x);
      byReg.set(x.dghs_registry_id, x.id);
    }
  }
  if (facIds.length) {
    const { data, error } = await sb.from('health_facilities').select('id,district_id,area').in('id', facIds);
    if (error) throw new Error(`সংরক্ষণ করা যায়নি: ${error.message}`.slice(0, 300));
    for (const x of (data ?? []) as { id: number; district_id: number | null; area: string | null }[]) fac.set(x.id, x);
  }
  let linked = 0;
  for (const o of out) {
    const reg = o.dghs_registry_id as number | null;
    const fid = reg ? (viaChecked.get(reg) ?? byReg.get(reg) ?? null) : null;
    const f = fid ? fac.get(fid) : undefined;
    if (f) {
      o.facility_id = f.id;
      o.area = (f.area ?? '').trim().slice(0, 80);
      if (f.district_id) o.district_id = f.district_id;
      linked++;
    }
  }
  // the same key twice in one batch would make the upsert fail: keep the last
  const unique = [...new Map(out.map((o) => [o.ext_key, o])).values()];
  const { data, error } = await sb.from('health_doctors').upsert(unique, { onConflict: 'ext_key' }).select('id');
  if (error) throw new Error(`সংরক্ষণ করা যায়নি: ${error.message}`.slice(0, 300));
  return { received: rows.length, saved: data?.length ?? 0, skipped, linked };
}
