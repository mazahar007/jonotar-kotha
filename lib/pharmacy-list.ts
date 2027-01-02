import raw from '@/data/pharmacies.json';
import { getDistricts } from './store';
import { skeleton } from './search-match';
import type { ListedPharmacy, PharmacyPage } from './health-types';
import { getHealthOverrides } from './settings';
import { getSupabase } from './supabase';
import { isEdited, type Ov } from './health-overrides';

/**
 * Pharmacies from OpenStreetMap (HOT country export on HDX, snapshot
 * 2026-12-01, ODbL © OpenStreetMap contributors), built in
 * bd-health-db/pharmacies. Not checked by us: the site names the
 * source and never marks them as checked. No phone or licence numbers in the source.
 * Server-only (the file is ~500 KB).
 */

interface Data {
  collected: string;
  snapshot: string;
  source: string;
  source_page: string;
  types: { code: string; bn: string }[];
  districts: string[];
  // [name, alt name, type index, chain, district index, upazila, union/ward, address, lat, lng, osm id]
  rows: [string, string, number, string, number, string, string, string, number, number, string][];
}
const D = raw as unknown as Data;
/** Pre-computed by scripts/build-search-index.mjs: each row's sound skeleton — loaded when the first search arrives. */
let skLoad: Promise<void> | null = null;
function loadSkeletons(): Promise<void> {
  return (skLoad ??= import('@/data/pharmacies-index.json').then((m) => {
    const sk = (m.default as unknown as { n: number; sk: string[] }).sk;
    if (sk.length !== D.rows.length) return; // stale index: the matcher works the skeleton out itself
    const all = rows();
    for (let i = 0; i < all.length; i++) all[i].sks ??= ' ' + sk[i];
  }));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

interface Row {
  i: number;
  name: string;
  alt: string;
  type: string;
  chain: string;
  d: number;
  upazila: string;
  union: string;
  address: string;
  lat: number;
  lng: number;
  osm: string;
  hay: string;
  /** name, normalised for the duplicate check */
  nk: string;
  /** the sound skeleton as " tok1 tok2 …" (leading space): "some word starts with X" is one includes(" X") */
  sks: string | null;
}
interface Memo {
  list: Row[];
  typeCount: Map<string, number>;
  upz: Map<string, number>;
}
const MEMO = new Map<string, Memo>();
let ROWS: Row[] | null = null;
function rows(): Row[] {
  if (ROWS) return ROWS;
  ROWS = D.rows.map(([name, alt, t, chain, d, upazila, union, address, lat, lng, osm], i) => ({
    i,
    name,
    alt,
    type: D.types[t]?.code ?? 'retail',
    chain,
    d,
    upazila,
    union,
    address,
    lat,
    lng,
    osm,
    hay: `${name} • ${alt} • ${chain} • ${upazila} • ${union} • ${address}`.toLowerCase(),
    nk: nameKey(name),
    sks: null,
  }));
  return ROWS;
}

let GEO: { district: (number | null)[]; division: (number | null)[]; districtBn: (string | null)[]; at: number } | null = null;
async function geo() {
  if (GEO && Date.now() - GEO.at < 10 * 60_000) return GEO;
  const ds = await getDistricts().catch(() => []);
  const byEn = new Map(ds.map((d) => [norm(d.name_en ?? ''), d]));
  const hit = D.districts.map((n) => byEn.get(norm(n)) ?? null);
  GEO = { district: hit.map((d) => d?.id ?? null), division: hit.map((d) => d?.division_id ?? null), districtBn: hit.map((d) => d?.name_bn ?? null), at: Date.now() };
  return GEO;
}

/** Same rule as the test-price search: each word starts a word of the text (by sound) or is inside it. */
function matcher(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const words = q.split(/\s+/).filter(Boolean).map((w) => ({ raw: w, sk: skeleton(w).replace(/ /g, '') }));
  const starts = words.map((w) => ' ' + w.sk);
  return (r: Row, districtBn: string) => {
    const sks = r.sks ?? (r.sks = ' ' + skeleton(r.hay));
    return words.every((w, k) => r.hay.includes(w.raw) || districtBn.includes(w.raw) || (w.sk.length >= 2 && sks.includes(starts[k])));
  };
}

/** The rows without the ones the admin removed, and with the admin's corrections. */
function liveRows(ov: Record<string, Ov>): Row[] {
  const all = rows();
  if (!Object.keys(ov).length) return all;
  const out: Row[] = [];
  for (const r of all) {
    const o = ov[r.i];
    if (!o) out.push(r);
    else if (!o.hidden) {
      const name = o.name ?? r.name;
      const upazila = o.upazila ?? r.upazila;
      const union = o.union ?? r.union;
      const address = o.address ?? r.address;
      out.push({ ...r, name, upazila, union, address, hay: `${name} • ${r.alt} • ${r.chain} • ${upazila} • ${union} • ${address}`.toLowerCase(), nk: nameKey(name), sks: null });
    }
  }
  return out;
}

/* ---- a pharmacy the admin added by hand is not listed a second time from the OpenStreetMap list ---- */
const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]+/g, '');
const dupKey = (district: number | null, name: string) => `${district ?? 0}|${nameKey(name)}`;
const dupKeyNk = (district: number | null, nk: string) => `${district ?? 0}|${nk}`;
let CK: { at: number; keys: Set<string> } | null = null;
async function curatedKeys(): Promise<Set<string>> {
  if (CK && Date.now() - CK.at < 5 * 60_000) return CK.keys;
  const keys = new Set<string>();
  const sb = getSupabase();
  if (sb) {
    const { data } = await sb.from('health_facilities').select('name,district_id').eq('kind', 'pharmacy').limit(5000);
    for (const f of (data ?? []) as { name: string; district_id: number | null }[]) keys.add(dupKey(f.district_id, f.name));
  }
  CK = { at: Date.now(), keys };
  return keys;
}

/** How many published pharmacies are really listed: the file's rows minus the removed ones and the ones the admin added by hand. */
export async function listedPharmacyTotal(): Promise<number> {
  const g = await geo();
  const [ov, dup] = await Promise.all([getHealthOverrides().catch(() => null), curatedKeys()]);
  return liveRows(ov?.pharmacy ?? {}).filter((r) => !dup.has(dupKeyNk(g.district[r.d], r.nk))).length;
}

export const pharmacyListTotal = () => D.rows.length;

export async function getPharmacyPage(o: {
  division?: number | null;
  district?: number | null;
  upazila?: string;
  type?: string;
  q?: string;
  offset?: number;
  limit?: number;
}): Promise<PharmacyPage> {
  const g = await geo();
  const m = matcher((o.q ?? '').slice(0, 80));
  if (m) await loadSkeletons();
  const ov = (await getHealthOverrides().catch(() => null))?.pharmacy ?? {};
  const inPlace = (r: Row) => (!o.division || g.division[r.d] === o.division) && (!o.district || g.district[r.d] === o.district);
  const dup = await curatedKeys();
  // the last few searches are remembered: paging through one search costs a slice, not a scan of every pharmacy
  const noOv = Object.keys(ov).length === 0;
  const qn = (o.q ?? '').trim().toLowerCase().slice(0, 80);
  const ck = noOv ? `${qn}|${o.division ?? ''}|${o.district ?? ''}|${o.upazila ?? ''}|${o.type ?? ''}|${dup.size}` : '';
  let memo = ck ? MEMO.get(ck) : undefined;
  if (memo) {
    MEMO.delete(ck);
    MEMO.set(ck, memo);
  } else {
    memo = compute();
    if (ck) {
      if (MEMO.size >= 60) MEMO.delete(MEMO.keys().next().value!);
      MEMO.set(ck, memo);
    }
  }
  const { list, typeCount, upz } = memo;

  function compute(): Memo {
    const placed = liveRows(ov).filter((r) => (dup.size === 0 || !dup.has(dupKeyNk(g.district[r.d], r.nk))) && inPlace(r));
    // upazila choices for the chosen district, counted before the search
    const upz = new Map<string, number>();
    if (o.district) for (const r of placed) if (r.upazila) upz.set(r.upazila, (upz.get(r.upazila) ?? 0) + 1);
    // everything but the type: the chips count within this
    const base = placed.filter((r) => (!o.upazila || r.upazila === o.upazila) && (!m || m(r, g.districtBn[r.d] ?? '')));
    const typeCount = new Map<string, number>();
    for (const r of base) typeCount.set(r.type, (typeCount.get(r.type) ?? 0) + 1);
    return { list: o.type ? base.filter((r) => r.type === o.type) : base, typeCount, upz };
  }
  const offset = Math.max(0, o.offset ?? 0);
  const limit = Math.min(50, Math.max(1, o.limit ?? 16));
  const toOut = (r: Row): ListedPharmacy => ({
    id: r.i,
    name: r.name,
    alt_name: r.alt || null,
    type: r.type,
    chain: r.chain || null,
    district_name: g.districtBn[r.d] ?? D.districts[r.d],
    upazila: r.upazila || null,
    union: r.union || null,
    address: r.address || null,
    lat: r.lat,
    lng: r.lng,
    source_url: `https://www.openstreetmap.org/${r.osm}`,
    verified_at: ov[r.i]?.verified ?? null,
    edited: isEdited(ov[r.i]),
  });
  return {
    rows: list.slice(offset, offset + limit).map(toOut),
    total: list.length,
    types: D.types.map((t) => ({ code: t.code, bn: t.bn, n: typeCount.get(t.code) ?? 0 })).filter((t) => t.n > 0 || t.code === o.type),
    upazilas: [...upz.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n),
    snapshot: D.snapshot,
    collected: D.collected,
  };
}

/** The listed pharmacies inside a box, for the map. */
export async function pharmaciesIn(b: { s: number; w: number; n: number; e: number }): Promise<{ i: number; name: string; place: string; lat: number; lng: number }[]> {
  const g = await geo();
  const [ov, dup] = await Promise.all([getHealthOverrides().catch(() => null), curatedKeys()]);
  return liveRows(ov?.pharmacy ?? {})
    .filter((r) => r.lat >= b.s && r.lat < b.n && r.lng >= b.w && r.lng < b.e && !dup.has(dupKeyNk(g.district[r.d], r.nk)))
    .map((r) => ({ i: r.i, name: r.name, place: r.address || r.union || r.upazila || g.districtBn[r.d] || '', lat: r.lat, lng: r.lng }));
}
