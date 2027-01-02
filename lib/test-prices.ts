import raw from '@/data/test-prices.json';
import orderIndex from '@/data/test-prices-order.json';
import { getDistricts, getDivisions } from './store';
import { skeleton } from './search-match';
import type { ListedTest, TestComparePage, TestPricePage } from './health-types';
import { getHealthOverrides } from './settings';
import { isEdited, type Ov } from './health-overrides';

/**
 * Published test prices (সাধারণের জন্য প্রকাশিত দামের তালিকা) — a static dataset
 * built from hospitals' own price pages, sasthyaseba.com hospital listings and
 * a government user-fee chart (bd-health-db/test-prices). Not checked by us:
 * the site shows them as published prices with their source. Server-only (the file is ~1.6 MB).
 */

interface Data {
  collected: string;
  facilities: { name: string; type: string; govt: boolean; district_en: string; address: string; dghs_registry_id: number | null; source: string; updated: string; collected: string }[];
  urls: string[];
  categories: { code: string; bn: string; en: string }[];
  rows: [number, string, string, number, number, number, string][];
}
const D = raw as unknown as Data;
/** Pre-computed by scripts/build-search-index.mjs: the global (name, price) list order … */
const ORD = orderIndex as unknown as { n: number; order: number[] };
const ORD_OK = ORD.n === D.rows.length && ORD.order.length === D.rows.length;
/** … and each row's sound skeleton, in a big file that is only loaded when the first search arrives. */
let skLoad: Promise<void> | null = null;
function loadSkeletons(): Promise<void> {
  return (skLoad ??= import('@/data/test-prices-index.json').then((m) => {
    const sk = (m.default as unknown as { n: number; sk: string[] }).sk;
    if (sk.length !== D.rows.length) return; // stale index: the matcher works the skeleton out itself
    const all = rows();
    for (let i = 0; i < all.length; i++) all[i].sks ??= ' ' + sk[i];
  }));
}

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
  /** (common name || name), lower-case — the sort key */
  key: string;
  /** the sound skeleton as " tok1 tok2 …" (leading space), so "some word starts with X" is one includes(" X") */
  sks: string | null;
}
let ROWS: Row[] | null = null;
function rows(): Row[] {
  if (ROWS) return ROWS;
  ROWS = D.rows.map(([f, name, cat, price, u, offer, common], i) => {
    const fac = D.facilities[f];
    const hay = `${name} • ${common} • ${fac.name}`.toLowerCase();
    return { i, f, name, cat, price, offer: offer || null, url: D.urls[u] ?? '', common, hay, key: (common || name).toLowerCase(), sks: null };
  });
  return ROWS;
}

const byKeyPrice = (a: Row, b: Row) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.price - b.price || a.i - b.i);
interface Memo {
  list: Row[];
  catCount: Map<string, number>;
  facCount: Map<number, number>;
}
const MEMO = new Map<string, Memo>();
let SORTED: Row[] | null = null;
let RANK: Int32Array | null = null;
/** Every row in list order — "the same test across centres sits together, cheapest first" — sorted once, not per request. */
function sortedRows(): Row[] {
  if (SORTED) return SORTED;
  const all = rows();
  SORTED = ORD_OK ? ORD.order.map((i) => all[i]) : [...all].sort(byKeyPrice);
  RANK = new Int32Array(all.length);
  SORTED.forEach((r, pos) => (RANK![r.i] = pos));
  return SORTED;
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
  const starts = words.map((w) => ' ' + w.sk);
  const test = (r: Row) => {
    const sks = r.sks ?? (r.sks = ' ' + skeleton(r.hay));
    return words.every((w, k) => r.hay.includes(w.raw) || (w.sk.length >= 2 && sks.includes(starts[k])));
  };
  // the longest word narrows the search the most: it picks the rows worth checking with `test`
  const pivot = [...words].sort((a, b) => b.raw.length - a.raw.length)[0];
  return Object.assign(test, { pivot });
}

let FAC_ORDER: number[] | null = null;
let FAC_N: Int32Array | null = null;
/** facilities in the order they first appear in the data, and how many rows each has (for the data file as shipped) */
function facilityOrder(): number[] {
  if (FAC_ORDER) return FAC_ORDER;
  FAC_N = new Int32Array(D.facilities.length);
  const seen: number[] = [];
  for (const r of rows()) {
    if (FAC_N[r.f]++ === 0) seen.push(r.f);
  }
  FAC_ORDER = seen;
  return seen;
}

/* ---- fast candidate scan -------------------------------------------------------------------------------------
 * A search word matches a row when the row's text contains it, or one word of the text starts with its sound
 * skeleton. Instead of asking 26,000 rows one by one, the texts are joined into two big strings and the engine's
 * native indexOf finds every hit at once; each hit is mapped back to its row. Only those rows are then checked by
 * the full matcher (so the answer is exactly the same, just with far fewer rows looked at).
 */
const SEP = '\u0001';
let BIG: { hay: string; hayAt: Int32Array; sks: string | null; sksAt: Int32Array | null } | null = null;
function bigStrings() {
  const all = rows();
  if (!BIG) {
    const hayAt = new Int32Array(all.length + 1);
    let pos = 0;
    const parts: string[] = [];
    for (let i = 0; i < all.length; i++) {
      hayAt[i] = pos;
      parts.push(all[i].hay);
      pos += all[i].hay.length + 1;
    }
    hayAt[all.length] = pos;
    BIG = { hay: parts.join(SEP), hayAt, sks: null, sksAt: null };
  }
  // the skeleton text exists once the first search has loaded the index
  if (BIG.sks === null && all.every((r) => r.sks !== null)) {
    const at = new Int32Array(all.length + 1);
    let pos = 0;
    const parts: string[] = [];
    for (let i = 0; i < all.length; i++) {
      at[i] = pos;
      parts.push(all[i].sks!);
      pos += all[i].sks!.length + 1;
    }
    at[all.length] = pos;
    BIG.sks = parts.join(SEP);
    BIG.sksAt = at;
  }
  return BIG;
}
/** the row whose text covers character position `p` */
function rowAt(at: Int32Array, p: number): number {
  let lo = 0;
  let hi = at.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (at[mid] <= p) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
/** every row that satisfies ONE search word (by text or by sound) — null when this word cannot be scanned natively */
function wordCandidates(w: { raw: string; sk: string }): Uint8Array | null {
  const b = bigStrings();
  if (!b.sks || !b.sksAt || w.raw.includes(SEP)) return null;
  const n = rows().length;
  const hit = new Uint8Array(n);
  for (let p = b.hay.indexOf(w.raw); p !== -1; ) {
    const r = rowAt(b.hayAt, p);
    hit[r] = 1;
    p = b.hay.indexOf(w.raw, b.hayAt[r + 1]); // the rest of this row cannot add a new row
  }
  if (w.sk.length >= 2) {
    const needle = ' ' + w.sk;
    for (let p = b.sks.indexOf(needle); p !== -1; ) {
      const r = rowAt(b.sksAt, p);
      hit[r] = 1;
      p = b.sks.indexOf(needle, b.sksAt[r + 1]);
    }
  }
  return hit;
}

/** The rows without the ones the admin removed, and with the admin's corrections. */
function liveRows(ov: Record<string, Ov>, all: Row[] = rows()): Row[] {
  if (!Object.keys(ov).length) return all;
  const out: Row[] = [];
  let reorder = false;
  for (const r of all) {
    const o = ov[r.i];
    if (!o) out.push(r);
    else if (!o.hidden) {
      const name = o.name ?? r.name;
      if (o.name || o.price !== undefined) reorder = true;
      out.push({ ...r, name, price: o.price ?? r.price, offer: o.offer_price !== undefined ? o.offer_price : r.offer, hay: o.name ? `${name} • ${r.common} • ${D.facilities[r.f].name}`.toLowerCase() : r.hay, key: o.name ? (r.common || name).toLowerCase() : r.key, sks: o.name ? null : r.sks });
    }
  }
  // a renamed / re-priced row may belong elsewhere in a sorted list
  if (reorder && all === SORTED) out.sort(byKeyPrice);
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
  if (m) await loadSkeletons();
  const ov = (await getHealthOverrides().catch(() => null))?.test ?? {};
  const inPlace = (f: number) => (!o.division || g.facDivision[f] === o.division) && (!o.district || g.facDistrict[f] === o.district);
  const offset = Math.max(0, o.offset ?? 0);
  const limit = Math.min(50, Math.max(1, o.limit ?? 16));

  // The expensive part (filter, order, count) is the same for every page of the same search, so the last few
  // searches are remembered — paging through "glucose" then costs a slice, not a scan. (Not while the admin has
  // corrections: those are rare and make the rows differ.)
  const noOv = Object.keys(ov).length === 0;
  const qn = (o.q ?? '').trim().toLowerCase().slice(0, 80);
  const ck = noOv ? `${qn}|${o.division ?? ''}|${o.district ?? ''}|${o.facility ?? ''}|${o.category ?? ''}` : '';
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
  const { list, catCount, facCount } = memo;

  function compute(): Memo {
    // facility counts and their order never change while the data file is the only source: worked out once
    const live = noOv ? [] : liveRows(ov);
    // everything but the category: the chips count within this. List order is "the same test across centres together,
    // cheapest first". No search → filter the already-sorted rows (no sort on the request); a search → filter first
    // (few rows are left), then put those in order by their rank in the pre-sorted list.
    const keep = (r: Row) => inPlace(r.f) && (o.facility == null || r.f === o.facility);
    let base: Row[];
    if (!m) base = liveRows(ov, sortedRows()).filter(keep);
    else if (noOv) {
      // no admin corrections → the texts are the data file's, so the native scan applies. Walking the sorted rows and
      // looking at the flagged ones keeps the list order without sorting anything.
      const cand = wordCandidates(m.pivot);
      base = cand ? sortedRows().filter((r) => cand[r.i] === 1 && keep(r) && m(r)) : sortedRows().filter((r) => keep(r) && m(r));
    } else {
      base = live.filter((r) => keep(r) && m(r));
      base.sort(byKeyPrice);
    }
    const cats = new Map<string, number>();
    for (const r of base) cats.set(r.cat, (cats.get(r.cat) ?? 0) + 1);
    let facs: Map<number, number>;
    if (noOv) {
      // (first-appearance order matters: facilities with equal counts keep it in the picker)
      facs = new Map();
      for (const f of facilityOrder()) if (inPlace(f)) facs.set(f, FAC_N![f]);
    } else {
      facs = new Map();
      for (const r of live) if (inPlace(r.f)) facs.set(r.f, (facs.get(r.f) ?? 0) + 1);
    }
    return { list: o.category ? base.filter((r) => r.cat === o.category) : base, catCount: cats, facCount: facs };
  }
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

/** One test side by side: the cheapest price of each centre, lowest first. `name` is a standard name (ListedTest.common_name). */
export async function getTestCompare(name: string, o: { division?: number | null; district?: number | null } = {}): Promise<TestComparePage> {
  const g = await geo();
  const ov = (await getHealthOverrides().catch(() => null))?.test ?? {};
  const pay = (r: Row) => r.offer ?? r.price;
  const best = new Map<number, Row>();
  for (const r of liveRows(ov)) {
    if (r.common !== name || !(pay(r) > 0)) continue;
    if ((o.division && g.facDivision[r.f] !== o.division) || (o.district && g.facDistrict[r.f] !== o.district)) continue;
    const cur = best.get(r.f);
    if (!cur || pay(r) < pay(cur)) best.set(r.f, r);
  }
  const rows = [...best.values()]
    .sort((a, b) => pay(a) - pay(b) || a.i - b.i)
    .map((r) => {
      const f = D.facilities[r.f];
      const d = g.facDistrict[r.f];
      return { id: r.i, name: r.name, price: pay(r), full_price: r.price, facility_name: f.name, district_name: d ? (g.districtBn.get(d) ?? null) : null, source_url: r.url };
    });
  return { rows, collected: D.collected };
}
