import raw from '@/data/test-prices.json';
import { getDistricts, getDivisions } from './store';
import { skeleton } from './search-match';
import type { ListedTest, TestPricePage } from './health-types';
import { getHealthOverrides } from './settings';
import { isEdited, type Ov } from './health-overrides';

/**
 * Published test prices (সাধারণের জন্য প্রকাশিত দামের তালিকা) — a static dataset
 * built from hospitals' own price pages, sasthyaseba.com hospital listings and
 * a government user-fee chart (bd-health-db/test-prices). Not checked by us:
 * the site shows them as "যাচাই করা হয়নি". Server-only (the file is ~1.6 MB).
 */

interface Data {
  collected: string;
  facilities: { name: string; type: string; govt: boolean; district_en: string; address: string; dghs_registry_id: number | null; source: string; updated: string; collected: string }[];
  urls: string[];
  categories: { code: string; bn: string; en: string }[];
  rows: [number, string, string, number, number, number, string][];
}
const D = raw as unknown as Data;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const ALIAS: Record<string, string> = { chittagong: 'chattogram', comilla: 'cumilla', bogra: 'bogura', barisal: 'barishal', jessore: 'jashore' };

interface Row {
  i: number;
  f: number;
  name: string;
  cat: string;
  price: number;
  offer: number | null;
  url: string;
  common: string;
  hay: string;
  sk: string[] | null;
}
let ROWS: Row[] | null = null;
function rows(): Row[] {
  if (ROWS) return ROWS;
  ROWS = D.rows.map(([f, name, cat, price, u, offer, common], i) => {
    const fac = D.facilities[f];
    return { i, f, name, cat, price, offer: offer || null, url: D.urls[u] ?? '', common, hay: `${name} • ${common} • ${fac.name}`.toLowerCase(), sk: null };
  });
  return ROWS;
}

let GEO: { facDistrict: (number | null)[]; facDivision: (number | null)[]; districtBn: Map<number, string>; at: number } | null = null;
async function geo() {
  if (GEO && Date.now() - GEO.at < 10 * 60_000) return GEO;
  const [ds, dv] = await Promise.all([getDistricts().catch(() => []), getDivisions().catch(() => [])]);
  void dv;
  const byEn = new Map(ds.map((d) => [norm(d.name_en ?? ''), d]));
  const facDistrict: (number | null)[] = [];
  const facDivision: (number | null)[] = [];
  for (const f of D.facilities) {
    const k = norm(f.district_en);
    const d = byEn.get(ALIAS[k] ?? k);
    facDistrict.push(d?.id ?? null);
    facDivision.push(d?.division_id ?? null);
  }
  GEO = { facDistrict, facDivision, districtBn: new Map(ds.map((d) => [d.id, d.name_bn])), at: Date.now() };
  return GEO;
}

/** Same rule as makeMatcher: every query word must start a word of the text (by sound) or be inside it. */
function matcher(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const words = q.split(/\s+/).filter(Boolean).map((w) => ({ raw: w, sk: skeleton(w).replace(/ /g, '') }));
  return (r: Row) => {
    if (!r.sk) r.sk = skeleton(r.hay).split(' ').filter(Boolean);
    const sks = r.sk;
    return words.every((w) => r.hay.includes(w.raw) || (w.sk.length >= 2 && sks.some((s) => s.startsWith(w.sk))));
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
      out.push({ ...r, name, price: o.price ?? r.price, offer: o.offer_price !== undefined ? o.offer_price : r.offer, hay: o.name ? `${name} • ${r.common} • ${D.facilities[r.f].name}`.toLowerCase() : r.hay, sk: null });
    }
  }
  return out;
}

export const testListTotal = () => D.rows.length;

export async function getTestPricePage(o: {
  division?: number | null;
  district?: number | null;
  category?: string;
  facility?: number | null;
  q?: string;
  offset?: number;
  limit?: number;
}): Promise<TestPricePage> {
  const g = await geo();
  const m = matcher((o.q ?? '').slice(0, 80));
  const ov = (await getHealthOverrides().catch(() => null))?.test ?? {};
  const live = liveRows(ov);
  const inPlace = (f: number) => (!o.division || g.facDivision[f] === o.division) && (!o.district || g.facDistrict[f] === o.district);
  // everything but the category: the chips count within this
  const base = live.filter((r) => inPlace(r.f) && (o.facility == null || r.f === o.facility) && (!m || m(r)));
  const catCount = new Map<string, number>();
  for (const r of base) catCount.set(r.cat, (catCount.get(r.cat) ?? 0) + 1);
  const list = o.category ? base.filter((r) => r.cat === o.category) : base;
  // the same test across centres sits together, cheapest first
  const key = (r: Row) => (r.common || r.name).toLowerCase();
  list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : a.price - b.price));
  const offset = Math.max(0, o.offset ?? 0);
  const limit = Math.min(50, Math.max(1, o.limit ?? 16));
  const facCount = new Map<number, number>();
  for (const r of live) if (inPlace(r.f)) facCount.set(r.f, (facCount.get(r.f) ?? 0) + 1);
  const toOut = (r: Row): ListedTest => {
    const f = D.facilities[r.f];
    return {
      id: r.i,
      name: r.name,
      common_name: r.common || null,
      category: r.cat,
      price: r.price,
      offer_price: r.offer,
      facility_id: r.f,
      facility_name: f.name,
      facility_type: f.type,
      govt: f.govt,
      address: f.address,
      district_name: g.facDistrict[r.f] ? (g.districtBn.get(g.facDistrict[r.f]!) ?? null) : null,
      source: f.source,
      source_url: r.url,
      updated: f.updated || null,
      collected: f.collected,
      verified_at: ov[r.i]?.verified ?? null,
      edited: isEdited(ov[r.i]),
    };
  };
  return {
    rows: list.slice(offset, offset + limit).map(toOut),
    total: list.length,
    categories: D.categories.map((c) => ({ code: c.code, bn: c.bn, n: catCount.get(c.code) ?? 0 })).filter((c) => c.n > 0 || c.code === o.category),
    facilities: [...facCount.entries()].map(([id, n]) => ({ id, name: D.facilities[id].name, type: D.facilities[id].type, n })).sort((a, b) => b.n - a.n),
    collected: D.collected,
  };
}
