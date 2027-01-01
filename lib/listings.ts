import { after } from 'next/server';
import { getSupabase } from './supabase';
import { getDistricts, getDivisions, getUnions, getUpazilas } from './store';
import { KINDS, LISTING_PAGE, isDone, type Listing, type ListingKind, type ListingPage, type ListingStatus } from './listings-types';

/**
 * চাকরির বাজার / এগ্রো বিজনেস হাব / ভ্রমণ গাইড (schema-v32-listings.sql).
 *
 * Built for a big table: every public read is one index range scan
 * (kind, status, <area>, id desc) with keyset paging (id < last id) —
 * no OFFSET and no COUNT(*), so page 1 and page 10,000 cost the same.
 * Search uses the trigram index on title. Area names are stored on the row
 * (area_label) at write time, so reads never join the location tables.
 */

export class ListingError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new ListingError('listings টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v32-listings.sql চালান', 503);
const NEED_KIND = new ListingError('এই অংশটা এখনো চালু হয়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।', 503);
/** the table refuses a section it was not told about yet (schema-v42 not run) */
const unknownKind = (e: { code?: string; message?: string } | null) => e?.code === '23514' && /listings_kind_check/.test(e.message ?? '');
const missingTable = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205');

const COLS =
  'id,kind,status,category,title,body,image,link,division_id,district_id,upazila_id,union_id,area_label,extra,member_id,by_admin,featured,expires_at,created_at';

/* ---------- demo store (no database only; every row is marked নমুনা) ---------- */

const g = globalThis as unknown as { __jkListings?: { rows: Listing[]; seq: number } };
function demo() {
  if (!g.__jkListings) {
    const now = Date.now();
    const base = { status: 'approved' as const, image: null, link: null, member_id: null, by_admin: true, featured: false, sample: true, division_id: 8, district_id: 1 };
    const rows: Listing[] = [
      { ...base, id: 1, kind: 'job', category: 'শিক্ষকতা', title: 'নমুনা: সহকারী শিক্ষক (গণিত)', body: 'এটি নমুনা বিজ্ঞাপন — ডাটাবেস যুক্ত হলে আসল খবর দেখাবে।', upazila_id: 1, union_id: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', extra: { org: 'নমুনা উচ্চ বিদ্যালয়', job_type: 'ফুলটাইম', salary: 'আলোচনা সাপেক্ষে', vacancies: 2 }, expires_at: new Date(now + 9 * 864e5).toISOString(), created_at: new Date(now - 2 * 36e5).toISOString() },
      { ...base, id: 2, kind: 'job', category: 'কারখানা ও গার্মেন্টস', title: 'নমুনা: মেশিন অপারেটর', body: 'এটি নমুনা বিজ্ঞাপন।', upazila_id: 2, union_id: null, area_label: 'ভালুকা, ময়মনসিংহ', extra: { org: 'নমুনা কারখানা', job_type: 'ফুলটাইম', salary: '১২,৫০০ ৳ থেকে' }, expires_at: new Date(now + 4 * 864e5).toISOString(), created_at: new Date(now - 26 * 36e5).toISOString() },
      { ...base, id: 3, kind: 'job', category: 'খণ্ডকালীন', title: 'নমুনা: গৃহশিক্ষক (৮ম শ্রেণি)', body: 'এটি নমুনা বিজ্ঞাপন।', upazila_id: 13, union_id: null, area_label: 'ত্রিশাল, ময়মনসিংহ', extra: { job_type: 'পার্টটাইম', salary: '৪,০০০ ৳ / মাস' }, expires_at: null, created_at: new Date(now - 50 * 36e5).toISOString() },
      { ...base, id: 11, kind: 'agro', category: 'ফসল বিক্রি', title: 'নমুনা: ৫০ মণ আমন ধান বিক্রি হবে', body: 'এটি নমুনা বিজ্ঞাপন — ডাটাবেস যুক্ত হলে আসল বিজ্ঞাপন দেখাবে।', upazila_id: 9, union_id: null, area_label: 'মুক্তাগাছা, ময়মনসিংহ', extra: { product: 'আমন ধান', quantity: 50, unit: 'মণ', price: 1250 }, expires_at: null, created_at: new Date(now - 3 * 36e5).toISOString() },
      { ...base, id: 12, kind: 'agro', category: 'কৃষি যন্ত্র ভাড়া', title: 'নমুনা: পাওয়ার টিলার ভাড়া দেওয়া হয়', body: 'এটি নমুনা বিজ্ঞাপন।', upazila_id: 7, union_id: null, area_label: 'হালুয়াঘাট, ময়মনসিংহ', extra: { product: 'পাওয়ার টিলার', unit: 'ঘণ্টা', price: 600 }, expires_at: null, created_at: new Date(now - 30 * 36e5).toISOString() },
      { ...base, id: 13, kind: 'agro', category: 'কিনতে চাই', title: 'নমুনা: ২০০ কেজি সবুজ মরিচ কিনতে চাই', body: 'এটি নমুনা বিজ্ঞাপন।', upazila_id: 1, union_id: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', extra: { product: 'কাঁচা মরিচ', quantity: 200, unit: 'কেজি' }, expires_at: null, created_at: new Date(now - 60 * 36e5).toISOString() },
      { ...base, id: 21, kind: 'travel', category: 'ঐতিহাসিক', title: 'নমুনা: জমিদার বাড়ি', body: 'এটি নমুনা — ডাটাবেস যুক্ত হলে এডমিনের যোগ করা আসল স্থান দেখাবে।', upazila_id: 9, union_id: null, area_label: 'মুক্তাগাছা, ময়মনসিংহ', extra: { best_time: 'শীতকাল' }, expires_at: null, created_at: new Date(now - 5 * 36e5).toISOString() },
      { ...base, id: 22, kind: 'travel', category: 'নদী ও হাওর', title: 'নমুনা: নদীর পাড়', body: 'এটি নমুনা।', upazila_id: 1, union_id: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', extra: { best_time: 'বিকেল' }, expires_at: null, created_at: new Date(now - 40 * 36e5).toISOString() },
      { ...base, id: 31, kind: 'lost', category: 'কাগজপত্র', title: 'নমুনা: মানিব্যাগ, ভেতরে কাগজপত্র', body: 'এটি নমুনা খবর। বাস থেকে নামার সময় পড়ে গেছে।', upazila_id: 1, union_id: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', extra: { side: 'হারিয়েছে', place: 'টাউন হল মোড়', when: 'গতকাল বিকেলে', mark: 'কালো চামড়া, কোণে সেলাই' }, expires_at: null, created_at: new Date(now - 4 * 36e5).toISOString() },
      { ...base, id: 32, kind: 'lost', category: 'জিনিস', title: 'নমুনা: স্কুলব্যাগ পেয়েছি', body: 'এটি নমুনা খবর। ভেতরে কী আছে বললে ফেরত দেওয়া হবে।', upazila_id: 13, union_id: null, area_label: 'ত্রিশাল, ময়মনসিংহ', extra: { side: 'পাওয়া গেছে', place: 'বাসস্ট্যান্ড', when: 'আজ সকালে' }, expires_at: null, created_at: new Date(now - 7 * 36e5).toISOString() },
      { ...base, id: 33, kind: 'lost', category: 'মানুষ', title: 'নমুনা: বৃদ্ধ মানুষ পথ হারিয়েছিলেন', body: 'এটি নমুনা খবর। পরিবারের কাছে ফিরেছেন।', upazila_id: 1, union_id: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', extra: { side: 'হারিয়েছে', place: 'রেলস্টেশন', when: 'তিন দিন আগে', done: new Date(now - 30 * 36e5).toISOString().slice(0, 10) }, expires_at: null, created_at: new Date(now - 72 * 36e5).toISOString() },
      { ...base, id: 41, kind: 'rent', category: 'ফ্যামিলি বাসা', title: 'নমুনা: ২ রুমের বাসা', body: 'এটি নমুনা বিজ্ঞাপন। তৃতীয় তলা, লাইনের পানি।', upazila_id: 1, union_id: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', extra: { price: 9000, rooms: '২ বেড, ১ বাথ', forwhom: 'ফ্যামিলি', from: 'ফেব্রুয়ারি থেকে', place: 'কলেজ রোড', bills: 'বিদ্যুৎ আলাদা' }, expires_at: null, created_at: new Date(now - 6 * 36e5).toISOString() },
      { ...base, id: 42, kind: 'rent', category: 'মেস ও সিট', title: 'নমুনা: ছাত্রদের মেসে ১ সিট', body: 'এটি নমুনা বিজ্ঞাপন।', upazila_id: 1, union_id: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', extra: { price: 2200, rooms: '১ সিট', forwhom: 'ছাত্র' }, expires_at: null, created_at: new Date(now - 28 * 36e5).toISOString() },
      { ...base, id: 43, kind: 'rent', category: 'দোকান ও অফিস', title: 'নমুনা: রাস্তার পাশে দোকানঘর', body: 'এটি নমুনা বিজ্ঞাপন।', upazila_id: 2, union_id: null, area_label: 'ভালুকা, ময়মনসিংহ', extra: { price: 6500, rooms: '১ ঘর', forwhom: 'সবাই' }, expires_at: null, created_at: new Date(now - 55 * 36e5).toISOString() },
      { ...base, id: 51, kind: 'tuition', category: 'শিক্ষক চাই', title: 'নমুনা: অষ্টম শ্রেণির গণিতের শিক্ষক চাই', body: 'এটি নমুনা বিজ্ঞাপন।', upazila_id: 1, union_id: null, area_label: 'ময়মনসিংহ সদর, ময়মনসিংহ', extra: { class: 'অষ্টম শ্রেণি', subject: 'গণিত', days: '৩ দিন', price: 3000, where: 'ছাত্রের বাসায়', teacher: 'যেকোনো' }, expires_at: null, created_at: new Date(now - 8 * 36e5).toISOString() },
      { ...base, id: 52, kind: 'tuition', category: 'পড়াতে চাই', title: 'নমুনা: ইংরেজি পড়াই, নবম-দশম', body: 'এটি নমুনা বিজ্ঞাপন।', upazila_id: 9, union_id: null, area_label: 'মুক্তাগাছা, ময়মনসিংহ', extra: { class: 'নবম-দশম', subject: 'ইংরেজি', days: '৪ দিন', price: 3500, where: 'আলোচনা করে' }, expires_at: null, created_at: new Date(now - 33 * 36e5).toISOString() },
    ];
    // ids grow with time, like the real table (newest = highest id)
    rows.sort((x, y) => (x.created_at < y.created_at ? -1 : 1)).forEach((r, i) => (r.id = i + 1));
    g.__jkListings = { rows, seq: 100 };
  }
  return g.__jkListings;
}

/* ---------- cursor ---------- */

// Newest first = highest id first (ids only grow), so "the next page" is simply id < last id —
// an index condition on every (kind, status, <area>, id desc) index.
const encodeCursor = (r: { id: number }) => String(r.id);
function decodeCursor(c: string | null | undefined): number | null {
  const n = Number(c);
  return c && Number.isSafeInteger(n) && n > 0 ? n : null;
}

/* ---------- read ---------- */

export interface ListQuery {
  kind: ListingKind;
  status?: ListingStatus | 'all';
  division?: number | null;
  district?: number | null;
  upazila?: number | null;
  union?: number | null;
  category?: string | null;
  q?: string | null;
  cursor?: string | null;
  limit?: number;
  /** public reads hide jobs/ads whose date has passed */
  hideExpired?: boolean;
  /** sections with a finished state: only what is still open, or only what is over */
  state?: 'open' | 'done' | null;
  /** হারানো-প্রাপ্তি: হারিয়েছে / পাওয়া গেছে */
  side?: string | null;
}

export async function listListings(o: ListQuery): Promise<ListingPage> {
  const page = await listListingsRaw(o);
  if (o.kind === 'agro' || o.kind === 'coop' || o.kind === 'job') await attachSellers(page.rows);
  if (o.kind === 'tour') await attachTourRatings(page.rows);
  return page;
}

/** ট্যুর সেবা cards: members' average stars + count, one indexed query for the page. */
async function attachTourRatings(rows: Listing[]): Promise<void> {
  const ids = rows.map((r) => r.id);
  if (!ids.length) return;
  const supa = getSupabase();
  const map = new Map<number, { avg: number | null; count: number }>();
  if (supa) {
    const { data } = await supa.rpc('tour_rating_stats', { ids });
    for (const r of (data ?? []) as { listing_id: number; avg_stars: number | null; n: number }[]) map.set(Number(r.listing_id), { avg: r.avg_stars == null ? null : Number(r.avg_stars), count: r.n });
  } else {
    const { tourStatsDemo } = await import('./tours');
    for (const id of ids) map.set(id, tourStatsDemo(id));
  }
  for (const r of rows) r.rating = map.get(r.id) ?? { avg: null, count: 0 };
}

/** One small indexed query for the whole page: each seller's average stars, rating count and verified badge. */
async function attachSellers(rows: Listing[]): Promise<void> {
  const ids = [...new Set(rows.map((r) => r.member_id).filter((x): x is number => typeof x === 'number'))];
  if (!ids.length) return;
  const supa = getSupabase();
  const map = new Map<number, { avg: number | null; count: number; verified: boolean }>();
  if (supa) {
    const { data } = await supa.rpc('agro_seller_stats', { ids });
    for (const r of (data ?? []) as { seller_id: number; avg_stars: number | null; n: number; verified: boolean }[])
      map.set(Number(r.seller_id), { avg: r.avg_stars == null ? null : Number(r.avg_stars), count: r.n, verified: r.verified });
  } else {
    const { sellerStatsDemo } = await import('./agro');
    for (const id of ids) map.set(id, sellerStatsDemo(id));
  }
  for (const r of rows) if (r.member_id && map.has(r.member_id)) r.seller = map.get(r.member_id)!;
}

async function listListingsRaw(o: ListQuery): Promise<ListingPage> {
  const limit = Math.min(60, Math.max(1, o.limit ?? LISTING_PAGE));
  const status = o.status ?? 'approved';
  const cur = decodeCursor(o.cursor);
  const q = (o.q ?? '').trim().slice(0, 60);
  const supa = getSupabase();

  if (!supa) {
    const now = Date.now();
    let rows = demo().rows.filter((r) => r.kind === o.kind && (status === 'all' || r.status === status));
    if (o.union) rows = rows.filter((r) => r.union_id === o.union);
    else if (o.upazila) rows = rows.filter((r) => r.upazila_id === o.upazila);
    else if (o.district) rows = rows.filter((r) => r.district_id === o.district);
    else if (o.division) rows = rows.filter((r) => r.division_id === o.division);
    if (o.category) rows = rows.filter((r) => r.category === o.category);
    if (q) rows = rows.filter((r) => r.title.toLowerCase().includes(q.toLowerCase()));
    if (o.state) rows = rows.filter((r) => isDone(r) === (o.state === 'done'));
    if (o.side) rows = rows.filter((r) => r.extra.side === o.side);
    if (o.hideExpired) rows = rows.filter((r) => !r.expires_at || +new Date(r.expires_at) > now);
    rows = rows.sort((a, b) => b.id - a.id);
    if (cur) rows = rows.filter((r) => r.id < cur);
    const page = rows.slice(0, limit);
    return { rows: page, next: rows.length > limit ? encodeCursor(page[page.length - 1]) : null, is_demo: true };
  }

  let qb = supa.from('listings').select(COLS).eq('kind', o.kind);
  if (status !== 'all') qb = qb.eq('status', status);
  // the narrowest area only — it already implies the wider ones, and keeps the query on one index
  if (o.union) qb = qb.eq('union_id', o.union);
  else if (o.upazila) qb = qb.eq('upazila_id', o.upazila);
  else if (o.district) qb = qb.eq('district_id', o.district);
  else if (o.division) qb = qb.eq('division_id', o.division);
  if (o.category) qb = qb.eq('category', o.category);
  if (q) qb = qb.ilike('title', `%${q.replace(/[%_,()]/g, ' ')}%`);
  if (o.hideExpired) qb = qb.or(`expires_at.is.null,expires_at.gt."${new Date().toISOString()}"`);
  if (o.state === 'open') qb = qb.is('extra->>done', null);
  else if (o.state === 'done') qb = qb.not('extra->>done', 'is', null);
  if (o.side) qb = qb.eq('extra->>side', o.side);
  if (cur) qb = qb.lt('id', cur);
  const { data, error } = await qb.order('id', { ascending: false }).limit(limit + 1);
  if (error) {
    if (missingTable(error)) return { rows: [], next: null, needs_sql: true };
    throw new ListingError('তালিকা আনা যায়নি', 500);
  }
  const rows = (data ?? []) as Listing[];
  const page = rows.slice(0, limit);
  return { rows: page, next: rows.length > limit ? encodeCursor(page[page.length - 1]) : null };
}

export async function getListing(id: number): Promise<Listing | null> {
  const supa = getSupabase();
  if (!supa) return demo().rows.find((r) => r.id === id) ?? null;
  const { data, error } = await supa.from('listings').select(COLS).eq('id', id).maybeSingle();
  if (error) {
    if (missingTable(error)) throw NEED_SQL;
    return null;
  }
  return (data as Listing) ?? null;
}

/** Pending count per kind, for the admin badges (partial index on status='pending'). */
export async function pendingCounts(): Promise<Record<ListingKind, number>> {
  const out: Record<ListingKind, number> = { job: 0, agro: 0, travel: 0, coop: 0, agrosvc: 0, tour: 0, lost: 0, rent: 0, tuition: 0 };
  const supa = getSupabase();
  if (!supa) {
    for (const r of demo().rows) if (r.status === 'pending') out[r.kind]++;
    return out;
  }
  await Promise.all(
    (Object.keys(out) as ListingKind[]).map(async (k) => {
      const { count } = await supa.from('listings').select('id', { count: 'exact', head: true }).eq('kind', k).eq('status', 'pending');
      out[k] = count ?? 0;
    })
  );
  return out;
}

/* ---------- write ---------- */

/** true when the text holds a phone number or an email address (never shown publicly). */
export const hasContact = (s: string) => PHONE.test(toAscii(s)) || EMAIL.test(toAscii(s));
const PHONE = /(?:\+?88)?\s*0?1[3-9](?:[\s-]?\d){8}/;
const hasIdNumber = (s: string) => (s.match(/\d(?:[\s-]?\d){9,}/g) ?? []).some((n) => !/^(?:88)?01[3-9]\d{8}$/.test(n.replace(/\D/g, '')));
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export const toAscii = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));

export function cleanText(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\s+\n/g, '\n').trim().slice(0, max) : '';
}
/** Only `/path` or `https://` links. */
export function cleanLink(v: unknown): string | null {
  const s = cleanText(v, 500);
  if (!s) return null;
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export async function areaFor(div: number | null, dist: number | null, upa: number | null, uni: number | null) {
  const [divs, dists, upas, unis] = await Promise.all([
    getDivisions().catch(() => []),
    dist || div ? getDistricts(div ?? undefined).catch(() => []) : Promise.resolve([]),
    upa || dist ? getUpazilas(dist ?? undefined).catch(() => []) : Promise.resolve([]),
    uni && upa ? getUnions(upa).catch(() => []) : Promise.resolve([]),
  ]);
  const d = dists.find((x) => x.id === dist);
  const u = upas.find((x) => x.id === upa);
  const n = unis.find((x) => x.id === uni);
  const v = divs.find((x) => x.id === div) ?? (d ? divs.find((x) => x.id === d.division_id) : undefined);
  // keep only a consistent chain (a union must sit in the upazila, etc.)
  const okDist = d && (!v || d.division_id === v.id) ? d : undefined;
  const okUpa = u && okDist && u.district_id === okDist.id ? u : undefined;
  const okUni = n && okUpa && n.upazila_id === okUpa.id ? n : undefined;
  const label = [okUni?.name_bn, okUpa?.name_bn, okDist?.name_bn ?? v?.name_bn].filter(Boolean).join(', ');
  return {
    division_id: v?.id ?? null,
    district_id: okDist?.id ?? null,
    upazila_id: okUpa?.id ?? null,
    union_id: okUni?.id ?? null,
    area_label: label,
  };
}

export interface ListingInput {
  kind?: unknown;
  category?: unknown;
  title?: unknown;
  body?: unknown;
  image?: unknown;
  link?: unknown;
  division_id?: unknown;
  district_id?: unknown;
  upazila_id?: unknown;
  union_id?: unknown;
  extra?: unknown;
  expires_at?: unknown;
  featured?: unknown;
}

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : null);

async function normalize(kind: ListingKind, b: ListingInput, strict: boolean) {
  const cfg = KINDS[kind];
  const title = cleanText(b.title, 140);
  if (title.length < 3) throw new ListingError(`${cfg.titleLabel} লিখুন`);
  const category = cleanText(b.category, 40);
  if (!cfg.categories.some((c) => c.key === category)) throw new ListingError('একটা ধরন বাছুন');
  const body = cleanText(b.body, 3000);
  const extra: Record<string, string | number> = {};
  const src = (b.extra && typeof b.extra === 'object' ? b.extra : {}) as Record<string, unknown>;
  for (const f of cfg.extra) {
    const raw = src[f.key];
    if (raw === undefined || raw === null || raw === '') continue;
    if (f.type === 'number') {
      const n = Number(toAscii(String(raw)));
      if (Number.isFinite(n) && n >= 0 && n < 1e9) extra[f.key] = Math.round(n * 100) / 100;
    } else if (f.type === 'select') {
      if (f.options?.includes(String(raw))) extra[f.key] = String(raw);
    } else if (f.type === 'url' || f.key === 'map' || f.key === 'source') {
      const l = cleanLink(raw);
      if (l) extra[f.key] = l;
    } else {
      const s = cleanText(raw, 200);
      if (s) extra[f.key] = s;
    }
  }
  if (typeof extra.google_rating === 'number' && extra.google_rating > 5) delete extra.google_rating;
  if (!extra.google_link) {
    delete extra.google_rating;
    delete extra.google_count;
  }
  if (kind === 'agrosvc' && !extra.source) throw new ListingError('তথ্যের উৎসের লিংক দিন (সরকারি ওয়েবসাইট বা প্রকাশিত নোটিশ, https://…)');
  // no phone numbers or email addresses in public text
  const allText = toAscii([title, body, ...Object.values(extra).map(String)].join(' '));
  // NID, birth registration, card and account numbers: ten digits or more in a row
  if (cfg.chatOnly && hasIdNumber(allText)) throw new ListingError('এনআইডি, কার্ড বা অন্য কাগজের পুরো নম্বর লিখবেন না। দরকার হলে শুধু শেষ ৪টা সংখ্যা দিন।');
  if (strict && (PHONE.test(allText) || EMAIL.test(allText)))
    throw new ListingError(cfg.chatOnly ? 'ফোন নম্বর বা ইমেইল লিখবেন না। আগ্রহীরা সাইটের বার্তায় যোগাযোগ করবেন।' : 'ফোন নম্বর বা ইমেইল লিখবেন না — যোগাযোগের জন্য লিংক দিন বা ঠিকানা লিখুন');
  if (kind === 'lost' && !extra.side) throw new ListingError('হারিয়েছে, না পাওয়া গেছে, বেছে দিন');
  let expires_at: string | null = null;
  if (cfg.dateLabel && typeof b.expires_at === 'string' && b.expires_at) {
    const t = Date.parse(b.expires_at.length <= 10 ? `${b.expires_at}T23:59:59+06:00` : b.expires_at);
    if (!Number.isNaN(t)) expires_at = new Date(t).toISOString();
  }
  const area = await areaFor(num(b.division_id), num(b.district_id), num(b.upazila_id), cfg.depth === 'union' ? num(b.union_id) : null);
  if (!area.district_id) throw new ListingError('এলাকা বাছুন (অন্তত জেলা)');
  const image = cleanLink(b.image);
  // without a database the upload falls back to a small data: picture — fine for the demo only
  const demoImg = !getSupabase() && typeof b.image === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(b.image) && b.image.length < 800_000 ? b.image : null;
  return {
    category,
    title,
    body,
    image: image && image.startsWith('https://') ? image : demoImg,
    link: cfg.chatOnly ? null : cleanLink(b.link),
    extra,
    expires_at,
    ...area,
  };
}

export async function createListing(b: ListingInput, who: { member_id: number | null; by_admin: boolean }): Promise<Listing> {
  const kind = String(b.kind) as ListingKind;
  if (!KINDS[kind]) throw new ListingError('ভুল সেকশন');
  if (!who.by_admin && !KINDS[kind].memberCanPost) throw new ListingError('এখানে শুধু এডমিন যোগ করতে পারেন', 403);
  const row = {
    kind,
    ...(await normalize(kind, b, !who.by_admin)),
    status: (who.by_admin ? 'approved' : 'pending') as ListingStatus,
    member_id: who.member_id,
    by_admin: who.by_admin,
    featured: who.by_admin && b.featured === true,
  };
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    const r: Listing = { ...row, id: ++d.seq, created_at: new Date().toISOString(), sample: true };
    d.rows.unshift(r);
    return r;
  }
  if (!who.by_admin && who.member_id) {
    // at most 10 posts a day per member (member_id index)
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await supa.from('listings').select('id', { count: 'exact', head: true }).eq('member_id', who.member_id).gte('created_at', since);
    if ((count ?? 0) >= 10) throw new ListingError('আজ আর পোস্ট করা যাবে না — কাল আবার চেষ্টা করুন', 429);
  }
  const { data, error } = await supa.from('listings').insert(row).select(COLS).single();
  if (error) {
    if (missingTable(error)) throw NEED_SQL;
    if (unknownKind(error)) throw who.by_admin ? new ListingError('আগে Supabase SQL Editor-এ supabase/schema-v42-lost-rent-tuition.sql চালান', 503) : NEED_KIND;
    throw new ListingError('সংরক্ষণ করা যায়নি', 500);
  }
  if (row.kind === 'job' && row.status === 'approved') after(() => import('./jobs').then((m) => m.notifyMatchingAlerts(data as Listing)).catch(() => null));
  return data as Listing;
}

export async function updateListing(id: number, b: ListingInput & { status?: unknown }): Promise<Listing> {
  const cur = await getListing(id);
  if (!cur) throw new ListingError('পাওয়া যায়নি', 404);
  const onlyStatus = Object.keys(b).every((k) => k === 'status' || k === 'featured');
  const patch: Record<string, unknown> = onlyStatus ? {} : await normalize(cur.kind, { ...cur, ...b }, false);
  // an edit keeps the finished mark
  if (patch.extra && cur.extra?.done) patch.extra = { ...(patch.extra as object), done: cur.extra.done };
  if (b.status === 'approved' || b.status === 'rejected' || b.status === 'pending') patch.status = b.status;
  if (typeof b.featured === 'boolean') patch.featured = b.featured;
  patch.updated_at = new Date().toISOString();
  const supa = getSupabase();
  let saved: Listing;
  if (!supa) {
    const d = demo();
    const i = d.rows.findIndex((r) => r.id === id);
    d.rows[i] = { ...d.rows[i], ...(patch as Partial<Listing>) };
    saved = d.rows[i];
  } else {
    const { data, error } = await supa.from('listings').update(patch).eq('id', id).select(COLS).single();
    if (error) throw new ListingError('আপডেট করা যায়নি', 500);
    saved = data as Listing;
  }
  // a job just went live → tell the members whose job alert matches
  if (saved.kind === 'job' && saved.status === 'approved' && cur.status !== 'approved') {
    after(() => import('./jobs').then((m) => m.notifyMatchingAlerts(saved)).catch(() => null));
  }
  return saved;
}

/** "মিলেছে" / "ভাড়া হয়ে গেছে": the poster (or the admin) says it is over, or takes that back. */
export async function setListingDone(id: number, done: boolean, who: { member_id: number | null; admin: boolean }): Promise<Listing> {
  const cur = await getListing(id);
  if (!cur || !KINDS[cur.kind].done) throw new ListingError('পাওয়া যায়নি', 404);
  if (!who.admin && (!who.member_id || Number(cur.member_id) !== Number(who.member_id))) throw new ListingError('শুধু যিনি পোস্ট করেছেন তিনি বদলাতে পারেন', 403);
  const extra = { ...cur.extra };
  if (done) extra.done = new Date().toISOString().slice(0, 10);
  else delete extra.done;
  const supa = getSupabase();
  if (!supa) {
    const r = demo().rows.find((x) => x.id === id)!;
    r.extra = extra;
    return r;
  }
  const { data, error } = await supa.from('listings').update({ extra, updated_at: new Date().toISOString() }).eq('id', id).select(COLS).single();
  if (error) throw new ListingError('বদলানো যায়নি', 500);
  return data as Listing;
}

/** A member's own posts in these sections, waiting and refused ones too (member_id index). */
export async function myListings(member_id: number, kinds: ListingKind[]): Promise<Listing[]> {
  const supa = getSupabase();
  if (!supa) return demo().rows.filter((r) => r.member_id === member_id && kinds.includes(r.kind)).sort((a, b) => b.id - a.id);
  const { data, error } = await supa.from('listings').select(COLS).eq('member_id', member_id).in('kind', kinds).order('created_at', { ascending: false }).limit(30);
  if (error) return [];
  return (data ?? []) as Listing[];
}

export async function deleteListing(id: number): Promise<void> {
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    d.rows = d.rows.filter((r) => r.id !== id);
    return;
  }
  const { error } = await supa.from('listings').delete().eq('id', id);
  if (error) throw new ListingError('মোছা যায়নি', 500);
}

/** Query-string → ListQuery (public and admin routes share it). */
export function parseQuery(sp: URLSearchParams, kind: ListingKind): ListQuery {
  const n = (k: string) => {
    const v = Number(sp.get(k));
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : null;
  };
  return {
    kind,
    division: n('division'),
    district: n('district'),
    upazila: n('upazila'),
    union: n('union'),
    category: sp.get('category') || null,
    q: sp.get('q'),
    state: sp.get('state') === 'open' ? 'open' : sp.get('state') === 'done' ? 'done' : null,
    side: sp.get('side')?.slice(0, 20) || null,
    cursor: sp.get('cursor'),
    limit: n('limit') ?? undefined,
  };
}
