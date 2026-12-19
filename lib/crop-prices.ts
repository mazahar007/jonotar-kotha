import { getSupabase } from './supabase';
import { areaFor } from './listings';
import { bnNum } from './time';
import type { Crop, CropBoard, CropLevel, CropReport, CropSummary } from './crop-prices-types';

/**
 * ইউনিয়নভিত্তিক ফসলের দাম (schema-v33-crop-prices.sql).
 *
 * Farmers and members report the farm-gate price at their union. The board for any area
 * (union → upazila → district → division → whole country) is one call to the
 * crop_price_summary() function: an index range scan on (<area>_id, created_at) over the last
 * 7 days, then a robust median (wild typos dropped) for the last 24 h and the 24 h before.
 * Small areas take a few milliseconds; the whole country is cached here and at the CDN so
 * the heavier query runs at most once every few minutes.
 */

export class CropError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const NEED_SQL = new CropError('ফসলের দামের টেবিল নেই — Supabase SQL Editor-এ supabase/schema-v33-crop-prices.sql চালান', 503);
const missingTable = (e: { code?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202');

const H = 3600_000;
const REPLACE_WINDOW = 6 * H;
/** how long a computed board is reused on this server instance, by level */
const TTL: Record<CropLevel, number> = { union: 30_000, upazila: 30_000, district: 60_000, division: 180_000, all: 300_000 };

/* ---------- demo (no database only; prices clearly marked নমুনা) ---------- */

type DemoReport = CropReport & { division_id: number | null; district_id: number | null; upazila_id: number | null; union_id: number | null };
const g = globalThis as unknown as {
  __jkCrops?: { crops: Crop[]; reports: DemoReport[]; seq: number };
  __jkCropCache?: Map<string, { at: number; board: CropBoard }>;
};
function demo() {
  if (!g.__jkCrops) {
    const names: [string, string, string, number][] = [
      ['ধান (আমন)', 'মণ', 'দানাশস্য', 1250], ['ধান (বোরো)', 'মণ', 'দানাশস্য', 1300], ['পাট', 'মণ', 'অর্থকরী', 3200],
      ['আলু', 'মণ', 'সবজি', 900], ['পেঁয়াজ', 'মণ', 'মসলা', 2600], ['কাঁচা মরিচ', 'কেজি', 'সবজি', 90], ['ফুলকপি', 'পিস', 'সবজি', 30], ['বেগুন', 'কেজি', 'সবজি', 40],
    ];
    const crops: Crop[] = names.map(([name, unit, category], i) => ({ id: i + 1, name, unit, category, sort_order: i, is_active: true }));
    const reports: DemoReport[] = [];
    let seq = 1;
    const now = Date.now();
    names.forEach(([, , , base], i) => {
      for (const [upa, uni, label] of [[1, 1, 'নমুনা ইউনিয়ন, ময়মনসিংহ সদর'], [2, null, 'ভালুকা, ময়মনসিংহ']] as const) {
        reports.push({ id: seq++, crop_id: i + 1, price: Math.round(base * (i % 2 ? 0.96 : 1.03)), area_label: label, member_id: null, by_admin: false, created_at: new Date(now - 30 * H).toISOString(), division_id: 8, district_id: 1, upazila_id: upa, union_id: uni });
        for (let k = 0; k < 2; k++)
          reports.push({ id: seq++, crop_id: i + 1, price: Math.round(base * (1 + (k - 0.5) * 0.04 + (upa - 1.5) * 0.03)), area_label: label, member_id: null, by_admin: false, created_at: new Date(now - (2 + k * 4) * H).toISOString(), division_id: 8, district_id: 1, upazila_id: upa, union_id: uni });
      }
    });
    g.__jkCrops = { crops, reports, seq };
  }
  return g.__jkCrops;
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function robust(xs: number[]) {
  const m0 = median(xs);
  if (m0 == null) return { mid: null as number | null, kept: [] as number[] };
  const kept = xs.filter((x) => x >= m0 * 0.4 && x <= m0 * 2.5);
  const mid = median(kept);
  return { mid: mid == null ? null : Math.round(mid), kept };
}

function demoBoard(level: CropLevel, area: number | null): CropBoard {
  const d = demo();
  const now = Date.now();
  const inArea = d.reports.filter((r) =>
    level === 'union' ? r.union_id === area : level === 'upazila' ? r.upazila_id === area : level === 'district' ? r.district_id === area : level === 'division' ? r.division_id === area : true
  );
  const summaries: CropSummary[] = [];
  for (const c of d.crops) {
    const rows = inArea.filter((r) => r.crop_id === c.id && now - +new Date(r.created_at) < 7 * 24 * H);
    if (!rows.length) continue;
    const t = robust(rows.filter((r) => now - +new Date(r.created_at) < 24 * H).map((r) => r.price));
    const y = robust(rows.filter((r) => { const a = now - +new Date(r.created_at); return a >= 24 * H && a < 48 * H; }).map((r) => r.price));
    const last = rows.reduce((a, r) => (r.created_at > a ? r.created_at : a), rows[0].created_at);
    const lk = t.mid == null ? robust(rows.filter((r) => +new Date(last) - +new Date(r.created_at) < 24 * H).map((r) => r.price)).mid : null;
    summaries.push({ crop_id: c.id, today: t.mid, yesterday: y.mid, min: t.kept.length ? Math.min(...t.kept) : null, max: t.kept.length ? Math.max(...t.kept) : null, n: t.kept.length, last_at: last, last_known: lk, last_known_at: lk == null ? null : last });
  }
  return { crops: d.crops, summaries, level, area, computed_at: new Date().toISOString(), is_demo: true };
}

/* ---------- read ---------- */

async function getCrops(all = false): Promise<Crop[]> {
  const supa = getSupabase();
  if (!supa) return demo().crops.filter((c) => all || c.is_active);
  let q = supa.from('crops').select('id,name,unit,category,sort_order,is_active').order('sort_order').order('id');
  if (!all) q = q.eq('is_active', true);
  const { data, error } = await q;
  if (error) {
    if (missingTable(error)) throw NEED_SQL;
    throw new CropError('ফসলের তালিকা আনা যায়নি', 500);
  }
  return (data ?? []) as Crop[];
}

/** Narrowest area given → its level. */
export function levelOf(a: { division?: number | null; district?: number | null; upazila?: number | null; union?: number | null }): { level: CropLevel; area: number | null } {
  if (a.union) return { level: 'union', area: a.union };
  if (a.upazila) return { level: 'upazila', area: a.upazila };
  if (a.district) return { level: 'district', area: a.district };
  if (a.division) return { level: 'division', area: a.division };
  return { level: 'all', area: null };
}

export async function getCropBoard(level: CropLevel, area: number | null, fresh = false): Promise<CropBoard> {
  const supa = getSupabase();
  if (!supa) return demoBoard(level, area);
  const key = `${level}:${area ?? ''}`;
  const cache = (g.__jkCropCache ??= new Map());
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < TTL[level]) return hit.board;
  try {
    const [crops, res] = await Promise.all([getCrops(), supa.rpc('crop_price_summary', { p_level: level, p_area: area })]);
    if (res.error) {
      if (missingTable(res.error)) return { crops: [], summaries: [], level, area, computed_at: new Date().toISOString(), needs_sql: true };
      throw new CropError('দাম আনা যায়নি', 500);
    }
    const num = (v: unknown) => (v == null ? null : Number(v));
    const summaries: CropSummary[] = (res.data as Record<string, unknown>[]).map((r) => ({
      crop_id: Number(r.crop_id),
      today: num(r.today),
      yesterday: num(r.yesterday),
      min: num(r.min_price),
      max: num(r.max_price),
      n: Number(r.n) || 0,
      last_at: (r.last_at as string) ?? null,
      last_known: num(r.last_known),
      last_known_at: (r.last_known_at as string) ?? null,
    }));
    const board: CropBoard = { crops, summaries, level, area, computed_at: new Date().toISOString() };
    if (cache.size > 2000) cache.clear();
    cache.set(key, { at: Date.now(), board });
    return board;
  } catch (e) {
    if (e === NEED_SQL) return { crops: [], summaries: [], level, area, computed_at: new Date().toISOString(), needs_sql: true };
    throw e;
  }
}

/* ---------- write ---------- */

export async function submitCropPrice(input: {
  crop_id: unknown;
  price: unknown;
  division_id?: unknown;
  district_id?: unknown;
  upazila_id?: unknown;
  union_id?: unknown;
  member_id: number | null;
  by_admin: boolean;
}): Promise<void> {
  const cropId = Number(input.crop_id);
  const price = Math.round(Number(String(input.price).replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))) * 100) / 100;
  if (!Number.isInteger(cropId) || cropId <= 0) throw new CropError('ফসল বেছে নিন');
  if (!Number.isFinite(price) || price <= 0 || price > 1_000_000) throw new CropError('সঠিক দাম দিন');
  const n = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const area = await areaFor(n(input.division_id), n(input.district_id), n(input.upazila_id), n(input.union_id));
  if (!area.upazila_id) throw new CropError('উপজেলা (আর পারলে ইউনিয়ন) বেছে নিন');

  const crops = await getCrops();
  const crop = crops.find((c) => c.id === cropId);
  if (!crop) throw new CropError('ফসলটি পাওয়া যায়নি', 404);

  // typo guard (12000 for 1200): compare with the upazila's current price
  if (!input.by_admin) {
    const b = await getCropBoard('upazila', area.upazila_id);
    const s = b.summaries.find((x) => x.crop_id === cropId);
    const ref = s?.today ?? s?.last_known ?? null;
    if (ref && (price > ref * 3 || price < ref / 3))
      throw new CropError(`দামটা অস্বাভাবিক মনে হচ্ছে (এই উপজেলায় এখন প্রায় ${bnNum(ref)} টাকা/${crop.unit}) — একবার মিলিয়ে দেখুন`);
  }

  const supa = getSupabase();
  const now = new Date();
  const since = new Date(now.getTime() - REPLACE_WINDOW).toISOString();
  const row = { crop_id: cropId, price, ...area, member_id: input.member_id, by_admin: input.by_admin };
  if (!supa) {
    const d = demo();
    const prev = input.member_id ? d.reports.find((r) => r.member_id === input.member_id && r.crop_id === cropId && r.created_at >= since) : undefined;
    if (prev) Object.assign(prev, { ...row, created_at: now.toISOString() });
    else d.reports.push({ id: ++d.seq, ...row, created_at: now.toISOString() });
    g.__jkCropCache?.clear();
    return;
  }
  // a member's repeat report for the same crop within 6 h replaces the earlier one
  if (input.member_id) {
    const { data: prev } = await supa.from('crop_prices').select('id').eq('member_id', input.member_id).eq('crop_id', cropId).gte('created_at', since).limit(1).maybeSingle();
    if (prev) {
      const { error } = await supa.from('crop_prices').update({ ...row, created_at: now.toISOString() }).eq('id', prev.id);
      if (error) throw new CropError('সংরক্ষণ করা যায়নি', 500);
      g.__jkCropCache?.clear();
      return;
    }
    const { count } = await supa.from('crop_prices').select('id', { count: 'exact', head: true }).eq('member_id', input.member_id).gte('created_at', new Date(now.getTime() - 24 * H).toISOString());
    if ((count ?? 0) >= 40) throw new CropError('আজ আর দাম জানানো যাবে না — কাল আবার চেষ্টা করুন', 429);
  }
  const { error } = await supa.from('crop_prices').insert(row);
  if (missingTable(error)) throw NEED_SQL;
  if (error) throw new CropError('সংরক্ষণ করা যায়নি', 500);
  g.__jkCropCache?.clear();
}

/* ---------- admin ---------- */

export async function adminCrops(): Promise<Crop[]> {
  return getCrops(true);
}

export async function saveCrop(b: Partial<Crop> & { id?: number }): Promise<Crop> {
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : '';
  if (!b.id && name.length < 2) throw new CropError('ফসলের নাম লিখুন');
  const row: Partial<Crop> = {};
  if (name) row.name = name;
  if (typeof b.unit === 'string' && b.unit.trim()) row.unit = b.unit.trim().slice(0, 20);
  if (typeof b.category === 'string' && b.category.trim()) row.category = b.category.trim().slice(0, 30);
  if (Number.isFinite(Number(b.sort_order))) row.sort_order = Math.floor(Number(b.sort_order));
  if (typeof b.is_active === 'boolean') row.is_active = b.is_active;
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    if (b.id) {
      const c = d.crops.find((x) => x.id === b.id);
      if (!c) throw new CropError('পাওয়া যায়নি', 404);
      Object.assign(c, row);
      return c;
    }
    const c: Crop = { id: d.crops.length + 1, name, unit: row.unit ?? 'মণ', category: row.category ?? 'অন্যান্য', sort_order: row.sort_order ?? d.crops.length, is_active: true };
    d.crops.push(c);
    return c;
  }
  const q = b.id ? supa.from('crops').update(row).eq('id', b.id) : supa.from('crops').insert(row);
  const { data, error } = await q.select('id,name,unit,category,sort_order,is_active').single();
  if (error) {
    if (missingTable(error)) throw NEED_SQL;
    throw new CropError(error.code === '23505' ? 'এই নামে ফসল আগেই আছে' : 'সংরক্ষণ করা যায়নি', 400);
  }
  g.__jkCropCache?.clear();
  return data as Crop;
}

export async function recentReports(cursor: number | null, limit = 40): Promise<{ rows: (CropReport & { crop_name?: string })[]; next: string | null }> {
  const supa = getSupabase();
  if (!supa) {
    const rows = [...demo().reports].sort((a, b) => b.id - a.id).filter((r) => !cursor || r.id < cursor);
    return { rows: rows.slice(0, limit), next: rows.length > limit ? String(rows[limit - 1].id) : null };
  }
  let q = supa.from('crop_prices').select('id,crop_id,price,area_label,member_id,by_admin,created_at').order('id', { ascending: false }).limit(limit + 1);
  if (cursor) q = q.lt('id', cursor);
  const { data, error } = await q;
  if (error) {
    if (missingTable(error)) throw NEED_SQL;
    throw new CropError('আনা যায়নি', 500);
  }
  const rows = (data ?? []) as CropReport[];
  return { rows: rows.slice(0, limit), next: rows.length > limit ? String(rows[limit - 1].id) : null };
}

export async function deleteReport(id: number): Promise<void> {
  const supa = getSupabase();
  if (!supa) {
    const d = demo();
    d.reports = d.reports.filter((r) => r.id !== id);
  } else {
    const { error } = await supa.from('crop_prices').delete().eq('id', id);
    if (error) throw new CropError('মোছা যায়নি', 500);
  }
  g.__jkCropCache?.clear();
}
