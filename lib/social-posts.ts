import { getSupabase } from './supabase';
import { getDistricts } from './store';
import { SOCIAL_CATEGORIES, SOCIAL_PLATFORMS, type SocialCategory, type SocialPlatform, type SocialPost } from './social';

/**
 * Phase 30 data layer: সোশ্যাল মিডিয়া লাইভ পোস্ট.
 * Supabase first (schema-v19-social.sql); any failure falls back to the
 * in-memory demo store — same pattern as lib/broadcasts.ts, so the app never
 * 500s without a database. Demo rows are flagged `is_demo` and the UI labels
 * them "নমুনা" so nobody mistakes them for real posts.
 */

type Row = Omit<SocialPost, 'district_name'>;

export interface SocialQuery {
  /** Only posts posted within the last N hours (omit for all). */
  hours?: number;
  category?: SocialCategory | null;
  division_id?: number | null;
  district_id?: number | null;
  /** 'published' (default) | 'pending' | 'all' — non-published is admin-only. */
  status?: 'published' | 'pending' | 'all';
  limit?: number;
}

export interface SocialInput {
  platform?: string;
  source_name?: string;
  source_url?: string | null;
  post_url?: string | null;
  author_name?: string | null;
  excerpt?: string;
  screenshot_url?: string | null;
  category?: string;
  division_id?: number | null;
  district_id?: number | null;
  is_important?: boolean;
  is_viral?: boolean;
  posted_at?: string | null;
}

/* ---------- demo store ---------- */

const HOUR = 3_600_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const g = globalThis as unknown as { __jkSocial?: Row[]; __jkSocialSeq?: number };

function demoRow(p: Partial<Row> & Pick<Row, 'id' | 'source_name' | 'excerpt' | 'category' | 'posted_at'>): Row {
  return {
    platform: 'facebook',
    source_url: null,
    post_url: null,
    author_name: null,
    screenshot_url: null,
    division_id: 8,
    district_id: 1,
    is_important: false,
    is_viral: false,
    status: 'published',
    submitted_by: null,
    created_at: p.posted_at,
    is_demo: true,
    ...p,
  };
}

function seedDemo(): Row[] {
  if (g.__jkSocial) return g.__jkSocial;
  // District ids follow supabase/schema-v2-locations.sql (ময়মনসিংহ বিভাগ = 8;
  // জেলা ময়মনসিংহ = 1, জামালপুর = 2, নেত্রকোনা = 4).
  g.__jkSocial = [
    demoRow({ id: 1, source_name: 'ময়মনসিংহ ট্রেন আপডেট (নমুনা গ্রুপ)', category: 'train', is_important: true,
      excerpt: 'হাওর এক্সপ্রেস আজ প্রায় ৪০ মিনিট দেরিতে ময়মনসিংহ জংশন ছাড়বে। যাত্রীরা প্ল্যাটফর্মে অপেক্ষা করুন।', posted_at: ago(0.6 * HOUR) }),
    demoRow({ id: 2, source_name: 'ময়মনসিংহ হেল্পলাইন (নমুনা গ্রুপ)', category: 'info_request',
      excerpt: 'আজ রাতে চরপাড়া মোড়ের আশেপাশে কোন ফার্মেসি খোলা থাকবে কেউ জানেন? জরুরি ওষুধ লাগবে।', posted_at: ago(1.4 * HOUR) }),
    demoRow({ id: 3, source_name: 'ময়মনসিংহ হেল্পলাইন (নমুনা গ্রুপ)', category: 'blood', is_important: true, is_viral: true,
      excerpt: 'জরুরি B+ রক্ত প্রয়োজন — ময়মনসিংহ মেডিকেল কলেজ হাসপাতাল, আজ সন্ধ্যার মধ্যে ২ ব্যাগ। যোগাযোগ পোস্টের কমেন্টে।', posted_at: ago(2.2 * HOUR) }),
    demoRow({ id: 4, source_name: 'ময়মনসিংহ শহর আপডেট (নমুনা পেজ)', category: 'traffic', is_viral: true,
      excerpt: 'গাঙ্গিনাপাড় থেকে টাউন হল পর্যন্ত তীব্র যানজট, বিকল্প হিসেবে নতুন বাজার হয়ে যান।', posted_at: ago(3.5 * HOUR) }),
    demoRow({ id: 5, source_name: 'জামালপুর নিউজ (নমুনা পেজ)', category: 'weather', district_id: 2,
      excerpt: 'যমুনার পানি বাড়ছে — ইসলামপুরের চরাঞ্চলে সতর্ক থাকুন, প্রয়োজনে আশ্রয়কেন্দ্রে যান।', posted_at: ago(5 * HOUR) }),
    demoRow({ id: 6, source_name: 'ময়মনসিংহ হেল্পলাইন (নমুনা গ্রুপ)', category: 'lost_found',
      excerpt: 'কৃষ্টপুর এলাকায় একটি মানিব্যাগ পাওয়া গেছে, ভেতরে এনআইডি কার্ড আছে। প্রমাণ দিয়ে নিয়ে যান।', posted_at: ago(7 * HOUR) }),
    demoRow({ id: 7, source_name: 'নেত্রকোনা জেলা আপডেট (নমুনা পেজ)', category: 'notice', district_id: 4,
      excerpt: 'আগামীকাল সকাল ৯টা–বিকাল ৫টা শহরের কিছু এলাকায় বিদ্যুৎ বন্ধ থাকবে (রক্ষণাবেক্ষণ)।', posted_at: ago(9 * HOUR) }),
    demoRow({ id: 8, source_name: 'ময়মনসিংহ ট্রেন আপডেট (নমুনা গ্রুপ)', category: 'train',
      excerpt: 'মহুয়া কমিউটার আজ নির্ধারিত সময়েই চলছে। টিকিট কাউন্টারে ভিড় কম।', posted_at: ago(16 * HOUR) }),
    demoRow({ id: 9, source_name: 'ময়মনসিংহ নিরাপত্তা গ্রুপ (নমুনা)', category: 'safety', is_important: true,
      excerpt: 'সন্ধ্যার পর ব্রিজ মোড় এলাকায় ছিনতাইয়ের খবর এসেছে — একা চলাচলে সতর্ক থাকুন।', posted_at: ago(30 * HOUR) }),
  ];
  g.__jkSocialSeq = 100;
  return g.__jkSocial;
}

/* ---------- helpers ---------- */

const CAT_KEYS = new Set(SOCIAL_CATEGORIES.map((c) => c.key));
const PLAT_KEYS = new Set(SOCIAL_PLATFORMS.map((p) => p.key));

function clean(s: unknown, max: number): string {
  return typeof s === 'string' ? s.trim().slice(0, max) : '';
}

function cleanUrl(s: unknown): string | null {
  const v = clean(s, 2000);
  return /^https?:\/\//i.test(v) ? v : null;
}

/** Screenshot: an http(s) URL, or a compressed image data URL (≤ ~700KB) from demo-mode uploads. */
function cleanShot(s: unknown): string | null {
  if (typeof s !== 'string') return null;
  if (/^data:image\/(jpeg|png|webp);base64,/.test(s) && s.length <= 950_000) return s;
  return cleanUrl(s);
}

function numOrNull(v: unknown): number | null {
  const n = Number(v);
  return v == null || v === '' || !Number.isFinite(n) ? null : n;
}

function sortFeed(a: Row, b: Row): number {
  return new Date(b.posted_at).getTime() - new Date(a.posted_at).getTime();
}

async function withDistrictNames(rows: Row[]): Promise<SocialPost[]> {
  const names = new Map((await getDistricts()).map((d) => [d.id, d.name_bn]));
  return rows.map((r) => ({ ...r, district_name: r.district_id ? names.get(r.district_id) ?? null : null }));
}

function filterRows(rows: Row[], q: SocialQuery): Row[] {
  const since = q.hours ? Date.now() - q.hours * HOUR : null;
  const status = q.status ?? 'published';
  return rows
    .filter((r) => (status === 'all' ? true : r.status === status))
    .filter((r) => (since ? new Date(r.posted_at).getTime() >= since : true))
    .filter((r) => (q.category ? r.category === q.category : true))
    .filter((r) => (q.district_id ? r.district_id === q.district_id : true))
    .filter((r) => (q.division_id && !q.district_id ? r.division_id === q.division_id : true))
    .sort(sortFeed)
    .slice(0, q.limit ?? 60);
}

/* ---------- auto-delete after 7 days ---------- */

/** Posts are kept for 7 days (by when they were posted), then removed for good. */
export const SOCIAL_KEEP_DAYS = 7;
const PURGE_EVERY_MS = 10 * 60_000;
let lastPurge = 0;

/** Storage path inside the `media` bucket for one of our uploaded files, else null. */
function mediaPath(url: string | null): string | null {
  const m = url?.match(/\/storage\/v1\/object\/public\/media\/(.+)$/);
  return m ? decodeURIComponent(m[1].split('?')[0]) : null;
}

/**
 * Delete every post (published or pending) posted more than 7 days ago —
 * from the database and their uploaded screenshots from storage. Runs at
 * most every 10 minutes per server instance, piggy-backing on feed reads.
 */
export async function purgeOldSocialPosts(force = false): Promise<number> {
  if (!force && Date.now() - lastPurge < PURGE_EVERY_MS) return 0;
  lastPurge = Date.now();
  const cutoff = new Date(Date.now() - SOCIAL_KEEP_DAYS * 24 * HOUR).toISOString();
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa.from('social_posts').delete().lt('posted_at', cutoff).select('id, screenshot_url');
      if (error) return 0;
      const paths = (data ?? []).map((r: { screenshot_url: string | null }) => mediaPath(r.screenshot_url)).filter((x): x is string => !!x);
      if (paths.length) await supa.storage.from('media').remove(paths).catch(() => {});
      return data?.length ?? 0;
    } catch {
      return 0;
    }
  }
  const rows = seedDemo();
  const before = rows.length;
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i].posted_at < cutoff) rows.splice(i, 1);
  return before - rows.length;
}

/* ---------- public API ---------- */

export async function listSocialPosts(q: SocialQuery = {}): Promise<SocialPost[]> {
  await purgeOldSocialPosts();
  const supa = getSupabase();
  if (supa) {
    try {
      let query = supa.from('social_posts').select('*').order('posted_at', { ascending: false }).limit(q.limit ?? 60);
      const status = q.status ?? 'published';
      if (status !== 'all') query = query.eq('status', status);
      if (q.hours) query = query.gte('posted_at', new Date(Date.now() - q.hours * HOUR).toISOString());
      if (q.category) query = query.eq('category', q.category);
      if (q.district_id) query = query.eq('district_id', q.district_id);
      else if (q.division_id) query = query.eq('division_id', q.division_id);
      const { data, error } = await query;
      if (!error && data) return withDistrictNames(data as Row[]);
    } catch {
      /* fall through to demo */
    }
  }
  return withDistrictNames(filterRows(seedDemo(), q));
}

/** Validate + normalise input. Returns an error message (Bangla) or the row fields. */
export function validateSocialInput(body: SocialInput): { error: string } | { fields: Omit<Row, 'id' | 'status' | 'submitted_by' | 'created_at'> } {
  const source_name = clean(body.source_name, 120);
  const excerpt = clean(body.excerpt, 1200);
  const screenshot_url = cleanShot(body.screenshot_url);
  if (!source_name) return { error: 'গ্রুপ/পেজের নাম লিখুন' };
  if (!excerpt && !screenshot_url) return { error: 'পোস্টের সারাংশ বা স্ক্রিনশট দিন' };
  const category = (CAT_KEYS.has(body.category as SocialCategory) ? body.category : 'other') as SocialCategory;
  const platform = (PLAT_KEYS.has(body.platform as SocialPlatform) ? body.platform : 'facebook') as SocialPlatform;
  const postedMs = body.posted_at ? new Date(body.posted_at).getTime() : NaN;
  const posted_at = Number.isFinite(postedMs) && postedMs <= Date.now() + 5 * 60_000 ? new Date(postedMs).toISOString() : new Date().toISOString();
  return {
    fields: {
      platform,
      source_name,
      source_url: cleanUrl(body.source_url),
      post_url: cleanUrl(body.post_url),
      author_name: clean(body.author_name, 80) || null,
      excerpt,
      screenshot_url,
      category,
      division_id: numOrNull(body.division_id),
      district_id: numOrNull(body.district_id),
      is_important: Boolean(body.is_important),
      is_viral: Boolean(body.is_viral),
      posted_at,
    },
  };
}

export async function createSocialPost(
  fields: Omit<Row, 'id' | 'status' | 'submitted_by' | 'created_at'>,
  opts: { status: 'published' | 'pending'; submitted_by: number | null }
): Promise<SocialPost> {
  const supa = getSupabase();
  if (supa) {
    try {
      const { data, error } = await supa
        .from('social_posts')
        .insert({ ...fields, status: opts.status, submitted_by: opts.submitted_by })
        .select('*')
        .single();
      if (!error && data) return (await withDistrictNames([data as Row]))[0];
    } catch {
      /* fall through */
    }
  }
  const rows = seedDemo();
  g.__jkSocialSeq = (g.__jkSocialSeq ?? 100) + 1;
  const row: Row = {
    ...fields,
    id: g.__jkSocialSeq,
    status: opts.status,
    submitted_by: opts.submitted_by,
    created_at: new Date().toISOString(),
  };
  rows.unshift(row);
  return (await withDistrictNames([row]))[0];
}

export async function updateSocialPost(
  id: number,
  patch: Partial<Pick<Row, 'status' | 'is_important' | 'is_viral' | 'category'>>
): Promise<boolean> {
  const clean: typeof patch = {};
  if (patch.status === 'published' || patch.status === 'pending') clean.status = patch.status;
  if (typeof patch.is_important === 'boolean') clean.is_important = patch.is_important;
  if (typeof patch.is_viral === 'boolean') clean.is_viral = patch.is_viral;
  if (patch.category && CAT_KEYS.has(patch.category)) clean.category = patch.category;
  const supa = getSupabase();
  if (supa) {
    try {
      const { error } = await supa.from('social_posts').update(clean).eq('id', id);
      if (!error) return true;
    } catch {
      /* fall through */
    }
  }
  const row = seedDemo().find((r) => r.id === id);
  if (!row) return false;
  Object.assign(row, clean);
  return true;
}

export async function deleteSocialPost(id: number): Promise<boolean> {
  const supa = getSupabase();
  if (supa) {
    try {
      const { error } = await supa.from('social_posts').delete().eq('id', id);
      if (!error) return true;
    } catch {
      /* fall through */
    }
  }
  const rows = seedDemo();
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return false;
  rows.splice(i, 1);
  return true;
}
